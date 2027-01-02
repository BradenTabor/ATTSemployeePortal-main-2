/**
 * NearMissReportForm - Lightweight near-miss reporting for all field workers
 *
 * Mobile-first, accessible to ALL authenticated roles. Offline-capable.
 */

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MapPin, Loader2, ChevronDown, AlertCircle, Camera } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useNearMissSubmission } from '../../hooks/nearMiss/useNearMissSubmission';
import { useFormValidation, type ValidationRule } from '../../hooks/useFormValidation';
import { VoiceInputButton } from '../../components/forms/VoiceInputButton';
import { useJSAPhotoUpload } from '../../hooks/jsa/useJSAPhotoUpload';
import { useFormPersistence } from '../../hooks/useFormPersistence';
import { isOnline } from '../../lib/offlineQueue';
import { DraftRecoveryModal } from '../../components/forms/DraftRecoveryModal';
import { FormSuccessCelebration } from '../../components/forms/FormSuccessCelebration';
import type { NearMissCategory } from '../../types/nearMiss';
import type { NearMissFormState } from '../../hooks/nearMiss/useNearMissValidation';
import { formatInTimeZone } from 'date-fns-tz';
import { formToast } from '../../lib/formToast';
import { uploadBatch } from '../../lib/asyncPool';

const TIMEZONE = 'America/Chicago';
const CATEGORIES: { value: NearMissCategory; label: string }[] = [
  { value: 'fall_hazard', label: 'Fall Hazard' },
  { value: 'struck_by', label: 'Struck By' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'caught_in', label: 'Caught In/Between' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'environmental', label: 'Environmental' },
  { value: 'ergonomic', label: 'Ergonomic' },
  { value: 'other', label: 'Other' },
];

interface NearMissDraftState {
  category: NearMissCategory | '';
  description: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  suggestedCorrectiveAction: string;
  signature: string;
}

const createInitialDraftState = (): NearMissDraftState => ({
  category: '',
  description: '',
  location: '',
  latitude: null,
  longitude: null,
  suggestedCorrectiveAction: '',
  signature: '',
});

const MIN_DESCRIPTION_LENGTH = 10;

interface NearMissValidatedFields {
  category: NearMissCategory | '';
  description: string;
  location: string;
  signature: string;
}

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

