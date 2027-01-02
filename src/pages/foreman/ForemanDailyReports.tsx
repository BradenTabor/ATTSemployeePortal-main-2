import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  MapPin,
  Plus,
  Ruler,
  TrendingUp,
  Users,
  Wrench,
  Zap,
  Activity,
  Check,
  User,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleDashboard } from "../../lib/navigation";
import { supabase } from "../../lib/supabaseClient";
import { cn } from "../../lib/utils";
import { logger } from "../../lib/logger";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { ScrollReveal } from "../../motion";
import { toast } from "../../lib/toast";
import {
  SPAN_LENGTH_PRESETS,
  type Equipment,
  type JobProgressTracker,
  type JobProgressUpdate,
  type JobProgressUpdateFormData,
} from "../../types/jobs";
import { getTodayDateString, formatDateForDisplay } from "../../lib/jobProgressUtils";
import {
  format,
  subDays,
  startOfWeek,
  endOfWeek,
  isWithinInterval,
} from "date-fns";

// ============================================================================
// Types & Constants
// ============================================================================

type DateRangeOption = "today" | "last7" | "last30" | "all";
type ViewTab = "submit" | "history" | "analytics";

interface EnrichedUpdate extends JobProgressUpdate {
  job_name?: string;
}

interface JobAnalytics {
  jobId: string;
  jobName: string;
  circuit: string | null;
  totalSpans: number;
  totalFeet: number;
  reportsCount: number;
  avgSpansPerReport: number;
  equipmentBreakdown: Record<string, { spans: number; feet: number }>;
  lastReportDate: string | null;
}

const PAGE_SIZE = 6;

// CANOPY paper fields and instrument labels
const baseInput =
  "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:border-dashed disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation transition-colors motion-reduce:transition-none";

const labelClass =
  "mb-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2";

const REPORT_STYLES = `
  .daily-reports .report-frame::after {
    content: ''; position: absolute; inset: 0; pointer-events: none; border: 1px solid currentColor; color: var(--bone-3);
    clip-path: polygon(0 0,8px 0,8px 1px,calc(100% - 8px) 1px,calc(100% - 8px) 0,100% 0,100% 8px,calc(100% - 1px) 8px,calc(100% - 1px) calc(100% - 8px),100% calc(100% - 8px),100% 100%,calc(100% - 8px) 100%,calc(100% - 8px) calc(100% - 1px),8px calc(100% - 1px),8px 100%,0 100%,0 calc(100% - 8px),1px calc(100% - 8px),1px 8px,0 8px);
  }
  .daily-reports :is(button, input, select, textarea):focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
  .daily-reports :is(button, input, select, textarea):disabled { border-style: dashed; }
  .daily-reports .report-ledger { --line-dark: var(--line-light); }
  .daily-reports .report-ledger :is(td, th, span) { color: var(--ink); }
  .daily-reports .report-ledger :is(thead, [class*="bg-surface"]) { background-color: var(--paper-3); }
  .daily-reports .report-ledger tbody tr:hover { background-color: var(--paper-3); }
  .daily-reports .report-ledger td { font-variant-numeric: tabular-nums; }
  @media (max-width: 639px) {
    .daily-reports .report-ledger :is(table, tbody, tr, td) { display: block; width: 100%; }
    .daily-reports .report-ledger thead { display: none; }
    .daily-reports .report-ledger td { max-width: none; padding: .5rem 1.25rem; text-align: left; }
    .daily-reports .report-ledger td::before { content: attr(data-label); display: block; font: 11px var(--font-mono); text-transform: uppercase; color: var(--ink-2); margin-bottom: .25rem; }
    .daily-reports .report-ledger tr { padding: .75rem 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .daily-reports *, .daily-reports *::after { animation: none !important; transition: none !important; transform: none !important; }
  }
`;

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      type: "spring" as const,
      stiffness: 500,
      damping: 30,
    },
  },
};

// ============================================================================
// Submit Form Component
// ============================================================================

interface SubmitFormProps {
  assignedJobs: JobProgressTracker[];
  onSubmitSuccess: () => void;
}

