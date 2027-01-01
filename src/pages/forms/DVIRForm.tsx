import {
  useRef,
  useState,
  useEffect,
  FormEvent,
  useCallback,
  useMemo,
} from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { OfflineFormIndicator } from "../../components/OfflineFormIndicator";
import { AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { getAuthUserFast } from "../../lib/authUser";
import { logger, redactUserId } from "../../lib/logger"; 
import { cn } from "../../lib/utils";
import { useSmartDefaults } from "../../hooks/useSmartDefaults";
import { SmartDefaultsPanel } from "../../components/forms/SmartDefaultsPanel";
import { VoiceInputButton } from "../../components/forms/VoiceInputButton";
import { formToast } from "../../lib/formToast";
import { validators as formValidators } from "../../lib/formValidation";
import { useFormDraftLifecycle } from "../../hooks/useFormDraftLifecycle";
import { usePhotoDraft } from "../../hooks/usePhotoDraft";
import { DraftRecoveryModal } from "../../components/forms/DraftRecoveryModal";
import { FormSuccessCelebration } from "../../components/forms/FormSuccessCelebration";
import { useAuth } from "../../contexts/AuthContext";
import { useComplianceToast, type RemainingForm } from "../../hooks/useComplianceToast";
import { useInvalidateCompliance } from "../../hooks/queries/useComplianceQuery";
import {
  trackFormStarted,
  trackFormSubmitError,
  createFormTimer,
} from "../../lib/telemetry";
import { parseFormError, getErrorToastTitle } from "../../lib/errorHandling";
import { ValidationSummary } from "../../components/forms/ValidationSummary";
import { ValidatedSubmitButton } from "../../components/forms/ValidatedSubmitButton";
import { scrollToFirstError } from "../../lib/scrollToError";
import { useDVIRFormValidation, useDVIRPhotoUpload, useDVIRSubmission } from "../../hooks/dvir";

// Import types and components from the dvir module
import {
  type ExtraPhotos,
  type ChecklistValue,
  type DVIRFormState,
  createInitialDVIRFormState,
  TRUCK_NUMBERS,
  VEHICLE_TRAILER_ITEMS,
  AERIAL_LIFT_ITEMS,
  SectionCard,
  ChecklistQuickActions,
  FormProgress,
  UploadTile,
  SectionA,
  type ProgressStep,
} from "./dvir";

// Re-export DVIRFormState for external consumers
export type { DVIRFormState } from "./dvir";

/* DVIR Form - Helper components extracted to ./dvir/ module */

/* Removed 600+ lines of inline component definitions:
 * - SectionCard
 * - MileageInput
 * - ChecklistQuickActions
 * - FormProgress
 * - UploadTile
 * These are now imported from "./dvir"
 * Signatures use typed inputs (no SignaturePad).
 */


export default function DVIRForm() {
  const { user, fullName } = useAuth();
  const [searchParams] = useSearchParams();
  const inspectionType = searchParams.get("inspection_type") === "post_trip" ? "post_trip" : "pre_trip";
  const isPostTrip = inspectionType === "post_trip";
  
  // Consolidated form state for persistence
  const [form, setForm] = useState<DVIRFormState>(() => createInitialDVIRFormState());
  
  // Track current wizard step for persistence
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  
  // Draft recovery and celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const [remainingForms, setRemainingForms] = useState<RemainingForm[]>([]);
  // Camera-related state (Files can't be persisted to localStorage)
  const [oilDipstickPhoto, setOilDipstickPhoto] = useState<File | null>(null);
  const [extraPhotos, setExtraPhotos] = useState<ExtraPhotos>({});
  
  // Compliance toast for nudging and full celebration
  const { 
    checkAndCelebrate, 
    FullCelebration, 
    celebrationProps 
  } = useComplianceToast();
  
  // Invalidate compliance cache to update dashboard immediately after submission
  const invalidateCompliance = useInvalidateCompliance();
  
  // Previous mileage for validation (not persisted - fetched from DB)
  const [previousMileage, setPreviousMileage] = useState<number | null>(null);
  
  // Single source of truth for "a template is incoming", resolved synchronously
  // on the FIRST render — before any mount effect runs — by reading
  // sessionStorage exactly once into a ref. Both the template effect and the
  // draft-recovery hook read this, so template-vs-draft precedence never depends
  // on effect declaration order or removeItem() timing. Clicking "Use as
  // Template" is a deliberate user action and must win over an auto-saved draft
  // (the L133 contract: template "takes precedence over draft").
  const incomingTemplateRef = useRef<boolean | null>(null);
  if (incomingTemplateRef.current === null) {
    incomingTemplateRef.current =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem("dvir-template") !== null;
  }
  const hasIncomingTemplate = incomingTemplateRef.current;
  const draftPhotos = useMemo(() => ({ ...extraPhotos, ...(oilDipstickPhoto ? { oilDipstick: oilDipstickPhoto } : {}) }), [extraPhotos, oilDipstickPhoto]);
  usePhotoDraft('dvir', user?.id, draftPhotos, (saved) => {
    const { oilDipstick, ...extra } = saved;
    setOilDipstickPhoto(oilDipstick ?? null);
    setExtraPhotos(extra);
  }, !hasIncomingTemplate);

  // Draft lifecycle (persistence + auto-restore + recovery modal + autosave +
  // flush-on-unmount + beforeunload), extracted into a shared hook. The page
  // still owns the template effect; the hook stands down for the entire
  // draft-recovery subsystem (auto-restore, modal, AND empty-draft discard)
  // whenever a template is incoming via `draftRecoveryEnabled`.
  const {
    hasDraft,
    lastSaved,
    hasUnsavedChanges,
    saveDraft,
    clearDraft,
    markAsSaved,
    draftRecoveryModalProps,
  } = useFormDraftLifecycle<DVIRFormState>({
    formType: 'dvir',
    userId: user?.id,
    createInitialState: createInitialDVIRFormState,
    isEditMode: false,
    debounceMs: 300,
    form,
    setForm,
    currentStep,
    setCurrentStep,
    completedSteps,
    setCompletedSteps,
    draftRecoveryEnabled: !hasIncomingTemplate,
    enableAutoRestore: true,
    enableAutosave: true,
    hasUnsavedPhotos: () =>
      Boolean(oilDipstickPhoto) || Object.keys(extraPhotos).length > 0,
    blockWhen: () => showCelebration,
    restoredToastMessage: "Your previous DVIR progress has been restored.",
  });

  // Check for template data from history (takes precedence over draft)
  useEffect(() => {
    if (!hasIncomingTemplate) return;
    const templateDataStr = sessionStorage.getItem('dvir-template');
    if (templateDataStr) {
      try {
        const templateData = JSON.parse(templateDataStr) as Partial<DVIRFormState>;
        // Merge template data with initial state (template overrides defaults)
        setForm({
          ...createInitialDVIRFormState(),
          ...templateData,
          // Ensure signatures are always empty for new forms
          finalDriverSignature: "",
          generalForemanSignature: "",
          mechanicSignature: "",
          driverApprovalSignature: "",
        });
        // Clear template data after use
        sessionStorage.removeItem('dvir-template');
        // The user explicitly chose to start from this template, so any draft
        // auto-saved on a prior visit is now orphaned. Clear it so it can't
        // re-surface (auto-restore / recovery modal) on the next visit.
        clearDraft();
        formToast.success("Template Loaded", "Previous DVIR data has been loaded. Please review and update as needed.");
      } catch (err) {
        logger.error("Failed to parse template data:", err);
        sessionStorage.removeItem('dvir-template');
        // Surface why the form is blank. Leave the draft intact (no clearDraft):
        // a corrupt template must not cost the user their autosaved work.
        formToast.error("Template couldn't be loaded", "The saved template was invalid. Starting with a blank form.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Run once on mount; hasIncomingTemplate/clearDraft are stable.
  }, []);

  // 🔽 Fetch previous mileage when truck is selected
  // Use AbortController to prevent race conditions when truck number changes rapidly
  useEffect(() => {
    const abortController = new AbortController();
    
    const fetchPreviousMileage = async () => {
      if (!form.truckNumber) {
        setPreviousMileage(null);
        return;
      }
      
      // Store current truck number to verify we're still fetching for the same truck
      const currentTruckNumber = form.truckNumber;
      
      try {
        const today = new Date().toISOString().split('T')[0];
        const { data, error } = await supabase
          .from("dvir_reports")
          .select("mileage, created_at")
          .eq("truck_number", currentTruckNumber)
          .lt("created_at", `${today}T00:00:00.000Z`) // Exclude same-day reports
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        
        // Check if request was aborted (truck number changed)
        if (abortController.signal.aborted) {
          return;
        }
        
        if (error) {
          // Check if request was aborted before logging
          if (abortController.signal.aborted) {
            return;
          }
          
          // Categorize error types for better logging
          const errorType = error.code === 'PGRST116' ? 'NOT_FOUND' : 
                           error.code === 'PGRST301' ? 'RLS_VIOLATION' :
                           error.message?.toLowerCase().includes('network') ? 'NETWORK_ERROR' :
                           'UNKNOWN';
          
          logger.warn("Could not fetch previous mileage:", {
            error,
            errorType,
            truckNumber: currentTruckNumber,
            code: error.code,
          });
          
          // Reset previousMileage on error to prevent stale data
          if (form.truckNumber === currentTruckNumber) {
            setPreviousMileage(null);
          }
          return;
        }
        
        // Double-check truck number hasn't changed before setting state
        if (abortController.signal.aborted || form.truckNumber !== currentTruckNumber) {
          return;
        }
        
        if (data?.mileage) {
          const mileageValue = typeof data.mileage === 'number' ? data.mileage : parseInt(String(data.mileage), 10);
          if (isNaN(mileageValue)) {
            logger.warn("Invalid mileage value in database:", data.mileage);
            setPreviousMileage(null);
          } else {
            setPreviousMileage(mileageValue);
          }
        } else {
          setPreviousMileage(null);
        }
      } catch (err) {
        // Ignore abort errors
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        
        // Only handle if not aborted
        if (!abortController.signal.aborted) {
          // Categorize error
          const isNetworkError = err instanceof Error && (
            err.message?.toLowerCase().includes('network') ||
            err.message?.toLowerCase().includes('timeout') ||
            err.message?.toLowerCase().includes('fetch')
          );
          
          logger.error("Error fetching previous mileage:", {
            error: err,
            errorType: isNetworkError ? 'NETWORK_ERROR' : 'UNKNOWN',
            truckNumber: currentTruckNumber,
          });
          
          // Reset previousMileage on error to prevent stale data
          if (form.truckNumber === currentTruckNumber) {
            setPreviousMileage(null);
          }
        }
      }
    };
    
    fetchPreviousMileage();
    
    // Cleanup: abort request if truck number changes or component unmounts
    return () => {
      abortController.abort();
    };
  }, [form.truckNumber]);

  // 🔽 Auto-populate driver info from app_users (only if form is empty)
  useEffect(() => {
    const loadDriverInfo = async () => {
      // Skip if driver info already populated (e.g., from draft restore)
      if (form.driversName) return;
      
      try {
        const authUser = await getAuthUserFast();
        if (!authUser) {
          logger.warn("No authenticated user found for DVIR form.");
          return;
        }

        const { data, error } = await supabase
          .from("app_users")
          .select(
            "full_name, drivers_license_number, drivers_license_class, drivers_license_expiration"
          )
          .eq("user_id", authUser.id)
          .maybeSingle();

        if (error) {
          logger.error("Error loading app_users for DVIR:", error);
          return;
        }
        if (!data) {
          logger.warn("No app_users record found for user:", redactUserId(authUser.id));
          return;
        }

        const formatDateForDisplay = (value: string | null) => {
          if (!value) return "";
          if (value.includes("/") && value.split("/").length === 3) return value;
          const parts = value.split("-");
          if (parts.length === 3) {
            const [y, m, d] = parts;
            return `${m}/${d}/${y}`;
          }
          return value;
        };

        setForm(prev => ({
          ...prev,
          driversName: prev.driversName || data.full_name || '',
          driversLicenseNumber: prev.driversLicenseNumber || data.drivers_license_number || '',
          driversLicenseClass: prev.driversLicenseClass || data.drivers_license_class || '',
          driversLicenseExp: prev.driversLicenseExp || (data.drivers_license_expiration
            ? formatDateForDisplay(data.drivers_license_expiration as unknown as string) : ''),
        }));
      } catch (err) {
        logger.error("Unexpected error loading driver info for DVIR:", err);
      }
    };

    loadDriverInfo();
  }, [form.driversName]);

  const oilInputRef = useRef<HTMLInputElement | null>(null);
  const tireInputRef = useRef<HTMLInputElement | null>(null);
  const coolantInputRef = useRef<HTMLInputElement | null>(null);
  const damageInputRef = useRef<HTMLInputElement | null>(null);
  const mileageInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false); // Ref for atomic race condition prevention
  
  // Telemetry: track form completion time
  const formTimer = useRef(createFormTimer());
  
  // Track form_started on mount
  useEffect(() => {
    trackFormStarted({ form_type: 'dvir' });
    formTimer.current.reset();
  }, []);

  // Extract validation logic into hook (reduces component complexity)
  const {
    getFieldError,
    shouldShowError,
    validateAll,
    markSubmitAttempted,
    handleFieldBlur,
    additionalErrors,
    allErrors,
  } = useDVIRFormValidation(form, oilDipstickPhoto, previousMileage);
  
  // 📊 Calculate form progress
  const progressSteps = useMemo((): ProgressStep[] => {
    const vehicleChecklistCount = Object.keys(form.vehicleTrailerChecklist).length;
    const aerialChecklistCount = Object.keys(form.aerialChecklist).length;
    
    const step1Complete = Boolean(form.truckNumber && form.mileage && form.driversName);
    const step2Complete = vehicleChecklistCount >= VEHICLE_TRAILER_ITEMS.length;
    const step3Complete = Boolean(oilDipstickPhoto);
    const step4Complete = aerialChecklistCount >= AERIAL_LIFT_ITEMS.length || (step3Complete && aerialChecklistCount === 0);
    const hasDriverSig = Boolean(form.finalDriverSignature?.trim());
    const hasForemanSig = Boolean(form.generalForemanSignature?.trim());
    const step5Complete = hasDriverSig || hasForemanSig;
    
    return [
      {
        id: 'vehicle',
        label: 'Vehicle',
        isComplete: step1Complete,
        isCurrent: !step1Complete,
      },
      {
        id: 'checklist',
        label: 'Inspect',
        isComplete: step2Complete,
        isCurrent: step1Complete && !step2Complete,
      },
      {
        id: 'photos',
        label: 'Photos',
        isComplete: step3Complete,
        isCurrent: step2Complete && !step3Complete,
      },
      {
        id: 'aerial',
        label: 'Aerial',
        isComplete: step4Complete,
        isCurrent: step3Complete && !step4Complete,
      },
      {
        id: 'signatures',
        label: 'Submit',
        isComplete: step5Complete,
        isCurrent: step4Complete && !step5Complete,
      },
    ];
  }, [form.truckNumber, form.mileage, form.driversName, form.vehicleTrailerChecklist, form.aerialChecklist, form.finalDriverSignature, form.generalForemanSignature, oilDipstickPhoto]);
  
  // Quick action handlers for checklists
  const handleMarkAllVehiclePass = useCallback(() => {
    const allPass: Record<string, ChecklistValue> = {};
    VEHICLE_TRAILER_ITEMS.forEach(item => {
      allPass[item.id] = "P";
    });
    setForm(prev => ({ ...prev, vehicleTrailerChecklist: allPass }));
  }, []);

  const handleMarkAllVehicleFail = useCallback(() => {
    const allFail: Record<string, ChecklistValue> = {};
    VEHICLE_TRAILER_ITEMS.forEach(item => {
      allFail[item.id] = "F";
    });
    setForm(prev => ({ ...prev, vehicleTrailerChecklist: allFail }));
  }, []);
  
  const handleClearVehicleChecklist = useCallback(() => {
    setForm(prev => ({ ...prev, vehicleTrailerChecklist: {} }));
  }, []);
  
  const handleMarkAllAerialPass = useCallback(() => {
    const allPass: Record<string, ChecklistValue> = {};
    AERIAL_LIFT_ITEMS.forEach(item => {
      allPass[item.id] = "P";
    });
    setForm(prev => ({ ...prev, aerialChecklist: allPass }));
  }, []);

  const handleMarkAllAerialFail = useCallback(() => {
    const allFail: Record<string, ChecklistValue> = {};
    AERIAL_LIFT_ITEMS.forEach(item => {
      allFail[item.id] = "F";
    });
    setForm(prev => ({ ...prev, aerialChecklist: allFail }));
  }, []);
  
  const handleClearAerialChecklist = useCallback(() => {
    setForm(prev => ({ ...prev, aerialChecklist: {} }));
  }, []);

  // Smart Defaults: Fetch suggestions
  const { suggestions, warnings, isLoading: suggestionsLoading } = useSmartDefaults('dvir');
  const [suggestionsVisible, setSuggestionsVisible] = useState(true);
  const [autoAppliedDefaults, setAutoAppliedDefaults] = useState(false);

  // Log form_started on mount for baseline metrics
  useEffect(() => {
    logger.info('form_started', {
      form_type: 'dvir',
      timestamp: new Date().toISOString(),
    });
  }, []);

  // Smart Defaults: Apply a single suggestion
  const handleApplySuggestion = useCallback((field: string, value: string | boolean) => {
    const stringValue = typeof value === 'boolean' ? (value ? 'YES' : 'NO') : String(value);
    
    // Map field to form state key
    const fieldMap: Record<string, keyof DVIRFormState> = {
      truckNumber: 'truckNumber',
      chipperNumber: 'chipperNumber',
      trailerNumber: 'trailerNumber',
      truckGvwr: 'truckGvwr',
      trailerChipperGvwr: 'trailerChipperGvwr',
      medicalCardRequired: 'medicalCardRequired',
      hasMedicalCard: 'hasMedicalCard',
      copyOfRegistration: 'copyOfRegistration',
      copyOfInsurance: 'copyOfInsurance',
    };

    const formKey = fieldMap[field];
    if (formKey) {
      setForm(prev => ({ ...prev, [formKey]: stringValue }));
    }
  }, []);

  // Smart Defaults: Apply all suggestions
  const handleApplyAllSuggestions = useCallback(() => {
    if (!suggestions) return;
    Object.entries(suggestions).forEach(([field, suggestion]) => {
      handleApplySuggestion(field, suggestion.value);
    });
  }, [suggestions, handleApplySuggestion]);

  // Auto-apply high-confidence smart defaults when form is empty
  useEffect(() => {
    if (suggestions && !autoAppliedDefaults && !hasDraft && !suggestionsLoading) {
      // Check if form is essentially empty (only initial state)
      const isFormEmpty = !form.truckNumber && !form.mileage && !form.driversName;
      
      if (isFormEmpty) {
        // Auto-apply only high-confidence suggestions
        let appliedCount = 0;
        Object.entries(suggestions).forEach(([field, suggestion]) => {
          if (suggestion.confidence === 'high') {
            handleApplySuggestion(field, suggestion.value);
            appliedCount++;
          }
        });
        
        if (appliedCount > 0) {
          setAutoAppliedDefaults(true);
          logger.info('smart_defaults_auto_applied', {
            form_type: 'dvir',
            fields_applied: appliedCount,
            confidence: 'high',
          });
        }
      }
    }
  }, [suggestions, autoAppliedDefaults, hasDraft, suggestionsLoading, form.truckNumber, form.mileage, form.driversName, handleApplySuggestion]);

  useEffect(() => {
    if (fullName && !form.driversName) {
      setForm(prev => ({ ...prev, driversName: prev.driversName || fullName }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- One-time pre-fill; draft restore runs first.
  }, [fullName]);

  function handleExtraPhotoChange(type: keyof ExtraPhotos, file?: File) {
    if (file) {
      // Validate file type and size
      const validationError = formValidators.photoFile(file);
      if (validationError) {
        formToast.error("Invalid Photo", validationError);
        return;
      }
    }
    
    setExtraPhotos((prev) => ({
      ...prev,
      [type]: file,
    }));
  }

  function handleChecklistChange(
    section: "vehicle" | "aerial",
    id: string,
    value: ChecklistValue
  ) {
    if (section === "vehicle") {
      setForm(prev => ({
        ...prev,
        vehicleTrailerChecklist: { ...prev.vehicleTrailerChecklist, [id]: value }
      }));
    } else {
      setForm(prev => ({
        ...prev,
        aerialChecklist: { ...prev.aerialChecklist, [id]: value }
      }));
    }
  }

  // Extract photo upload logic into hook
  const { uploadPhoto } = useDVIRPhotoUpload();
  
  // Extract submission logic into hook (reduces component size - ARCH-002)
  const { submitDVIR } = useDVIRSubmission();

  // 🔐 Submit handler with validation and UI state management
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    // Prevent multiple submissions - atomic check using ref to prevent race condition
    if (submittingRef.current || submitting) {
      logger.warn("DVIR submission already in progress, ignoring duplicate submit");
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
          trackFormSubmitError({ form_type: 'dvir', error_code: 'VALIDATION_FAILED', field_name: field });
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
    await formToast.submitting("Submitting DVIR report...");

    const formStartTime = Date.now();

    // Use submission hook for actual submission logic
    await submitDVIR({
      form,
      oilDipstickPhoto,
      extraPhotos,
      uploadPhoto,
      formStartTime,
      inspectionType,
      onSuccess: async () => {
        // ✅ Dismiss loading toast before showing celebration
        formToast.dismiss();

        // ✅ Clear draft after successful submission
        clearDraft();
        markAsSaved();

        // ✅ Invalidate compliance cache so dashboard updates immediately
        invalidateCompliance();

        // ✅ Check compliance status and get remaining forms for nudge
        const { allComplete, remaining } = await checkAndCelebrate('dvir');
        setRemainingForms(remaining);
        
        // If all complete, the full celebration will show via celebrationProps
        // Otherwise show the individual form celebration with remaining forms nudge
        if (!allComplete) {
          setShowCelebration(true);
        }
        
        window.scrollTo({ top: 0, behavior: "smooth" });

        // Reset form to initial state
        setForm(createInitialDVIRFormState());

        // Reset photos (can't be persisted anyway)
        setOilDipstickPhoto(null);
        setExtraPhotos({});

        // Reset step tracking
        setCurrentStep(1);
        setCompletedSteps(new Set());
      },
      onError: (error: Error) => {
        // Ensure form state is saved as draft on error to prevent data loss
        if (user?.id) {
          saveDraft(form, currentStep, completedSteps);
        }
        
        // Parse error using standardized utility for consistent error messages
        const parsedError = parseFormError(error, 'dvir');
        formToast.error(
          getErrorToastTitle(parsedError.isTimeout, parsedError.code),
          parsedError.userMessage,
          {
            onRetry: () => handleSubmit({ preventDefault: () => {} } as React.FormEvent),
          }
        );
      },
    });

    submittingRef.current = false;
    setSubmitting(false);
  }

  return (
    <DashboardLayout title={isPostTrip ? "Post-Trip Vehicle Inspection" : "Daily Vehicle Inspection (DVIR)"}>
      <header className="mx-auto mb-5 max-w-4xl border-t border-line-dark pt-5 text-bone sm:mb-6 sm:pt-8">
        <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">ATTS / Fleet operations</p>
        <h2 className="font-novel text-[clamp(2rem,6vw,3.5rem)] font-semibold leading-none tracking-[-0.03em]">
          Inspection <em className="font-editorial font-normal">record.</em>
        </h2>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line-dark pt-3">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Vehicle</p>
            <p className="mt-1 break-words text-sm">{form.truckNumber || "Select vehicle below"}</p>
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Driver</p>
            <p className="mt-1 break-words text-sm">{form.driversName || "Enter driver below"}</p>
          </div>
        </div>
      </header>
      {/* Progress rail condenses while scrolling on mobile. */}
      <FormProgress 
        steps={progressSteps} 
        lastSaved={lastSaved}
        hasUnsavedChanges={hasUnsavedChanges}
      />
      
      <div className="mx-auto min-w-0 max-w-4xl pt-4 pb-[calc(var(--canopy-dock-clearance)+24px)] sm:pt-6">
        {/* Offline indicator */}
        <OfflineFormIndicator offlineCapable={true} className="mb-4" />

        {/* Info banner */}
        <motion.div 
          initial={false}
          animate={{ opacity: 1 }}
          className="mb-4 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-blueprint flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone mb-1.5">Pre-Trip Inspection Required</p>
              <p className="text-bone-2 leading-relaxed">
                At the start of each shift, drivers must inspect their vehicles and
                report any deficiency that could affect safety or result in a breakdown.
                Complete all sections, capture the required photo, and sign off before operating.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Smart Defaults Panel */}
        {suggestionsVisible && (suggestionsLoading || (suggestions && Object.keys(suggestions).length > 0)) && (
          <SmartDefaultsPanel
            formType="dvir"
            suggestions={suggestions}
            warnings={warnings}
            isLoading={suggestionsLoading}
            onApplyField={handleApplySuggestion}
            onApplyAll={handleApplyAllSuggestions}
            onDismiss={() => setSuggestionsVisible(false)}
          />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6" data-testid="dvir-form">
          {/* Validation Summary */}
          {Object.keys(allErrors).filter(k => (allErrors as Record<string, string>)[k]).length > 0 && (
            <ValidationSummary
              errors={allErrors}
              formType="dvir"
              className="mb-4"
            />
          )}

          {/* SECTION A – Vehicle / Driver Information */}
          <SectionA
            form={form}
            setForm={setForm}
            previousMileage={previousMileage}
            getFieldError={(field) => getFieldError(field) ?? null}
            shouldShowError={shouldShowError}
            handleFieldBlur={handleFieldBlur}
          />

          {/* SECTION B – Vehicle / Trailer Inspection Checklist */}
          <SectionCard
            title="Section B. Vehicle / Trailer Inspection Checklist"
            subtitle='Mark "P" for pass, "F" for fail, or "N/A" for not applicable. Describe deficiencies in the Notes section.'
            badge="Inspection"
          >
            {/* Quick Actions */}
            <div className={cn(
              "rounded-none border p-2 transition-colors sm:p-4",
              shouldShowError('vehicleTrailerChecklist' as keyof DVIRFormState) && getFieldError('vehicleTrailerChecklist' as keyof DVIRFormState)
                ? "border-danger bg-danger/10"
                : "border-transparent"
            )}>
              <ChecklistQuickActions
                onMarkAllPass={handleMarkAllVehiclePass}
                onMarkAllFail={handleMarkAllVehicleFail}
                onClearAll={handleClearVehicleChecklist}
                checkedCount={Object.keys(form.vehicleTrailerChecklist).length}
                totalCount={VEHICLE_TRAILER_ITEMS.length}
              />
              {shouldShowError('vehicleTrailerChecklist' as keyof DVIRFormState) && getFieldError('vehicleTrailerChecklist' as keyof DVIRFormState) && (
                <motion.p 
                  id="vehicleTrailerChecklist-error"
                  role="alert"
                  initial={false}
                  animate={{ opacity: 1 }}
                  className="text-sm text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-3 flex items-center gap-1"
                >
                  <AlertTriangle className="w-3 h-3" />
                  {getFieldError('vehicleTrailerChecklist' as keyof DVIRFormState)}
                </motion.p>
              )}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {VEHICLE_TRAILER_ITEMS.map((item) => {
                const value = form.vehicleTrailerChecklist[item.id] || "";
                return (
                  <div
                    key={item.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-none border border-line-light bg-paper-2 px-3 py-2"
                  >
                    <span className="min-w-[100px] flex-1 text-sm leading-snug text-ink pr-2">
                      {item.label}
                    </span>
                    {/* Pass/Fail/N/A buttons - 44px minimum touch targets for mobile */}
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("vehicle", item.id, "P")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "P"
                              ? "bg-ember border-ember text-void"
                              : "bg-paper border-line-light text-ink-2 hover:border-ember hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Pass${value === "P" ? " - currently selected" : ""}`}
                      >
                        P
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("vehicle", item.id, "F")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "F"
                              ? "bg-danger/10 border-danger text-ink"
                              : "bg-paper border-line-light text-ink-2 hover:border-danger hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Fail${value === "F" ? " - currently selected" : ""}`}
                      >
                        F
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("vehicle", item.id, "N/A")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "N/A"
                              ? "bg-ink border-ink text-paper"
                              : "bg-paper border-line-light text-ink-2 hover:border-ink hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Not Applicable${value === "N/A" ? " - currently selected" : ""}`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* Photos (Camera Capture) */}
          <SectionCard
            title="Photo Evidence"
            subtitle="Capture the required oil dipstick photo plus any additional context that helps maintenance."
            badge="Media"
          >
            {/* Hidden file inputs - visually hidden but accessible */}
            <input
              ref={oilInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Upload oil dipstick photo"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) setOilDipstickPhoto(file);
              }}
            />
            <input
              ref={tireInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Upload tire tread photo"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleExtraPhotoChange("tire", file);
              }}
            />
            <input
              ref={coolantInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Upload coolant level photo"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleExtraPhotoChange("coolant", file);
              }}
            />
            <input
              ref={damageInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Upload vehicle damage photo"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleExtraPhotoChange("damage", file);
              }}
            />
            <input
              ref={mileageInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Upload detail clean truck photo"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                handleExtraPhotoChange("mileage", file);
              }}
            />

            <div className="space-y-4">
              <div className={cn(
                shouldShowError('oilDipstickPhoto' as keyof DVIRFormState) && allErrors.oilDipstickPhoto 
                  ? "ring-2 ring-danger rounded-none p-1"
                  : ""
              )}>
                <UploadTile
                  label="Oil Dipstick Photo"
                  description="Required before submitting this DVIR"
                  required
                  status={Boolean(oilDipstickPhoto)}
                  onClick={() => oilInputRef.current?.click()}
                />
                {shouldShowError('oilDipstickPhoto' as keyof DVIRFormState) && allErrors.oilDipstickPhoto && (
                  <motion.p 
                    id="oilDipstickPhoto-error"
                    role="alert"
                    initial={false}
                    animate={{ opacity: 1 }}
                    className="text-base text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-2 flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {allErrors.oilDipstickPhoto}
                  </motion.p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <UploadTile
                  label="Tire Tread"
                  description="Optional"
                  status={Boolean(extraPhotos.tire)}
                  onClick={() => tireInputRef.current?.click()}
                />
                <UploadTile
                  label="Coolant Level"
                  description="Optional"
                  status={Boolean(extraPhotos.coolant)}
                  onClick={() => coolantInputRef.current?.click()}
                />
                <UploadTile
                  label="Vehicle Damage"
                  description="Optional"
                  status={Boolean(extraPhotos.damage)}
                  onClick={() => damageInputRef.current?.click()}
                />
                <UploadTile
                  label="Detail / Clean Truck"
                  description="Optional"
                  status={Boolean(extraPhotos.mileage)}
                  onClick={() => mileageInputRef.current?.click()}
                />
              </div>
            </div>
          </SectionCard>

          {/* NOTES */}
          <SectionCard
            title="Notes & Deficiencies"
            subtitle="Describe every deficiency that needs attention. These notes appear in the mechanic review."
            badge="Documentation"
          >
            <label htmlFor="dvirNotes" className="sr-only">Notes and deficiencies</label>
            <div className="relative">
              <textarea
                id="dvirNotes"
                value={form.notes}
                onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
                rows={6}
                className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-3 pr-14 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                placeholder="Example: Right tail light not functioning, noted during inspection."
              />
              <div className="absolute top-3 right-3">
                <VoiceInputButton
                  onTranscript={(text) => setForm(prev => ({ ...prev, notes: text }))}
                  currentValue={form.notes}
                  appendMode={true}
                  size="md"
                />
              </div>
            </div>
          </SectionCard>

          {/* Aerial Lift Section */}
          <SectionCard
            title="Aerial Lift Inspection (If Equipped)"
            subtitle='Only complete for vehicles with aerial lifts. Mark "P" for pass, "F" for fail, or "N/A" for not applicable.'
            badge="Aerial"
          >
            {/* Quick Actions */}
              <ChecklistQuickActions
                onMarkAllPass={handleMarkAllAerialPass}
                onMarkAllFail={handleMarkAllAerialFail}
                onClearAll={handleClearAerialChecklist}
              checkedCount={Object.keys(form.aerialChecklist).length}
              totalCount={AERIAL_LIFT_ITEMS.length}
            />
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AERIAL_LIFT_ITEMS.map((item) => {
                const value = form.aerialChecklist[item.id] || "";
                return (
                  <div
                    key={item.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-none border border-line-light bg-paper-2 px-3 py-2"
                  >
                    <span className="min-w-[100px] flex-1 text-sm leading-snug text-ink pr-2">
                      {item.label}
                    </span>
                    {/* Pass/Fail/N/A buttons - 44px minimum touch targets for mobile */}
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("aerial", item.id, "P")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "P"
                              ? "bg-ember border-ember text-void"
                              : "bg-paper border-line-light text-ink-2 hover:border-ember hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Pass${value === "P" ? " - currently selected" : ""}`}
                      >
                        P
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("aerial", item.id, "F")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "F"
                              ? "bg-danger/10 border-danger text-ink"
                              : "bg-paper border-line-light text-ink-2 hover:border-danger hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Fail${value === "F" ? " - currently selected" : ""}`}
                      >
                        F
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleChecklistChange("aerial", item.id, "N/A")
                        }
                        className={`
                          cta-shape-tab min-w-[44px] min-h-[44px] px-3 text-sm border
                          transition-colors duration-150
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper
                          ${
                            value === "N/A"
                              ? "bg-ink border-ink text-paper"
                              : "bg-paper border-line-light text-ink-2 hover:border-ink hover:text-ink"
                          }
                        `}
                        aria-label={`Mark ${item.label} as Not Applicable${value === "N/A" ? " - currently selected" : ""}`}
                      >
                        N/A
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label htmlFor="aerialNotes" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-1">NOTES</label>
              <div className="relative">
                <textarea
                  id="aerialNotes"
                  value={form.aerialNotes}
                  onChange={(e) => setForm(prev => ({ ...prev, aerialNotes: e.target.value }))}
                  rows={3}
                  placeholder="Enter any aerial lift notes..."
                  className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-2 pr-14 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                />
                <div className="absolute top-2 right-3">
                  <VoiceInputButton
                    onTranscript={(text) => setForm(prev => ({ ...prev, aerialNotes: text }))}
                    currentValue={form.aerialNotes}
                    appendMode={true}
                    size="sm"
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          {/* Final Sign-off with typed signatures */}
          <SectionCard
            title="Driver & Foreman Sign-off"
            subtitle="Certify that today's inspection is complete and deficiencies have been communicated."
            badge="Signatures"
          >
            <div className={cn(
              "rounded-none border p-2 transition-colors sm:p-4",
              shouldShowError('signature' as unknown as keyof typeof allErrors) && (allErrors as Record<string, string>).signature
                ? "border-danger bg-danger/10"
                : "border-transparent"
            )}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="finalDriverSignature" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                    Driver Signature
                  </label>
                  <input
                    id="finalDriverSignature"
                    type="text"
                    value={form.finalDriverSignature}
                    onChange={(e) => setForm(prev => ({ ...prev, finalDriverSignature: e.target.value }))}
                    placeholder="Type your full name"
                    className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="generalForemanSignature" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                    General Foreman Signature
                  </label>
                  <input
                    id="generalForemanSignature"
                    type="text"
                    value={form.generalForemanSignature}
                    onChange={(e) => setForm(prev => ({ ...prev, generalForemanSignature: e.target.value }))}
                    placeholder="Type foreman full name"
                    className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                  />
                </div>
              </div>
              {shouldShowError('signature' as unknown as keyof typeof allErrors) && (allErrors as Record<string, string>).signature && (
                <motion.p 
                  id="signature-error"
                  role="alert"
                  initial={false}
                  animate={{ opacity: 1 }}
                  className="text-sm text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] mt-3 flex items-center gap-1"
                >
                  <AlertTriangle className="w-3 h-3" />
                  {(allErrors as Record<string, string>).signature}
                </motion.p>
              )}
            </div>
          </SectionCard>

          {/* Mechanic Section – collapsible */}
          <SectionCard
            title="Mechanic Review (Complete if deficiencies exist)"
            subtitle="Only mechanics should complete this section after addressing noted issues."
            badge="Mechanic"
          >
            <button
              type="button"
              onClick={() => setForm(prev => ({ ...prev, isMechanicOpen: !prev.isMechanicOpen }))}
              aria-label={form.isMechanicOpen ? "Hide mechanic form section" : "Show mechanic form section"}
              className="cta-shape-tab min-h-11 w-full flex items-center justify-between border border-line-light bg-paper-2 px-4 py-3 text-sm text-ink transition hover:border-ember"
            >
              <span>{form.isMechanicOpen ? "Hide mechanic form" : "Open mechanic form"}</span>
              <span className="text-sm text-ink" aria-hidden="true">{form.isMechanicOpen ? "▲" : "▼"}</span>
            </button>

            {form.isMechanicOpen && (
              <div id="mechanic-form-section" className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="mechTruckNumber" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-1">
                      Truck Number
                    </label>
                    <select
                      id="mechTruckNumber"
                      value={form.mechTruckNumber}
                      onChange={(e) => setForm(prev => ({ ...prev, mechTruckNumber: e.target.value }))}
                      className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
                    >
                      <option value="">Select Truck Number</option>
                      {TRUCK_NUMBERS.map((num) => (
                        <option key={num} value={num}>
                          {num}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mechanicDate" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-1">
                      Date (MM/DD/YYYY)
                    </label>
                    <input
                      id="mechanicDate"
                      value={form.mechanicDate}
                      onChange={(e) => setForm(prev => ({ ...prev, mechanicDate: e.target.value }))}
                      placeholder="MM/DD/YYYY"
                      className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="deficiencyCorrected" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-1">
                    Noted Deficiency Corrected
                  </label>
                  <input
                    id="deficiencyCorrected"
                    value={form.deficiencyCorrected}
                    onChange={(e) => setForm(prev => ({ ...prev, deficiencyCorrected: e.target.value }))}
                    placeholder="Describe corrected deficiencies"
                    className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
                  />
                </div>

                {/* 49 CFR 396.13(b)(3): per-defect corrected / need not be corrected */}
                {(Object.entries(form.vehicleTrailerChecklist).some(([, v]) => v === "F") ||
                  Object.entries(form.aerialChecklist).some(([, v]) => v === "F")) && (
                  <div className="space-y-2">
                    <p className="text-sm text-ink font-medium">Defect status (per item)</p>
                    <div className="space-y-2">
                      {VEHICLE_TRAILER_ITEMS.filter((item) => form.vehicleTrailerChecklist[item.id] === "F").map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center gap-2">
                          <span className="text-sm text-ink min-w-0 flex-1">{item.label}</span>
                          <select
                            value={form.defectCorrections?.[item.id] ?? ""}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                defectCorrections: {
                                  ...(prev.defectCorrections ?? {}),
                                  [item.id]: e.target.value as "corrected" | "need_not_be_corrected",
                                },
                              }))
                            }
                            className="rounded-none border border-line-light bg-paper px-2 py-1.5 text-base text-ink w-full min-w-0 sm:w-auto sm:max-w-[65%]"
                            aria-label={`Status for ${item.label}`}
                          >
                            <option value="">Select status</option>
                            <option value="corrected">Condition was corrected</option>
                            <option value="need_not_be_corrected">Condition need not be corrected before vehicle operation</option>
                          </select>
                        </div>
                      ))}
                      {AERIAL_LIFT_ITEMS.filter((item) => form.aerialChecklist[item.id] === "F").map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center gap-2">
                          <span className="text-sm text-ink min-w-0 flex-1">{item.label}</span>
                          <select
                            value={form.defectCorrections?.[item.id] ?? ""}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                defectCorrections: {
                                  ...(prev.defectCorrections ?? {}),
                                  [item.id]: e.target.value as "corrected" | "need_not_be_corrected",
                                },
                              }))
                            }
                            className="rounded-none border border-line-light bg-paper px-2 py-1.5 text-base text-ink w-full min-w-0 sm:w-auto sm:max-w-[65%]"
                            aria-label={`Status for ${item.label}`}
                          >
                            <option value="">Select status</option>
                            <option value="corrected">Condition was corrected</option>
                            <option value="need_not_be_corrected">Condition need not be corrected before vehicle operation</option>
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="mechanicRemarks" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-1">
                    Remarks by Mechanic
                  </label>
                  <textarea
                    id="mechanicRemarks"
                    value={form.mechanicRemarks}
                    onChange={(e) => setForm(prev => ({ ...prev, mechanicRemarks: e.target.value }))}
                    rows={2}
                    placeholder="Enter mechanic remarks..."
                    className="w-full rounded-none bg-paper-2 border border-line-light px-3 py-2 text-base text-ink"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="mechanicSignature" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                      Mechanic Signature
                    </label>
                    <input
                      id="mechanicSignature"
                      type="text"
                      value={form.mechanicSignature}
                      onChange={(e) => setForm(prev => ({ ...prev, mechanicSignature: e.target.value }))}
                      placeholder="Type mechanic full name"
                      className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="driverApprovalSignature" className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                      Driver Approval Signature
                    </label>
                    <input
                      id="driverApprovalSignature"
                      type="text"
                      value={form.driverApprovalSignature}
                      onChange={(e) => setForm(prev => ({ ...prev, driverApprovalSignature: e.target.value }))}
                      placeholder="Type driver name (approval)"
                      className="w-full rounded-none bg-paper-2 border border-line-light px-4 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    />
                  </div>
                </div>
              </div>
            )}
          </SectionCard>

          {/* Submit */}
          <SectionCard
            title="Submit & Certify DVIR"
            subtitle="Submission locks this inspection to today's date and triggers any required follow-up."
            badge="Compliance"
          >
            <ul className="text-sm text-ink space-y-1">
              <li>• I have reviewed all sections and confirmed accuracy.</li>
              <li>• Any deficiencies are documented and communicated.</li>
              <li>• Required oil dipstick photo has been captured.</li>
            </ul>
            <ValidatedSubmitButton
              type="submit"
              disabled={submitting}
              loading={submitting}
              errorCount={Object.keys(allErrors).filter(k => (allErrors as Record<string, string>)[k]).length}
              label={submitting ? "Submitting..." : "Submit DVIR"}
              className="!min-h-12 w-full !rounded-leaf !border !border-ember !bg-ember !bg-none !text-base !font-semibold !text-void !shadow-none transition-colors hover:!bg-ember/90 motion-reduce:!transform-none"
              dataTestId="dvir-submit-button"
            />
          </SectionCard>
        </form>
      </div>
      
      {/* Draft Recovery Modal */}
      <DraftRecoveryModal {...draftRecoveryModalProps} onDiscard={() => {
        draftRecoveryModalProps.onDiscard();
        setOilDipstickPhoto(null);
        setExtraPhotos({});
      }} />
      
      {/* Success Celebration with Remaining Forms Nudge */}
      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="dvir"
        onContinue={() => setShowCelebration(false)}
        stats={{
          checklistItemsCount: Object.keys(form.vehicleTrailerChecklist).length + 
            Object.keys(form.aerialChecklist).length,
        }}
        remainingForms={remainingForms}
        userName={fullName || undefined}
      />
      
      {/* Full Compliance Celebration (when all 3 forms complete) */}
      <FullCelebration {...celebrationProps} />
    </DashboardLayout>
  );
}
