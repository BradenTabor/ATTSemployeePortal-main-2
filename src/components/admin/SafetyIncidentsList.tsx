/**
 * SafetyIncidentsList - CANOPY / ORBITAL safety incident ledger.
 * Compact by default with expand toggle to reveal full incident list.
 * Used on Admin, Safety Officer, and General Foreman dashboards.
 */

import { useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Calendar,
  MapPin,
  Users,
  FileText,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  X,
  Clock,
  ShieldAlert,
  XCircle,
  Loader2,
  Download,
  Plus,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { supabase } from "../../lib/supabaseClient";
import { logger } from "../../lib/logger";
import { toast } from "../../lib/toast";
import { useSafetyIncidents, type SafetyIncident } from "../../hooks/queries/useRiskCalibration";
import {
  fetchOsha300Rows,
  downloadOsha300CsvFromRows,
  type Osha300Row,
} from "../../lib/osha300Export";
import { logReportExported } from "../../lib/safetyAuditLog";
import { useAuth } from "../../contexts/AuthContext";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import { Z } from "@/lib/zIndex";

// ============================================================================
// TYPES
// ============================================================================

interface SafetyIncidentsListProps {
  onLogIncident: () => void;
  className?: string;
}

const OSHA_300_PREVIEW_COLUMNS: { key: keyof Osha300Row; label: string }[] = [
  { key: "case_number", label: "Case #" },
  { key: "employee_name", label: "Employee" },
  { key: "job_title", label: "Job Title" },
  { key: "date_of_injury", label: "Date of Injury" },
  { key: "where_event_occurred", label: "Where Occurred" },
  { key: "classification", label: "Classification" },
  { key: "days_away", label: "Days Away" },
  { key: "days_restricted", label: "Days Restricted" },
  { key: "reported_at", label: "Reported At" },
];

// ============================================================================
// CONSTANTS
// ============================================================================

const panelFrame = "relative rounded-none border border-line-dark bg-surface-1 text-bone font-body [&_button]:min-h-11 [&_button]:focus-visible:outline [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-ember";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const SEVERITY_CONFIG = {
  near_miss: {
    label: "Near Miss",
    bgClass: "bg-surface-2",
    borderClass: "border-line-dark",
    textClass: "text-bone-2",
    dotClass: "bg-bone-2",
  },
  first_aid: {
    label: "First Aid",
    bgClass: "bg-surface-2",
    borderClass: "border-line-dark",
    textClass: "text-bone-2",
    dotClass: "bg-bone-2",
  },
  recordable: {
    label: "Recordable",
    bgClass: "bg-danger/10",
    borderClass: "border-danger/40",
    textClass: "text-danger",
    dotClass: "bg-danger",
  },
  lost_time: {
    label: "Lost Time",
    bgClass: "bg-danger/10",
    borderClass: "border-danger/40",
    textClass: "text-danger",
    dotClass: "bg-danger",
  },
  fatality: {
    label: "Fatality",
    bgClass: "bg-danger/10",
    borderClass: "border-danger/40",
    textClass: "text-danger",
    dotClass: "bg-danger",
  },
} as const;

const INCIDENT_TYPE_LABELS: Record<string, string> = {
  fall: "Fall",
  struck_by: "Struck By",
  caught_in: "Caught In/Between",
  electrical: "Electrical",
  vehicle: "Vehicle",
  equipment: "Equipment",
  environmental: "Environmental",
  other: "Other",
};

const CONTRIBUTING_FACTOR_LABELS: Record<string, string> = {
  inadequate_training: "Inadequate Training",
  equipment_failure: "Equipment Failure",
  weather: "Weather Conditions",
  supervision: "Lack of Supervision",
  procedure_violation: "Procedure Violation",
  fatigue: "Fatigue",
  communication: "Communication Failure",
  housekeeping: "Poor Housekeeping",
  ppe: "PPE Issues",
  other: "Other",
};

// Shared reveal timing; reduced motion uses a short opacity transition.
const revealTransition = { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] as const };

// ============================================================================
// HELPERS
// ============================================================================

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getRelativeTime(dateString: string): string {
  const diffMs = Date.now() - new Date(dateString).getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return formatDate(dateString);
}

// ============================================================================
// INCIDENT DETAIL MODAL
// ============================================================================