function SubmitProgressForm({ assignedJobs, onSubmitSuccess }: SubmitFormProps) {
  const { user } = useAuth();
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [formData, setFormData] = useState<JobProgressUpdateFormData>({
    date: getTodayDateString(),
    spans_completed: 1,
    span_length_category: "general",
    equipment: "bucket",
    job_title: "Foreman",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedJob = useMemo(
    () => assignedJobs.find((j) => j.id === selectedJobId),
    [assignedJobs, selectedJobId]
  );

  const userFullName =
    (user?.user_metadata as Record<string, string | undefined>)?.full_name ||
    (user?.user_metadata as Record<string, string | undefined>)?.name ||
    "Unknown User";
  const userEmail = user?.email || "unknown@atts.com";

  const spanLengthFeet = useMemo(() => {
    return SPAN_LENGTH_PRESETS[formData.span_length_category];
  }, [formData.span_length_category]);

  const totalFeet = useMemo(
    () => spanLengthFeet * Math.max(0, formData.spans_completed),
    [spanLengthFeet, formData.spans_completed]
  );

  const validate = (): boolean => {
    if (!user?.id) {
      toast.error("You must be signed in to submit progress");
      return false;
    }
    if (!selectedJobId) {
      setError("Please select a job");
      return false;
    }
    if (!formData.date) {
      setError("Date is required");
      return false;
    }
    if (!formData.spans_completed || formData.spans_completed <= 0) {
      setError("Spans completed must be > 0");
      return false;
    }
    if (!formData.job_title.trim()) {
      setError("Role is required");
      return false;
    }
    setError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !selectedJob) return;

    setSubmitting(true);
    setError(null);

    const payload = {
      job_id: selectedJobId,
      user_id: user?.id,
      full_name: userFullName,
      email: userEmail,
      circuit: selectedJob.circuit || selectedJob.job_location || "",
      date: formData.date,
      spans_completed: formData.spans_completed,
      span_length_feet: spanLengthFeet,
      span_length_category: formData.span_length_category,
      equipment: formData.equipment,
      job_title: formData.job_title,
      notes: formData.notes || null,
    };

    const { error: insertError } = await supabase.from("job_progress_updates").insert(payload);

    if (insertError) {
      logger.error("Progress update error:", insertError);
      if (insertError.code === "23503") {
        toast.error("Job no longer exists");
      } else if (insertError.code === "42501") {
        toast.error("No permission to update");
      } else {
        toast.error(`Failed: ${insertError.message}`);
      }
      setSubmitting(false);
      return;
    }

    toast.success("Progress report submitted!");
    setFormData({
      date: getTodayDateString(),
      spans_completed: 1,
      span_length_category: "general",
      equipment: "bucket",
      job_title: "Foreman",
      notes: "",
    });
    setSubmitting(false);
    onSubmitSuccess();
  };

  const equipmentOptions: { value: Equipment; label: string }[] = [
    { value: "jerraff", label: "Jarraff" },
    { value: "bucket", label: "Bucket" },
    { value: "mulcher", label: "Mulcher" },
  ];

  // Filter to span-based jobs only
  const spanBasedJobs = useMemo(
    () => assignedJobs.filter((j) => j.tracking_type === "job_progress"),
    [assignedJobs]
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="report-frame relative rounded-none border border-line-dark bg-surface-1 overflow-hidden"
    >
      <div className="flex items-center gap-3 px-5 py-4 border-b border-line-dark bg-surface-2">
        <div className="p-2 rounded-none bg-surface-2 border border-line-dark">
          <Plus className="w-5 h-5 text-bone-2" />
        </div>
        <div>
          <h3 className="text-base font-bold text-bone">Submit Progress Report</h3>
          <p className="text-xs text-bone-2">Log your daily work progress</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-paper p-5 space-y-4 text-ink">
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            role="alert" className="p-3 rounded-none bg-danger/10 border border-danger/40 text-danger text-xs"
          >
            {error}
          </motion.div>
        )}

        {/* Job Selection */}
        <div>
          <label className={labelClass}>
            <ClipboardList className="w-3 h-3" /> Select Job
          </label>
          <div className="relative min-w-0">
            <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className={cn(baseInput, "pr-9 appearance-none cursor-pointer")}
            disabled={submitting}
          >
            <option value="" className="bg-paper-2">
              -- Select a job --
            </option>
            {spanBasedJobs.map((job) => (
              <option key={job.id} value={job.id} className="bg-paper-2">
                {job.job_name} {job.circuit ? `(${job.circuit})` : ""}
              </option>
            ))}
          </select>
            <ChevronDown className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-ink-2" aria-hidden />
          </div>
          {spanBasedJobs.length === 0 && (
            <p className="text-xs text-ink-2 mt-1.5">
              No span-based jobs assigned. Contact your supervisor.
            </p>
          )}
        </div>

        {selectedJob && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="rounded-none border border-line-light bg-paper-2 p-3"
          >
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <MapPin className="w-3.5 h-3.5" />
              <span>{selectedJob.circuit || selectedJob.job_location || "No location"}</span>
            </div>
          </motion.div>
        )}

        {/* Row: Date & Role */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>
              <Calendar className="w-3 h-3" /> Date
            </label>
            <div className="relative min-w-0">
            <input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
              max={getTodayDateString()}
              className={cn(baseInput, "[color-scheme:light] pr-9 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 [&::-webkit-calendar-picker-indicator]:opacity-0")}
              disabled={submitting}
            />
            <ChevronDown className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-ink-2" aria-hidden />
            </div>
          </div>
          <div>
            <label className={labelClass}>
              <User className="w-3 h-3" /> Role
            </label>
            <input
              type="text"
              value={formData.job_title}
              onChange={(e) => setFormData((prev) => ({ ...prev, job_title: e.target.value }))}
              placeholder="e.g., Foreman"
              className={baseInput}
              disabled={submitting}
            />
          </div>
        </div>

        {/* Equipment Selection */}
        <div>
          <label className={labelClass}>
            <Wrench className="w-3 h-3" /> Equipment Used
          </label>
          <div className="grid grid-cols-3 gap-2">
            {equipmentOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFormData((prev) => ({ ...prev, equipment: opt.value }))}
                disabled={submitting}
                className={cn(
                  "min-h-11 min-w-0 px-2 py-2.5 rounded-none text-sm font-medium transition-colors motion-reduce:transition-none",
                  formData.equipment === opt.value
                    ? "bg-ember/10 text-ember border border-ember"
                    : "bg-paper-2 text-ink-2 border border-line-light hover:border-bone/40"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spans Input */}
        <div className="rounded-none border border-line-light bg-paper-2 p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 sm:gap-4">
            <div className="flex-1">
              <label className={labelClass}>
                <Ruler className="w-3 h-3" /> Spans Completed
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={formData.spans_completed}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, spans_completed: Number(e.target.value) || 0 }))
                }
                className={cn(baseInput, "text-center text-lg font-bold py-2")}
                disabled={submitting}
              />
            </div>
            <div className="text-center px-2">
              <span className="text-ink-2 text-lg">×</span>
            </div>
            <div className="flex-1 text-center">
              <p className="font-mono text-[11px] uppercase text-ink-2 mb-1 font-medium tracking-[0.14em]">Per Span</p>
              <p className="text-xl font-bold text-ink-2">{spanLengthFeet}</p>
              <p className="font-mono text-[11px] text-ink-2">feet</p>
            </div>
            <div className="text-center px-2">
              <span className="text-ink-2 text-lg">=</span>
            </div>
            <div className="flex-1 text-center">
              <p className="font-mono text-[11px] uppercase text-ink-2 mb-1 font-medium tracking-[0.14em]">Total</p>
              <p className="text-xl font-bold text-ink">{totalFeet.toLocaleString()}</p>
              <p className="font-mono text-[11px] text-ink-2">feet</p>
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className={labelClass}>Notes (optional)</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
            rows={2}
            placeholder="Any additional context..."
            className={cn(baseInput, "resize-none min-h-[60px]")}
            disabled={submitting}
          />
        </div>

        {/* Submit Button */}
        <motion.button
          type="submit"
          disabled={submitting || !selectedJobId}
          whileTap={{ opacity: 0.85 }}
          className={cn(
            "w-full flex items-center justify-center gap-2 px-5 py-3 rounded-none text-sm font-bold min-h-[48px] touch-manipulation",
            "border border-ember bg-ember text-void hover:bg-ember/90",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:border-line-light disabled:bg-paper-2 disabled:text-ink-2"
          )}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
              Submitting...
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              Submit Progress Report
            </>
          )}
        </motion.button>
      </form>
    </motion.div>
  );
}

