import DashboardLayout from "../../layouts/DashboardLayout";
import { motion, useReducedMotion } from "framer-motion";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { formToast } from "../../lib/formToast";
import { useRTOSubmission, useRTOUserProfile } from "../../hooks/rto";
import { useFormValidation, type ValidationRule } from "../../hooks/useFormValidation";
import { DateField, TimeField } from "../../components/forms/GlassyPickers";
import { AlertCircle, CalendarDays, Clock, ChevronDown } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleDashboard } from "../../lib/navigation";
import { FormSuccessCelebration } from "../../components/forms/FormSuccessCelebration";
import {
  trackFormStarted,
  createFormTimer,
} from "../../lib/telemetry";

const FIELD = "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors duration-150 motion-reduce:transition-none [color-scheme:light]";
const LABEL = "type-instrument block text-ink-2 mb-2";
const PICKER_FRAME = "relative min-w-0 [&_.relative.group>[aria-hidden]]:hidden [&_input]:!pl-3 [&_input]:!pr-9 [&_input::-webkit-calendar-picker-indicator]:opacity-0";
const PICKER_CONTAINER = "min-w-0 text-ink [&_p]:text-ink-2 [&_svg]:text-ink-2";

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

export default function RequestTimeOff() {
  const reduceMotion = useReducedMotion();
  const { user, fullName: userFullName, role } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: userFullName || "",
    email: "",
    phoneNumber: "",
    startDate: "",
    endDate: "",
    reason: "",
    notes: "",
  });

  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [totalDuration, setTotalDuration] = useState("");

  // Validation rules translated from rtoRequestSchema (src/schemas/rto.ts)
  // Do NOT pass the Zod schema directly — useFormValidation takes ValidationRule[]
  type FormShape = typeof formData;
  const validationRules = useMemo<ValidationRule<FormShape>[]>(() => [
    {
      field: "fullName",
      validator: (val: unknown) => {
        if (!val || !String(val).trim()) return "Full name is required";
        return null;
      },
    },
    {
      field: "phoneNumber",
      validator: (val: unknown) => {
        if (!val || !String(val).trim()) return "Phone number is required";
        const digits = String(val).replace(/\D/g, '');
        if (digits.length < 7) return "Enter a valid phone number";
        return null;
      },
    },
    {
      field: "startDate",
      validator: (val: unknown) => {
        if (!val || !String(val).trim()) return "Start date is required";
        return null;
      },
    },
    {
      field: "endDate",
      validator: (_val: unknown, form: unknown) => {
        const f = form as FormShape;
        if (!f.endDate) return "End date is required";
        if (!f.startDate) return null;
        return f.endDate >= f.startDate
          ? null
          : "Return date must be on or after start date";
      },
      validateOn: "change" as const,
    },
    {
      field: "reason",
      validator: (val: unknown) => {
        if (!val || !String(val).trim()) return "Reason is required";
        return null;
      },
    },
  ], []);

  const {
    shouldShowError,
    getFieldError,
    validateAll,
    handleFieldChange,
    markSubmitAttempted,
  } = useFormValidation(formData, validationRules, {
    validateOnChange: true,
    showErrorsAfterSubmitAttempt: false,
    formType: "rto",
  });

  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle"
  );
  // QA-003: Prevent duplicate submissions with atomic ref check
  const submittingRef = useRef(false);
  
  // Success celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const hasFullRange =
    Boolean(formData.startDate) &&
    Boolean(formData.endDate) &&
    Boolean(startTime) &&
    Boolean(endTime);

  // Telemetry: track form completion time
  const formTimer = useRef(createFormTimer());
  const submitFormRef = useRef<() => Promise<void>>();
  
  // Custom hooks for RTO operations
  const { submitRTO } = useRTOSubmission();
  const { profile: userProfile, loading: profileLoading } = useRTOUserProfile();

  // Track form_started on mount
  useEffect(() => {
    trackFormStarted({ form_type: 'rto' });
    formTimer.current.reset();
  }, []);

  // Populate form with user profile data
  useEffect(() => {
    if (!profileLoading && userProfile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData((prev) => ({
        ...prev,
        // Priority: profile.email → existing form value
        email: userProfile.email || prev.email,
        // Only auto-fill name if empty so user can override
        fullName: prev.fullName || userProfile.fullName || "",
      }));
    }
  }, [userProfile, profileLoading]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "endDate" || name === "startDate") {
      handleFieldChange("endDate" as keyof FormShape);
    }
  };

  useEffect(() => {
    // Need all four fields to calculate a proper total
    if (!startTime || !endTime || !formData.startDate || !formData.endDate) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTotalDuration("");
      return;
    }

    // Parse dates using split-and-construct to avoid UTC midnight off-by-one
    const [sy, sm, sd] = formData.startDate.split("-").map(Number);
    const [ey, em, ed] = formData.endDate.split("-").map(Number);

    if ([sy, sm, sd, ey, em, ed].some((v) => Number.isNaN(v))) {
      setTotalDuration("");
      return;
    }

    const startDay = new Date(sy, sm - 1, sd);
    const endDay = new Date(ey, em - 1, ed);

    const oneDayMs = 24 * 60 * 60 * 1000;
    let diffDays =
      Math.floor((endDay.getTime() - startDay.getTime()) / oneDayMs) + 1; // inclusive of both start & end dates

    if (diffDays < 1) diffDays = 1;

    // Daily time span
    const startTimeDate = new Date(`1970-01-01T${startTime}:00`);
    const endTimeDate = new Date(`1970-01-01T${endTime}:00`);

    let dailyMs = endTimeDate.getTime() - startTimeDate.getTime();
    // Handle overnight spans (e.g. 22:00 → 06:00 next day)
    if (dailyMs < 0) dailyMs += oneDayMs;

    const totalMs = dailyMs * diffDays;

    const totalHours = Math.floor(totalMs / (1000 * 60 * 60));
    const minutes = Math.floor(
      (totalMs % (1000 * 60 * 60)) / (1000 * 60)
    );

    setTotalDuration(
      `${diffDays} day${diffDays > 1 ? "s" : ""} · ${totalHours}h ${minutes}m`
    );
  }, [startTime, endTime, formData.startDate, formData.endDate]);

  const submitForm = useCallback(async () => {
    // QA-003: Prevent duplicate submissions - atomic check using ref to prevent race condition
    if (submittingRef.current || status === "loading") {
      return;
    }
    submittingRef.current = true; // Set ref immediately (atomic)
    setStatus("loading");
    await formToast.submitting("Submitting your time-off request...");

    const result = await submitRTO(
      {
        ...formData,
        startTime,
        endTime,
        totalDuration,
      },
      user?.id,
      formTimer.current
    );

    if (result.success) {
      // Dismiss loading toast before showing celebration
      formToast.dismiss();

      setStatus("success");
      submittingRef.current = false; // QA-003: Reset ref on success
      
      // Reset form
      setFormData({
        fullName: "",
        email: "",
        phoneNumber: "",
        startDate: "",
        endDate: "",
        reason: "",
        notes: "",
      });
      setStartTime("");
      setEndTime("");
      setTotalDuration("");
      
      // Show success celebration
      setShowCelebration(true);
    } else {
      setStatus("error");
      formToast.error(
        "Submission Failed",
        result.error || "Something went wrong. Please try again.",
        { onRetry: () => submitFormRef.current?.() }
      );
      
      setTimeout(() => {
        setStatus("idle");
        submittingRef.current = false; // QA-003: Reset ref after error timeout
      }, 3000);
    }
  }, [formData, startTime, endTime, totalDuration, user?.id, submitRTO, status]);

  // Store submitForm in ref to avoid circular dependency
  useEffect(() => {
    submitFormRef.current = submitForm;
  }, [submitForm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    markSubmitAttempted();
    const { isValid } = validateAll();
    if (!isValid) {
      formToast.error("Validation Error", "Please fix the highlighted fields before submitting.");
      return;
    }
    await submitForm();
  };
  
  // Handle celebration continue
  const handleCelebrationContinue = useCallback(() => {
    setShowCelebration(false);
    setStatus("idle");
    navigate(getRoleDashboard(role));
  }, [navigate, role]);

  return (
    <DashboardLayout title="Request Time Off" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 pb-10 sm:px-8">
        <header className="relative border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
          <FrameTicks />
          <p className="type-instrument mb-3 text-bone-2">Submit a Time-Off Request</p>
          <h1 className="type-novel text-[clamp(2rem,5vw,3.5rem)]">Request Time <span className="type-editorial-alt">Off</span></h1>
        </header>
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0.15 : 0.45 }}
          className="relative border border-line-light bg-paper p-5 text-ink sm:p-8 [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.32)]"
        >
          <FrameTicks />
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Name, Email & Phone */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="rto-fullName" className={LABEL}>
                  Full Name
                </label>
                <input
                  type="text"
                  id="rto-fullName"
                  name="fullName"
                  autoComplete="name"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                  className={FIELD}
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label htmlFor="rto-email" className={LABEL}>
                  Email
                </label>
                <input
                  type="email"
                  id="rto-email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  readOnly
                  className={FIELD}
                  placeholder="you@atts.com"
                />
              </div>
              <div>
                <label htmlFor="rto-phoneNumber" className={LABEL}>
                  Phone Number
                </label>
                <input
                  type="tel"
                  id="rto-phoneNumber"
                  name="phoneNumber"
                  autoComplete="tel"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  required
                  className={FIELD}
                  placeholder="(555) 123-4567"
                />
              </div>
            </div>

            {/* Date & Time - all in one grid on larger screens */}
            <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 lg:grid-cols-4">
              <div className={PICKER_FRAME}>
                <DateField
                  className={FIELD}
                  labelClassName={LABEL}
                  containerClassName={PICKER_CONTAINER}
                  label="Start Date"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                  helperText="First day off"
                  required
                />
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-ink-2" />
              </div>
              <div>
                <div className={PICKER_FRAME}>
                  <DateField
                    className={FIELD}
                    labelClassName={LABEL}
                    containerClassName={PICKER_CONTAINER}
                    label="End Date"
                    name="endDate"
                    value={formData.endDate}
                    onChange={handleChange}
                    helperText="Last day off"
                    required
                    min={formData.startDate || undefined}
                  />
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-ink-2" />
                </div>
                {shouldShowError("endDate" as keyof FormShape) && (
                  <p role="alert" className="mt-1 flex items-center gap-1 text-xs text-danger">
                    <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
                    {getFieldError("endDate" as keyof FormShape)}
                  </p>
                )}
              </div>
              <div className={PICKER_FRAME}>
                <TimeField
                  className={FIELD}
                  labelClassName={LABEL}
                  containerClassName={PICKER_CONTAINER}
                  label={
                    <>
                      Start Time<span className="ml-0.5 text-danger">*</span>
                    </>
                  }
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  helperText="Coverage begins"
                  required
                />
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-ink-2" />
              </div>
              <div className={PICKER_FRAME}>
                <TimeField
                  className={FIELD}
                  labelClassName={LABEL}
                  containerClassName={PICKER_CONTAINER}
                  label={
                    <>
                      End Time<span className="ml-0.5 text-danger">*</span>
                    </>
                  }
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  helperText="Coverage ends"
                  required
                />
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-[2.35rem] h-4 w-4 text-ink-2" />
              </div>
            </div>

            {hasFullRange && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                className="grid grid-cols-1 gap-3 md:grid-cols-2"
              >
                <div className="rounded-none border border-line-light bg-paper-2 p-2.5 sm:p-3 flex items-center gap-2 sm:gap-3">
                  <div className="p-2 rounded-none bg-paper-3 border border-line-light">
                    <CalendarDays className="w-4 h-4 text-ink-2" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                      Starts
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-ink break-words">
                      {formatFriendlyDate(formData.startDate)} · {formatFriendlyTime(startTime)}
                    </p>
                  </div>
                </div>
                <div className="rounded-none border border-line-light bg-paper-2 p-2.5 sm:p-3 flex items-center gap-2 sm:gap-3">
                  <div className="p-2 rounded-none bg-paper-3 border border-line-light">
                    <Clock className="w-4 h-4 text-ink-2" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                      Returns
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-ink break-words">
                      {formatFriendlyDate(formData.endDate)} · {formatFriendlyTime(endTime)}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {totalDuration && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                className="bg-surface-1 border border-bone/25 rounded-none px-4 py-3"
              >
                <p className="font-mono tabular-nums text-bone text-sm">
                  Total: {totalDuration}
                </p>
              </motion.div>
            )}

            {/* Reason & Notes side by side on larger screens */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="rto-reason" className={LABEL}>
                  Reason for Request
                </label>
                <textarea
                  id="rto-reason"
                  name="reason"
                  value={formData.reason}
                  onChange={handleChange}
                  rows={2}
                  required
                  className={FIELD + " resize-y"}
                  placeholder="Why you need time off"
                />
              </div>
              <div>
                <label htmlFor="rto-notes" className={LABEL}>
                  Notes <span className="text-ink-2">(optional)</span>
                </label>
                <textarea
                  id="rto-notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={2}
                  className={FIELD + " resize-y"}
                  placeholder="Extra details"
                />
              </div>
            </div>

            <button
              type="submit"
              data-testid="rto-submit-button"
              disabled={status === "loading"}
              className="cta-ember cta-shape-leaf flex min-h-12 w-full items-center justify-center gap-2 border px-5 py-3 font-semibold text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed motion-reduce:transition-none"
              aria-label={status === "loading" ? "Submitting request" : "Submit time-off request"}
            >
              {status === "loading"
                ? "Submitting..."
                : status === "success"
                ? "Submitted ✓"
                : "Submit Request"}
            </button>

          </form>
        </motion.div>
      </div>
      
      {/* Success Celebration */}
      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="rto"
        title="Request Submitted!"
        message="Your time-off request has been submitted and is pending approval. You'll be notified once it's reviewed."
        onContinue={handleCelebrationContinue}
        userName={userFullName || undefined}
      />
    </DashboardLayout>
  );
}

function formatFriendlyDate(value: string) {
  if (!value) return "—";
  const [datePart] = value.split("T");
  if (!datePart) return value;
  const [yearStr, monthStr, dayStr] = datePart.split("-");
  const y = Number(yearStr);
  const m = Number(monthStr);
  const d = Number(dayStr);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d) || m < 1 || m > 12 || d < 1 || d > 31) {
    return value;
  }
  // Construct in local timezone to avoid UTC midnight off-by-one
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatFriendlyTime(value: string) {
  if (!value) return "—";
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}