function IncidentDetailModal({
  incident,
  onClose,
}: {
  incident: SafetyIncident;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const itemSpring = reduceMotion ? { duration: 0.15 } : revealTransition;
  const severityConfig = SEVERITY_CONFIG[incident.severity];
  const [involvedEmployees, setInvolvedEmployees] = useState<{ user_id: string; full_name: string | null }[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  useState(() => {
    if (!incident.involved_user_ids || incident.involved_user_ids.length === 0) return;
    setLoadingEmployees(true);
    supabase
      .from("app_users")
      .select("user_id, full_name")
      .in("user_id", incident.involved_user_ids)
      .then(({ data, error }) => {
        if (error) logger.error("[SafetyIncidentsList] Error fetching employee names:", error);
        else if (data) setInvolvedEmployees(data);
        setLoadingEmployees(false);
      });
  });

  const getEmployeeName = (userId: string): string => {
    const employee = involvedEmployees.find((e) => e.user_id === userId);
    return employee?.full_name || `User: ${userId.slice(0, 8)}...`;
  };

  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 100 });

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={itemSpring}
      className="fixed inset-0 flex items-center justify-center p-3 bg-void/[0.72]"
      style={{ zIndex }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      aria-hidden
    >
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="incident-detail-modal-title"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={itemSpring}
        onClick={(e) => e.stopPropagation()}
        className={cn("w-full max-w-md max-h-[85vh] overflow-hidden", panelFrame)}
      >
        <FrameTicks />
        {/* Header */}
        <div className={cn(
          "flex items-center justify-between px-4 py-3 border-b border-line-dark",
          "bg-surface-2"
        )}>
          <div className="flex items-center gap-2.5">
            <div className={cn(
              "w-8 h-8 rounded-none flex items-center justify-center",
              severityConfig.bgClass
            )}>
              <AlertTriangle aria-hidden="true" className={cn("w-4 h-4", severityConfig.textClass)} />
            </div>
            <div>
              <h2 id="incident-detail-modal-title" className="text-sm font-semibold text-bone tracking-tight">
                Incident Details
              </h2>
              <p className="text-[13px] text-bone-2 font-mono tabular-nums">
                {incident.id.slice(0, 8)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-11 min-w-11 p-2 rounded-none hover:bg-white/10 text-bone-2 hover:text-bone transition-all duration-200"
            aria-label="Close incident details"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto max-h-[calc(85vh-56px)] space-y-3">
          {/* Severity + Type badges */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={itemSpring}
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className={cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[13px] font-semibold border",
              severityConfig.bgClass, severityConfig.borderClass, severityConfig.textClass
            )}>
              <span className={cn("w-1.5 h-1.5 rounded-full", severityConfig.dotClass)} />
              {severityConfig.label}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-none text-[13px] font-medium bg-white/[0.06] text-bone-2 border border-line-dark">
              {INCIDENT_TYPE_LABELS[incident.incident_type] || incident.incident_type}
            </span>
            {incident.preventable && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-none text-[13px] font-medium bg-danger/10 text-danger border border-danger/40">
                <XCircle aria-hidden="true" className="w-3 h-3" />
                Preventable
              </span>
            )}
            {incident.was_forecasted_high_risk && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-none text-[13px] font-medium bg-danger/10 text-danger border border-danger/40">
                <ShieldAlert aria-hidden="true" className="w-3 h-3" />
                High Risk
              </span>
            )}
          </motion.div>

          {/* Date / Time / Location — inner panel */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={itemSpring}
            className="grid grid-cols-2 gap-3 border-y border-line-dark py-3"
          >
            <div className="flex items-center gap-2">
              <Calendar aria-hidden="true" className="w-3.5 h-3.5 text-bone-2 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-bone-2 uppercase font-mono tracking-[0.12em]">Date</p>
                <p className="text-[13px] text-bone-2 font-medium tabular-nums">{formatDate(incident.incident_date)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Clock aria-hidden="true" className="w-3.5 h-3.5 text-bone-2 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-bone-2 uppercase font-mono tracking-[0.12em]">Reported</p>
                <p className="text-[13px] text-bone-2 font-medium">{getRelativeTime(incident.reported_at)}</p>
              </div>
            </div>
            {incident.work_site_name && (
              <div className="flex items-center gap-2 col-span-2">
                <MapPin aria-hidden="true" className="w-3.5 h-3.5 text-bone-2 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] text-bone-2 uppercase font-mono tracking-[0.12em]">Work Site</p>
                  <p className="text-[13px] text-bone-2 font-medium truncate">{incident.work_site_name}</p>
                </div>
              </div>
            )}
          </motion.div>

          {/* Description */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={itemSpring}
          >
            <div className="flex items-center gap-1.5 mb-1.5">
              <FileText aria-hidden="true" className="w-3.5 h-3.5 text-bone-2" />
              <p className="text-[11px] text-bone-2 uppercase font-mono tracking-[0.12em]">Description</p>
            </div>
            <p className="text-[13px] text-bone-2 leading-relaxed">
              {incident.description}
            </p>
          </motion.div>

          {/* Contributing Factors */}
          {incident.contributing_factors && incident.contributing_factors.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={itemSpring}
            >
              <p className="text-[11px] text-bone-2 uppercase font-medium mb-2 font-mono tracking-[0.12em]">Contributing Factors</p>
              <div className="flex flex-wrap gap-1.5">
                {incident.contributing_factors.map((factor) => (
                  <span
                    key={factor}
                    className="px-2.5 py-1 rounded-none text-[13px] font-medium bg-surface-2 text-bone-2 border border-line-dark"
                  >
                    {CONTRIBUTING_FACTOR_LABELS[factor] || factor}
                  </span>
                ))}
              </div>
            </motion.div>
          )}

          {/* Involved Employees */}
          {incident.involved_user_ids && incident.involved_user_ids.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={itemSpring}
            >
              <div className="flex items-center gap-1.5 mb-2">
                <Users aria-hidden="true" className="w-3.5 h-3.5 text-bone-2" />
                <p className="text-[11px] text-bone-2 uppercase font-mono tracking-[0.12em]">
                  Involved ({incident.involved_user_ids.length})
                </p>
              </div>
              {loadingEmployees ? (
                <div className="flex items-center gap-1.5 text-bone-2 text-[13px]">
                  <Loader2 aria-hidden="true" className="w-3 h-3 animate-spin" />
                  Loading...
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {incident.involved_user_ids.map((userId) => (
                    <span
                      key={userId}
                      className="px-2.5 py-1 rounded-none text-[13px] font-medium bg-surface-2 text-bone-2 border border-line-dark"
                    >
                      {getEmployeeName(userId)}
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}

// ============================================================================
// SEVERITY DOT BAR — visual summary of severity distribution
// ============================================================================

function SeverityDotBar({ bySeverity, total }: { bySeverity: Record<string, number>; total: number }) {
  const reduceMotion = useReducedMotion();
  if (total === 0) return null;

  return (
    <div className="flex items-center gap-0.5 h-1.5 overflow-hidden bg-white/[0.04] flex-1 max-w-[120px]">
      {Object.entries(SEVERITY_CONFIG).map(([key, config]) => {
        const count = bySeverity[key] || 0;
        if (count === 0) return null;
        const widthPercent = Math.max((count / total) * 100, 6);
        return (
          <motion.div
            key={key}
            initial={reduceMotion ? false : { width: 0 }}
            animate={{ width: `${widthPercent}%` }}
            transition={reduceMotion ? { duration: 0 } : revealTransition}
            className={cn("h-full", config.dotClass)}
            title={`${config.label}: ${count}`}
          />
        );
      })}
    </div>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function getInitialDateRange() {
  const now = Date.now();
  const end = new Date(now).toISOString().split("T")[0];
  const start = new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  return { start, end };
}

const ITEMS_PER_PAGE = 5;

export default function SafetyIncidentsList({ onLogIncident, className }: SafetyIncidentsListProps) {
  const reduceMotion = useReducedMotion();
  const springTransition = reduceMotion ? { duration: 0.15 } : revealTransition;
  const itemSpring = springTransition;
  const { user, role } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<SafetyIncident | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [showOsha300Preview, setShowOsha300Preview] = useState(false);
  const [osha300PreviewData, setOsha300PreviewData] = useState<{ rows: Osha300Row[]; dateTo: string } | null>(null);
  const [osha300PreviewLoading, setOsha300PreviewLoading] = useState(false);

  const [dateRange] = useState(getInitialDateRange);
  const { data: incidents, isLoading, error } = useSafetyIncidents(dateRange);

  const handleFilterChange = useCallback((newSeverity: string) => {
    setFilterSeverity(newSeverity);
    setCurrentPage(1);
  }, []);

  const filteredIncidents = useMemo(() => {
    if (!incidents) return [];
    if (filterSeverity === "all") return incidents;
    return incidents.filter((i) => i.severity === filterSeverity);
  }, [incidents, filterSeverity]);

  const totalPages = Math.ceil(filteredIncidents.length / ITEMS_PER_PAGE);
  const paginatedIncidents = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredIncidents.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredIncidents, currentPage]);

  const stats = useMemo(() => {
    if (!incidents) return { total: 0, bySeverity: {} as Record<string, number> };
    const bySeverity: Record<string, number> = {};
    incidents.forEach((i) => { bySeverity[i.severity] = (bySeverity[i.severity] || 0) + 1; });
    return { total: incidents.length, bySeverity };
  }, [incidents]);

  const latestIncident = incidents?.[0] ?? null;

  // Loading state
  if (isLoading) {
    return (
      <div className={cn(panelFrame, "p-5", className)} aria-busy="true">
        <FrameTicks />
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-ember/10 motion-safe:animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-28 rounded-none bg-white/[0.06] motion-safe:animate-pulse" />
              <div className="h-2 w-20 rounded-none bg-white/[0.04] motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={cn(panelFrame, "p-5", className)} role="alert">
        <FrameTicks />
        <div>
          <div className="flex items-center gap-3 text-danger">
            <AlertTriangle aria-hidden="true" className="w-5 h-5" />
            <span className="text-sm font-medium">Failed to load incidents</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Single ledger frame; content is separated with hairline rules. */}
      <div className={cn(panelFrame, className)}>
        <FrameTicks />
        <div>
          {/* Header — always visible */}
          <div className="p-3.5 sm:p-4">
            <div className="flex items-center gap-3">
              {/* Severity indicator */}
              <div className="relative flex-shrink-0">
                <div className="w-10 h-10 flex items-center justify-center bg-surface-2">
                  <AlertTriangle aria-hidden="true" className={cn("w-5 h-5", stats.total > 0 ? "text-danger" : "text-bone-2")} />
                </div>
                {stats.total > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 bg-danger text-[11px] font-mono font-medium text-void flex items-center justify-center tabular-nums">
                    {stats.total > 99 ? "99+" : stats.total}
                  </span>
                )}
              </div>

              {/* Title + summary */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-[clamp(1.25rem,3vw,1.5rem)] font-semibold text-bone leading-tight tracking-[-0.03em]">
                    Safety Incidents
                  </h3>
                  <SeverityDotBar bySeverity={stats.bySeverity} total={stats.total} />
                </div>
                <p className="text-[13px] text-bone-2 mt-0.5 font-medium tabular-nums">
                  {stats.total === 0
                    ? "No incidents in 90 days"
                    : `${stats.total} logged \u00b7 Last 90 days`}
                </p>
              </div>

              {/* Expand toggle */}
              <motion.button
                onClick={() => setExpanded((v) => !v)}
                className="min-h-11 min-w-11 p-2 rounded-none hover:bg-white/[0.06] text-bone-2 hover:text-bone transition-colors"
                aria-label={expanded ? "Collapse incidents" : "Expand incidents"}
                aria-expanded={expanded}
              >
                <motion.div
                  animate={{ rotate: reduceMotion ? 0 : expanded ? 180 : 0 }}
                  transition={springTransition}
                >
                  <ChevronDown aria-hidden="true" className="w-4 h-4" />
                </motion.div>
              </motion.button>
            </div>

            {/* Quick actions row + latest incident preview (collapsed) */}
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <button
                type="button"
                onClick={async () => {
                  setOsha300PreviewLoading(true);
                  setShowOsha300Preview(true);
                  try {
                    const { rows, dateTo } = await fetchOsha300Rows();
                    setOsha300PreviewData({ rows, dateTo });
                  } catch (e) {
                    logger.error("[SafetyIncidentsList] OSHA 300 fetch failed", e);
                    toast.error("Could not load report", (e as Error)?.message ?? "Failed to load OSHA 300 log");
                    setShowOsha300Preview(false);
                  } finally {
                    setOsha300PreviewLoading(false);
                  }
                }}
                disabled={osha300PreviewLoading}
                aria-label="Preview and export OSHA 300 log (CSV)"
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 px-2.5 py-2 rounded-none text-[13px] font-semibold transition-all duration-200 ",
                  "bg-white/[0.04] border border-line-dark text-bone-2 hover:text-bone hover:bg-white/[0.07] hover:border-line-dark",
                  "disabled:bg-surface-3 disabled:text-bone-2 disabled:border-line-dark focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
                )}
              >
                <Download aria-hidden="true" className="w-3 h-3" />
                OSHA 300
              </button>

              <button
                type="button"
                onClick={onLogIncident}
                aria-label="Log new safety incident"
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-none text-[13px] font-semibold transition-colors duration-150",
                  "bg-ember border border-ember text-void hover:bg-ember/90"
                )}
              >
                <Plus aria-hidden="true" className="w-3 h-3" />
                Log Incident
              </button>

              {/* Latest incident preview (collapsed only) */}
              {!expanded && latestIncident && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={itemSpring}
                  onClick={() => setSelectedIncident(latestIncident)}
                  className="basis-full min-w-0 flex min-h-11 items-center gap-1.5 px-2 py-2 rounded-none bg-white/[0.03] hover:bg-white/[0.06] border border-line-dark transition-colors text-left"
                >
                  <div className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", SEVERITY_CONFIG[latestIncident.severity].dotClass)} />
                  <span className="text-[13px] text-bone-2 truncate">{latestIncident.description}</span>
                  <ChevronRight aria-hidden="true" className="w-2.5 h-2.5 text-bone-2 flex-shrink-0 ml-auto" />
                </motion.button>
              )}
            </div>
          </div>

          {/* Expandable Content */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                key="expanded-content"
                initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={springTransition}
                className="overflow-hidden"
              >
                <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 space-y-3">
                  {/* Separator */}
                  <div className="h-px bg-line-dark" />

                  {/* Severity breakdown chips */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={itemSpring}
                    className="grid grid-cols-2 gap-2 xs:grid-cols-3 sm:grid-cols-5"
                  >
                    {Object.entries(SEVERITY_CONFIG).map(([key, config]) => {
                      const count = stats.bySeverity[key] || 0;
                      return (
                        <button
                          key={key}
                          onClick={() => handleFilterChange(filterSeverity === key ? "all" : key)}
                          aria-pressed={filterSeverity === key}
                          className={cn(
                            "flex flex-col items-center gap-0.5 py-2 px-1 rounded-none border transition-all duration-200 ",
                            filterSeverity === key
                              ? "bg-ember/10 border-ember"
                              : count > 0
                              ? "bg-white/[0.03] border-line-dark hover:bg-white/[0.05] hover:border-line-dark"
                              : "bg-transparent border-line-dark"
                          )}
                        >
                          <span className={cn(
                            "text-sm font-bold tabular-nums leading-none",
                            filterSeverity === key ? "text-bone" : "text-bone-2"
                          )}>
                            {count}
                          </span>
                          <span className={cn(
                            "text-[11px] font-mono font-medium leading-snug",
                            filterSeverity === key ? "text-bone" : "text-bone-2"
                          )}>
                            {config.label.split(" ")[0]}
                          </span>
                        </button>
                      );
                    })}
                  </motion.div>

                  {/* Incident list */}
                  {filteredIncidents.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={itemSpring}
                      className="border-t border-line-dark py-8 text-center"
                    >
                      <div className="w-10 h-10 rounded-none bg-white/[0.03] mx-auto mb-2 flex items-center justify-center">
                        <AlertTriangle aria-hidden="true" className="w-5 h-5 text-bone-2" />
                      </div>
                      <p className="text-[13px] text-bone-2 font-medium">
                        {stats.total === 0 ? "No incidents logged in 90 days" : "No incidents match this filter"}
                      </p>
                      {stats.total === 0 && (
                        <button
                          onClick={onLogIncident}
                          className="mt-2 min-h-11 px-2 text-[13px] font-semibold text-bone underline decoration-ember underline-offset-4 hover:text-bone transition-colors"
                        >
                          Log the first incident
                        </button>
                      )}
                    </motion.div>
                  ) : (
                    <div>
                      {paginatedIncidents.map((incident) => {
                        const sc = SEVERITY_CONFIG[incident.severity];
                        return (
                          <motion.button
                            key={incident.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={itemSpring}
                            onClick={() => setSelectedIncident(incident)}
                            className={cn(
                              "w-full flex items-center gap-2.5 p-2.5 rounded-none text-left transition-all duration-200",
                              "border-b border-line-dark hover:bg-surface-2",
                              " group/item"
                            )}
                          >
                            {/* Severity dot + label */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <div className={cn("w-2 h-2 rounded-full", sc.dotClass)} />
                              <span className={cn("text-[13px] font-semibold w-[68px]", sc.textClass)}>
                                {sc.label.split(" ").map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(" ")}
                              </span>
                            </div>

                            {/* Description */}
                            <p className="text-[13px] text-bone-2 truncate flex-1 min-w-0 group-hover/item:text-bone transition-colors">
                              {incident.description}
                            </p>

                            {/* Date */}
                            <span className="text-[13px] text-bone-2 font-medium tabular-nums flex-shrink-0">
                              {getRelativeTime(incident.reported_at)}
                            </span>

                            <ChevronRight aria-hidden="true" className="w-3 h-3 text-bone-2 flex-shrink-0 group-hover/item:text-bone transition-all" />
                          </motion.button>
                        );
                      })}

                      {/* Pagination */}
                      {totalPages > 1 && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={itemSpring}
                          className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line-dark"
                        >
                          <button
                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className={cn(
                              "flex min-h-11 items-center gap-1 px-2.5 py-2 rounded-none text-[13px] font-medium transition-all duration-200 ",
                              currentPage === 1
                                ? "text-bone-2 cursor-not-allowed"
                                : "text-bone-2 hover:text-bone hover:bg-white/[0.05]"
                            )}
                          >
                            <ChevronLeft aria-hidden="true" className="w-3 h-3" />
                            Prev
                          </button>

                          <div className="flex flex-wrap items-center gap-1">
                            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                              <button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                aria-current={page === currentPage ? "page" : undefined}
                                className={cn(
                                  "min-w-11 h-11 rounded-none text-[13px] font-semibold transition-all duration-200 tabular-nums",
                                  page === currentPage
                                    ? "bg-ember/10 text-bone border border-ember "
                                    : "text-bone-2 hover:text-bone hover:bg-white/[0.05]"
                                )}
                              >
                                {page}
                              </button>
                            ))}
                          </div>

                          <button
                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className={cn(
                              "flex min-h-11 items-center gap-1 px-2.5 py-2 rounded-none text-[13px] font-medium transition-all duration-200 ",
                              currentPage === totalPages
                                ? "text-bone-2 cursor-not-allowed"
                                : "text-bone-2 hover:text-bone hover:bg-white/[0.05]"
                            )}
                          >
                            Next
                            <ChevronRight aria-hidden="true" className="w-3 h-3" />
                          </button>
                        </motion.div>
                      )}

                      {/* Items indicator */}
                      {filteredIncidents.length > ITEMS_PER_PAGE && (
                        <p className="text-[13px] text-bone-2 text-center font-medium tabular-nums">
                          {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredIncidents.length)} of {filteredIncidents.length}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedIncident && (
          <IncidentDetailModal
            key={selectedIncident.id}
            incident={selectedIncident}
            onClose={() => setSelectedIncident(null)}
          />
        )}
      </AnimatePresence>

      {/* OSHA 300 Preview Modal */}
      {createPortal(
          <AnimatePresence>
            {showOsha300Preview && (
            <motion.div key="osha-preview" style={{ zIndex: Z.modal }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={itemSpring}
              className="fixed inset-0 flex items-center justify-center p-4 bg-void/[0.72]"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setShowOsha300Preview(false);
                  setOsha300PreviewData(null);
                }
              }}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={itemSpring}
                className={cn("w-full max-w-4xl max-h-[90vh] flex flex-col", panelFrame)}
                onClick={(e) => e.stopPropagation()}
              >
                <FrameTicks />
                {/* Header */}
                <div className={cn(
                  "flex items-center justify-between px-5 py-4 border-b border-line-dark",
                  "bg-surface-2"
                )}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-none bg-surface-2 flex items-center justify-center">
                      <FileText aria-hidden="true" className="w-4 h-4 text-bone-2" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-bone tracking-tight">OSHA 300 Log Preview</h3>
                      <p className="text-[13px] text-bone-2 mt-0.5">Review before downloading</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOsha300Preview(false);
                      setOsha300PreviewData(null);
                    }}
                    className="min-h-11 min-w-11 p-2 rounded-none hover:bg-white/10 text-bone-2 hover:text-bone transition-all duration-200"
                    aria-label="Close preview"
                  >
                    <X aria-hidden="true" className="w-5 h-5" />
                  </button>
                </div>

                {/* Table Content */}
                <div className="flex-1 overflow-auto min-h-0 p-5">
                  {osha300PreviewLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 text-bone-2">
                      <Loader2 aria-hidden="true" className="w-8 h-8 animate-spin text-bone-2 mb-4" />
                      <span className="text-sm font-medium">Loading OSHA 300 log...</span>
                    </div>
                  ) : osha300PreviewData?.rows.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-bone-2 text-center max-w-sm mx-auto">
                      <div className="w-14 h-14 rounded-none bg-white/[0.03] flex items-center justify-center mb-4">
                        <FileText aria-hidden="true" className="w-7 h-7 opacity-30" />
                      </div>
                      <p className="text-sm font-semibold text-bone-2 mb-2">No recordable incidents</p>
                      <p className="text-[13px] leading-relaxed">
                        The OSHA 300 log only includes <strong className="text-bone-2">Recordable</strong>, <strong className="text-bone-2">Lost Time</strong>, and <strong className="text-bone-2">Fatality</strong> incidents from the last 366 days.
                      </p>
                      <p className="text-[13px] mt-3 text-bone-2">You can still download a CSV with headers.</p>
                    </div>
                  ) : osha300PreviewData ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13px] border-collapse">
                        <thead>
                          <tr className="border-b border-line-dark bg-white/[0.02]">
                            {OSHA_300_PREVIEW_COLUMNS.map((col) => (
                              <th key={col.key} className="py-2.5 px-3 text-bone-2 whitespace-nowrap text-[13px] uppercase font-mono tracking-[0.12em]">
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {osha300PreviewData.rows.map((row, idx) => (
                            <motion.tr
                              key={row.case_number ?? idx}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={itemSpring}
                              className="border-b border-line-dark hover:bg-white/[0.02] transition-colors"
                            >
                              {OSHA_300_PREVIEW_COLUMNS.map((col) => (
                                <td key={col.key} className="py-2.5 px-3 text-bone-2 max-w-[180px] truncate tabular-nums" title={String(row[col.key] ?? "")}>
                                  {row[col.key] != null ? String(row[col.key]) : "\u2014"}
                                </td>
                              ))}
                            </motion.tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>

                {/* Footer actions */}
                <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-line-dark bg-black/20">
                  <button
                    type="button"
                    onClick={() => {
                      setShowOsha300Preview(false);
                      setOsha300PreviewData(null);
                    }}
                    className="px-4 py-2.5 rounded-none text-sm font-medium text-bone-2 hover:text-bone hover:bg-white/[0.06] transition-all duration-200"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={!osha300PreviewData}
                    onClick={() => {
                      if (osha300PreviewData) {
                        downloadOsha300CsvFromRows(osha300PreviewData.rows, osha300PreviewData.dateTo);
                        toast.success("OSHA 300 log downloaded");
                        logReportExported(
                          {
                            reportType: "osha_300",
                            format: "csv",
                            dateTo: osha300PreviewData.dateTo,
                            totalRecords: osha300PreviewData.rows.length,
                          },
                          { userId: user?.id, role: role ?? undefined }
                        ).catch((e) => {
                          logger.error("[SafetyIncidentsList] OSHA 300 export audit log failed", e);
                        });
                      }
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 px-5 py-2.5 rounded-none text-sm font-semibold transition-all duration-200 ",
                      "bg-ember text-void border border-ember hover:bg-ember/90",
                      "disabled:bg-surface-3 disabled:text-bone-2 disabled:border-line-dark disabled:pointer-events-none"
                    )}
                  >
                    <Download aria-hidden="true" className="w-4 h-4" />
                    Download CSV
                  </button>
                </div>
              </motion.div>
            </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
