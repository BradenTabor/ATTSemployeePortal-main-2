import { type ComponentType, useState, useRef, useCallback, useEffect } from "react";
import { MapPin, Loader2, CheckCircle2, AlertTriangle, Camera, X, ChevronDown, ChevronUp, ImageIcon, WifiOff } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "../../../lib/utils";
import { DateField, TimeField } from "../GlassyPickers";
import { LocationInputField } from "../LocationInputField";
import { ContactTemplatePicker } from "../ContactTemplatePicker";
import { SavedLocationPicker } from "../SavedLocationPicker";
import { useJSAPhotoUpload, MAX_JSA_PHOTOS } from "../../../hooks/jsa/useJSAPhotoUpload";
import { formToast } from "../../../lib/formToast";
import { isOnline } from "../../../lib/offlineQueue";
import { logger } from "../../../lib/logger";

type JobInfoFields = {
  jobDate: string;
  callInTime: string;
  callOutTime: string;
  workLocation: string;
  circuitNumber: string;
  nearestHospital: string;
  nearestClinic: string;
  ocContact: string;
  docContact: string;
  gfContact: string;
  safetyContact: string;
  status: "draft" | "completed";
};

interface StepJobInfoProps {
  form: JobInfoFields;
  onInputChange: (key: keyof JobInfoFields, value: string) => void;
  isLoading?: boolean;
  errors?: Partial<Record<keyof JobInfoFields, string | undefined>>;
  onFieldBlur?: (field: keyof JobInfoFields) => void;
  /** Current JSA photo storage paths. */
  jsaPhotoPaths?: string[];
  /** Callback when photo paths change (add or remove). */
  onJsaPhotoPathsChange?: (paths: string[]) => void;
}

const FRAME_TICKS = (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
    <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
    <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
    <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
    <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
  </div>
);

