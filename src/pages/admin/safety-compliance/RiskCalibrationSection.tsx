/**
 * Risk Calibration section for Safety & Compliance Hub.
 * Body-only content from RiskCalibrationDashboard (no DashboardLayout).
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Settings,
  Shield,
  Target,
  TrendingDown,
  XCircle,
  Zap,
  Plus,
} from "lucide-react";
import { cn } from "../../../lib/utils";
import {
  useAutoTuningConfig,
  useToggleAutoTuning,
  useRecentTuningDecisions,
  useAccuracyStats,
  useRiskScoreHistory,
  useActiveAlgorithmConfig,
  useSafetyIncidents,
  useInvalidateRiskCalibration,
} from "../../../hooks/queries/useRiskCalibration";
import IncidentLoggingModal from "../../../components/admin/IncidentLoggingModal";

const PANEL = "relative min-w-0 rounded-none border border-line-dark bg-surface-1";
function FrameTicks() {
  return <span aria-hidden="true" className="pointer-events-none absolute inset-0 !m-0 text-current opacity-60">
    <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
    <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
    <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
    <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
  </span>;
}

const DATE_RANGE_OPTIONS = [
  { label: "7 Days", days: 7 },
  { label: "14 Days", days: 14 },
  { label: "30 Days", days: 30 },
  { label: "90 Days", days: 90 },
];

const DECISION_TYPE_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  adjustment: { label: "Adjustment", color: "blue", icon: <Settings className="w-3.5 h-3.5" /> },
  activation: { label: "Activated", color: "emerald", icon: <Zap className="w-3.5 h-3.5" /> },
  rollback: { label: "Rollback", color: "red", icon: <TrendingDown className="w-3.5 h-3.5" /> },
  no_action: { label: "No Action", color: "gray", icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  disabled: { label: "Disabled", color: "amber", icon: <PauseCircle className="w-3.5 h-3.5" /> },
};

const RISK_LEVEL_COLORS: Record<string, string> = {
  LOW: "text-bone-2 bg-surface-2 border-line-dark",
  MODERATE: "text-bone-2 bg-surface-2 border-line-dark",
  ELEVATED: "text-bone-2 bg-surface-2 border-line-dark",
  HIGH: "text-bone-2 bg-surface-2 border-line-dark",
  CRITICAL: "text-danger bg-danger/10 border-danger/40",
};

const containerVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05, delayChildren: 0.02 },
  },
};

const itemVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15, ease: [0.4, 0, 0.2, 1] as const },
  },
};

interface StatBoxProps {
  label: string;
  value: string | number;
  subValue?: string;
  color?: "emerald" | "blue" | "amber" | "red" | "purple" | "orange";
  icon?: React.ReactNode;
}

function StatBox({ label, value, subValue, color = "emerald", icon }: StatBoxProps) {
  const colorClasses = {
    emerald: "border-line-dark bg-surface-2",
    blue: "border-line-dark bg-surface-2",
    amber: "border-line-dark bg-surface-2",
    red: "border-danger/40 bg-danger/10",
    purple: "border-line-dark bg-surface-2",
    orange: "border-line-dark bg-surface-2",
  };
  const textClasses = {
    emerald: "text-bone-2",
    blue: "text-bone-2",
    amber: "text-bone-2",
    red: "text-danger",
    purple: "text-bone-2",
    orange: "text-bone-2",
  };

  return (
    <div className={cn("rounded-none border p-3", colorClasses[color])}>
      <div className="flex min-w-0 flex-wrap items-center gap-2 mb-1">
        {icon && <span className={textClasses[color]}>{icon}</span>}
        <span className="font-mono text-[11px] uppercase text-bone-2 font-medium tracking-[0.14em]">{label}</span>
      </div>
      <p className={cn("text-xl font-bold font-mono tabular-nums", textClasses[color])}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      {subValue && <p className="text-[11px] text-bone-2 mt-0.5">{subValue}</p>}
    </div>
  );
}

function RiskError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className={cn(PANEL, "p-5")}>
      <FrameTicks />
      <p className="text-sm text-danger">Safety data did not load. Please try again.</p>
      <button type="button" onClick={retry} className="mt-3 min-h-11 border border-line-dark bg-surface-2 px-4 text-sm text-bone hover:bg-surface-3">Retry</button>
    </div>
  );
}

function AutoTuningStatusCard() {
  const { data: config, isLoading, isError, refetch } = useAutoTuningConfig();
  const { data: activeConfig } = useActiveAlgorithmConfig();
  const toggleMutation = useToggleAutoTuning();

  const handleToggle = () => {
    if (config) toggleMutation.mutate(!config.enabled);
  };

  if (isError) return <RiskError retry={() => { void refetch(); }} />;

  if (isLoading) {
    return (
      <div className="rounded-none border border-line-dark bg-surface-2 p-4 animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-32 bg-bone/10 rounded-none mb-3" />
        <div className="h-10 w-24 bg-bone/10 rounded-none" />
      </div>
    );
  }

  const isEnabled = config?.enabled ?? false;

  return (
    <motion.div
      variants={itemVariants}
      className={cn(
        "relative rounded-none border p-4 sm:p-5",
        "border-line-dark bg-surface-1"
      )}
    >
      <FrameTicks />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "p-2 rounded-none",
              "bg-surface-2 text-bone-2"
            )}
          >
            {isEnabled ? <PlayCircle className="w-5 h-5" /> : <PauseCircle className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="text-base font-semibold text-bone">Auto-Tuning</h3>
            <p className={cn("text-sm font-medium", "text-bone-2")}>
              <span aria-hidden="true" className={cn("mr-2 inline-block h-1.5 w-1.5", isEnabled ? "bg-verdant-500" : "bg-bone-3")} />
              {isEnabled ? "Active" : "Paused"}
            </p>
          </div>
        </div>
        <button
          onClick={handleToggle}
          disabled={toggleMutation.isPending}
          className={cn(
            "px-4 py-2 rounded-none text-sm font-medium transition-colors motion-reduce:transition-none",
            "border border-line-dark bg-surface-2 text-bone hover:bg-surface-3",
            toggleMutation.isPending && "opacity-50 cursor-not-allowed"
          )}
        >
          {toggleMutation.isPending ? "..." : isEnabled ? "Pause" : "Enable"}
        </button>
      </div>
      <div className="mt-4 pt-4 border-t border-line-dark grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-bone-2">Current Version</span>
          <p className="text-bone font-medium mt-0.5">{activeConfig?.version || "v1"}</p>
        </div>
        <div>
          <span className="text-bone-2">Accuracy Threshold</span>
          <p className="text-bone font-medium mt-0.5">{config?.min_accuracy_threshold || 75}%</p>
        </div>
        <div>
          <span className="text-bone-2">Rollback Threshold</span>
          <p className="text-bone font-medium mt-0.5">{config?.rollback_threshold || 10}%</p>
        </div>
        <div>
          <span className="text-bone-2">Eval Period</span>
          <p className="text-bone font-medium mt-0.5">{config?.evaluation_period_days || 30} days</p>
        </div>
      </div>
    </motion.div>
  );
}

function AccuracyMetricsCard({ days }: { days: number }) {
  const { data: stats, isLoading, isError, refetch } = useAccuracyStats(days);

  if (isError) return <RiskError retry={() => { void refetch(); }} />;

  if (isLoading) {
    return (
      <div className="rounded-none border border-line-dark bg-surface-2 p-4 animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-40 bg-bone/10 rounded-none mb-4" />
        <div className="grid grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-bone/10 rounded-none" />
          ))}
        </div>
      </div>
    );
  }

  const accuracyRate = stats?.accuracy_rate ?? 0;
  const isGoodAccuracy = accuracyRate >= 75;

  return (
    <motion.div
      variants={itemVariants}
      className="relative rounded-none border border-line-dark bg-surface-1 p-4 sm:p-5"
    >
      <FrameTicks />
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-none bg-surface-2 text-bone-2">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-bone">Prediction Accuracy</h3>
            <p className="text-xs text-bone-2">Last {days} days</p>
          </div>
        </div>
        <div
          className={cn(
            "px-3 py-1.5 rounded-none text-lg font-bold font-mono tabular-nums",
            isGoodAccuracy ? "border border-line-dark bg-surface-2 text-bone" : "border border-danger/40 bg-surface-2 text-danger"
          )}
        >
          {accuracyRate.toFixed(1)}%
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatBox label="True Positives" value={stats?.true_positives ?? 0} subValue="High risk + incident" color="emerald" icon={<CheckCircle2 className="w-3.5 h-3.5" />} />
        <StatBox label="False Positives" value={stats?.false_positives ?? 0} subValue="High risk, no incident" color="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />} />
        <StatBox label="False Negatives" value={stats?.false_negatives ?? 0} subValue="Low risk + incident" color="red" icon={<XCircle className="w-3.5 h-3.5" />} />
        <StatBox label="True Negatives" value={stats?.true_negatives ?? 0} subValue="Low risk, no incident" color="blue" icon={<Shield className="w-3.5 h-3.5" />} />
      </div>
      <div className="mt-4 pt-4 border-t border-line-dark">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-bone-2">Prediction Distribution</span>
          <span className="text-bone-2">{stats?.total_days ?? 0} days analyzed</span>
        </div>
        <div className="relative h-3 rounded-none bg-surface-2 overflow-hidden flex">
          <motion.div
            className="h-full bg-blueprint"
            initial={false}
            animate={{ width: `${((stats?.true_positives ?? 0) + (stats?.true_negatives ?? 0)) / Math.max(stats?.total_days ?? 1, 1) * 100}%` }}
            transition={{ duration: 0 }}
          />
          <motion.div
            className="h-full bg-danger"
            initial={false}
            animate={{ width: `${((stats?.false_positives ?? 0) + (stats?.false_negatives ?? 0)) / Math.max(stats?.total_days ?? 1, 1) * 100}%` }}
            transition={{ duration: 0 }}
          />
        </div>
        <div className="flex items-center justify-between mt-1.5 text-[11px]">
          <span className="flex items-center gap-1 text-bone-2">
            <div className="w-1.5 h-1.5 bg-verdant-500" />
            Correct Predictions
          </span>
          <span className="flex items-center gap-1 text-danger">
            <div className="w-1.5 h-1.5 bg-danger" />
            Incorrect Predictions
          </span>
        </div>
      </div>
    </motion.div>
  );
}

function TuningTimeline() {
  const { data: decisions, isLoading, isError, refetch } = useRecentTuningDecisions(15);
  const [expanded, setExpanded] = useState<string | null>(null);

  if (isError) return <RiskError retry={() => { void refetch(); }} />;

  if (isLoading) {
    return (
      <div className="rounded-none border border-line-light bg-paper-2 p-4 animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-32 bg-ink/10 rounded-none mb-4" />
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-12 bg-ink/10 rounded-none" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={itemVariants}
      className="relative rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5"
    >
      <FrameTicks />
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-none bg-paper-2 text-ink-2">
          <Clock className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-ink">Tuning Timeline</h3>
          <p className="text-xs text-ink-2">Recent algorithm decisions</p>
        </div>
      </div>
      {!decisions || decisions.length === 0 ? (
        <div className="text-center py-8 text-ink-2 text-sm">No tuning decisions yet</div>
      ) : (
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 [overflow-wrap:anywhere]">
          {decisions.map((decision) => {
            const meta = DECISION_TYPE_META[decision.decision_type] || DECISION_TYPE_META.no_action;
            const isExpanded = expanded === decision.id;
            const colorClass = {
              emerald: "border-line-light bg-paper-2",
              blue: "border-line-light bg-paper-2",
              red: "border-danger/40 bg-danger/10",
              amber: "border-line-light bg-paper-2",
              gray: "border-line-light bg-paper-2",
            }[meta.color] || "border-line-light bg-paper-2";

            return (
              <motion.div
                key={decision.id}
                className={cn("rounded-none border p-3 cursor-pointer transition-colors motion-reduce:transition-none", colorClass, isExpanded && "border-ember bg-ember/10 ring-1 ring-ember")}
                onClick={() => setExpanded(isExpanded ? null : decision.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={cn("p-1.5 rounded-none bg-paper-2 shrink-0", "text-ink-2")}>{meta.icon}</div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink">{meta.label}</p>
                      <p className="text-[11px] text-ink-2 truncate">
                        {new Date(decision.decision_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {decision.factor_adjusted && ` · ${decision.factor_adjusted}`}
                      </p>
                    </div>
                  </div>
                  {decision.old_value !== null && decision.new_value !== null && (
                    <div className="flex items-center gap-1 text-[11px] shrink-0">
                      <span className="text-ink-2">{decision.old_value}</span>
                      <ChevronRight className="w-3 h-3 text-ink-2" />
                      <span className="text-ink font-medium">{decision.new_value}</span>
                    </div>
                  )}
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-ink-2 shrink-0 ml-2" /> : <ChevronRight className="w-4 h-4 text-ink-2 shrink-0 ml-2" />}
                </div>
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      key={decision.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.1 }}
                      exit={{ opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3 pt-3 border-t border-line-light text-xs">
                        {decision.adjustment_reason && <p className="text-ink-2 mb-2">{decision.adjustment_reason}</p>}
                        <div className="flex items-center justify-between text-[11px] text-ink-2">
                          <span>By: {decision.decision_maker}</span>
                          {decision.confidence_score && <span>Confidence: {(decision.confidence_score * 100).toFixed(0)}%</span>}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

function RiskLevelDistribution({ dateRange }: { dateRange: { start: string; end: string } }) {
  const { data: history, isLoading, isError, refetch } = useRiskScoreHistory(dateRange);

  const distribution = useMemo(() => {
    if (!history || history.length === 0) return [];
    const counts: Record<string, number> = { LOW: 0, MODERATE: 0, ELEVATED: 0, HIGH: 0, CRITICAL: 0 };
    history.forEach((h) => {
      counts[h.risk_level] = (counts[h.risk_level] || 0) + 1;
    });
    const total = history.length;
    return Object.entries(counts).map(([level, count]) => ({
      level,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    }));
  }, [history]);

  if (isError) return <RiskError retry={() => { void refetch(); }} />;

  if (isLoading) {
    return (
      <div className="rounded-none border border-line-dark bg-surface-2 p-4 animate-pulse motion-reduce:animate-none">
        <div className="h-6 w-40 bg-bone/10 rounded-none mb-4" />
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-6 bg-bone/10 rounded-none" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={itemVariants}
      className="relative rounded-none border border-line-dark bg-surface-1 p-4 sm:p-5"
    >
      <FrameTicks />
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-none bg-surface-2 text-bone-2">
          <BarChart3 className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-bone">Risk Level Distribution</h3>
          <p className="text-xs text-bone-2">{history?.length || 0} forecasts</p>
        </div>
      </div>
      {distribution.length === 0 ? (
        <div className="text-center py-8 text-bone-2 text-sm">No risk history data yet</div>
      ) : (
        <div className="space-y-2.5">
          {distribution.map(({ level, count, percentage }) => (
            <div key={level}>
              <div className="flex items-center justify-between mb-1">
                <span className={cn("text-xs font-medium px-2 py-0.5 rounded-none border", RISK_LEVEL_COLORS[level])}>{level}</span>
                <span className="text-xs text-bone-2 tabular-nums">
                  {count} ({percentage.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 rounded-none bg-bone/10 overflow-hidden">
                <motion.div
                  className={cn(
                    "h-full rounded-none",
                    level === "LOW" && "bg-bone-2",
                    level === "MODERATE" && "bg-blueprint",
                    level === "ELEVATED" && "bg-bone-2",
                    level === "HIGH" && "bg-bone",
                    level === "CRITICAL" && "bg-danger/10"
                  )}
                  initial={false}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 0 }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function IncidentsSummary({
  dateRange,
  onLogIncident,
}: {
  dateRange: { start: string; end: string };
  onLogIncident: () => void;
}) {
  const { data: incidents, isLoading, isError, refetch } = useSafetyIncidents(dateRange);

  const summary = useMemo(() => {
    if (!incidents) return { total: 0, bySeverity: {}, forecasted: 0 };
    const bySeverity: Record<string, number> = {};
    let forecasted = 0;
    incidents.forEach((i) => {
      bySeverity[i.severity] = (bySeverity[i.severity] || 0) + 1;
      if (i.was_forecasted_high_risk) forecasted++;
    });
    return { total: incidents.length, bySeverity, forecasted };
  }, [incidents]);

  const forecastedRate = summary.total > 0 ? ((summary.forecasted / summary.total) * 100).toFixed(1) : "0";

  if (isError) return <RiskError retry={() => { void refetch(); }} />;

  if (isLoading) {
    return (
      <div className={cn(PANEL)}>
        <div className={cn("bg-surface-1", "p-5 animate-pulse motion-reduce:animate-none")}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-none bg-danger/10" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-28 rounded-none bg-bone/10" />
              <div className="h-2 w-16 rounded-none bg-bone/10" />
            </div>
          </div>
          <div className="h-20 bg-bone/10 rounded-none" />
        </div>
      </div>
    );
  }

  return (
    <motion.div variants={itemVariants} className={cn(PANEL, "relative group")}>
      <FrameTicks />
      <div className={cn("bg-surface-1", "relative overflow-hidden p-4 sm:p-5")}>

        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-none flex items-center justify-center",
              "bg-surface-1 border border-danger/40",
              summary.total > 0 && "border-danger/40"
            )}>
              <AlertTriangle className="w-4 h-4 text-danger" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-bone tracking-tight">Safety Incidents</h3>
              <p className="text-[11px] text-bone-2 font-medium tabular-nums">{summary.total} logged</p>
            </div>
          </div>
          <button
            onClick={onLogIncident}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold transition-colors motion-reduce:transition-none duration-200",
              "cta-ember cta-shape-leaf border border-ember text-void hover:bg-ember/90"
            )}
          >
            <Plus className="w-3.5 h-3.5" />
            Log Incident
          </button>
        </div>

        {summary.total === 0 ? (
          <div className="text-center py-6">
            <div className="w-10 h-10 rounded-none bg-surface-2 mx-auto mb-2 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-bone-2" />
            </div>
            <p className="text-[11px] text-bone-2 font-medium">No incidents logged in this period</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-none bg-surface-2 border border-line-dark p-3.5 text-center">
                <p className="text-2xl font-bold text-bone tabular-nums">{summary.total}</p>
                <p className="text-[11px] text-bone-2 uppercase font-medium mt-0.5 font-mono font-medium tracking-[0.14em]">Total Incidents</p>
              </div>
              <div className="rounded-none bg-surface-2 border border-line-dark p-3.5 text-center ">
                <p className="text-2xl font-bold text-bone-2 tabular-nums">{forecastedRate}%</p>
                <p className="text-[11px] text-bone-2 uppercase font-medium mt-0.5 font-mono font-medium tracking-[0.14em]">Forecasted</p>
              </div>
            </div>

            <div className="space-y-2">
              {Object.entries(summary.bySeverity).map(([severity, count]) => (
                <div key={severity} className="flex items-center justify-between gap-3 border-b border-line-light bg-paper px-3 py-3 text-xs [&_span]:text-ink">
                  <span className="text-bone-2 capitalize font-medium">{severity.replace("_", " ")}</span>
                  <span className="text-bone-2 font-semibold tabular-nums">{count}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

function CalibrationSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-6 animate-pulse motion-reduce:animate-none">
      <div className="h-32 rounded-none bg-bone/10 border border-line-dark" />
      <div className="h-48 rounded-none bg-bone/10 border border-line-dark" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-64 rounded-none bg-bone/10 border border-line-dark" />
        <div className="h-64 rounded-none bg-bone/10 border border-line-dark" />
      </div>
    </div>
  );
}

export default function RiskCalibrationSection() {
  const [selectedDays, setSelectedDays] = useState(30);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const invalidateAll = useInvalidateRiskCalibration();

  const dateRange = (() => {
    const now = new Date();
    const end = now.toISOString().split("T")[0];
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - selectedDays);
    const start = startDate.toISOString().split("T")[0];
    return { start, end };
  })();

  const { isLoading } = useAutoTuningConfig();

  return (
    <>
      <div className="mx-auto min-w-0 w-full max-w-[1320px] space-y-5 px-5 sm:px-8 text-bone [&_button]:min-h-11 [&_button]:min-w-11 [&_button]:focus-visible:outline-ember [&_button]:disabled:border-dashed">
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-bone-2" />
              <h2 className="type-novel text-[clamp(1.5rem,4vw,2.5rem)] text-bone">Risk <span className="type-editorial-alt">Calibration</span></h2>
            </div>
            <p className="text-sm text-bone-2 mt-1">Automated safety forecast tuning and incident tracking</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 rounded-none bg-surface-2 border border-line-dark">
              {DATE_RANGE_OPTIONS.map((option) => (
                <button
                  key={option.days}
                  onClick={() => setSelectedDays(option.days)}
                  className={cn(
                    "px-2 sm:px-3 py-1 sm:py-1.5 rounded-none text-[11px] sm:text-xs font-medium transition-colors motion-reduce:transition-none",
                    selectedDays === option.days
                      ? "bg-ember/10 text-ember border border-ember"
                      : "border border-transparent text-bone-2 hover:text-bone hover:bg-surface-2"
                  )}
                >
                  <span className="sm:hidden">{option.days}d</span>
                  <span className="hidden sm:inline">{option.label}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => invalidateAll()}
              aria-label="Refresh risk calibration"
              className="p-1.5 sm:p-2 rounded-none bg-surface-2 border border-line-dark text-bone-2 hover:text-bone-2 hover:bg-surface-2 transition-colors motion-reduce:transition-none"
            >
              <RefreshCw className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
            </button>
          </div>
        </motion.div>

        {isLoading ? (
          <CalibrationSkeleton />
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-4 sm:space-y-6"
          >
            <AutoTuningStatusCard />
            <AccuracyMetricsCard days={selectedDays} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
              <TuningTimeline />
              <div className="space-y-4 sm:space-y-6">
                <RiskLevelDistribution dateRange={dateRange} />
                <IncidentsSummary dateRange={dateRange} onLogIncident={() => setShowIncidentModal(true)} />
              </div>
            </div>
            <motion.div
              variants={itemVariants}
              className="text-center text-[11px] sm:text-xs text-bone-2 pt-4 border-t border-line-dark"
            >
              <p>Auto-tuning runs every Sunday at 2 AM UTC. Performance checks daily at 3 AM UTC.</p>
            </motion.div>
          </motion.div>
        )}
      </div>

      <IncidentLoggingModal isOpen={showIncidentModal} onClose={() => setShowIncidentModal(false)} />
    </>
  );
}
