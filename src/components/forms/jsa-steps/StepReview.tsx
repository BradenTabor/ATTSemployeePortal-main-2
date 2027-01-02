import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CloudSun,
  Edit3,
  HardHat,
  ImageIcon,
  Info,
  Loader2,
  Wind,
  Zap,
  PenLine,
  TrendingUp,
  Shield,
  FileCheck,
  Users,
  X,
} from "lucide-react";
import { cn } from "../../../lib/utils";
import type { JsaSpan } from "./StepSpans";
import { ObserverSignatureCapture } from "../ObserverSignatureCapture";
import { JsaUserSelector } from "../JsaUserSelector";
import type { ObserverSignature, SharedUser } from "../../../pages/forms/DailyJSAForm";
import { supabase } from "../../../lib/supabaseClient";
import { SIGNED_URL_EXPIRY } from "../../../hooks/jsa/useJSAPhotoUpload";
import { Z } from "@/lib/zIndex";

type ConditionState = "good" | "needs_replaced";

interface PpeState {
  required: boolean;
  condition: ConditionState;
}

interface StatusLogEntry {
  status: "draft" | "completed";
  timestamp: string;
}

interface StepReviewProps {
  form: {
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
    jobsPerformed: string[];
    jobsOther: string;
    ppe: Record<string, PpeState>;
    weatherConditions: Record<string, boolean>;
    weatherModifiers: Record<string, boolean>;
    weatherHazards: string;
    hazardsPresent: Record<string, boolean>;
    trafficHazards: Record<string, boolean>;
    trafficSetup: Record<string, boolean>;
    spans: JsaSpan[];
    notes: string;
    employeeSignature: string;
    employeeSignaturePath: string;
    jsaPhotoPaths: string[];
    observerSignatures: ObserverSignature[];
    sharedWithUsers: SharedUser[];
    status: "draft" | "completed";
    createdAt: string | null;
    updatedAt: string | null;
    statusChangedAt: string | null;
    completedAt: string | null;
    statusHistory: StatusLogEntry[];
  };
  onInputChange: (key: "notes" | "employeeSignature", value: string) => void;
  onAddObserver: (observer: ObserverSignature) => void;
  onDeleteObserver: (timestamp: string) => void;
  onSharedUsersChange: (users: SharedUser[]) => void;
  onStatusChange: (status: "draft" | "completed") => void;
  onGoToStep: (step: number) => void;
  isEditMode: boolean;
  /** Shared progress (0-100) computed by DailyJSAForm so header and review always agree */
  progress?: number;
  errors?: {
    employeeSignature?: string;
    spans?: string;
  };
  onFieldBlur?: (field: "employeeSignature") => void;
}

const JOB_LABELS: Record<string, string> = {
  jarraff: "Jarraff Trimmer",
  bucket_truck: "Bucket Truck",
  chip_truck: "Chip Truck",
  geo_boy: "Geo Boy Mulcher",
  skid_steer: "Skid Steer",
  climbing: "Climbing",
};

const WEATHER_LABELS: Record<string, string> = {
  sunny: "Sunny",
  rain: "Rain",
  overcast: "Overcast",
  windy: "Windy",
  hot_dry: "Hot / Dry",
  wet: "Wet",
  cold: "Cold",
  ice_snow: "Ice / Snow",
};