// ============================================================================
// Report History Component
// ============================================================================

interface ReportHistoryProps {
  reports: EnrichedUpdate[];
  loading: boolean;
  dateRange: DateRangeOption;
  setDateRange: (range: DateRangeOption) => void;
  selectedJobId: string;
  setSelectedJobId: (id: string) => void;
  jobOptions: Array<[string, string]>;
}

function ReportHistory({
  reports,
  loading,
  dateRange,
  setDateRange,
  selectedJobId,
  setSelectedJobId,
  jobOptions,
}: ReportHistoryProps) {
  const [currentPage, setCurrentPage] = useState(1);

  // Filter reports
  const filteredReports = useMemo(() => {
    let result = [...reports];
    
    if (selectedJobId) {
      result = result.filter((r) => r.job_id === selectedJobId);
    }

    const now = new Date();
    if (dateRange === "today") {
      const today = getTodayDateString();
      result = result.filter((r) => r.date === today);
    } else if (dateRange === "last7") {
      const start = subDays(now, 7);
      result = result.filter((r) => isWithinInterval(new Date(r.date), { start, end: now }));
    } else if (dateRange === "last30") {
      const start = subDays(now, 30);
      result = result.filter((r) => isWithinInterval(new Date(r.date), { start, end: now }));
    }

    return result.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [reports, selectedJobId, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filteredReports.length / PAGE_SIZE));
  
  // Clamp current page to valid range (handles when filters reduce results)
  const effectivePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedReports = filteredReports.slice((effectivePage - 1) * PAGE_SIZE, effectivePage * PAGE_SIZE);

  // Wrapped handlers that also reset page to 1
  const handleDateRangeChange = (range: DateRangeOption) => {
    setCurrentPage(1);
    setDateRange(range);
  };

  const handleJobFilterChange = (jobId: string) => {
    setCurrentPage(1);
    setSelectedJobId(jobId);
  };

  const equipmentColors: Record<string, string> = {
    jerraff: "text-bone-2 bg-surface-2 border-line-dark",
    bucket: "text-bone-2 bg-surface-2 border-line-dark",
    mulcher: "text-bone-2 bg-surface-2 border-line-dark",
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="report-frame relative rounded-none border border-line-dark bg-surface-1 overflow-hidden"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-line-dark bg-surface-2">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-none bg-surface-2 border border-line-dark">
            <ClipboardList className="w-5 h-5 text-bone-2" />
          </div>
          <div>
            <h3 className="text-base font-bold text-bone">Report History</h3>
            <p className="text-xs text-bone-2">{filteredReports.length} reports</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="px-5 py-3 border-b border-line-dark space-y-3">
        {/* Date Range Pills */}
        <div className="flex flex-wrap gap-2">
          {[
            { value: "today" as const, label: "Today" },
            { value: "last7" as const, label: "7 Days" },
            { value: "last30" as const, label: "30 Days" },
            { value: "all" as const, label: "All Time" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleDateRangeChange(opt.value)}
              aria-label={`Filter by ${opt.label}`}
              aria-pressed={dateRange === opt.value}
              className={cn(
                "min-h-11 px-3 py-2 rounded-none text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]",
                dateRange === opt.value
                  ? "bg-ember/10 text-ember border border-ember"
                  : "bg-surface-2 text-bone-2 border border-line-dark hover:border-bone/40"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Job Filter */}
        <div className="relative min-w-0">
          <select
          value={selectedJobId}
          onChange={(e) => handleJobFilterChange(e.target.value)}
          className={cn(baseInput, "pr-9 appearance-none cursor-pointer")}
        >
          <option value="" className="bg-surface-2">
            All Jobs
          </option>
          {jobOptions.map(([id, name]) => (
            <option key={id} value={id} className="bg-surface-2">
              {name}
            </option>
          ))}
        </select>
          <ChevronDown className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-ink-2" aria-hidden />
        </div>
      </div>

      {/* Reports List */}
      <div className="divide-y divide-line-dark">
        {loading ? (
          <div className="space-y-3 bg-surface-2 p-8 text-center" role="status">
            <div className="h-3 w-full bg-bone/15" aria-hidden />
            <div className="h-3 w-2/3 bg-bone/15" aria-hidden />
            <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-bone-2 mx-auto mb-2" />
            <p className="text-xs text-bone-2">Loading reports...</p>
          </div>
        ) : pagedReports.length === 0 ? (
          <div className="p-8 text-center">
            <ClipboardList className="w-8 h-8 text-bone-2 mx-auto mb-2" />
            <p className="text-sm text-bone-2">No reports found</p>
            <p className="text-xs text-bone-2 mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          pagedReports.map((report) => (
            <motion.div
              key={report.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="px-5 py-4 hover:bg-surface-2 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-sm font-semibold text-bone truncate">
                      {report.job_name || "Unknown Job"}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-none font-mono text-[11px] font-semibold border",
                        equipmentColors[report.equipment] || "text-bone-2 bg-surface-2 border-line-dark"
                      )}
                    >
                      {report.equipment}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-bone-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDateForDisplay(report.date)}
                    </span>
                    {report.circuit && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {report.circuit}
                      </span>
                    )}
                  </div>
                  {report.notes && (
                    <p className="text-xs text-bone-2 mt-1.5 line-clamp-1">{report.notes}</p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-lg font-bold text-bone-2">{report.spans_completed}</p>
                  <p className="font-mono text-[11px] text-bone-2">spans</p>
                  <p className="text-xs text-bone-2 mt-0.5">
                    {report.total_feet_completed?.toLocaleString()} ft
                  </p>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-line-dark bg-surface-2">
          <span className="text-[11px] text-bone-2">
            {filteredReports.length} reports
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="min-h-11 min-w-11 border border-line-dark p-2 rounded-none bg-surface-2 text-bone-2 hover:bg-surface-2 hover:text-bone disabled:opacity-30 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
            </button>
            <span className="text-[11px] text-bone-2 px-2 min-w-[50px] text-center" aria-live="polite">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="min-h-11 min-w-11 border border-line-dark p-2 rounded-none bg-surface-2 text-bone-2 hover:bg-surface-2 hover:text-bone disabled:opacity-30 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ============================================================================
// Analytics Component
// ============================================================================

interface AnalyticsProps {
  analytics: JobAnalytics[];
  loading: boolean;
}

function JobProgressAnalytics({ analytics, loading }: AnalyticsProps) {
  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-8"
      >
        <div className="flex flex-col items-center justify-center gap-3" role="status">
          <div className="h-3 w-full bg-bone/15" aria-hidden />
          <span className="font-mono text-[11px] text-bone-2">Loading analytics...</span>
          <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-bone-2" />
        </div>
      </motion.div>
    );
  }

  if (analytics.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-8 text-center"
      >
        <BarChart3 className="w-10 h-10 text-bone-2 mx-auto mb-3" />
        <p className="text-sm text-bone-2">No analytics data yet</p>
        <p className="text-xs text-bone-2 mt-1">Submit progress reports to see job analytics</p>
      </motion.div>
    );
  }

  // Calculate totals
  const totals = analytics.reduce(
    (acc, job) => ({
      spans: acc.spans + job.totalSpans,
      feet: acc.feet + job.totalFeet,
      reports: acc.reports + job.reportsCount,
    }),
    { spans: 0, feet: 0, reports: 0 }
  );

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        <motion.div
          variants={itemVariants}
          className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-4 text-center"
        >
          <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center mx-auto mb-2">
            <Ruler className="w-5 h-5 text-bone-2" />
          </div>
          <p className="text-2xl font-bold text-bone">{totals.spans.toLocaleString()}</p>
          <p className="font-mono text-[11px] uppercase text-bone-2 mt-1 font-medium tracking-[0.14em]">Total Spans</p>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-4 text-center"
        >
          <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center mx-auto mb-2">
            <TrendingUp className="w-5 h-5 text-bone-2" />
          </div>
          <p className="text-2xl font-bold text-bone">{totals.feet.toLocaleString()}</p>
          <p className="font-mono text-[11px] uppercase text-bone-2 mt-1 font-medium tracking-[0.14em]">Total Feet</p>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-4 text-center"
        >
          <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center mx-auto mb-2">
            <ClipboardList className="w-5 h-5 text-bone-2" />
          </div>
          <p className="text-2xl font-bold text-bone">{totals.reports}</p>
          <p className="font-mono text-[11px] uppercase text-bone-2 mt-1 font-medium tracking-[0.14em]">Reports</p>
        </motion.div>
      </motion.div>

      {/* Job Analytics Table */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="report-frame relative rounded-none border border-line-dark bg-surface-1 overflow-hidden"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-line-dark bg-surface-2">
          <div className="p-2 rounded-none bg-surface-2 border border-line-dark">
            <BarChart3 className="w-5 h-5 text-bone-2" />
          </div>
          <div>
            <h3 className="text-base font-bold text-bone">Job Progress Analytics</h3>
            <p className="text-xs text-bone-2">Overall job performance stats</p>
          </div>
        </div>

        <div className="report-ledger bg-paper text-ink">
          <table className="w-full text-sm text-left">
            <thead className="font-mono text-[11px] uppercase text-bone-2 bg-surface-2 font-mono font-medium tracking-[0.14em]">
              <tr>
                <th className="px-4 py-3 font-medium">Job</th>
                <th className="px-4 py-3 text-right font-medium">Spans</th>
                <th className="px-4 py-3 text-right font-medium hidden sm:table-cell">Feet</th>
                <th className="px-4 py-3 text-right font-medium hidden md:table-cell">Reports</th>
                <th className="px-4 py-3 text-right font-medium">Avg/Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-dark">
              {analytics.map((job) => (
                <tr key={job.jobId} className="hover:bg-surface-2 transition-colors">
                  <td data-label="Job" className="px-4 py-3 max-w-[150px]">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-bone font-medium truncate" title={job.jobName}>
                        {job.jobName}
                      </span>
                      {job.circuit && (
                        <span className="font-mono text-[11px] text-bone-2 flex items-center gap-0.5 truncate">
                          <MapPin className="w-2.5 h-2.5 flex-shrink-0" />
                          {job.circuit}
                        </span>
                      )}
                    </div>
                  </td>
                  <td data-label="Spans" className="px-4 py-3 text-right">
                    <span className="font-semibold text-bone-2">{job.totalSpans.toLocaleString()}</span>
                  </td>
                  <td data-label="Feet" className="px-4 py-3 text-right hidden sm:table-cell">
                    <span className="text-bone-2">{job.totalFeet.toLocaleString()}</span>
                  </td>
                  <td data-label="Reports" className="px-4 py-3 text-right hidden md:table-cell">
                    <span className="text-bone-2">{job.reportsCount}</span>
                  </td>
                  <td data-label="Avg/Report" className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-surface-2 text-bone-2 font-mono text-[11px] font-medium">
                      <Zap className="w-2.5 h-2.5" />
                      {job.avgSpansPerReport.toFixed(1)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Equipment Breakdown */}
        <div className="px-5 py-4 border-t border-line-dark">
          <p className="font-mono text-[11px] uppercase text-bone-2 mb-3 font-medium tracking-[0.14em]">Equipment Usage (All Jobs)</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {["jerraff", "bucket", "mulcher"].map((equip) => {
              const totals = analytics.reduce(
                (acc, job) => ({
                  spans: acc.spans + (job.equipmentBreakdown[equip]?.spans || 0),
                  feet: acc.feet + (job.equipmentBreakdown[equip]?.feet || 0),
                }),
                { spans: 0, feet: 0 }
              );
              const colors: Record<string, { bg: string; text: string; border: string }> = {
                jerraff: { bg: "bg-surface-2", text: "text-bone-2", border: "border-line-dark" },
                bucket: { bg: "bg-surface-2", text: "text-bone-2", border: "border-line-dark" },
                mulcher: { bg: "bg-surface-2", text: "text-bone-2", border: "border-line-dark" },
              };
              const c = colors[equip];
              return (
                <div
                  key={equip}
                  className={cn("rounded-none border p-3 text-center", c.bg, c.border)}
                >
                  <Wrench className={cn("w-4 h-4 mx-auto mb-1", c.text)} />
                  <p className="text-xs capitalize font-medium text-bone">{equip === "jerraff" ? "Jarraff" : equip}</p>
                  <p className={cn("text-lg font-bold", c.text)}>{totals.spans}</p>
                  <p className="font-mono text-[11px] text-bone-2">spans</p>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function ForemanDailyReports() {
  const { role, user } = useAuth();
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // State
  const [activeTab, setActiveTab] = useState<ViewTab>("submit");
  const [assignedJobs, setAssignedJobs] = useState<JobProgressTracker[]>([]);
  const [reports, setReports] = useState<EnrichedUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRangeOption>("last7");
  const [selectedJobFilter, setSelectedJobFilter] = useState<string>("");

  // Fetch assigned jobs
  const fetchAssignedJobs = useCallback(async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from("job_crew_assignments")
        .select(`
          job:job_progress_trackers(
            id,
            job_name,
            job_location,
            circuit,
            status,
            tracking_type,
            estimated_total_spans,
            estimated_total_feet,
            span_progress_metric
          )
        `)
        .eq("user_id", user.id);

      if (error) {
        logger.error("Failed to fetch assigned jobs:", error);
        return;
      }

      const jobs = (data || [])
        .map((item) => {
          const jobData = item.job;
          return Array.isArray(jobData) ? jobData[0] : jobData;
        })
        .filter(
          (job): job is NonNullable<typeof job> => job !== null && job !== undefined && job.status === "active"
        ) as JobProgressTracker[];

      setAssignedJobs(jobs);
    } catch (err) {
      logger.error("Unexpected error fetching assigned jobs:", err);
    }
  }, [user?.id]);

  // Fetch reports (user's own reports)
  const fetchReports = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("job_progress_updates")
        .select(`
          *,
          job:job_progress_trackers(id, job_name, circuit)
        `)
        .eq("user_id", user.id)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) {
        logger.error("Failed to fetch reports:", error);
        return;
      }

      type ReportRow = EnrichedUpdate & {
        job?: { job_name?: string; circuit?: string } | null;
      };

      const enriched: EnrichedUpdate[] = ((data || []) as ReportRow[]).map((row) => ({
        ...row,
        job_name: row.job?.job_name ?? "Unknown Job",
        circuit: row.job?.circuit ?? row.circuit,
      }));

      setReports(enriched);
    } catch (err) {
      logger.error("Unexpected error fetching reports:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchAssignedJobs();
    fetchReports();
  }, [fetchAssignedJobs, fetchReports]);

  // Calculate job analytics from reports
  const jobAnalytics = useMemo<JobAnalytics[]>(() => {
    const map = new Map<string, JobAnalytics>();

    reports.forEach((report) => {
      const existing = map.get(report.job_id) || {
        jobId: report.job_id,
        jobName: report.job_name || "Unknown Job",
        circuit: report.circuit || null,
        totalSpans: 0,
        totalFeet: 0,
        reportsCount: 0,
        avgSpansPerReport: 0,
        equipmentBreakdown: {},
        lastReportDate: null,
      };

      existing.totalSpans += report.spans_completed;
      existing.totalFeet += report.total_feet_completed || 0;
      existing.reportsCount += 1;

      // Equipment breakdown
      const equip = report.equipment;
      if (!existing.equipmentBreakdown[equip]) {
        existing.equipmentBreakdown[equip] = { spans: 0, feet: 0 };
      }
      existing.equipmentBreakdown[equip].spans += report.spans_completed;
      existing.equipmentBreakdown[equip].feet += report.total_feet_completed || 0;

      // Last report date
      if (!existing.lastReportDate || new Date(report.date) > new Date(existing.lastReportDate)) {
        existing.lastReportDate = report.date;
      }

      map.set(report.job_id, existing);
    });

    // Calculate averages
    return Array.from(map.values()).map((job) => ({
      ...job,
      avgSpansPerReport: job.reportsCount > 0 ? job.totalSpans / job.reportsCount : 0,
    })).sort((a, b) => b.totalSpans - a.totalSpans);
  }, [reports]);

  // Job options for filter dropdown
  const jobOptions = useMemo<Array<[string, string]>>(() => {
    const map = new Map<string, string>();
    reports.forEach((r) => {
      if (r.job_id) {
        map.set(r.job_id, r.job_name || "Unknown Job");
      }
    });
    return Array.from(map.entries());
  }, [reports]);

  // Access control
  if (role !== "foreman" && role !== "admin") {
    return (
      <DashboardLayout title="Access Denied" pageHeading>
        <div className="daily-reports mx-auto max-w-[1320px] px-5 sm:px-8 flex items-center justify-center min-h-[60vh]">
          <div className="border border-line-dark bg-surface-1 p-6 text-center">
            <div className="w-20 h-20 rounded-none bg-surface-2 flex items-center justify-center mx-auto mb-4">
              <Users className="w-10 h-10 text-bone-2" />
            </div>
            <h2 className="text-2xl font-bold text-bone mb-2">Access Denied</h2>
            <p className="text-bone-2 mb-6">You don't have permission to view this page.</p>
            <button
              onClick={() => navigate(getRoleDashboard(role))}
              className="min-h-11 border border-ember bg-ember px-6 py-3 text-void font-semibold transition-colors hover:bg-ember/90 focus-visible:outline-2 focus-visible:outline-ember"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const tabs: { id: ViewTab; label: string; icon: typeof Plus }[] = [
    { id: "submit", label: "Submit Report", icon: Plus },
    { id: "history", label: "My Reports", icon: ClipboardList },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  return (
    <DashboardLayout title="Daily Reports" pageHeading>
      <MotionConfig reducedMotion="user" transition={{ duration: enableAnimations ? 0.25 : 0.1 }}>
      <style>{REPORT_STYLES}</style>
      <div className="daily-reports w-full max-w-[1320px] mx-auto px-5 sm:px-8 pb-6 pt-4 sm:pt-6 text-bone">
        <header className="report-frame relative mb-5 border border-line-dark bg-surface-1 p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
            <span className="flex items-center gap-2"><ClipboardList className="h-4 w-4" aria-hidden />Foreman / field operations</span>
            <span className="flex items-center gap-2"><Activity className="h-3 w-3" aria-hidden />{reports.length} Reports</span>
          </div>
          <h1 className="type-novel text-[clamp(1.8rem,4vw,3rem)] leading-tight text-bone">Daily <em className="type-editorial-alt font-normal">reports.</em></h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">Submit and track your daily job progress reports</p>
        </header>

        {/* Tab Navigation */}
        <ScrollReveal variant="fadeIn" delay={0}>
          <div className="mb-5">
            <div className="flex gap-2 p-1 rounded-none bg-surface-2 border border-line-dark ">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex-1 flex min-h-[44px] items-center justify-center gap-1 px-1 py-2.5 rounded-none text-xs sm:px-4 sm:text-sm font-medium transition-colors motion-reduce:transition-none",
                    activeTab === tab.id
                      ? "bg-ember/10 text-ember border border-ember"
                      : "text-bone-2 hover:text-bone-2 hover:bg-surface-2"
                  )}
                >
                  <tab.icon className="hidden w-4 h-4 sm:block" aria-hidden />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          </div>
        </ScrollReveal>

        {/* Tab Content */}
        <AnimatePresence mode="wait">
          {activeTab === "submit" && (
            <ScrollReveal key="submit" variant="fadeIn" delay={0.05}>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <SubmitProgressForm
                  assignedJobs={assignedJobs}
                  onSubmitSuccess={() => {
                    fetchReports();
                  }}
                />

                {/* Quick Stats */}
                <div className="space-y-4">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="report-frame relative rounded-none border border-line-dark bg-surface-1 p-5"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="p-2 rounded-none bg-surface-2 border border-line-dark">
                        <TrendingUp className="w-5 h-5 text-bone-2" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-bone">This Week's Progress</h3>
                        <p className="text-xs text-bone-2">
                          {format(startOfWeek(new Date(), { weekStartsOn: 1 }), "MMM d")} -{" "}
                          {format(endOfWeek(new Date(), { weekStartsOn: 1 }), "MMM d")}
                        </p>
                      </div>
                    </div>

                    {(() => {
                      const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
                      const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
                      const weekReports = reports.filter((r) =>
                        isWithinInterval(new Date(r.date), { start: weekStart, end: weekEnd })
                      );
                      const weekSpans = weekReports.reduce((sum, r) => sum + r.spans_completed, 0);
                      const weekFeet = weekReports.reduce((sum, r) => sum + (r.total_feet_completed || 0), 0);

                      return (
                        <div className="grid grid-cols-2 gap-4">
                          <div className="rounded-none border border-line-dark bg-surface-2 p-4 text-center">
                            <p className="text-3xl font-bold text-bone-2">{weekSpans}</p>
                            <p className="text-xs text-bone-2 mt-1">Spans</p>
                          </div>
                          <div className="rounded-none border border-line-dark bg-surface-2 p-4 text-center">
                            <p className="text-3xl font-bold text-bone-2">{weekFeet.toLocaleString()}</p>
                            <p className="text-xs text-bone-2 mt-1">Feet</p>
                          </div>
                        </div>
                      );
                    })()}
                  </motion.div>

                  {/* Recent Activity */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="report-frame relative rounded-none border border-line-dark bg-surface-1 overflow-hidden"
                  >
                    <div className="flex items-center gap-3 px-5 py-4 border-b border-line-dark">
                      <div className="p-2 rounded-none bg-surface-2 border border-line-dark">
                        <Activity className="w-5 h-5 text-bone-2" />
                      </div>
                      <h3 className="text-base font-bold text-bone">Recent Activity</h3>
                    </div>
                    <div className="divide-y divide-line-dark">
                      {reports.slice(0, 3).map((report) => (
                        <div key={report.id} className="px-5 py-3 flex items-center justify-between">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-bone truncate">{report.job_name}</p>
                            <p className="text-xs text-bone-2">{formatDateForDisplay(report.date)}</p>
                          </div>
                          <div className="text-right flex-shrink-0 ml-3">
                            <p className="text-sm font-bold text-bone-2">{report.spans_completed} spans</p>
                          </div>
                        </div>
                      ))}
                      {reports.length === 0 && (
                        <div className="px-5 py-6 text-center">
                          <p className="text-sm text-bone-2">No recent activity</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </div>
              </div>
            </ScrollReveal>
          )}

          {activeTab === "history" && (
            <ScrollReveal key="history" variant="fadeIn" delay={0.05}>
              <ReportHistory
                reports={reports}
                loading={loading}
                dateRange={dateRange}
                setDateRange={setDateRange}
                selectedJobId={selectedJobFilter}
                setSelectedJobId={setSelectedJobFilter}
                jobOptions={jobOptions}
              />
            </ScrollReveal>
          )}

          {activeTab === "analytics" && (
            <ScrollReveal key="analytics" variant="fadeIn" delay={0.05}>
              <JobProgressAnalytics analytics={jobAnalytics} loading={loading} />
            </ScrollReveal>
          )}
        </AnimatePresence>
      </div>
      </MotionConfig>
    </DashboardLayout>
  );
}

