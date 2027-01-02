import {
  useState,
  useRef,
  useEffect,
  FormEvent,
  useCallback,
  MutableRefObject,
  useMemo,
} from "react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { Camera, CheckCheck, RotateCcw, XCircle, RefreshCw, ChevronDown } from "lucide-react";
import { logger } from "../../lib/logger";
import { formToast } from "../../lib/formToast";
import { cn } from "../../lib/utils";
import { DateField } from "../../components/forms/GlassyPickers";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { useFormDraftLifecycle } from "../../hooks/useFormDraftLifecycle";
import { usePhotoDraft } from "../../hooks/usePhotoDraft";
import { DraftRecoveryModal } from "../../components/forms/DraftRecoveryModal";
import { AutoSaveIndicator } from "../../components/forms/AutoSaveIndicator";
import { FormSuccessCelebration } from "../../components/forms/FormSuccessCelebration";
import { useSmartDefaults } from "../../hooks/useSmartDefaults";
import { SmartDefaultsPanel } from "../../components/forms/SmartDefaultsPanel";
import { useComplianceToast, type RemainingForm } from "../../hooks/useComplianceToast";
import { useInvalidateCompliance } from "../../hooks/queries/useComplianceQuery";
import {
  trackFormStarted,
  trackFormSubmitted,
  trackFormSubmitError,
  createFormTimer,
} from "../../lib/telemetry";
import { parseFormError, getErrorToastTitle } from "../../lib/errorHandling";
import { isOnline, addToQueue } from "../../lib/offlineQueue";
import { storePhotosForQueue } from "../../lib/offlinePhotoStore";
import { compressImage } from "../../lib/imageCompression";
import { uploadBatch } from "../../lib/asyncPool";
import { OfflineFormIndicator } from "../../components/OfflineFormIndicator";
import { validators as formValidators } from "../../lib/formValidation";
import { useEquipmentFormValidation } from "../../hooks/equipment";
import {
  type ChecklistValue,
  type EquipmentFormState,
  type PhotoState,
  type PhotoTypes,
  type EquipmentTypeOption,
  type EquipmentTemplate,
  type EquipmentFormFieldKey,
  GENERAL_ITEMS,
  EQUIPMENT_NUMBERS_BY_TYPE,
  EQUIPMENT_TYPE_OPTIONS,
  getSpecificItems,
  PHOTO_DEFINITIONS,
  REQUIRED_PHOTO_KEYS,
  PHOTO_KEYS_ORDER,
  EQUIPMENT_PHOTO_BUCKET,
  calcPercentage,
  createInitialEquipmentFormState,
  normalizeFormStateFromDraft,
  getTodayChicagoDate,
  requiresEquipmentLockout,
} from "./equipmentConstants";
import { LOTOSection } from "../../components/forms/LOTOSection";
import { ValidationSummary } from "../../components/forms/ValidationSummary";
import { ValidatedSubmitButton } from "../../components/forms/ValidatedSubmitButton";
import { scrollToFirstError } from "../../lib/scrollToError";
import { AlertTriangle } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";