function formatDate(value?: string | null) {
  if (!value) return "—";
  // Parse YYYY-MM-DD as a LOCAL calendar date so the displayed day matches the picker
  // (new Date('YYYY-MM-DD') parses as UTC midnight and shows the previous day in CST).
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const d = ymd
    ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
    : new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getActiveLabels(
  map: Record<string, boolean>,
  labels: Record<string, string>
): string[] {
  return Object.entries(map)
    .filter(([, active]) => active)
    .map(([key]) => labels[key] || key);
}

interface SummarySectionProps {
  title: string;
  icon: React.ReactNode;
  onEdit: () => void;
  children: React.ReactNode;
}

function CornerTicks({ dark = false }: { dark?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", dark ? "text-bone-2" : "text-ink")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

/** Photo thumbnails shown in review step when paper JSA images are attached. */
function PaperJsaPhotoReview({ paths, onEdit }: { paths: string[]; onEdit: () => void }) {
  // Store the paths key alongside urls so we can derive loading when paths change
  // without synchronous setState inside the effect.
  const [urlState, setUrlState] = useState<{
    pathsKey: string;
    urls: Map<string, string>;
  } | null>(null);

  const pathsKey = paths.join(",");

  useEffect(() => {
    let cancelled = false;
    supabase.storage
      .from("jsa-photos")
      .createSignedUrls(paths, SIGNED_URL_EXPIRY.display)
      .then(({ data }) => {
        if (cancelled) return;
        const map = new Map<string, string>();
        data?.forEach((item) => {
          if (item.signedUrl && item.path) map.set(item.path, item.signedUrl);
        });
        setUrlState({ pathsKey, urls: map });
      })
      .catch(() => { if (!cancelled) setUrlState({ pathsKey, urls: new Map() }); });
    return () => { cancelled = true; };
  }, [pathsKey, paths]);

  // Loading when we have no result yet or the result is for stale paths
  const loading = !urlState || urlState.pathsKey !== pathsKey;
  const urls = urlState?.urls ?? new Map<string, string>();

  return (
    <div className="relative rounded-none border border-line-light bg-paper text-ink">
      <CornerTicks />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-light bg-paper-2 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-ink" />
          <span className="text-sm font-semibold text-ink">
            Paper JSA Photos
          </span>
          <span className="border border-line-light px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink">
            {paths.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="cta-blueprint cta-shape-tab relative inline-flex min-h-11 shrink-0 items-center gap-1 border px-3 py-2 text-sm font-medium text-ink touch-manipulation"
        >
          <Edit3 className="w-3 h-3" />
          Edit
        </button>
      </div>
      <div className="px-3 py-2">
        {loading ? (
          <div className="flex min-h-16 items-center gap-2 text-sm text-ink-2 sm:min-h-20">
            <Loader2 className="w-3 h-3 motion-safe:animate-spin" />
            Loading photos...
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {paths.map((path) => {
              const url = urls.get(path);
              return (
                <div
                  key={path}
                  className="h-16 w-16 shrink-0 overflow-hidden rounded-none border border-line-light bg-paper-2 sm:h-20 sm:w-20"
                >
                  {url ? (
                    <img
                      src={url}
                      alt="Paper JSA page"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="w-4 h-4 text-ink-2" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        <p className="mt-2 text-sm text-ink-2">
          These photos will be included when this JSA is exported.
        </p>
      </div>
    </div>
  );
}

function SummarySection({
  title,
  icon,
  onEdit,
  children,
}: SummarySectionProps) {
  return (
    <div className="relative rounded-none border border-line-light bg-paper text-ink">
      <CornerTicks />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-light bg-paper-2 px-3 py-2">
        <div className="flex items-center gap-1.5">
          {icon}
          <span className="text-sm font-semibold text-ink">{title}</span>
        </div>
        <button
          type="button"
          onClick={onEdit}
          className="cta-blueprint cta-shape-tab relative inline-flex min-h-11 shrink-0 items-center gap-1 border px-3 py-2 text-sm font-medium text-ink touch-manipulation"
        >
          <Edit3 className="w-3 h-3" />
          Edit
        </button>
      </div>
      <div className="px-3 py-3 text-sm leading-relaxed break-words">{children}</div>
    </div>
  );
}

function ChipList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <span className="text-ink-2">None selected</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((item) => (
        <span
          key={item}
          className="inline-flex max-w-full items-center break-words rounded-none border border-line-light bg-paper-2 px-2 py-1 text-sm font-medium text-ink"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export function StepReview({
  form,
  onInputChange,
  onAddObserver,
  onDeleteObserver,
  onSharedUsersChange,
  onStatusChange,
  onGoToStep,
  isEditMode,
  progress,
  errors,
  onFieldBlur,
}: StepReviewProps) {
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [showUserSelector, setShowUserSelector] = useState(false);
  const [showCompleteConfirm, setShowCompleteConfirm] = useState(false);
  const completeConfirmCancelRef = useRef<HTMLButtonElement>(null);
  const sharedUserListRef = useRef<(HTMLDivElement | null)[]>([]);

  const jobLabels = form.jobsPerformed.map(
    (key) => JOB_LABELS[key] || key
  );
  if (form.jobsOther.trim()) {
    jobLabels.push(form.jobsOther);
  }

  const weatherLabels = useMemo(() => [
    ...getActiveLabels(form.weatherConditions, WEATHER_LABELS),
    ...getActiveLabels(form.weatherModifiers, WEATHER_LABELS),
  ], [form.weatherConditions, form.weatherModifiers]);

  const requiredPpe = Object.entries(form.ppe)
    .filter(([, state]) => state.required)
    .map(([key, state]) => `${key.replace(/_/g, " ")} · ${state.condition === "good" ? "Good" : "Replace"}`);

  const handleStatusChange = (nextStatus: "draft" | "completed") => {
    if (nextStatus === form.status) return;

    if (nextStatus === "completed") {
      setShowCompleteConfirm(true);
      return;
    }

    onStatusChange(nextStatus);
    setStatusToast("Draft. You can continue editing.");
    setTimeout(() => setStatusToast(null), 3000);
  };

  const handleCompleteConfirm = () => {
    setShowCompleteConfirm(false);
    onStatusChange("completed");
    setStatusToast("Completed. Save to finalize.");
    setTimeout(() => setStatusToast(null), 3000);
  };

  const handleCompleteCancel = () => {
    setShowCompleteConfirm(false);
    setStatusToast("Status unchanged.");
    setTimeout(() => setStatusToast(null), 3000);
  };

  useEffect(() => {
    if (showCompleteConfirm && completeConfirmCancelRef.current) {
      completeConfirmCancelRef.current.focus();
    }
  }, [showCompleteConfirm]);

  const filledSpans = form.spans.filter(
    (s) => s.location.trim() || s.hazards.trim()
  );

  // Calculate completion stats for summary card
  const completionStats = useMemo(() => {
    const hazardsCount = Object.values(form.hazardsPresent).filter(Boolean).length +
      Object.values(form.trafficHazards).filter(Boolean).length;
    const trafficSetupCount = Object.values(form.trafficSetup).filter(Boolean).length;
    const ppeCount = requiredPpe.length;
    const jobsCount = form.jobsPerformed.length + (form.jobsOther.trim() ? 1 : 0);
    
    // Calculate overall completion percentage
    let completedSections = 0;
    if (form.jobDate && form.workLocation.trim()) completedSections++;
    if (jobsCount > 0 && ppeCount > 0) completedSections++;
    if (weatherLabels.length > 0) completedSections++;
    if (hazardsCount > 0 || trafficSetupCount > 0) completedSections++;
    if (filledSpans.length > 0) completedSections++;
    if (form.employeeSignature.trim() || form.employeeSignaturePath) completedSections++;
    
    const isSubmitted = form.status === "completed";
    const completionPercent = isSubmitted
      ? 100
      : typeof progress === "number" && Number.isFinite(progress)
        ? Math.round(progress)
        : Math.round((completedSections / 6) * 100);
    
    return {
      hazardsCount,
      trafficSetupCount,
      ppeCount,
      jobsCount,
      spansCount: filledSpans.length,
      completionPercent,
      isComplete: isSubmitted || (completedSections >= 5 && (form.employeeSignature.trim() || !!form.employeeSignaturePath)),
    };
  }, [form, weatherLabels, filledSpans, progress, requiredPpe.length]);

  return (
    <div className="min-w-0 space-y-4 text-bone">
      {/* Accessible confirm dialog: Mark JSA as completed (replaces window.confirm) */}
      {createPortal(<AnimatePresence>
        {showCompleteConfirm && (
          <motion.div style={{ zIndex: Z.modal }}
            key="complete-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="step-review-complete-title"
            aria-describedby="step-review-complete-desc"
            initial={false}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 flex items-center justify-center bg-void/80 p-4"
            onClick={(e) => e.target === e.currentTarget && handleCompleteCancel()}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                handleCompleteCancel();
              }
            }}
          >
            <motion.div
              initial={false}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="relative max-h-[calc(100dvh-2rem)] w-full max-w-sm space-y-4 overflow-y-auto rounded-none border border-line-light bg-paper p-4 text-ink"
              onClick={(e) => e.stopPropagation()}
            >
              <CornerTicks />
              <p id="step-review-complete-title" className="text-sm font-semibold text-ink">
                Mark as completed?
              </p>
              <p id="step-review-complete-desc" className="text-sm text-ink-2">
                Mark this JSA as completed? You can still save to finalize.
              </p>
              <div className="flex gap-2 justify-end">
                <button
                  ref={completeConfirmCancelRef}
                  type="button"
                  onClick={handleCompleteCancel}
                  className="cta-blueprint cta-shape-tab min-h-11 border px-3 py-2 text-sm font-medium text-ink focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCompleteConfirm}
                  className="cta-ember cta-shape-leaf min-h-11 border px-3 py-2 text-sm font-semibold focus:outline-none"
                >
                  Mark completed
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {/* Completion Summary Card */}
      <motion.div
        initial={false}
        className={cn(
          "relative space-y-3 rounded-none border bg-surface-1 p-4 text-bone",
          completionStats.isComplete
            ? "border-ember"
            : "border-line-dark"
        )}
      >
        <CornerTicks dark />
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {completionStats.isComplete ? (
              <div className="rounded-none border border-line-dark bg-surface-2 p-1.5">
                <FileCheck className="w-4 h-4 text-bone" />
              </div>
            ) : (
              <div className="rounded-none border border-line-dark bg-surface-2 p-1.5">
                <TrendingUp className="w-4 h-4 text-bone" />
              </div>
            )}
            <span className="text-sm font-semibold text-bone">
              {form.status === "completed" ? "Submitted — Complete" : completionStats.isComplete ? "Ready to Submit" : "JSA Progress"}
            </span>
          </div>
          <span className="font-mono text-lg font-medium tabular-nums text-bone">
            {completionStats.completionPercent}%
          </span>
        </div>
        
        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-left">
            <p className="font-mono text-lg font-medium tabular-nums text-bone">{completionStats.hazardsCount}</p>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Hazards</p>
          </div>
          <div className="rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-left">
            <p className="font-mono text-lg font-medium tabular-nums text-bone">{completionStats.ppeCount}</p>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">PPE Items</p>
          </div>
          <div className="rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-left">
            <p className="font-mono text-lg font-medium tabular-nums text-bone">{completionStats.spansCount}</p>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Spans</p>
          </div>
          <div className="rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-left">
            <p className="font-mono text-lg font-medium tabular-nums text-bone">{completionStats.trafficSetupCount}</p>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Traffic Setup</p>
          </div>
        </div>
        
        {/* Progress bar */}
        <div className="relative h-1 overflow-hidden rounded-none bg-surface-3">
          <div
            className="absolute inset-y-0 left-0 bg-ember"
            style={{ width: `${completionStats.completionPercent}%` }}
          />
        </div>
        
        {/* Completion message */}
        <AnimatePresence mode="wait">
          {completionStats.isComplete ? (
            <motion.p
              key="complete"
              initial={false}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex items-start gap-1.5 text-sm text-bone-2"
            >
              <Shield className="w-3.5 h-3.5" />
              {form.status === "completed" ? "This JSA has been submitted and is complete. Editing updates the submitted record." : "All required sections complete. Sign below to finalize."}
            </motion.p>
          ) : (
            <motion.p
              key="incomplete"
              initial={false}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="text-sm text-bone-2"
            >
              Complete all sections and sign to submit your JSA.
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>

      {/* TRAPS Reminder */}
      <div className="relative space-y-1 rounded-none border border-line-light bg-paper p-3 text-sm leading-relaxed text-ink">
        <CornerTicks />
        <div className="flex items-center gap-1.5 mb-1">
          <AlertTriangle className="w-3.5 h-3.5 text-ink" />
          <span className="font-semibold text-ink cursor-help" title="Time Pressure, Rushing, Anxiety, Pressure to produce, Situational awareness">TRAPS Check</span>
        </div>
        <p>
          <span className="font-medium cursor-help" title="Time Pressure, Rushing, Anxiety, Pressure to produce, Situational awareness">TRAPS:</span> Time Pressure,
          Rushing, Anxiety, Pressure to Produce, Situational Awareness
        </p>
        <p>
          <span className="font-medium cursor-help" title="Self-check, Peer Check, Communication">TOOLS:</span> Self-check, Peer Check,
          Communication
        </p>
      </div>

      {/* Paper JSA Photos (only shown if photos exist) */}
      {form.jsaPhotoPaths && form.jsaPhotoPaths.length > 0 && (
        <PaperJsaPhotoReview paths={form.jsaPhotoPaths} onEdit={() => onGoToStep(1)} />
      )}

      {/* Summary Sections */}
      <div className="space-y-2">
        <SummarySection
          title="Job Info"
          icon={<Calendar className="w-3.5 h-3.5 text-ink" />}
          onEdit={() => onGoToStep(1)}
        >
          <div className="space-y-1">
            <div>
              <span className="text-ink-2">Date:</span>{" "}
              <span className="text-ink">{formatDate(form.jobDate)}</span>
            </div>
            <div>
              <span className="text-ink-2">Location:</span>{" "}
              <span className="text-ink">{form.workLocation || "—"}</span>
            </div>
          </div>
        </SummarySection>

        <SummarySection
          title="PPE"
          icon={<HardHat className="w-3.5 h-3.5 text-ink" />}
          onEdit={() => onGoToStep(2)}
        >
          <div className="space-y-1.5">
            <div>
              <span className="text-ink-2">Jobs:</span>{" "}
              {jobLabels.length > 0 ? jobLabels.join(", ") : "—"}
            </div>
            <ChipList items={requiredPpe} />
          </div>
        </SummarySection>

        <SummarySection
          title="Weather"
          icon={<CloudSun className="w-3.5 h-3.5 text-ink" />}
          onEdit={() => onGoToStep(3)}
        >
          <ChipList items={weatherLabels} />
        </SummarySection>

        <SummarySection
          title="Hazards"
          icon={<Zap className="w-3.5 h-3.5 text-ink" />}
          onEdit={() => onGoToStep(4)}
        >
          <span className="text-ink">
            {Object.values(form.hazardsPresent).filter(Boolean).length +
              Object.values(form.trafficHazards).filter(Boolean).length +
              Object.values(form.trafficSetup).filter(Boolean).length}{" "}
            items flagged
          </span>
        </SummarySection>

        <SummarySection
          title="Spans"
          icon={<Wind className="w-3.5 h-3.5 text-ink" />}
          onEdit={() => onGoToStep(5)}
        >
          <span className="text-ink">
            {filledSpans.length} of {form.spans.length} documented
          </span>
        </SummarySection>
      </div>

      {/* JSA Sharing / Delegation */}
      <div className="space-y-3 pt-2">
        {/* Info Banner */}
        <div className="relative rounded-none border border-blueprint bg-paper p-4 text-ink">
          <CornerTicks />
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-blueprint mt-0.5 flex-shrink-0" />
            <div>
              <p className="mb-1 text-sm font-semibold text-ink">
                About JSA Sharing
              </p>
              <p className="text-sm text-ink-2 leading-relaxed">
                Users you add can <strong className="text-ink">view and edit</strong> this JSA from their JSA History page.
                They <strong className="text-ink">cannot</strong> change who it's shared with. You can remove users at any time.
              </p>
            </div>
          </div>
        </div>

        {/* Delegation Summary Section */}
        <div className="relative rounded-none border border-line-light bg-paper text-ink">
          <CornerTicks />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-light bg-paper-2 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-ink" />
              <span className="text-sm font-semibold text-ink">Share with Users</span>
            </div>
            <button
              type="button"
              onClick={() => setShowUserSelector(true)}
              className="cta-blueprint cta-shape-tab relative inline-flex min-h-11 shrink-0 items-center gap-1 border px-3 py-2 text-sm font-medium text-ink touch-manipulation"
            >
              <Edit3 className="w-3 h-3" />
              {form.sharedWithUsers.length > 0 ? 'Edit' : 'Add Users'}
            </button>
          </div>
          <div className="px-3 py-3 text-sm leading-relaxed break-words">
            {form.sharedWithUsers.length === 0 ? (
              <span className="text-ink-2">None selected</span>
            ) : (
              <div
                role="list"
                aria-label="Shared users"
                className="space-y-2"
              >
                {form.sharedWithUsers.map((sharedUser, index) => (
                  <div
                    key={sharedUser.id}
                    role="listitem"
                    tabIndex={0}
                    ref={(el) => {
                      if (!sharedUserListRef.current) sharedUserListRef.current = [];
                      sharedUserListRef.current[index] = el;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" && index < form.sharedWithUsers.length - 1) {
                        e.preventDefault();
                        sharedUserListRef.current?.[index + 1]?.focus();
                      }
                      if (e.key === "ArrowUp" && index > 0) {
                        e.preventDefault();
                        sharedUserListRef.current?.[index - 1]?.focus();
                      }
                    }}
                    className="flex items-center justify-between gap-2 rounded-none border border-line-light bg-paper-2 p-2 focus:outline-none"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">
                        {sharedUser.full_name || sharedUser.email}
                        {!sharedUser.full_name && (
                          <span className="ml-2 text-sm text-ink">(Inactive)</span>
                        )}
                      </p>
                      {sharedUser.full_name && (
                        <p className="text-sm text-ink truncate">{sharedUser.email}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSharedUsersChange(
                        form.sharedWithUsers.filter(u => u.id !== sharedUser.id)
                      )}
                      className="ml-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light text-[#9F2529] transition-colors hover:border-danger hover:bg-danger/10 motion-reduce:transition-none"
                      aria-label={`Remove ${sharedUser.full_name || sharedUser.email}`}
                    >
                      <X className="w-4 h-4 text-danger" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Notes & Signature */}
      <div className="relative space-y-4 rounded-none border border-line-light bg-paper p-3 text-ink [color-scheme:light] sm:p-4">
        <CornerTicks />
        <div>
          <label htmlFor="jsa-review-notes" className="mb-1 block font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
            Notes
          </label>
          <textarea
            id="jsa-review-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => onInputChange("notes", e.target.value)}
            placeholder="Additional observations..."
            className="min-h-11 w-full min-w-0 resize-y rounded-none border border-ink/35 bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:border-ember"
          />
        </div>

        {/* Type your name signature */}
        <div className="space-y-3">
          <label htmlFor="employeeSignature" className="mb-1 block font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
            Employee Signature <span className="text-danger">*</span>
          </label>
          <p className="text-sm text-ink-2">Type your name below</p>
          <div className="relative">
            <PenLine className={cn(
              "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 transition-colors",
              errors?.employeeSignature ? "text-danger" : "text-ink-2"
            )} />
            <input
              id="employeeSignature"
              name="employeeSignature"
              type="text"
              value={form.employeeSignature}
              data-testid="employee-signature"
              onChange={(e) => onInputChange("employeeSignature", e.target.value)}
              onBlur={() => onFieldBlur?.("employeeSignature")}
              placeholder="Type your full name"
              className={cn(
                "min-h-11 w-full min-w-0 rounded-none border bg-paper-2 pl-10 pr-10 py-3 text-base text-ink placeholder:text-ink-2/75 focus:outline-none transition-colors motion-reduce:transition-none",
                errors?.employeeSignature
                  ? "border-danger focus-visible:border-danger"
                  : form.employeeSignature.trim()
                  ? "border-ember focus-visible:border-ember"
                  : "border-ink/35 focus-visible:border-ember"
              )}
              style={{ fontFamily: "var(--font-editorial)" }}
              aria-invalid={!!errors?.employeeSignature}
              aria-describedby={errors?.employeeSignature ? "employeeSignature-error" : undefined}
            />
            {errors?.employeeSignature && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <AlertTriangle className="w-4 h-4 text-danger" />
              </div>
            )}
          </div>
          {errors?.employeeSignature && (
            <motion.p
              id="employeeSignature-error"
              role="alert"
              initial={false}
              className="mt-1 flex items-start gap-1 text-sm text-[#9F2529]"
            >
              <AlertTriangle className="w-3 h-3" />
              {errors.employeeSignature}
            </motion.p>
          )}
          {(form.employeeSignature.trim() || form.employeeSignaturePath) && !errors?.employeeSignature && (
            <p className="mt-1 flex items-start gap-1 text-sm text-ink-2">
              <CheckCircle2 className="w-3 h-3" />
              {form.employeeSignaturePath ? "Signature on file" : "By typing your name, you certify this JSA is accurate"}
            </p>
          )}
        </div>

        {/* Observer Signatures */}
        <div className="border border-line-dark bg-surface-1 p-3 text-bone [color-scheme:dark]">
          <ObserverSignatureCapture
            observers={form.observerSignatures}
            onAddObserver={onAddObserver}
            onDeleteObserver={onDeleteObserver}
          />
        </div>
      </div>

      {/* Status Toggle */}
      <div className="relative space-y-3 rounded-none border border-line-light bg-paper p-3 text-ink">
        <CornerTicks />
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink">Status</span>
          <span
            className={cn(
              "rounded-none border px-2 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em]",
              form.status === "completed"
                ? "border-ember bg-ember/10 text-ink"
                : "border-line-light bg-paper-2 text-ink"
            )}
          >
            {form.status}
          </span>
        </div>

        <div className="grid gap-2 grid-cols-2">
          {(
            [
              { value: "draft", label: "Draft" },
              { value: "completed", label: "Complete" },
            ] as const
          ).map((option) => {
            const active = form.status === option.value;
            return (
              <button
                type="button"
                key={option.value}
                onClick={() => handleStatusChange(option.value)}
                aria-pressed={active}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-1.5 rounded-none border px-3 py-2 text-sm font-semibold transition-colors touch-manipulation motion-reduce:transition-none",
                  active
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-ink/35 bg-paper text-ink hover:border-ink hover:bg-paper-3"
                )}
              >
                <CheckCircle2
                  className={cn(
                    "w-3.5 h-3.5",
                    active ? "text-ember" : "text-ink-2"
                  )}
                />
                {option.label}
              </button>
            );
          })}
        </div>

        {statusToast && (
          <motion.div
            initial={false}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex items-center gap-2 rounded-none border border-blueprint bg-paper-2 px-3 py-2 text-sm text-ink"
          >
            <Info className="w-3 h-3" />
            {statusToast}
          </motion.div>
        )}

        {/* Timestamps */}
        {isEditMode && (
          <div className="grid grid-cols-1 gap-2 border-t border-line-light pt-3 text-sm text-ink-2 sm:grid-cols-2">
            <div className="rounded-none border border-line-light bg-paper-2 px-2 py-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Created</p>
              <p className="text-ink">{formatDateTime(form.createdAt)}</p>
            </div>
            <div className="rounded-none border border-line-light bg-paper-2 px-2 py-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">Saved</p>
              <p className="text-ink">{formatDateTime(form.updatedAt)}</p>
            </div>
          </div>
        )}
      </div>

      {/* User Selector Modal */}
      <JsaUserSelector
        selectedUsers={form.sharedWithUsers}
        onUsersChange={onSharedUsersChange}
        isOpen={showUserSelector}
        onClose={() => setShowUserSelector(false)}
      />
    </div>
  );
}