// Completion indicator for filled fields
function FieldCheckmark({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="field-checkmark"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="absolute right-3 top-1/2 -translate-y-1/2"
        >
          <CheckCircle2 className="w-4 h-4 text-ember" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface InputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  icon?: ComponentType<{ className?: string }>;
  required?: boolean;
  className?: string;
  showCheckmark?: boolean;
  error?: string;
  onBlur?: () => void;
  fieldId?: string;
}

function InputField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  icon: Icon,
  required,
  className,
  showCheckmark = true,
  error,
  onBlur,
  fieldId,
}: InputFieldProps) {
  const isFilled = value?.trim().length > 0;
  const hasError = !!error;

  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={fieldId} className="flex items-center gap-1 text-xs font-medium text-ink-2 mb-1.5 uppercase font-mono tracking-[0.14em]">
        <span>
          {label}
          {required && <span className="text-ember ml-0.5">*</span>}
        </span>
        {/* Mini checkmark next to label when filled */}
        {isFilled && showCheckmark && !hasError && (
          <motion.span
            initial={false}
            animate={{ opacity: 1 }}
            className="text-ember"
          >
            <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          </motion.span>
        )}
      </label>
      <div className="relative">
        {Icon && (
          <Icon className={cn(
            "absolute left-2.5 sm:left-3 top-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 -translate-y-1/2 transition-colors motion-reduce:transition-none z-10",
            hasError ? "text-danger" : "text-ink-2"
          )} />
        )}
        <input
          id={fieldId}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          required={required}
          className={cn(
            "min-h-11 w-full min-w-0 rounded-none border bg-paper px-2.5 py-2 sm:px-3 sm:py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-1 transition-colors motion-reduce:transition-none",
            Icon ? "pl-8 sm:pl-9" : "",
            hasError
              ? "border-danger focus-visible:ring-ember focus-visible:border-danger"
              : isFilled && showCheckmark
              ? "pr-8 sm:pr-9 border-line-light focus-visible:ring-ember focus-visible:border-ember"
              : "border-line-light focus-visible:ring-ember focus-visible:border-ember"
          )}
          aria-invalid={hasError}
          aria-describedby={hasError && fieldId ? `${fieldId}-error` : undefined}
        />
        {/* Checkmark inside input when filled */}
        {showCheckmark && !hasError && <FieldCheckmark visible={isFilled} />}
        {/* Error icon */}
        {hasError && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <AlertTriangle className="w-4 h-4 text-danger" />
          </div>
        )}
      </div>
      {/* Error message */}
      <AnimatePresence>
        {hasError && (
          <motion.p
            key="field-error"
            transition={{ duration: 0.15 }}
            id={fieldId ? `${fieldId}-error` : undefined}
            role="alert"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-sm text-danger mt-1 flex items-center gap-1"
          >
            <AlertTriangle className="w-3 h-3" />
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Paper JSA Photo Upload Section
// ---------------------------------------------------------------------------

interface PhotoThumbnailProps {
  path: string;
  onRemove: () => void;
  isRemoving: boolean;
  /** Resolves storage path to a display URL (signed). Used so we can share hook and handle errors. */
  getSignedUrl: (path: string) => Promise<string | null>;
}

function PhotoThumbnail({ path, onRemove, isRemoving, getSignedUrl }: PhotoThumbnailProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    getSignedUrl(path)
      .then((signedUrl) => {
        if (signedUrl?.startsWith('blob:')) {
          objectUrl = signedUrl;
          if (cancelled) URL.revokeObjectURL(signedUrl);
        }
        if (!cancelled) {
          setLoadError(false);
          if (signedUrl) setUrl(signedUrl);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(true);
          logger.error("[StepJobInfo] Photo thumbnail load failed", path, err);
        }
      });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path, getSignedUrl]);

  return (
    <motion.div
      transition={{ duration: 0.15 }}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative group rounded-none overflow-hidden border border-line-light bg-paper-2 w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0"
    >
      {url && !loadError ? (
        <img
          src={url}
          alt="Paper JSA page"
          className="w-full h-full object-cover"
          onError={() => setLoadError(true)}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 p-1">
          {loadError ? (
            <>
              <AlertTriangle className="w-5 h-5 text-danger shrink-0" aria-hidden />
              <span className="text-xs text-ink-2 text-center leading-tight">Load failed</span>
            </>
          ) : (
            <Loader2 className="w-4 h-4 text-ink-2 animate-spin motion-reduce:animate-none" />
          )}
        </div>
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={isRemoving}
        className="absolute top-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-none border-b border-l border-line-light bg-paper text-ink transition-colors motion-reduce:transition-none hover:bg-paper-3 hover:text-danger"
        aria-label="Remove photo"
      >
        {isRemoving ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
        ) : (
          <X className="w-3.5 h-3.5" />
        )}
      </button>
    </motion.div>
  );
}

export interface PaperJsaUploadProps {
  photoPaths: string[];
  onPathsChange: (paths: string[]) => void;
  /** When true, show "Required" and keep section expanded by default when empty */
  required?: boolean;
}

export function PaperJsaUpload({ photoPaths, onPathsChange, required }: PaperJsaUploadProps) {
  const [isOpen, setIsOpen] = useState(photoPaths.length > 0 || required === true);
  const [uploading, setUploading] = useState(false);
  const [removingPath, setRemovingPath] = useState<string | null>(null);
  const [failedFiles, setFailedFiles] = useState<Array<{ name: string; error: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadMultiple, deletePhoto, getSignedUrl } = useJSAPhotoUpload();

  const online = isOnline();
  const remainingSlots = MAX_JSA_PHOTOS - photoPaths.length;

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    setFailedFiles([]);

    try {
      const result = await uploadMultiple(files, photoPaths, true);

      if (result.successful.length > 0) {
        const newPaths = [...photoPaths, ...result.successful];
        onPathsChange(newPaths);
        formToast.success(
          "Photo Saved on Device",
          result.successful.length === 1
            ? "Your photo is ready. Submit the JSA to upload it or queue it for reconnection."
            : `${result.successful.length} photos are ready to submit with your JSA.`
        );
      }

      if (result.failed.length > 0) {
        setFailedFiles(
          result.failed.map((f) => ({
            name: f.file.name,
            error: f.error.message,
          }))
        );
      }
    } catch (err) {
      logger.error("[StepJobInfo] Photo upload failed", err);
      const message = err instanceof Error ? err.message : "Photo upload failed. Please try again.";
      formToast.error("Upload Failed", message);
    } finally {
      // Safari can invalidate a file when its input is cleared before reading.
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploading(false);
    }
  }, [photoPaths, onPathsChange, uploadMultiple]);

  const handleRemove = useCallback(async (path: string) => {
    setRemovingPath(path);
    try {
      await deletePhoto(path);
      onPathsChange(photoPaths.filter((p) => p !== path));
    } catch (err) {
      logger.error("[StepJobInfo] Remove photo failed", path, err);
      formToast.error("Remove Failed", "Failed to remove photo. Please try again.");
    } finally {
      setRemovingPath(null);
    }
  }, [photoPaths, onPathsChange, deletePhoto]);

  return (
    <div className="relative rounded-none border border-line-light bg-paper text-ink [--canopy-disabled-text:var(--ink-2)]">
      {FRAME_TICKS}
      {/* Header / toggle */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-11 w-full flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3 text-left hover:bg-paper-2 transition-colors motion-reduce:transition-none"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Camera className="w-4 h-4 shrink-0 text-ink-2" />
          <span className="text-sm font-medium text-ink">
            Attach Paper JSA Form
          </span>
          <span className={cn(
            "border border-line-light px-1.5 py-1 font-mono text-xs uppercase tracking-wide",
            required ? "text-ember" : "text-ink-2"
          )}>
            {required ? "Required" : "Optional"}
          </span>
          {photoPaths.length > 0 && (
            <span className="text-sm px-1.5 py-0.5 rounded-none border border-line-light bg-paper-2 text-ink font-mono">
              {photoPaths.length}/{MAX_JSA_PHOTOS}
            </span>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-ink-2" />
        ) : (
          <ChevronDown className="w-4 h-4 text-ink-2" />
        )}
      </button>

      {/* Collapsible content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="photo-upload-content"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 sm:px-4 sm:pb-4 space-y-3">
              {/* Offline guard */}
              {!online && (
                <div className="flex items-center gap-2 text-ink text-sm p-2 rounded-none border border-line-light bg-paper-2">
                  <WifiOff className="w-3.5 h-3.5 flex-shrink-0" />
                  Photos are saved on this device and will upload when your JSA syncs.
                </div>
              )}

              {/* Upload button */}
              {remainingSlots > 0 && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className={cn(
                      "w-full min-h-11 flex items-center justify-center gap-2 rounded-none border border-dashed px-4 py-4 sm:py-5 transition-colors motion-reduce:transition-none text-sm",
                      uploading
                        ? "border-line-light text-ink-2 cursor-wait"
                        : "border-line-light text-ink-2 hover:border-ink hover:text-ink hover:bg-paper-3 cursor-pointer"
                    )}
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-4 h-4" />
                        Take Photo or Choose File
                      </>
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={uploading}
                    aria-label="Add photos for JSA (take photo or choose file)"
                  />
                  <p className="text-sm leading-relaxed text-ink-2 text-center">
                    Photos are compressed for upload. Retain originals if uncompressed copies are needed.
                  </p>
                </div>
              )}

              {/* Max reached message */}
              {remainingSlots <= 0 && (
                <p className="text-sm text-ink-2 text-center py-2">
                  Maximum {MAX_JSA_PHOTOS} photos reached.
                </p>
              )}

              {/* Failed uploads */}
              <AnimatePresence>
                {failedFiles.length > 0 && (
                  <motion.div
                    key="photo-upload-errors"
                    transition={{ duration: 0.15 }}
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-1"
                  >
                    {failedFiles.map((f, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-sm text-danger p-2 rounded-none border border-danger bg-danger/5"
                      >
                        <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{f.name}: {f.error}</span>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Photo thumbnails */}
              {photoPaths.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <AnimatePresence mode="sync">
                    {photoPaths.map((path) => (
                      <PhotoThumbnail
                        key={path}
                        path={path}
                        onRemove={() => handleRemove(path)}
                        isRemoving={removingPath === path}
                        getSignedUrl={getSignedUrl}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main StepJobInfo component
// ---------------------------------------------------------------------------

export function StepJobInfo({ form, onInputChange, isLoading, errors, onFieldBlur, jsaPhotoPaths, onJsaPhotoPathsChange }: StepJobInfoProps) {
  return (
    <div className="space-y-4 text-ink [--canopy-disabled-text:var(--ink-2)]">
      {/* Paper JSA Photo Upload */}
      {onJsaPhotoPathsChange && (
        <PaperJsaUpload
          photoPaths={jsaPhotoPaths || []}
          onPathsChange={onJsaPhotoPathsChange}
        />
      )}

      {isLoading && (
        <div className="flex items-center gap-2 text-ink text-sm p-2 sm:p-3 rounded-none border border-line-light bg-paper-2">
          <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin motion-reduce:animate-none" />
          Loading existing data...
        </div>
      )}

      {/* Schedule */}
      <div className="relative flex flex-col gap-4 border border-line-light bg-paper p-4 sm:p-5">
        {FRAME_TICKS}
        <p className="border-b border-line-light pb-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-ink-2">
          Schedule
        </p>
        <div className="grid gap-3 sm:gap-4 sm:grid-cols-3">
          <DateField
            label="Job Date"
            value={form.jobDate || ""}
            onValueChange={(value) => onInputChange("jobDate", value)}
            helperText="Crew on site"
            required
          />
          <TimeField
            label="Call-in"
            value={form.callInTime || ""}
            onValueChange={(value) => onInputChange("callInTime", value)}
            helperText="AM briefing"
          />
          <TimeField
            label="Call-out"
            value={form.callOutTime || ""}
            onValueChange={(value) => onInputChange("callOutTime", value)}
            helperText="Est. completion"
          />
        </div>
      </div>

      {/* Location */}
      <div className="relative flex flex-col gap-4 border border-line-light bg-paper p-4 sm:p-5">
        {FRAME_TICKS}
        <p className="border-b border-line-light pb-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-ink-2">
          Location
        </p>

        {/* Saved Locations Quick-Pick */}
        <SavedLocationPicker
          currentValues={{
            workLocation: form.workLocation,
            nearestHospital: form.nearestHospital,
            nearestClinic: form.nearestClinic,
            circuitNumber: form.circuitNumber,
          }}
          onApply={(values) => {
            onInputChange("workLocation", values.workLocation);
            onInputChange("nearestHospital", values.nearestHospital);
            onInputChange("nearestClinic", values.nearestClinic);
            onInputChange("circuitNumber", values.circuitNumber);
          }}
        />

        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
          <InputField
            label="Work Location"
            icon={MapPin}
            value={form.workLocation}
            onChange={(value) => onInputChange("workLocation", value)}
            onBlur={() => onFieldBlur?.("workLocation")}
            placeholder="Street, city, project"
            required
            error={errors?.workLocation}
            fieldId="workLocation"
          />
          <InputField
            label="Circuit #"
            value={form.circuitNumber}
            onChange={(value) => onInputChange("circuitNumber", value)}
            placeholder="Circuit number"
          />
        </div>
        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
          <LocationInputField
            label="Nearest Hospital"
            value={form.nearestHospital}
            onChange={(value) => onInputChange("nearestHospital", value)}
            locationType="hospital"
            placeholder="Hospital name"
          />
          <LocationInputField
            label="Nearest Clinic"
            value={form.nearestClinic}
            onChange={(value) => onInputChange("nearestClinic", value)}
            locationType="clinic"
            placeholder="Clinic name"
          />
        </div>
      </div>

      {/* Emergency Contacts */}
      <div className="relative flex flex-col gap-4 border border-line-light bg-paper p-4 sm:p-5">
        {FRAME_TICKS}
        <p className="border-b border-line-light pb-3 font-mono text-xs font-medium uppercase tracking-[0.14em] text-ink-2">
          Emergency Contacts
        </p>

        {/* Contact Template Quick-Fill */}
        <ContactTemplatePicker
          currentContacts={{
            oc: form.ocContact,
            doc: form.docContact,
            gf: form.gfContact,
            safety: form.safetyContact,
          }}
          onApply={(contacts) => {
            onInputChange("ocContact", contacts.oc);
            onInputChange("docContact", contacts.doc);
            onInputChange("gfContact", contacts.gf);
            onInputChange("safetyContact", contacts.safety);
          }}
        />

        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
          <InputField
            label="OC Contact"
            type="tel"
            required
            value={form.ocContact}
            onChange={(value) => onInputChange("ocContact", value)}
            onBlur={() => onFieldBlur?.("ocContact")}
            placeholder="Name · 870-555-1234"
            error={errors?.ocContact}
            fieldId="ocContact"
          />
          <InputField
            label="DOC Tel"
            type="tel"
            required
            value={form.docContact}
            onChange={(value) => onInputChange("docContact", value)}
            onBlur={() => onFieldBlur?.("docContact")}
            placeholder="870-555-5678"
            error={errors?.docContact}
            fieldId="docContact"
          />
          <InputField
            label="GF Contact"
            type="tel"
            required
            value={form.gfContact}
            onChange={(value) => onInputChange("gfContact", value)}
            onBlur={() => onFieldBlur?.("gfContact")}
            placeholder="Name · 870-555-2468"
            error={errors?.gfContact}
            fieldId="gfContact"
          />
          <InputField
            label="Safety Tel"
            type="tel"
            required
            value={form.safetyContact}
            onChange={(value) => onInputChange("safetyContact", value)}
            onBlur={() => onFieldBlur?.("safetyContact")}
            placeholder="870-555-1357"
            error={errors?.safetyContact}
            fieldId="safetyContact"
          />
        </div>
      </div>
    </div>
  );
}