function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function DailyEquipmentInspectionForm() {
  const reduceMotion = useReducedMotion();
  const { user, fullName } = useAuth();
  
  // Consolidated form state for persistence
  const [form, setForm] = useState<EquipmentFormState>(() => createInitialEquipmentFormState());
  
  // Track current step for persistence (equipment form is single-page but we track progress)
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  
  // Draft recovery and celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const [remainingForms, setRemainingForms] = useState<RemainingForm[]>([]);
  
  // Compliance toast for nudging and full celebration
  const { 
    checkAndCelebrate, 
    FullCelebration, 
    celebrationProps 
  } = useComplianceToast();
  
  // Invalidate compliance cache to update dashboard immediately after submission
  const invalidateCompliance = useInvalidateCompliance();

  // Photos state (Files can't be persisted to localStorage)
  const [photos, setPhotos] = useState<PhotoState>({});
  /** Phase 2: optional batch of extra photos */
  const [additionalPhotos, setAdditionalPhotos] = useState<File[]>([]);
  const draftPhotos = useMemo(() => ({ ...photos, ...Object.fromEntries(additionalPhotos.map((file, i) => [`additional_${i}`, file])) }), [photos, additionalPhotos]);
  usePhotoDraft('equipment', user?.id, draftPhotos, (saved) => {
    setPhotos(Object.fromEntries(Object.entries(saved).filter(([key]) => !key.startsWith('additional_'))));
    setAdditionalPhotos(Object.entries(saved).filter(([key]) => key.startsWith('additional_'))
      .sort(([a], [b]) => Number(a.slice(11)) - Number(b.slice(11))).map(([, file]) => file));
  });
  const additionalPhotosInputRef = useRef<HTMLInputElement | null>(null);
  const overviewRef = useRef<HTMLInputElement | null>(null);
  const damageRef = useRef<HTMLInputElement | null>(null);
  const attachmentsRef = useRef<HTMLInputElement | null>(null);
  const hydraulicRef = useRef<HTMLInputElement | null>(null);
  const photoRefs: Record<PhotoTypes, MutableRefObject<HTMLInputElement | null>> = {
    overview: overviewRef,
    damage: damageRef,
    attachments: attachmentsRef,
    hydraulic: hydraulicRef,
  };
  const submitterPrefilledRef = useRef(false);

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // Ref for atomic race condition prevention

  // Telemetry: track form completion time
  const formTimer = useRef(createFormTimer());
  
  // Track form_started on mount
  useEffect(() => {
    trackFormStarted({ form_type: 'equipment' });
    formTimer.current.reset();
  }, []);

  // Smart Defaults: Fetch suggestions
  const { suggestions, warnings, isLoading: suggestionsLoading } = useSmartDefaults('equipment');
  const [suggestionsVisible, setSuggestionsVisible] = useState(true);
  const [autoAppliedDefaults, setAutoAppliedDefaults] = useState(false);

  // Smart Defaults: Apply a single suggestion
  const handleApplySuggestion = useCallback((field: string, value: string | boolean) => {
    const keyMap: Record<string, keyof EquipmentFormState> = {
      submittedBy: 'submittedBy',
      equipmentType: 'equipmentType',
      equipmentNumber: 'equipmentNumber',
    };

    const formKey = keyMap[field];
    if (formKey) {
      setForm((prev) => ({ ...prev, [formKey]: String(value) }));
    }
  }, []);

  // Smart Defaults: Apply all suggestions
  const handleApplyAllSuggestions = useCallback(() => {
    if (!suggestions) return;
    Object.entries(suggestions).forEach(([field, suggestion]) => {
      handleApplySuggestion(field, suggestion.value);
    });
  }, [handleApplySuggestion, suggestions]);

  // Auto-select template based on equipment type
  useEffect(() => {
    if (!form.equipmentType) {
      // Clear template if no equipment type selected
      if (form.template) {
        setForm(prev => ({ ...prev, template: "" }));
      }
      return;
    }

    // Map equipment types to templates
    const templateMap: Record<string, EquipmentTemplate> = {
      "Geo-Boy": "geo_boy",
      "Jarraff": "sky_trim",
      "Skidsteer": "skid_steer",
    };

    const suggestedTemplate = templateMap[form.equipmentType];
    
    // Auto-select template if one exists and template is not already set
    if (suggestedTemplate && form.template !== suggestedTemplate) {
      setForm(prev => ({ ...prev, template: suggestedTemplate }));
    } else if (!suggestedTemplate && form.template) {
      // Clear template if equipment type doesn't have a matching template
      setForm(prev => ({ ...prev, template: "" }));
    }
  }, [form.equipmentType, form.template]);

  // Auto-apply smart defaults when form is empty (similar to JSA form)
  // Auto-apply high-confidence suggestions + all suggestions for equipment form
  useEffect(() => {
    if (autoAppliedDefaults || !suggestions || suggestionsLoading) return;
    
    const isFormEmpty = !form.submittedBy && !form.equipmentType && !form.equipmentNumber;
    if (!isFormEmpty) return;

    // Auto-apply all suggestions (equipment form has fewer fields, so we can be more aggressive)
    let appliedCount = 0;
    Object.entries(suggestions).forEach(([field, suggestion]) => {
      // Apply all suggestions regardless of confidence for equipment form
      // This improves workflow efficiency since equipment form has fewer fields
      handleApplySuggestion(field, suggestion.value);
      appliedCount++;
    });

    if (appliedCount > 0) {
      setAutoAppliedDefaults(true);
      logger.info('smart_defaults_auto_applied', {
        form_type: 'equipment',
        count: appliedCount,
        confidence: 'all',
      });
    }
  }, [suggestions, suggestionsLoading, form.submittedBy, form.equipmentType, form.equipmentNumber, autoAppliedDefaults, handleApplySuggestion]);

  const availableEquipmentNumbers = useMemo(
    () => (form.equipmentType ? EQUIPMENT_NUMBERS_BY_TYPE[form.equipmentType] ?? [] : []),
    [form.equipmentType]
  );

  // Equipment form validation (extracted hook — aligns with DVIR/JSA pattern)
  const {
    getFieldError,
    shouldShowError,
    validateAll,
    markSubmitAttempted,
    handleFieldBlur,
    additionalErrors,
    allErrors,
  } = useEquipmentFormValidation(form, photos);

  // Re-validate general checklist when it changes so errors clear after "All Pass" / item toggles.
  useEffect(() => {
    validateAll();
  }, [form.generalChecklist, validateAll]);

  // Draft lifecycle (persistence + auto-restore + recovery modal + autosave +
  // flush-on-unmount + beforeunload), extracted into a shared hook. Equipment
  // has no cross-page template handoff (its "template" is an in-form equipment-
  // type selector, i.e. form state), so the draft-recovery subsystem is always
  // enabled. The hook applies `normalizeFormStateFromDraft` on both silent
  // auto-restore and modal-restore (NOT on the empty-draft discard check) —
  // matching the prior inline behavior exactly.
  const {
    lastSaved,
    hasUnsavedChanges,
    saveDraft,
    clearDraft,
    markAsSaved,
    draftRecoveryModalProps,
  } = useFormDraftLifecycle<EquipmentFormState>({
    formType: 'equipment',
    userId: user?.id,
    createInitialState: createInitialEquipmentFormState,
    isEditMode: false,
    debounceMs: 300,
    form,
    setForm,
    currentStep,
    setCurrentStep,
    completedSteps,
    setCompletedSteps,
    draftRecoveryEnabled: true,
    enableAutoRestore: true,
    enableAutosave: true,
    applyFormFromDraft: normalizeFormStateFromDraft,
    hasUnsavedPhotos: () => Object.keys(photos).length > 0,
    blockWhen: () => showCelebration,
    restoredToastMessage: "Your previous equipment inspection progress has been restored.",
  });

  function handleChecklistChange(
    type: "general" | "specific",
    id: string,
    value: ChecklistValue
  ) {
    if (type === "general") {
      setForm(prev => ({
        ...prev,
        generalChecklist: { ...prev.generalChecklist, [id]: value }
      }));
    } else {
      setForm(prev => ({
        ...prev,
        specificChecklist: { ...prev.specificChecklist, [id]: value }
      }));
    }
  }

  // Quick action handlers for checklists
  const handleMarkAllGeneralPass = useCallback(() => {
    const allPass: Record<string, ChecklistValue> = {};
    GENERAL_ITEMS.forEach(item => {
      allPass[item.id] = "P";
    });
    setForm(prev => ({ ...prev, generalChecklist: allPass }));
  }, []);
  
  const handleMarkAllGeneralFail = useCallback(() => {
    // Confirm before marking all as fail to prevent accidental override
    const hasSelections = Object.keys(form.generalChecklist).length > 0;
    if (hasSelections && !window.confirm("Mark all general items as Fail? This will override your current selections.")) {
      return;
    }
    const allFail: Record<string, ChecklistValue> = {};
    GENERAL_ITEMS.forEach(item => {
      allFail[item.id] = "F";
    });
    setForm(prev => ({ ...prev, generalChecklist: allFail }));
  }, [form.generalChecklist]);
  
  const handleClearGeneralChecklist = useCallback(() => {
    setForm(prev => ({ ...prev, generalChecklist: {} }));
  }, []);
  
  const handleMarkAllSpecificPass = useCallback(() => {
    const items = getSpecificItems(form.template);
    const allPass: Record<string, ChecklistValue> = {};
    items.forEach(item => {
      allPass[item.id] = "P";
    });
    setForm(prev => ({ ...prev, specificChecklist: allPass }));
  }, [form.template]);
  
  const handleMarkAllSpecificFail = useCallback(() => {
    // Confirm before marking all as fail to prevent accidental override
    const hasSelections = Object.keys(form.specificChecklist).length > 0;
    if (hasSelections && !window.confirm("Mark all specific items as Fail? This will override your current selections.")) {
      return;
    }
    const items = getSpecificItems(form.template);
    const allFail: Record<string, ChecklistValue> = {};
    items.forEach(item => {
      allFail[item.id] = "F";
    });
    setForm(prev => ({ ...prev, specificChecklist: allFail }));
  }, [form.template, form.specificChecklist]);
  
  const handleClearSpecificChecklist = useCallback(() => {
    setForm(prev => ({ ...prev, specificChecklist: {} }));
  }, []);

  function handlePhotoChange(kind: PhotoTypes, file?: File) {
    if (file) {
      // Validate file type and size
      const validationError = formValidators.photoFile(file);
      if (validationError) {
        formToast.error("Invalid Photo", validationError);
        return;
      }
    }
    
    setPhotos((prev) => {
      const next = { ...prev };
      if (file) {
        next[kind] = file;
      } else {
        delete next[kind];
      }
      return next;
    });
  }

  const uploadPhoto = useCallback(
    async (file: File, kind: PhotoTypes | string) => {
      const compressed = await compressImage(file);
      const extension = compressed.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeEquipment = form.equipmentNumber.trim().replace(/\s+/g, "-").toLowerCase() || "equipment";
      const safeUserBucket = user?.id ?? "anonymous";
      const safeDate = form.inspectionDate || getTodayChicagoDate();
      const uniqueId =
        typeof globalThis.crypto?.randomUUID === "function"
          ? globalThis.crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const objectPath = `${safeUserBucket}/${safeDate}/${kind}-${safeEquipment}-${uniqueId}.${extension}`;

      const { error } = await supabase.storage
        .from(EQUIPMENT_PHOTO_BUCKET)
        .upload(objectPath, compressed, {
          cacheControl: "3600",
          upsert: false,
          contentType: compressed.type || "image/jpeg",
        });

      if (error) {
        throw error;
      }

      return objectPath;
    },
    [form.equipmentNumber, form.inspectionDate, user?.id]
  );

  const handleEquipmentTypeSelect = (value: EquipmentTypeOption | "") => {
    setForm(prev => ({
      ...prev,
      equipmentType: value,
      equipmentNumber: ""
    }));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    // Prevent multiple submissions - atomic check using ref to prevent race condition
    if (submittingRef.current || submitting) {
      return;
    }

    // Check authentication first
    if (!user?.id) {
      formToast.error("Authentication Required", "You must be signed in to submit an inspection.");
      trackFormSubmitError({ form_type: 'equipment', error_code: 'AUTH_ERROR' });
      return;
    }

    submittingRef.current = true; // Set ref immediately (atomic)
    setSubmitting(true);

    // Mark submit as attempted to show all errors
    markSubmitAttempted();

    // Validate all fields; use returned errors for scroll/toast (state may not have updated yet)
    const { isValid: isFormValid, errors: validationErrors } = validateAll();
    const hasAdditionalErrors = Object.keys(additionalErrors).length > 0;
    const freshErrors = { ...(validationErrors as Record<string, string>), ...additionalErrors };

    if (!isFormValid || hasAdditionalErrors) {
      Object.keys(freshErrors).forEach((field) => {
        if (freshErrors[field]) {
          trackFormSubmitError({ form_type: 'equipment', error_code: 'VALIDATION_FAILED', field_name: field });
        }
      });
      scrollToFirstError(freshErrors, { offset: 120 });
      const errorCount = Object.keys(freshErrors).filter((k) => freshErrors[k]).length;
      formToast.error(
        'Validation Error',
        `Please fix ${errorCount} ${errorCount === 1 ? 'issue' : 'issues'} before submitting.`,
      );
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    // All validation passed - proceed with submission
    const submitterName = form.submittedBy.trim();
    const trimmedNumber = form.equipmentNumber.trim();

    // Offline: compress photos, store blobs in IndexedDB, queue for sync
    if (!isOnline()) {
      try {
        await formToast.submitting("Saving offline...");

        const tempQueueId = `atts-q-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
        const photoEntries: Array<{
          fieldName: string;
          blob: Blob;
          fileName: string;
          contentType: string;
          compressed: boolean;
        }> = [];

        // Compress and collect all standard photos
        for (const key of PHOTO_KEYS_ORDER) {
          const file = photos[key];
          if (!file) continue;
          const compressed = await compressImage(file);
          photoEntries.push({
            fieldName: key,
            blob: compressed as Blob,
            fileName: file.name,
            contentType: compressed.type || 'image/jpeg',
            compressed: true,
          });
        }

        // Compress additional photos
        for (let i = 0; i < additionalPhotos.length; i++) {
          const file = additionalPhotos[i];
          const compressed = await compressImage(file);
          photoEntries.push({
            fieldName: `additional_${i}`,
            blob: compressed as Blob,
            fileName: file.name,
            contentType: compressed.type || 'image/jpeg',
            compressed: true,
          });
        }

        const photoIds = await storePhotosForQueue(tempQueueId, 'equipment', photoEntries);

        const offlinePayload: Record<string, unknown> = {
          __offlineQueueId: tempQueueId,
          user_id: user.id,
          submitted_by: submitterName,
          equipment_type: form.equipmentType,
          equipment_number: trimmedNumber,
          inspection_date: form.inspectionDate,
          template: form.template || null,
          notes: form.notes.trim() ? form.notes.trim() : null,
          general_checklist: form.generalChecklist,
          specific_checklist: form.specificChecklist,
          loto_required: showLOTO,
          loto_data: showLOTO && form.lotoData ? form.lotoData : null,
          // Photo paths are placeholders — replaced during sync
          overview_photo_path: photos.overview ? `offline://${tempQueueId}/overview` : null,
          damage_photo_path: photos.damage ? `offline://${tempQueueId}/damage` : null,
          attachments_photo_path: photos.attachments ? `offline://${tempQueueId}/attachments` : null,
          hydraulic_photo_path: photos.hydraulic ? `offline://${tempQueueId}/hydraulic` : null,
          additional_photo_paths: additionalPhotos.length > 0
            ? additionalPhotos.map((_, i) => `offline://${tempQueueId}/additional_${i}`)
            : null,
        };

        await addToQueue('equipment', offlinePayload, {
          userId: user.id,
          dateFor: form.inspectionDate,
          photoIds,
        });

        formToast.dismiss();
        formToast.success(
          "Inspection Saved Offline",
          "Your equipment inspection will sync automatically when you're back online."
        );

        // Clear draft and reset form
        clearDraft();
        setForm({
          ...createInitialEquipmentFormState(),
          submittedBy: defaultSubmitterName,
        });
        setPhotos({});
        setAdditionalPhotos([]);
        setCurrentStep(1);
        setCompletedSteps(new Set());
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      } catch {
        formToast.dismiss();
        formToast.error(
          "Offline Save Failed",
          "Could not save inspection offline. Please try again."
        );
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
      return;
    }

    await formToast.submitting("Submitting equipment inspection...");

    const uploadedPaths: string[] = [];
    const photoPathMap: Partial<Record<PhotoTypes, string>> = {};
    const additionalPaths: string[] = [];

    try {
      // Upload all photos with bounded concurrency; successes are recorded in
      // uploadedPaths even when a sibling fails so the catch can roll back.
      const photoJobs: Array<{ file: File; slot: string; key?: PhotoTypes; additionalIndex?: number }> = [];
      for (const key of PHOTO_KEYS_ORDER) {
        const file = photos[key];
        if (file) photoJobs.push({ file, slot: key, key });
      }
      additionalPhotos.forEach((file, i) => {
        photoJobs.push({ file, slot: `additional-${i}`, additionalIndex: i });
      });

      const orderedAdditional: string[] = new Array(additionalPhotos.length);
      await uploadBatch(
        photoJobs,
        async (job) => {
          const objectPath = await uploadPhoto(job.file, job.slot);
          if (job.key) photoPathMap[job.key] = objectPath;
          if (job.additionalIndex !== undefined) orderedAdditional[job.additionalIndex] = objectPath;
          return objectPath;
        },
        uploadedPaths,
      );
      additionalPaths.push(...orderedAdditional);

      const payload = {
        user_id: user.id,
        submitted_by: submitterName,
        equipment_type: form.equipmentType,
        equipment_number: trimmedNumber,
        inspection_date: form.inspectionDate,
        template: form.template || null,
        notes: form.notes.trim() ? form.notes.trim() : null,
        general_checklist: form.generalChecklist,
        specific_checklist: form.specificChecklist,
        loto_required: showLOTO,
        loto_data: showLOTO && form.lotoData ? form.lotoData : null,
        overview_photo_path: photoPathMap.overview ?? null,
        damage_photo_path: photoPathMap.damage ?? null,
        attachments_photo_path: photoPathMap.attachments ?? null,
        hydraulic_photo_path: photoPathMap.hydraulic ?? null,
        additional_photo_paths: additionalPaths.length > 0 ? additionalPaths : null,
      };

      const { error: insertError } = await supabase
        .from("daily_equipment_inspections")
        .insert(payload);

      if (insertError) {
        throw insertError;
      }

      // Telemetry: track successful submission with duration
      trackFormSubmitted({
        form_type: 'equipment',
        duration_seconds: formTimer.current.getDuration(),
      });

      // Dismiss loading toast before showing celebration
      formToast.dismiss();

      // Clear draft after successful submission
      clearDraft();
      markAsSaved();
      
      // Invalidate compliance cache so dashboard updates immediately
      invalidateCompliance();
      
      // Check compliance status and get remaining forms for nudge
      const { allComplete, remaining } = await checkAndCelebrate('equipment');
      setRemainingForms(remaining);
      
      // If all complete, the full celebration will show via celebrationProps
      // Otherwise show the individual form celebration with remaining forms nudge
      if (!allComplete) {
        setShowCelebration(true);
      }
      
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });

      // Reset form to initial state
      setForm({
        ...createInitialEquipmentFormState(),
        submittedBy: defaultSubmitterName,
      });
      setPhotos({});
      setAdditionalPhotos([]);
      setCurrentStep(1);
      setCompletedSteps(new Set());
    } catch (err: unknown) {
      logger.error("Failed to submit daily equipment inspection:", err);
      
      // Clean up uploaded photos on failure to prevent orphaned files
      if (uploadedPaths.length > 0) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(EQUIPMENT_PHOTO_BUCKET)
            .remove(uploadedPaths);
          
          if (cleanupError) {
            logger.error("Failed to cleanup orphaned photos:", cleanupError);
          } else {
            logger.info(`Cleaned up ${uploadedPaths.length} orphaned photo(s) after failed submission`);
          }
        } catch (cleanupErr) {
          // Don't throw - preserve original error, but log cleanup failure
          logger.error("Exception during photo cleanup:", cleanupErr);
        }
      }
      
      // Ensure form state is saved as draft on error to prevent data loss
      if (user?.id) {
        saveDraft(form, currentStep, completedSteps);
      }
      
      // Parse error using standardized utility
      const parsedError = parseFormError(err, 'equipment');
      
      formToast.error(
        getErrorToastTitle(parsedError.isTimeout, parsedError.code),
        parsedError.userMessage,
        {
          onRetry: () => handleSubmit({ preventDefault: () => {} } as FormEvent),
        }
      );
      
      // Telemetry: track server/network error
      trackFormSubmitError({
        form_type: 'equipment',
        error_code: parsedError.code,
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const specificItems = useMemo(() => getSpecificItems(form.template), [form.template]);

  const hasAnyFail = useMemo(() => {
    const generalHasF = Object.values(form.generalChecklist).some((v) => v === "F");
    const specificHasF = Object.values(form.specificChecklist).some((v) => v === "F");
    return generalHasF || specificHasF;
  }, [form.generalChecklist, form.specificChecklist]);

  const showLOTO = requiresEquipmentLockout(form);

  const generalCompleteCount = useMemo(
    () =>
      Object.values(form.generalChecklist).filter(
        (value) => value === "P" || value === "F" || value === "N/A"
      ).length,
    [form.generalChecklist]
  );

  const specificCompleteCount = useMemo(
    () =>
      specificItems.reduce((count, item) => {
        const value = form.specificChecklist[item.id];
        return count + (value === "P" || value === "F" || value === "N/A" ? 1 : 0);
      }, 0),
    [form.specificChecklist, specificItems]
  );

  const photoProgress = useMemo(() => {
    const captured = PHOTO_KEYS_ORDER.filter((key) => Boolean(photos[key])).length;
    const requiredCaptured = REQUIRED_PHOTO_KEYS.filter((key) => Boolean(photos[key])).length;
    return {
      total: PHOTO_KEYS_ORDER.length,
      captured,
      requiredCaptured,
    };
  }, [photos]);

  // Photo preview URLs - create object URLs for thumbnail display
  const photoPreviewUrls = useMemo(() => {
    const urls: Partial<Record<PhotoTypes, string>> = {};
    PHOTO_KEYS_ORDER.forEach((key) => {
      const file = photos[key];
      if (file) {
        urls[key] = URL.createObjectURL(file);
      }
    });
    return urls;
  }, [photos]);

  // Cleanup object URLs when photos change to prevent memory leaks
  useEffect(() => {
    return () => {
      Object.values(photoPreviewUrls).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [photoPreviewUrls]);

  const heroStats = useMemo(
    () => [
      {
        label: "General Items",
        value: `${generalCompleteCount}/${GENERAL_ITEMS.length}`,
        hint: `${calcPercentage(generalCompleteCount, GENERAL_ITEMS.length)}% logged`,
      },
      {
        label: "Specific Items",
        value: `${specificCompleteCount}/${specificItems.length || 0}`,
        hint:
          specificItems.length === 0
            ? "Select template"
            : `${calcPercentage(specificCompleteCount, specificItems.length)}% logged`,
      },
      {
        label: "Photos Captured",
        value: `${photoProgress.captured}/${photoProgress.total}`,
        hint: `${photoProgress.requiredCaptured}/${REQUIRED_PHOTO_KEYS.length} required`,
      },
    ],
    [
      generalCompleteCount,
      specificCompleteCount,
      specificItems.length,
      photoProgress.captured,
      photoProgress.total,
      photoProgress.requiredCaptured,
    ]
  );

  const requiredPhotosComplete = REQUIRED_PHOTO_KEYS.every((key) => Boolean(photos[key]));
  const generalPercent = calcPercentage(generalCompleteCount, GENERAL_ITEMS.length);
  const specificPercent = calcPercentage(specificCompleteCount, specificItems.length || 0);
  const photoPercent = calcPercentage(photoProgress.captured, photoProgress.total);
  const defaultSubmitterName = useMemo(() => {
    const meta = user?.user_metadata ?? {};
    const nameCandidates = [
      (meta.full_name as string | undefined)?.trim(),
      (meta.fullName as string | undefined)?.trim(),
      (meta.name as string | undefined)?.trim(),
      user?.email?.split("@")[0],
    ];
    return nameCandidates.find((value) => value && value.length > 0) || "";
  }, [user]);

  useEffect(() => {
    if (!submitterPrefilledRef.current && defaultSubmitterName && !form.submittedBy) {
      setForm(prev => ({ ...prev, submittedBy: defaultSubmitterName }));
      submitterPrefilledRef.current = true;
    }
  }, [defaultSubmitterName, form.submittedBy]);

  return (
    <DashboardLayout title="Daily Equipment Inspection" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6">
        {/* Offline indicator */}
        <OfflineFormIndicator offlineCapable={true} />
        <section className="relative overflow-hidden rounded-none border border-line-dark bg-surface-1 p-4 sm:p-5 text-bone">
          <FrameTicks />
          <div className="relative space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">
                    Safety First
                  </p>
                  {/* Auto-save indicator */}
                  {(lastSaved || hasUnsavedChanges) && (
                    <AutoSaveIndicator
                      status={hasUnsavedChanges ? "saving" : lastSaved ? "saved" : "idle"}
                      lastSaved={lastSaved ?? null}
                      hasUnsavedChanges={hasUnsavedChanges ?? false}
                      className="hidden sm:flex"
                    />
                  )}
                </div>
                <h1 className="type-novel text-[clamp(2rem,5vw,3.5rem)]">
                  Daily Equipment <span className="type-editorial-alt">Inspection</span>
                </h1>
                <p className="text-xs text-bone-2 hidden sm:block max-w-xl">
                  Capture condition, checklist outcomes, and photo evidence before each shift.
                </p>
              </div>
              <div className="hidden lg:block min-w-[180px] rounded-none border border-line-dark bg-void px-3 py-3 text-xs text-bone-2">
                <p className="text-[11px] uppercase text-bone-2 mb-2 font-mono font-medium tracking-[0.14em]">Tips</p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>Good lighting helps review</li>
                  <li>Capture today's attachments</li>
                </ul>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
              {heroStats.map((stat) => (
                <div
                  key={stat.label}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-none border border-line-dark bg-void px-3 py-3 text-bone sm:block"
                >
                  <p className="text-[11px] uppercase text-bone-2 break-words font-mono font-medium tracking-[0.14em]">
                    {stat.label}
                  </p>
                  <p className="row-span-2 font-mono tabular-nums text-2xl sm:mt-2 sm:text-3xl">{stat.value}</p>
                  <p className="text-xs text-bone-2 break-words">{stat.hint}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Smart Defaults Panel */}
        {suggestionsVisible && (suggestionsLoading || (suggestions && Object.keys(suggestions).length > 0)) && (
          <SmartDefaultsPanel
            formType="equipment"
            suggestions={suggestions}
            warnings={warnings}
            isLoading={suggestionsLoading}
            onApplyField={handleApplySuggestion}
            onApplyAll={handleApplyAllSuggestions}
            onDismiss={() => setSuggestionsVisible(false)}
          />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6 [color-scheme:light] [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.32)]">
          {/* Validation Summary */}
          {Object.keys(allErrors).filter(k => (allErrors as Record<string, string>)[k]).length > 0 && (
            <ValidationSummary
              errors={allErrors}
              formType="equipment"
              className="mb-4"
            />
          )}

          {/* Card: Equipment Info */}
          <section className="relative rounded-none border border-line-light bg-paper p-4 sm:p-5 space-y-4 text-ink">
            <FrameTicks />
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                  Step 1 · Equipment
                </p>
                <h2 className="type-novel text-xl sm:text-2xl text-ink">Equipment Info</h2>
              </div>
              <span className="rounded-none border border-line-light px-2 py-0.5 text-[11px] text-ink-2">
                Required
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="min-w-0">
                <label htmlFor="submittedBy" className="block text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">
                  Submitted By *
                </label>
                <input
                  id="submittedBy"
                  name="submittedBy"
                  data-testid="submitted-by-input"
                  value={form.submittedBy}
                  onChange={(e) => {
                    setForm(prev => ({ ...prev, submittedBy: e.target.value }));
                    handleFieldBlur('submittedBy' as EquipmentFormFieldKey);
                  }}
                  onBlur={() => handleFieldBlur('submittedBy' as EquipmentFormFieldKey)}
                  placeholder="Operator name"
                  className={cn(
                    "min-h-11 min-w-0 w-full rounded-none border bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2",
                    "focus:outline-none focus-visible:ring-2 transition-colors duration-150 motion-reduce:transition-none",
                    shouldShowError('submittedBy' as EquipmentFormFieldKey) && getFieldError('submittedBy' as EquipmentFormFieldKey)
                      ? "border-danger focus-visible:ring-ember"
                      : "border-line-light focus-visible:ring-ember"
                  )}
                  aria-invalid={shouldShowError('submittedBy' as EquipmentFormFieldKey) && !!getFieldError('submittedBy' as EquipmentFormFieldKey)}
                  aria-describedby={shouldShowError('submittedBy' as EquipmentFormFieldKey) && getFieldError('submittedBy' as EquipmentFormFieldKey) ? "submittedBy-error" : undefined}
                />
                {shouldShowError('submittedBy' as EquipmentFormFieldKey) && getFieldError('submittedBy' as EquipmentFormFieldKey) && (
                  <motion.p 
                    id="submittedBy-error"
                    role="alert"
                    initial={false}
                    animate={{ opacity: 1 }}
                    className="text-xs text-danger mt-1 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {getFieldError('submittedBy' as EquipmentFormFieldKey)}
                  </motion.p>
                )}
              </div>

              <div>
                <label htmlFor="equipmentType" className="block text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">
                  Type *
                </label>
                <div className="relative min-w-0">
                  <select
                    id="equipmentType"
                    name="equipmentType"
                    data-testid="equipment-type-select"
                    value={form.equipmentType}
                    onChange={(e) => {
                      handleEquipmentTypeSelect(e.target.value as EquipmentTypeOption | "");
                      handleFieldBlur('equipmentType' as EquipmentFormFieldKey);
                    }}
                    onBlur={() => handleFieldBlur('equipmentType' as EquipmentFormFieldKey)}
                    aria-label="Equipment type"
                    className={cn(
                      "min-h-11 min-w-0 w-full rounded-none border bg-paper px-3 py-3 text-base text-ink appearance-none pr-9",
                      "focus:outline-none focus-visible:ring-2 transition-colors duration-150 motion-reduce:transition-none",
                      shouldShowError('equipmentType' as EquipmentFormFieldKey) && getFieldError('equipmentType' as EquipmentFormFieldKey)
                        ? "border-danger focus-visible:ring-ember"
                        : "border-line-light focus-visible:ring-ember"
                    )}
                    aria-invalid={shouldShowError('equipmentType' as EquipmentFormFieldKey) && !!getFieldError('equipmentType' as EquipmentFormFieldKey)}
                    aria-describedby={shouldShowError('equipmentType' as EquipmentFormFieldKey) && getFieldError('equipmentType' as EquipmentFormFieldKey) ? "equipmentType-error" : undefined}
                  >
                    <option value="">Select type</option>
                    {EQUIPMENT_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </div>
                {shouldShowError('equipmentType' as EquipmentFormFieldKey) && getFieldError('equipmentType' as EquipmentFormFieldKey) && (
                  <motion.p 
                    id="equipmentType-error"
                    role="alert"
                    className="error-message text-xs text-danger mt-1 flex items-center gap-1"
                    initial={false}
                    animate={{ opacity: 1 }}
                  >
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    {getFieldError('equipmentType' as EquipmentFormFieldKey)}
                  </motion.p>
                )}
              </div>

              <div>
                <label htmlFor="equipmentNumber" className="block text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">
                  Number *
                </label>
                <div className="relative min-w-0">
                  <select
                    id="equipmentNumber"
                    name="equipmentNumber"
                    data-testid="equipment-number-select"
                    value={form.equipmentNumber}
                    onChange={(e) => {
                      setForm(prev => ({ ...prev, equipmentNumber: e.target.value }));
                      handleFieldBlur('equipmentNumber' as EquipmentFormFieldKey);
                    }}
                    onBlur={() => handleFieldBlur('equipmentNumber' as EquipmentFormFieldKey)}
                    disabled={!form.equipmentType}
                    aria-label="Equipment number"
                    className={cn(
                      "min-h-11 min-w-0 w-full rounded-none border bg-paper px-3 py-3 text-base text-ink appearance-none pr-9",
                      "focus:outline-none focus-visible:ring-2 transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed",
                      shouldShowError('equipmentNumber' as EquipmentFormFieldKey) && getFieldError('equipmentNumber' as EquipmentFormFieldKey)
                        ? "border-danger focus-visible:ring-ember"
                        : "border-line-light focus-visible:ring-ember"
                    )}
                    aria-invalid={shouldShowError('equipmentNumber' as EquipmentFormFieldKey) && !!getFieldError('equipmentNumber' as EquipmentFormFieldKey)}
                    aria-describedby={shouldShowError('equipmentNumber' as EquipmentFormFieldKey) && getFieldError('equipmentNumber' as EquipmentFormFieldKey) ? "equipmentNumber-error" : undefined}
                  >
                    <option value="">{form.equipmentType ? "Select #" : "Type first"}</option>
                    {availableEquipmentNumbers.map((number) => (
                      <option key={number} value={number}>{number}</option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </div>
                {shouldShowError('equipmentNumber' as EquipmentFormFieldKey) && getFieldError('equipmentNumber' as EquipmentFormFieldKey) && (
                  <motion.p 
                    id="equipmentNumber-error"
                    role="alert"
                    initial={false}
                    animate={{ opacity: 1 }}
                    className="text-xs text-danger mt-1 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {getFieldError('equipmentNumber' as EquipmentFormFieldKey)}
                  </motion.p>
                )}
              </div>

              <div className="relative min-w-0 [&_.relative.group>[aria-hidden]]:hidden [&_input]:!pl-3 [&_input]:!pr-9 [&_input::-webkit-calendar-picker-indicator]:opacity-0">
                <DateField
                  label="Date"
                  value={form.inspectionDate}
                  onValueChange={(val) => setForm(prev => ({ ...prev, inspectionDate: val }))}
                  helperText="Today"
                  containerClassName="min-w-0 text-ink [&_svg]:text-ink-2 [&_p]:text-ink-2"
                  labelClassName="type-instrument text-ink-2 mb-2"
                  className="min-h-11 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus-visible:ring-ember focus-visible:border-ember"
                />
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-ink-2" />
              </div>

              <div>
                <label htmlFor="template" className="block text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">
                  Specific Checklist Template
                  {form.equipmentType && (
                    <span className="ml-2 text-[11px] normal-case text-ink-2">
                      {form.template ? "(Auto-selected)" : "(Not available for this type)"}
                    </span>
                  )}
                </label>
                <div className="relative min-w-0">
                  <select
                    id="template"
                    value={form.template}
                    onChange={(e) => setForm(prev => ({ ...prev, template: e.target.value as EquipmentTemplate }))}
                    aria-label="Equipment template for specific checklist items"
                    aria-describedby="template-help"
                    disabled={!form.equipmentType}
                    className={cn(
                      "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember appearance-none pr-9",
                      !form.equipmentType && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <option value="">
                      {form.equipmentType ? "None (use general checklist only)" : "Select equipment type first"}
                    </option>
                    <option value="sky_trim">Sky Trim / Jarraff</option>
                    <option value="geo_boy">Geo Boy</option>
                    <option value="skid_steer">Skid Steer</option>
                    <option value="chipper">Chipper</option>
                    <option value="chainsaw">Chainsaw</option>
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </div>
                <p id="template-help" className="text-[11px] text-ink-2 mt-1">
                  {form.equipmentType 
                    ? "Template auto-selected based on equipment type. Loads equipment-specific checklist items (Section B)."
                    : "Select an equipment type above to enable template selection."
                  }
                </p>
              </div>
            </div>
          </section>

          {/* Card: General Checklist */}
          <section className={cn(
            "relative rounded-none border bg-paper p-4 sm:p-5 space-y-3 text-ink",
            shouldShowError('generalChecklist' as EquipmentFormFieldKey) && getFieldError('generalChecklist' as EquipmentFormFieldKey)
              ? "border-danger"
              : "border-line-light"
          )}>
            <FrameTicks />
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                  Step 2 · General
                </p>
                <h2 className="type-novel text-xl sm:text-2xl text-ink">General Checklist</h2>
              </div>
              <div className="text-right text-[11px] text-ink-2">
                <p>{generalCompleteCount}/{GENERAL_ITEMS.length}</p>
                <p>{generalPercent}%</p>
              </div>
            </div>
            {shouldShowError('generalChecklist' as EquipmentFormFieldKey) && getFieldError('generalChecklist' as EquipmentFormFieldKey) && (
              <motion.div 
                id="generalChecklist-error"
                role="alert"
                initial={false}
                animate={{ opacity: 1 }}
                className="rounded-none border border-danger bg-danger/10 p-3"
              >
                <p className="text-xs text-danger flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {getFieldError('generalChecklist' as EquipmentFormFieldKey)}
                </p>
              </motion.div>
            )}
            <div className="h-1 rounded-none bg-paper-2 overflow-hidden">
              <div
                className="h-full rounded-none bg-ink transition-colors duration-150 motion-reduce:transition-none"
                style={{ width: `${generalPercent}%` }}
              />
            </div>
            
            {/* Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAllGeneralPass}
                className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                All Pass
              </button>
              <button
                type="button"
                onClick={handleMarkAllGeneralFail}
                className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                <XCircle className="w-3.5 h-3.5" />
                All Fail
              </button>
              <button
                type="button"
                onClick={handleClearGeneralChecklist}
                disabled={generalCompleteCount === 0}
                className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink-2 text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:focus-visible:ring-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
              {GENERAL_ITEMS.map((item) => {
                const value = form.generalChecklist[item.id] || "";
                return (
                  <div
                    key={item.id}
                    className="flex min-w-0 flex-col items-start justify-between gap-3 rounded-none border border-line-light bg-paper-2 p-3 xl:flex-row xl:items-center"
                  >
                    <span className="text-sm text-ink break-words">{item.label}</span>
                    <div className="grid w-full grid-cols-3 gap-2 xl:w-auto xl:shrink-0">
                      <button
                        type="button"
                        onClick={() => handleChecklistChange("general", item.id, "P")}
                        aria-label={`Mark ${item.label} as Pass${value === "P" ? " - currently selected" : ""}`}
                        className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                          value === "P"
                            ? "border-ember bg-ember/10 text-ember"
                            : "border-line-light bg-paper-2 text-ink-2"
                        }`}
                      >
                        Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChecklistChange("general", item.id, "F")}
                        aria-label={`Mark ${item.label} as Fail${value === "F" ? " - currently selected" : ""}`}
                        className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                          value === "F"
                            ? "border-ember bg-ember/10 text-ember"
                            : "border-line-light bg-paper-2 text-ink-2"
                        }`}
                      >
                        Fail
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChecklistChange("general", item.id, "N/A")}
                        aria-label={`Mark ${item.label} as Not Applicable${value === "N/A" ? " - currently selected" : ""}`}
                        className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                          value === "N/A"
                            ? "border-ember bg-ember/10 text-ember"
                            : "border-line-light bg-paper-2 text-ink-2"
                        }`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Card: Specific Equipment Checklist */}
          <section className={cn(
            "relative rounded-none border bg-paper p-4 sm:p-5 space-y-3 text-ink",
            shouldShowError('specificChecklist' as EquipmentFormFieldKey) && allErrors.specificChecklist
              ? "border-danger"
              : "border-line-light"
          )}>
            <FrameTicks />
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                  Step 3 · Specific
                </p>
                <h2 className="type-novel text-xl sm:text-2xl text-ink">Equipment Specific</h2>
              </div>
              <div className="text-right text-[11px] text-ink-2">
                <p>{specificCompleteCount}/{specificItems.length || 0}</p>
                <p>{specificItems.length === 0 ? "No template" : `${specificPercent}%`}</p>
              </div>
            </div>
            {shouldShowError('specificChecklist' as EquipmentFormFieldKey) && allErrors.specificChecklist && (
              <motion.div 
                id="specificChecklist-error"
                role="alert"
                initial={false}
                animate={{ opacity: 1 }}
                className="rounded-none border border-danger bg-danger/10 p-3 mb-2"
              >
                <p className="text-xs text-danger flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {allErrors.specificChecklist}
                </p>
              </motion.div>
            )}
            <div className="h-1 rounded-none bg-paper-2 overflow-hidden">
              <div
                className="h-full rounded-none bg-ink transition-colors duration-150 motion-reduce:transition-none"
                style={{ width: `${specificItems.length === 0 ? 0 : specificPercent}%` }}
              />
            </div>

            {specificItems.length === 0 ? (
              <div className="rounded-none border border-dashed border-line-light bg-paper-2 px-3 py-4 text-xs text-ink-2 text-center">
                {form.template ? (
                  <p className="text-xs text-ink-2">
                    {specificItems.length} specific items loaded for {form.template === 'sky_trim' ? 'Sky Trim/Jarraff' : form.template === 'geo_boy' ? 'Geo Boy' : form.template === 'skid_steer' ? 'Skid Steer' : form.template === 'chipper' ? 'Chipper' : form.template === 'chainsaw' ? 'Chainsaw' : form.template} template
                  </p>
                ) : (
                  <p className="text-xs text-ink-2">
                    Select a template above to load equipment-specific checklist items
                  </p>
                )}
              </div>
            ) : (
              <>
                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMarkAllSpecificPass}
                    className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    All Pass
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkAllSpecificFail}
                    className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    All Fail
                  </button>
                  <button
                    type="button"
                    onClick={handleClearSpecificChecklist}
                    disabled={specificCompleteCount === 0}
                    className="tap-44 relative min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-line-light bg-paper-2 text-ink-2 text-[11px] font-medium hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:focus-visible:ring-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
                {specificItems.map((item) => {
                  const value = form.specificChecklist[item.id] || "";
                  return (
                    <div
                      key={item.id}
                      className="flex min-w-0 flex-col items-start justify-between gap-3 rounded-none border border-line-light bg-paper-2 p-3 xl:flex-row xl:items-center"
                    >
                      <span className="text-sm text-ink break-words">{item.label}</span>
                      <div className="grid w-full grid-cols-3 gap-2 xl:w-auto xl:shrink-0">
                        <button
                          type="button"
                          onClick={() => handleChecklistChange("specific", item.id, "P")}
                          aria-label={`Mark ${item.label} as Pass${value === "P" ? " - currently selected" : ""}`}
                          className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                            value === "P"
                              ? "border-ember bg-ember/10 text-ember"
                              : "border-line-light bg-paper-2 text-ink-2"
                          }`}
                        >
                          Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChecklistChange("specific", item.id, "F")}
                          aria-label={`Mark ${item.label} as Fail${value === "F" ? " - currently selected" : ""}`}
                          className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                            value === "F"
                              ? "border-ember bg-ember/10 text-ember"
                              : "border-line-light bg-paper-2 text-ink-2"
                          }`}
                        >
                          Fail
                        </button>
                        <button
                          type="button"
                          onClick={() => handleChecklistChange("specific", item.id, "N/A")}
                          aria-label={`Mark ${item.label} as Not Applicable${value === "N/A" ? " - currently selected" : ""}`}
                          className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-none border text-[11px] font-semibold transition-colors duration-150 motion-reduce:transition-none touch-manipulation hover:border-ember focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper ${
                            value === "N/A"
                              ? "border-ember bg-ember/10 text-ember"
                              : "border-line-light bg-paper-2 text-ink-2"
                          }`}
                        >
                          N/A
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            )}
          </section>

          {showLOTO && (
            <div data-field-id="lotoData">
            <LOTOSection
              value={form.lotoData ?? null}
              onChange={(data) => setForm((prev) => ({ ...prev, lotoData: data }))}
            />
            {allErrors.lotoData && <p role="alert" className="mt-2 text-sm text-danger">{allErrors.lotoData}</p>}
            </div>
          )}

          {/* Card: Photos (Camera Capture) */}
          <section className="relative rounded-none border border-line-light bg-paper p-4 sm:p-5 space-y-3 text-ink">
            <FrameTicks />
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                  Step 4 · Photos
                </p>
                <h2 className="type-novel text-xl sm:text-2xl text-ink">Photo Evidence</h2>
              </div>
              <div className="text-right text-[11px] text-ink-2">
                <p>{photoProgress.captured}/{photoProgress.total}</p>
                <p>{photoProgress.requiredCaptured}/{REQUIRED_PHOTO_KEYS.length} req</p>
              </div>
            </div>
            <div className="h-1 rounded-none bg-paper-2 overflow-hidden">
              <div
                className="h-full rounded-none bg-ink transition-colors duration-150 motion-reduce:transition-none"
                style={{ width: `${photoPercent}%` }}
              />
            </div>

            {PHOTO_DEFINITIONS.map((photo) => (
              <input
                key={`${photo.key}-input`}
                ref={(node) => {
                  photoRefs[photo.key].current = node;
                }}
                type="file"
                name={`${photo.key}-photo`}
                accept="image/*"
                capture="environment"
                aria-label={`Upload ${photo.label} photo`}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  handlePhotoChange(photo.key, file);
                }}
              />
            ))}

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              {PHOTO_DEFINITIONS.map((photo) => {
                const captured = Boolean(photos[photo.key]);
                const previewUrl = photoPreviewUrls[photo.key];
                const isRequired = photo.required;
                const hasError = isRequired && photo.key === 'hydraulic' && (allErrors as Record<string, string>).hydraulicPhoto;
                
                return (
                  <div
                    key={photo.key}
                    {...(photo.key === 'hydraulic' && { 'data-field-id': 'hydraulicPhoto' })}
                    className={cn(
                      "relative rounded-none border bg-paper-2 overflow-hidden transition-colors duration-150 motion-reduce:transition-none",
                      hasError
                        ? "border-danger ring-2 ring-danger/30"
                        : "border-line-light hover:border-line-light"
                    )}
                  >
                    {captured && previewUrl ? (
                      // Photo captured - show thumbnail with retake option
                      <div className="relative group">
                        <img
                          src={previewUrl}
                          alt={`${photo.label} preview`}
                          className="aspect-[4/3] w-full object-cover"
                        />

                        {/* Success indicator badge */}
                        <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded-none border border-bone/25 bg-void text-bone">
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                          <span className="text-[11px] text-bone uppercase font-mono font-medium tracking-[0.14em]">Done</span>
                        </div>
                        
                        {/* Photo label at bottom */}
                        <div className="border-t border-bone/25 bg-void p-2.5 [&_p]:text-bone [&_span]:text-bone">
                          <p className="text-xs font-semibold text-bone break-words">
                            {photo.label}
                            {photo.required && <span className="text-bone ml-1">✓</span>}
                          </p>
                        </div>
                        
                        {/* Retake remains visible on touch screens and keyboards. */}
                        <button
                          type="button"
                          onClick={() => photoRefs[photo.key].current?.click()}
                          className="flex min-h-11 w-full items-center justify-center border-t border-line-light bg-paper-2 text-ink hover:bg-paper-3 focus-visible:outline-ember transition-colors duration-150 motion-reduce:transition-none"
                          aria-label={`Retake ${photo.label} photo`}
                        >
                          <span className="flex items-center gap-2 px-3 py-2 text-ink">
                            <RefreshCw className="w-4 h-4" />
                            <span className="text-sm font-semibold">Retake</span>
                          </span>
                        </button>
                      </div>
                    ) : (
                      // No photo - show capture button
                      <button
                        type="button"
                        onClick={() => photoRefs[photo.key].current?.click()}
                        aria-label={`Capture ${photo.label} photo${photo.required ? " (required)" : ""}`}
                        className="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 p-3 text-center transition-colors duration-150 motion-reduce:transition-none hover:bg-paper touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                      >
                        <span className="inline-flex items-center justify-center rounded-none border border-line-light bg-paper-2 p-3 text-ink-2">
                          <Camera className="w-5 h-5" />
                        </span>
                        <span className="flex flex-col gap-0.5">
                          <span className="text-xs font-semibold text-ink">
                            {photo.label}
                            {photo.required && <span className="text-danger ml-1">*</span>}
                          </span>
                          <span className="text-[11px] font-medium text-ink-2">
                            {photo.required ? "Tap to capture (required)" : "Tap to capture"}
                          </span>
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Card: Notes & Submit Combined */}
          <section className="relative rounded-none border border-line-light bg-paper p-4 sm:p-5 space-y-3 text-ink">
            <FrameTicks />
            <div>
              <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                {hasAnyFail ? 'Required for failed items' : 'Optional'}
              </p>
              <h2 className="type-novel text-xl sm:text-2xl text-ink">Notes</h2>
            </div>
            <textarea
              id="equipment-notes"
              name="notes"
              aria-label="Defect notes"
              data-field-id="notes"
              aria-required={hasAnyFail}
              aria-invalid={Boolean(allErrors.notes)}
              aria-describedby={allErrors.notes ? 'equipment-notes-error' : undefined}
              value={form.notes}
              onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
              rows={2}
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              placeholder="Describe deficiencies, damage, or follow-ups..."
            />
            {allErrors.notes && <p id="equipment-notes-error" role="alert" className="text-sm text-danger">{allErrors.notes}</p>}
            
            {/* Phase 2: Optional additional photos (batch upload) */}
            <div className="space-y-2">
              <label className="type-instrument text-ink-2">Additional photos (optional)</label>
              <input
                ref={additionalPhotosInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                aria-label="Add extra photos"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  const valid = files.filter(file => {
                    const error = formValidators.photoFile(file);
                    if (error) formToast.error('Invalid Photo', error);
                    return !error;
                  });
                  setAdditionalPhotos(prev => [...prev, ...valid]);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => additionalPhotosInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-none border border-line-light bg-paper-2 px-3 py-2 text-xs text-ink hover:bg-paper-3"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Add photos
                </button>
                {additionalPhotos.length > 0 && (
                  <span className="text-xs text-ink-2">
                    {additionalPhotos.length} extra photo{additionalPhotos.length !== 1 ? "s" : ""}
                  </span>
                )}
                {additionalPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAdditionalPhotos([])}
                    className="min-h-11 min-w-11 border border-line-light px-3 text-xs text-danger hover:bg-paper-3 focus-visible:outline-ember"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-[11px] text-ink-2 pt-1">
              <div className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${requiredPhotosComplete ? "bg-verdant-500" : "bg-danger"}`} />
                <span>{requiredPhotosComplete ? "Photos complete" : "Hydraulic photo needed"}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                <span>{generalCompleteCount + specificCompleteCount > 0 ? "Progress saved" : "Complete checklist"}</span>
              </div>
            </div>
            
            <ValidatedSubmitButton
              type="submit"
              dataTestId="submit-button"
              disabled={submitting}
              loading={submitting}
              errorCount={Object.keys(allErrors).filter(k => (allErrors as Record<string, string>)[k]).length}
              label={submitting ? "Submitting..." : "Submit Inspection"}
              className="cta-ember cta-shape-leaf min-h-12 w-full !rounded-[16px_4px_16px_4px] border !border-ember !bg-ember !bg-none !text-void !shadow-none disabled:border-dashed motion-reduce:!transform-none motion-reduce:transition-none"
            />
          </section>
        </form>
      </div>
      
      {/* Draft Recovery Modal */}
      <DraftRecoveryModal {...draftRecoveryModalProps} onDiscard={() => {
        draftRecoveryModalProps.onDiscard();
        setPhotos({});
        setAdditionalPhotos([]);
      }} />
      
      {/* Success Celebration with Remaining Forms Nudge */}
      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="equipment"
        onContinue={() => setShowCelebration(false)}
        stats={{
          checklistItemsCount: Object.keys(form.generalChecklist).length + 
            Object.keys(form.specificChecklist).length,
        }}
        remainingForms={remainingForms}
        userName={fullName || undefined}
      />
      
      {/* Full Compliance Celebration (when all 3 forms complete) */}
      <FullCelebration {...celebrationProps} />
    </DashboardLayout>
  );
}