export default function NearMissReportForm() {
  const { user, fullName } = useAuth();
  const reporterEmail = user?.email ?? '';
  const { submit } = useNearMissSubmission();
  const { uploadPhoto, rollbackUploads } = useJSAPhotoUpload();

  const now = new Date();
  const [incidentDate] = useState(formatInTimeZone(now, TIMEZONE, 'yyyy-MM-dd'));
  const [incidentTime] = useState(formatInTimeZone(now, TIMEZONE, 'HH:mm'));
  const [category, setCategory] = useState<NearMissCategory | ''>('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [suggestedCorrectiveAction, setSuggestedCorrectiveAction] = useState('');
  const [pendingPhotos, setPendingPhotos] = useState<(File | null)[]>([null, null, null]);
  const [signature, setSignature] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  const validatedFields = useMemo<NearMissValidatedFields>(
    () => ({ category, description, location, signature }),
    [category, description, location, signature]
  );

  const validationRules = useMemo<ValidationRule<NearMissValidatedFields>[]>(() => [
    {
      field: 'category',
      validator: (val: unknown) => (!val ? 'Select a category' : null),
    },
    {
      field: 'description',
      validator: (val: unknown) => {
        const s = String(val ?? '').trim();
        if (!s) return 'Description is required';
        if (s.length < MIN_DESCRIPTION_LENGTH) return `Description must be at least ${MIN_DESCRIPTION_LENGTH} characters`;
        return null;
      },
    },
    {
      field: 'location',
      validator: (val: unknown) => (!String(val ?? '').trim() ? 'Location is required' : null),
    },
    {
      field: 'signature',
      validator: (val: unknown) => (!String(val ?? '').trim() ? 'Signature is required' : null),
    },
  ], []);

  const {
    shouldShowError,
    getFieldError,
    validateAll,
    handleFieldBlur,
    markSubmitAttempted,
    clearErrors,
  } = useFormValidation(
    validatedFields as unknown as Record<string, unknown>,
    validationRules as unknown as import('../../hooks/useFormValidation').ValidationRule<Record<string, unknown>>[],
    {
      validateOnChange: true,
      showErrorsAfterSubmitAttempt: false,
      formType: 'near_miss',
    }
  );

  const {
    hasDraft,
    draftData,
    lastSaved,
    saveDraft,
    clearDraft,
    dismissDraft,
  } = useFormPersistence<NearMissDraftState>({
    formType: 'near_miss',
    userId: user?.id,
    createInitialState: createInitialDraftState,
    isEditMode: false,
  });

  const [showDraftModal, setShowDraftModal] = useState(false);
  const draftCheckedRef = useRef(false);

  useEffect(() => {
    if (hasDraft && draftData && !draftCheckedRef.current) {
      draftCheckedRef.current = true;
      setShowDraftModal(true);
    }
  }, [hasDraft, draftData]);

  const restoreDraft = useCallback(() => {
    if (!draftData?.form) return;
    const d = draftData.form;
    if (d.category) setCategory(d.category);
    if (d.description) setDescription(d.description);
    if (d.location) setLocation(d.location);
    if (d.latitude != null) setLatitude(d.latitude);
    if (d.longitude != null) setLongitude(d.longitude);
    if (d.suggestedCorrectiveAction) setSuggestedCorrectiveAction(d.suggestedCorrectiveAction);
    if (d.signature) setSignature(d.signature);
    setShowDraftModal(false);
  }, [draftData]);

  const discardDraft = useCallback(() => {
    dismissDraft();
    setShowDraftModal(false);
  }, [dismissDraft]);

  useEffect(() => {
    saveDraft(
      { category, description, location, latitude, longitude, suggestedCorrectiveAction, signature },
      1,
      new Set(),
    );
  }, [category, description, location, latitude, longitude, suggestedCorrectiveAction, signature, saveDraft]);

  const handleGps = useCallback(() => {
    setGpsLoading(true);
    if (!navigator.geolocation) {
      formToast.error('GPS Error', 'GPS not supported');
      setGpsLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude);
        setLongitude(pos.coords.longitude);
        setLocation(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setGpsLoading(false);
      },
      () => {
        formToast.error('GPS Error', 'Could not get location');
        setGpsLoading(false);
      }
    );
  }, []);

  const handlePhotoChange = useCallback(
    (index: number, file: File | null) => {
      setPendingPhotos((prev) => {
        const next = [...prev];
        next[index] = file;
        return next;
      });
    },
    []
  );

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current || submitting) return;

    markSubmitAttempted();
    const { isValid } = validateAll();
    if (!isValid) return;

    const photoFiles = pendingPhotos.filter((f): f is File => f !== null);
    const state: NearMissFormState = {
      category,
      description,
      location,
      latitude,
      longitude,
      suggested_corrective_action: suggestedCorrectiveAction,
      photo_paths: [],
      signature,
    };

    submittingRef.current = true;
    setSubmitting(true);
    const uploadedPaths: string[] = [];

    try {
      if (isOnline() && photoFiles.length > 0) {
        state.photo_paths = await uploadBatch(
          photoFiles,
          (file, i) => uploadPhoto(file, i + 1),
          uploadedPaths,
        );
      }

      const res = await submit(
        state,
        !isOnline() ? { pendingPhotoFiles: photoFiles } : undefined
      );

      if (res.success) {
        clearDraft();
        formToast.success('Report Submitted', res.queued ? 'Queued for sync when back online' : 'Near-miss report submitted');
        setShowCelebration(true);
      } else {
        if (uploadedPaths.length > 0) {
          await rollbackUploads(uploadedPaths).catch(() => {});
        }
        if (res.error) {
          formToast.error('Submit Failed', res.error.message);
        }
      }
    } catch (e) {
      if (uploadedPaths.length > 0) {
        await rollbackUploads(uploadedPaths).catch(() => {});
      }
      formToast.error('Submit Failed', e instanceof Error ? e.message : 'Submission failed');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [category, description, location, latitude, longitude, suggestedCorrectiveAction, pendingPhotos, signature, submitting, validateAll, markSubmitAttempted, submit, uploadPhoto, rollbackUploads, clearDraft]);

  const shouldReduceMotion = useReducedMotion();

  if (!user) return null;

  const inputBase =
    'min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors duration-150 motion-reduce:transition-none [color-scheme:light]';
  const inputError = '!border-danger focus-visible:ring-danger';
  const labelClass = 'type-instrument block text-ink-2 mb-2';

  return (
    <DashboardLayout pageHeading>
      <DraftRecoveryModal
        isOpen={showDraftModal}
        draft={draftData}
        formType="near_miss"
        onRestore={restoreDraft}
        onDiscard={discardDraft}
      />
      <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-10 sm:px-8">
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: shouldReduceMotion ? 0.15 : 0.45 }}
          className="relative space-y-6"
        >
          <header className="relative space-y-3 border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,3.5rem)]">Report <span className="type-editorial-alt">Near-Miss</span></h1>
            <p className="text-sm text-bone-2 leading-relaxed">
              Your report helps prevent future incidents.
            </p>
            {lastSaved && (
              <p className="type-instrument text-bone-2 mt-1">
                Draft saved {lastSaved.toLocaleTimeString()}
              </p>
            )}
          </header>

          <div className="relative grid grid-cols-1 gap-6 border border-line-light bg-paper md:grid-cols-2 p-5 text-ink sm:p-8 [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.32)]">
            <FrameTicks />
            <div>
              <label className={labelClass}>Date & Time</label>
              <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
                <div className="relative min-w-0">
                  <input
                    type="date"
                    aria-label="Incident date"
                    value={incidentDate}
                    readOnly
                    className={cn(inputBase, 'min-w-0 min-h-[48px] !pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0')}
                    aria-readonly="true"
                  />
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-4 h-4 w-4 text-ink-2" />
                </div>
                <div className="relative min-w-0">
                  <input
                    type="time"
                    aria-label="Incident time"
                    value={incidentTime}
                    readOnly
                    className={cn(inputBase, 'min-w-0 min-h-[48px] !pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0')}
                    aria-readonly="true"
                  />
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-4 h-4 w-4 text-ink-2" />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="near-miss-location" className={labelClass}>Location <span className="text-danger">*</span></label>
              <div className="flex gap-2">
                <input
                  type="text"
                  id="near-miss-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  onBlur={() => handleFieldBlur('location')}
                  placeholder="Describe location or use GPS"
                  className={cn(
                    'flex-1 min-w-0 min-h-[48px]',
                    inputBase,
                    shouldShowError('location') && inputError
                  )}
                  aria-invalid={shouldShowError('location') || undefined}
                />
                <button
                  type="button"
                  onClick={handleGps}
                  disabled={gpsLoading}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-none border border-line-light bg-paper-2 text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed transition-colors duration-150 motion-reduce:transition-none"
                  aria-label="Use GPS for location"
                >
                  {gpsLoading ? <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" /> : <MapPin className="w-5 h-5" />}
                </button>
              </div>
              {shouldShowError('location') && (
                <p className="flex items-center gap-1.5 text-danger text-xs mt-1.5" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  {getFieldError('location')}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="near-miss-category" className={labelClass}>Category <span className="text-danger">*</span></label>
              <div className="relative">
                <select
                  id="near-miss-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NearMissCategory)}
                  onBlur={() => handleFieldBlur('category')}
                  className={cn(
                    'w-full appearance-none min-h-[48px] !pr-9 cursor-pointer',
                    inputBase,
                    shouldShowError('category') && inputError
                  )}
                  aria-invalid={shouldShowError('category') || undefined}
                >
                  <option value="">— Select —</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value} className="bg-paper text-ink">
                      {c.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-2 pointer-events-none" aria-hidden />
              </div>
              {shouldShowError('category') && (
                <p className="flex items-center gap-1.5 text-danger text-xs mt-1.5" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  {getFieldError('category')}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="near-miss-description" className={labelClass}>Description <span className="text-danger">*</span> (min 10 chars)</label>
              <div className="flex gap-2">
                <textarea
                  id="near-miss-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => handleFieldBlur('description')}
                  placeholder="What happened? What could have been worse?"
                  rows={4}
                  className={cn(
                    'flex-1 min-w-0 min-h-[120px] resize-y',
                    inputBase,
                    shouldShowError('description') && inputError
                  )}
                  aria-invalid={shouldShowError('description') || undefined}
                />
                <VoiceInputButton
                  onTranscript={(t) => setDescription((prev) => prev + (prev ? ' ' : '') + t)}
                  currentValue={description}
                  appendMode
                  disabled={submitting}
                  className="!min-h-11 !min-w-11 shrink-0 !rounded-none !border-line-light !bg-paper-2 !text-ink hover:!bg-paper-3 motion-reduce:transition-none"
                />
              </div>
              {shouldShowError('description') && (
                <p className="flex items-center gap-1.5 text-danger text-xs mt-1.5" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  {getFieldError('description')}
                </p>
              )}
            </div>

            <div>
              <label className={labelClass}>Photos (optional)</label>
              {/* Same camera-button pattern as DVIR / Equipment: the native
                  file input is visually hidden (its intrinsic width overflowed
                  phone viewports) and a 44px label is the tap target. */}
              <div className="space-y-2">
                {[0, 1, 2].map((i) => {
                  const inputId = `near-miss-photo-${i}`;
                  const file = pendingPhotos[i];
                  return (
                    <div key={i} className="flex min-w-0 items-center gap-2">
                      <input
                        id={inputId}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="peer sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          handlePhotoChange(i, f ?? null);
                        }}
                        aria-label={`Upload photo ${i + 1}`}
                      />
                      <label
                        htmlFor={inputId}
                        className={cn(
                          'flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-none border px-3 py-2 text-sm transition-colors duration-150 motion-reduce:transition-none peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ember',
                          file
                            ? 'border-ember bg-ember/10 text-ember'
                            : 'border-line-light bg-paper-2 text-ink hover:border-ink-2 hover:bg-paper-3',
                        )}
                      >
                        <Camera className="h-4 w-4 shrink-0 text-ink-2" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          {file ? file.name : `Add photo ${i + 1}`}
                        </span>
                      </label>
                      {file && (
                        <button
                          type="button"
                          onClick={() => handlePhotoChange(i, null)}
                          className="tap-44 relative shrink-0 min-h-11 min-w-11 rounded-none px-2 py-2 text-xs text-danger transition-colors duration-150 hover:bg-paper-3 motion-reduce:transition-none"
                          aria-label={`Remove photo ${i + 1}`}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="near-miss-suggestedCorrectiveAction" className={labelClass}>Suggested corrective action (optional)</label>
              <textarea
                id="near-miss-suggestedCorrectiveAction"
                  value={suggestedCorrectiveAction}
                onChange={(e) => setSuggestedCorrectiveAction(e.target.value)}
                placeholder="What could prevent this?"
                rows={2}
                className={cn(inputBase, 'min-h-[80px] resize-none')}
              />
            </div>

            <div>
              <label htmlFor="near-miss-signature" className={labelClass}>Signature <span className="text-danger">*</span></label>
              <input
                type="text"
                id="near-miss-signature"
                  value={signature}
                onChange={(e) => setSignature(e.target.value)}
                onBlur={() => handleFieldBlur('signature')}
                placeholder="Type your full name"
                className={cn(
                  'min-h-[48px]',
                  inputBase,
                  shouldShowError('signature') && inputError
                )}
                aria-invalid={shouldShowError('signature') || undefined}
                autoComplete="name"
              />
              {shouldShowError('signature') && (
                <p className="flex items-center gap-1.5 text-danger text-xs mt-1.5" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
                  {getFieldError('signature')}
                </p>
              )}
              <p className="text-xs text-ink-2 mt-2 break-words">
                Email: <span className="text-ink">{reporterEmail || '—'}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="cta-ember cta-shape-leaf flex min-h-12 w-full items-center justify-center gap-2 border px-5 py-3 font-semibold text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed motion-reduce:transition-none"
          >
            {submitting ? <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
            Submit Report
          </button>
        </motion.div>
      </div>

      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="near_miss"
        onContinue={() => {
          setShowCelebration(false);
          setCategory('');
          setDescription('');
          setLocation('');
          setLatitude(null);
          setLongitude(null);
          setSuggestedCorrectiveAction('');
          setPendingPhotos([null, null, null]);
          setSignature('');
          clearErrors();
        }}
        title="Near-Miss Reported!"
        message="Thank you for reporting — proactive reporting prevents future incidents."
        userName={fullName || undefined}
      />
    </DashboardLayout>
  );
}
