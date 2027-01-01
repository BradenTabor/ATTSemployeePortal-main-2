/**
 * AdminTelemetry - Comprehensive Telemetry Dashboard
 *
 * Displays ALL collected telemetry data with proper organization:
 * - Summary statistics
 * - Form performance metrics
 * - Announcement engagement
 * - Duplicate detection stats
 * - Activity timeline
 * - Raw event log
 * - Error breakdown
 * - Route analytics
 *
 * @module AdminTelemetry
 */

import { Fragment, useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3,
  Activity,
  AlertTriangle,
  Eye,
  Shield,
  Clock,
  RefreshCw,
  FileText,
  CheckCircle2,
  XCircle,
  List,
  MapPin,
  Users,
  Zap,
  Database,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { cn } from "../../lib/utils";
import {
  useTelemetryStats,
  calculateErrorRate,
  calculatePreventionRate,
  formatDuration,
  type DateRange,
} from "../../hooks/queries/useTelemetryStats";
import {
  useRawTelemetryEvents,
  useErrorBreakdown,
  useRouteStats,
  type RawTelemetryEvent,
} from "../../hooks/queries/useRawTelemetryEvents";

// Import from extracted module
import {
  DATE_RANGE_OPTIONS,
  FORM_TYPE_META,
  FORM_TYPE_LABELS,
  EVENT_TYPE_META,
  GamificationAnalyticsSection,
  SectionInfo,
} from "./admin-telemetry";

const PANEL = "relative min-w-0 rounded-none border border-line-dark bg-surface-1 p-3 sm:p-5";
const CONTROL = "rounded-none inline-flex min-h-11 min-w-11 items-center justify-center border px-3 py-2 font-mono text-[11px] uppercase tracking-wide transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";
const SELECTED = "border-ember bg-ember/10 text-ember";
const SECONDARY = "border-line-dark bg-surface-2 text-bone hover:border-bone/50 hover:bg-surface-3";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

// ============================================================================
// UTILITY COMPONENTS
// ============================================================================

// SectionHeader component available if needed for section layouts
// interface SectionHeaderProps {
//   icon: React.ReactNode;
//   title: string;
//   subtitle?: string;
//   action?: React.ReactNode;
// }

interface StatBoxProps {
  label: string;
  value: string | number;
  subValue?: string;
  color?: "emerald" | "blue" | "amber" | "red" | "purple";
  icon?: React.ReactNode;
}

function StatBox({ label, value, subValue, color = "emerald", icon }: StatBoxProps) {
  return (
    <div className={cn("anim-lift relative min-w-0 border border-line-dark bg-surface-2 p-3", color === "red" && "border-danger/40")}>
      <FrameTicks />
      <div className="mb-2 flex items-start gap-2">
        {icon && <span aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-bone-2">{icon}</span>}
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-bone-2">{label}</span>
      </div>
      <p className={cn("type-numeric break-words text-lg sm:text-xl", color === "red" ? "text-danger" : "text-bone")}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      {subValue && <p className="mt-2 text-sm text-bone-2">{subValue}</p>}
    </div>
  );
}

// ============================================================================
// SUMMARY SECTION
// ============================================================================

interface SummarySectionProps {
  data: {
    summary: { total_events: number; unique_sessions: number; unique_users: number };
    forms: { total_started: number; total_submitted: number; total_errors: number };
    announcements: { total_views: number; unique_sessions: number; ai_generated_views: number };
    duplicates: { detected: number; prevented: number; overridden: number };
  };
}

// Compact Mobile Stat Chip
function MobileStatChip({ label, value, icon, color = "emerald" }: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color?: "emerald" | "blue" | "amber" | "red" | "purple";
}) {
  return (
    <div className={cn("relative flex min-h-11 min-w-0 items-center gap-3 border border-line-dark bg-surface-2 px-3 py-2", color === "red" && "border-danger/40")}>
      <FrameTicks />
      <span aria-hidden="true" className="h-3 w-3 shrink-0 text-bone-2">{icon}</span>
      <span className="flex-1 font-mono text-[11px] uppercase text-bone-2">{label}</span>
      <span className={cn("type-numeric break-all text-sm", color === "red" ? "text-danger" : "text-bone")}>{typeof value === "number" ? value.toLocaleString() : value}</span>
    </div>
  );
}

function SummarySection({ data }: SummarySectionProps) {
  const errorRate = calculateErrorRate(data.forms.total_submitted, data.forms.total_errors);
  const preventionRate = calculatePreventionRate(data.duplicates.detected, data.duplicates.prevented);

  return (
    <motion.div>
      <div className="relative flex items-center gap-1.5 mb-1.5 sm:mb-2.5">
        <Activity className="w-3.5 h-3.5 text-bone" aria-hidden />
        <h3 className="font-display text-base font-semibold text-bone">Summary</h3>
        <SectionInfo tone="neutral" title="Summary">
          <p>A quick snapshot of overall activity for the selected time range.</p>
          <p>
            <b>Events</b> = every tracked action. <b>Sessions</b> = unique app visits.
            <b> Users</b> = distinct people. The rest count forms started, forms submitted,
            form errors, announcement views, and duplicate submissions that were caught.
          </p>
        </SectionInfo>
      </div>

      {/* Mobile: full-width observation rows */}
      <div className="sm:hidden">
        <div className="grid grid-cols-1 gap-1.5">
          <MobileStatChip label="Events" value={data.summary.total_events} icon={<Activity className="w-2.5 h-2.5" />} color="emerald" />
          <MobileStatChip label="Sessions" value={data.summary.unique_sessions} icon={<Users className="w-2.5 h-2.5" />} color="blue" />
          <MobileStatChip label="Started" value={data.forms.total_started} icon={<FileText className="w-2.5 h-2.5" />} color="blue" />
          <MobileStatChip label="Submitted" value={data.forms.total_submitted} icon={<CheckCircle2 className="w-2.5 h-2.5" />} color="emerald" />
          <MobileStatChip label="Errors" value={data.forms.total_errors} icon={<XCircle className="w-2.5 h-2.5" />} color="red" />
          <MobileStatChip label="Views" value={data.announcements.total_views} icon={<Eye className="w-2.5 h-2.5" />} color="purple" />
          <MobileStatChip label="Dupes" value={data.duplicates.detected} icon={<Shield className="w-2.5 h-2.5" />} color="amber" />
        </div>
      </div>

      {/* Desktop: Full Grid */}
      <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-2 sm:gap-3">
        <StatBox
          label="Total Events"
          value={data.summary.total_events}
          icon={<Activity className="w-3.5 h-3.5" />}
          color="emerald"
        />
        <StatBox
          label="Sessions"
          value={data.summary.unique_sessions}
          icon={<Users className="w-3.5 h-3.5" />}
          color="blue"
        />
        <StatBox
          label="Users"
          value={data.summary.unique_users}
          icon={<Users className="w-3.5 h-3.5" />}
          color="purple"
        />
        <StatBox
          label="Forms Started"
          value={data.forms.total_started}
          icon={<FileText className="w-3.5 h-3.5" />}
          color="blue"
        />
        <StatBox
          label="Forms Submitted"
          value={data.forms.total_submitted}
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          color="emerald"
        />
        <StatBox
          label="Form Errors"
          value={data.forms.total_errors}
          subValue={`${errorRate}% rate`}
          icon={<XCircle className="w-3.5 h-3.5" />}
          color="red"
        />
        <StatBox
          label="Announcements"
          value={data.announcements.total_views}
          subValue={`${data.announcements.ai_generated_views} AI`}
          icon={<Eye className="w-3.5 h-3.5" />}
          color="purple"
        />
        <StatBox
          label="Duplicates"
          value={data.duplicates.detected}
          subValue={`${preventionRate}% prevented`}
          icon={<Shield className="w-3.5 h-3.5" />}
          color="amber"
        />
      </div>
    </motion.div>
  );
}

// ============================================================================
// FORM PERFORMANCE SECTION
// ============================================================================

interface FormPerformanceSectionProps {
  completionTimes: Array<{
    form_type: string;
    p50_seconds: number;
    p90_seconds: number;
    sample_size: number;
  }>;
  byType: Array<{
    form_type: string;
    started: number;
    submitted: number;
    errors: number;
  }>;
}

const ALL_FORM_TYPES = ['dvir', 'equipment', 'rto', 'jsa'] as const;

function FormPerformanceSection({ completionTimes, byType }: FormPerformanceSectionProps) {
  const formStats = useMemo(() => {
    return ALL_FORM_TYPES.map(formType => {
      const timing = completionTimes.find(d => d.form_type === formType);
      const stats = byType.find(d => d.form_type === formType);
      return {
        form_type: formType,
        p50_seconds: timing?.p50_seconds ?? 0,
        p90_seconds: timing?.p90_seconds ?? 0,
        sample_size: timing?.sample_size ?? 0,
        started: stats?.started ?? 0,
        submitted: stats?.submitted ?? 0,
        errors: stats?.errors ?? 0,
      };
    });
  }, [completionTimes, byType]);

  const maxTime = Math.max(...formStats.map((d) => d.p90_seconds), 60);

  const colorClasses: Record<string, { bg: string; border: string; text: string; bar: string }> = {
    emerald: { bg: "bg-paper", border: "border-line-light", text: "text-ink", bar: "bg-blueprint" },
    blue: { bg: "bg-paper", border: "border-line-light", text: "text-ink", bar: "bg-blueprint" },
    purple: { bg: "bg-paper", border: "border-line-light", text: "text-ink", bar: "bg-blueprint" },
    amber: { bg: "bg-paper", border: "border-line-light", text: "text-ink", bar: "bg-blueprint" },
  };

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      {/* Compact mobile header */}
      <div className="relative flex items-center justify-between mb-2 sm:mb-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-bone">
            <Clock className="w-3 sm:w-4 h-3 sm:h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-bone">Form Performance</h3>
            <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Completion times, submission rates, and error tracking</p>
          </div>
          <SectionInfo tone="neutral" title="Form Performance">
            <p>How each safety form is doing.</p>
            <p>
              <b>Started</b> vs <b>Submitted</b> shows how many people finish.
              <b> Complete %</b> is submitted ÷ started — higher is better.
            </p>
            <p>
              <b>p50 / p90</b> are completion times: half of users finish faster than p50,
              and 90% finish faster than p90. Lower means a quicker, smoother form.
            </p>
          </SectionInfo>
        </div>
      </div>

      {/* Mobile: paper document cards */}
      <div className="sm:hidden">
        <div className="grid grid-cols-1 gap-2">
          {formStats.map((item) => {
            const meta = FORM_TYPE_META[item.form_type];
            const colors = colorClasses[meta?.color || 'emerald'];
            const completionRate = item.started > 0 ? Math.round((item.submitted / item.started) * 100) : 0;

            return (
              <div
                key={item.form_type}
                className={cn(
                  "relative min-w-0 rounded-none border p-3 text-ink",
                  colors.bg, colors.border
                )}
              >
                <FrameTicks />
                <div className="flex items-center gap-1 mb-1.5">
                  <div className={cn("p-0.5 rounded-none bg-paper-2", colors.text)}>
                    {meta?.icon && <div className="w-3 h-3">{meta.icon}</div>}
                  </div>
                  <span className="font-mono text-[11px] font-medium text-ink">{meta?.label}</span>
                </div>
                <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 text-left">
                  <div>
                    <p className="text-sm font-bold text-ink type-numeric tabular-nums">{item.submitted}</p>
                    <p className="font-mono text-[11px] text-ink-2">Done</p>
                  </div>
                  <div>
                    <p className={cn("text-sm font-bold type-numeric tabular-nums", completionRate >= 80 ? "text-ink" : completionRate >= 50 ? "text-ink" : "text-ink-2")}>
                      {completionRate}%
                    </p>
                    <p className="font-mono text-[11px] text-ink-2">Rate</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop: Full Grid */}
      <div className="hidden sm:grid sm:grid-cols-2 gap-3">
        {formStats.map((item) => {
          const meta = FORM_TYPE_META[item.form_type];
          const colors = colorClasses[meta?.color || 'emerald'];
          const p50Width = maxTime > 0 ? (item.p50_seconds / maxTime) * 100 : 0;
          const p90Width = maxTime > 0 ? (item.p90_seconds / maxTime) * 100 : 0;
          const completionRate = item.started > 0 ? Math.round((item.submitted / item.started) * 100) : 0;
          const hasData = item.sample_size > 0;

          return (
            <motion.div
              key={item.form_type}
              initial={false}
              animate={{ opacity: 1 }}
              className={cn(
                "anim-lift relative min-w-0 rounded-none border p-4 text-ink",
                colors.bg, colors.border
              )}
            >
              <FrameTicks />
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className={cn("p-2 rounded-none bg-paper-2", colors.text)}>
                    {meta?.icon}
                  </div>
                  <div>
                    <h4 className="font-semibold text-ink text-sm">{meta?.label}</h4>
                    <p className="font-mono text-[11px] text-ink-2">{meta?.fullName}</p>
                  </div>
                </div>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div className="text-left">
                  <p className="text-lg font-bold text-ink type-numeric tabular-nums">{item.started}</p>
                  <p className="font-mono text-[11px] text-ink-2">Started</p>
                </div>
                <div className="text-left">
                  <p className="text-lg font-bold text-ink type-numeric tabular-nums">{item.submitted}</p>
                  <p className="font-mono text-[11px] text-ink-2">Submitted</p>
                </div>
                <div className="text-left">
                  <p className="text-lg font-bold text-danger type-numeric tabular-nums">{item.errors}</p>
                  <p className="font-mono text-[11px] text-ink-2">Errors</p>
                </div>
                <div className="text-left">
                  <p className={cn("text-lg font-bold type-numeric tabular-nums", completionRate >= 80 ? "text-ink" : completionRate >= 50 ? "text-ink" : "text-danger")}>
                    {completionRate}%
                  </p>
                  <p className="font-mono text-[11px] text-ink-2">Complete</p>
                </div>
              </div>

              {hasData ? (
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px]">
                    <span className="text-ink-2">Completion Time</span>
                    <span className="text-ink-2 type-numeric tabular-nums">
                      p50: {formatDuration(item.p50_seconds)} · p90: {formatDuration(item.p90_seconds)}
                    </span>
                  </div>
                  <div className="relative h-2 rounded-none bg-ink/10 overflow-hidden">
                    <motion.div
                      className="absolute inset-y-0 left-0 rounded-none bg-ink/30"
                      initial={false} style={{ width: `${p90Width}%` }}
                    />
                    <motion.div
                      className={cn("absolute inset-y-0 left-0 rounded-none ", colors.bar)}
                      initial={false} style={{ width: `${p50Width}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="text-left py-2 text-ink-2 text-sm">
                  No submissions yet
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}

// ============================================================================
// ANNOUNCEMENT ENGAGEMENT SECTION
// ============================================================================

interface AnnouncementSectionProps {
  data: {
    total_views: number;
    unique_sessions: number;
    ai_generated_views: number;
  };
}

function AnnouncementSection({ data }: AnnouncementSectionProps) {
  const aiPercentage = data.total_views > 0
    ? Math.round((data.ai_generated_views / data.total_views) * 100)
    : 0;
  const humanViews = data.total_views - data.ai_generated_views;

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      {/* Compact mobile header */}
      <div className="relative flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-4">
        <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-bone">
          <Eye className="w-3 sm:w-4 h-3 sm:h-4" />
        </div>
        <div>
          <h3 className="font-display text-base font-semibold text-bone">Announcements</h3>
          <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Views and engagement metrics</p>
        </div>
        <SectionInfo tone="neutral" title="Announcements">
          <p>How often announcements are opened and read.</p>
          <p>
            <b>AI-generated</b> vs <b>Human-authored</b> shows what share of views came from
            AI-written posts versus ones a person wrote. The bar visualizes that split.
          </p>
        </SectionInfo>
      </div>

      {/* Mobile: Inline compact stats */}
      <div className="sm:hidden flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-2">
          <div className="text-center">
            <p className="text-sm font-bold text-bone type-numeric tabular-nums">{data.total_views}</p>
            <p className="font-mono text-[11px] text-bone-2">Views</p>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-bone type-numeric tabular-nums">{data.ai_generated_views}</p>
            <p className="font-mono text-[11px] text-bone-2">AI</p>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-bone type-numeric tabular-nums">{humanViews}</p>
            <p className="font-mono text-[11px] text-bone-2">Human</p>
          </div>
        </div>
      </div>

      {/* Desktop: Full Grid */}
      <div className="hidden sm:grid sm:grid-cols-4 gap-2 sm:gap-3">
        <StatBox label="Total Views" value={data.total_views} color="purple" icon={<Eye className="w-3.5 h-3.5" />} />
        <StatBox label="Unique Sessions" value={data.unique_sessions} color="blue" icon={<Users className="w-3.5 h-3.5" />} />
        <StatBox
          label="AI-Generated Views"
          value={data.ai_generated_views}
          subValue={`${aiPercentage}% of total`}
          color="emerald"
          icon={<Zap className="w-3.5 h-3.5" />}
        />
        <StatBox
          label="Human-Authored Views"
          value={humanViews}
          subValue={`${100 - aiPercentage}% of total`}
          color="amber"
          icon={<FileText className="w-3.5 h-3.5" />}
        />
      </div>

      {/* View Distribution Bar - Compact on mobile */}
      <div className="pt-1.5 sm:mt-4 sm:pt-4 border-t border-line-dark">
        <div className="hidden sm:flex items-center justify-between text-sm text-bone-2 mb-2">
          <span>View Distribution</span>
          <span>AI vs Human-authored content</span>
        </div>
        <div className="relative h-1.5 sm:h-3 rounded-none bg-surface-2 overflow-hidden flex">
          <motion.div
            className="h-full  bg-blueprint"
            initial={false} style={{ width: `${aiPercentage}%` }}
          />
          <motion.div
            className="h-full  bg-bone/40"
            initial={false} style={{ width: `${100 - aiPercentage}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-1 sm:mt-2 font-mono text-[11px]">
          <span className="flex items-center gap-0.5 sm:gap-1 text-bone">
            <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-none bg-blueprint" />
            AI ({aiPercentage}%)
          </span>
          <span className="flex items-center gap-0.5 sm:gap-1 text-bone">
            <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-none bg-bone/40" />
            Human ({100 - aiPercentage}%)
          </span>
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// DUPLICATE DETECTION SECTION
// ============================================================================

interface DuplicateSectionProps {
  data: {
    detected: number;
    prevented: number;
    overridden: number;
  };
}

function DuplicateSection({ data }: DuplicateSectionProps) {
  const preventionRate = calculatePreventionRate(data.detected, data.prevented);
  const overrideRate = data.detected > 0 ? Math.round((data.overridden / data.detected) * 100) : 0;

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      {/* Compact mobile header */}
      <div className="relative flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-4">
        <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-bone">
          <Shield className="w-3 sm:w-4 h-3 sm:h-4" />
        </div>
        <div>
          <h3 className="font-display text-base font-semibold text-bone">Duplicate Detection</h3>
          <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Preventing duplicate submissions</p>
        </div>
        <SectionInfo tone="neutral" title="Duplicate Detection">
          <p>Tracks accidental duplicate form submissions.</p>
          <p>
            <b>Detected</b> = caught. <b>Prevented</b> = blocked before saving.
            <b> Overridden</b> = the user chose to submit anyway. A higher prevention rate
            means cleaner data and less wasted time.
          </p>
        </SectionInfo>
      </div>

      {/* Mobile: Compact inline stats */}
      <div className="sm:hidden flex items-center justify-between gap-1.5 mb-1.5">
        <div className="flex items-center gap-2.5">
          <div className="text-center">
            <p className="text-sm font-bold text-bone type-numeric tabular-nums">{data.detected}</p>
            <p className="font-mono text-[11px] text-bone-2">Detected</p>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-bone type-numeric tabular-nums">{data.prevented}</p>
            <p className="font-mono text-[11px] text-bone-2">Blocked</p>
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-danger type-numeric tabular-nums">{data.overridden}</p>
            <p className="font-mono text-[11px] text-bone-2">Override</p>
          </div>
        </div>
        <div className="text-right">
          <p className="type-numeric text-sm font-bold text-bone">{preventionRate}%</p>
          <p className="font-mono text-[11px] text-bone-2">Block rate</p>
        </div>
      </div>

      {/* Desktop: Full Grid */}
      <div className="hidden sm:grid sm:grid-cols-3 gap-2 sm:gap-3 mb-4">
        <StatBox label="Detected" value={data.detected} color="amber" icon={<AlertTriangle className="w-3.5 h-3.5" />} />
        <StatBox
          label="Prevented"
          value={data.prevented}
          subValue={`${preventionRate}% rate`}
          color="emerald"
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
        />
        <StatBox
          label="Overridden"
          value={data.overridden}
          subValue={`${overrideRate}% rate`}
          color="red"
          icon={<XCircle className="w-3.5 h-3.5" />}
        />
      </div>

      {data.detected > 0 && (
        <div className="pt-1.5 sm:pt-3 border-t border-line-dark">
          <div className="flex items-center justify-between font-mono text-[11px] sm:text-sm">
            <span className="text-bone-2">Estimated time saved</span>
            <span className="text-bone font-medium">~{Math.round(data.prevented * 5)} min</span>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ============================================================================
// ACTIVITY TIMELINE SECTION
// ============================================================================

interface TimelineSectionProps {
  data: Array<{
    day: string;
    form_submissions: number;
    form_errors: number;
    announcement_views: number;
  }>;
}

function TimelineSection({ data }: TimelineSectionProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [activeMetric, setActiveMetric] = useState<'submissions' | 'views' | 'errors' | 'all'>('all');

  const chartData = useMemo(() => {
    const filledData = [...data].slice(-14);
    while (filledData.length < 14) {
      const firstDate = filledData.length > 0 ? new Date(filledData[0].day) : new Date();
      firstDate.setDate(firstDate.getDate() - 1);
      filledData.unshift({
        day: firstDate.toISOString().split('T')[0],
        form_submissions: 0,
        form_errors: 0,
        announcement_views: 0,
      });
    }
    return filledData;
  }, [data]);

  const maxValue = Math.max(
    ...chartData.map((d) => Math.max(
      activeMetric === 'views' || activeMetric === 'errors' ? 0 : d.form_submissions,
      activeMetric === 'submissions' || activeMetric === 'errors' ? 0 : d.announcement_views,
      activeMetric === 'submissions' || activeMetric === 'views' ? 0 : d.form_errors
    )),
    1
  );

  const totals = useMemo(() => ({
    submissions: chartData.reduce((sum, d) => sum + d.form_submissions, 0),
    views: chartData.reduce((sum, d) => sum + d.announcement_views, 0),
    errors: chartData.reduce((sum, d) => sum + d.form_errors, 0),
  }), [chartData]);

  const createPath = useCallback((metric: 'form_submissions' | 'announcement_views' | 'form_errors'): { linePath: string; areaPath: string } => {
    if (chartData.length === 0) return { linePath: '', areaPath: '' };

    const width = 100;
    const height = 100;
    const padding = 2;
    const effectiveWidth = width - padding * 2;
    const effectiveHeight = height - padding * 2;

    const points = chartData.map((d, i) => {
      const x = padding + (i / (chartData.length - 1)) * effectiveWidth;
      const value = d[metric];
      const y = height - padding - (value / maxValue) * effectiveHeight;
      return { x, y: isNaN(y) ? height - padding : y };
    });

    const linePath = points.map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cpX = (prev.x + p.x) / 2;
      return `C ${cpX} ${prev.y}, ${cpX} ${p.y}, ${p.x} ${p.y}`;
    }).join(' ');

    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padding} L ${padding} ${height - padding} Z`;

    return { linePath, areaPath };
  }, [chartData, maxValue]);

  const submissionPaths = createPath('form_submissions');
  const viewPaths = createPath('announcement_views');
  const errorPaths = createPath('form_errors');

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      {/* Compact mobile header with inline filter */}
      <div className="relative mb-3 flex flex-wrap items-center justify-between gap-3 sm:mb-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-bone">
            <BarChart3 className="w-3 sm:w-4 h-3 sm:h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-bone">Activity Timeline</h3>
            <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Events over the last 14 days</p>
          </div>
          <SectionInfo tone="neutral" title="Activity Timeline">
            <p>Daily trend over the last 14 days.</p>
            <p>
              <b className="text-blueprint">Blue</b> = form submissions,
              <b className="text-bone"> white</b> = announcement views,
              <b className="text-danger"> red</b> = form errors.
            </p>
            <p>Tap a metric chip to focus just that line, or hover a day for exact counts.</p>
          </SectionInfo>
        </div>
        <div className="grid w-full grid-cols-4 gap-1 sm:w-auto">
          {[
            { id: 'all', label: 'All', mobileLabel: '•' },
            { id: 'submissions', label: 'Forms', mobileLabel: 'F' },
            { id: 'views', label: 'Views', mobileLabel: 'V' },
            { id: 'errors', label: 'Errors', mobileLabel: 'E' },
          ].map((option) => (
            <button
              key={option.id}
              aria-pressed={activeMetric === option.id}
              onClick={() => setActiveMetric(option.id as typeof activeMetric)}
              className={cn(
                CONTROL,
                activeMetric === option.id
                  ? SELECTED
                  : SECONDARY
              )}
            >
              <span className="sm:hidden">{option.label}</span>
              <span className="hidden sm:inline">{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Summary Stats - Compact on mobile */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3 mb-2 sm:mb-4 ">
        <motion.div
          className={cn(
            "rounded-none min-h-11 min-w-0 cursor-pointer border p-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none [&_p]:break-all",
            activeMetric === 'submissions' || activeMetric === 'all'
              ? SELECTED
              : "bg-surface-2 border-line-dark"
          )}
          role="button"
          tabIndex={0}
          aria-pressed={activeMetric === 'submissions' || activeMetric === 'all'}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveMetric(activeMetric === 'submissions' ? 'all' : 'submissions'); } }}
          onClick={() => setActiveMetric(activeMetric === 'submissions' ? 'all' : 'submissions')}
        >
          <div className="flex items-center gap-0.5 sm:gap-1 mb-0.5">
            <div className="w-1 sm:w-2 h-1 sm:h-2 rounded-none bg-blueprint" />
            <span className="font-mono text-[11px] text-bone-2 uppercase">Subs</span>
          </div>
          <p className={cn("type-numeric text-sm sm:text-lg", activeMetric === "submissions" || activeMetric === "all" ? "text-ember" : "text-bone")}>{totals.submissions}</p>
        </motion.div>
        <motion.div
          className={cn(
            "rounded-none min-h-11 min-w-0 cursor-pointer border p-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none [&_p]:break-all",
            activeMetric === 'views' || activeMetric === 'all'
              ? SELECTED
              : "bg-surface-2 border-line-dark"
          )}
          role="button"
          tabIndex={0}
          aria-pressed={activeMetric === 'views' || activeMetric === 'all'}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveMetric(activeMetric === 'views' ? 'all' : 'views'); } }}
          onClick={() => setActiveMetric(activeMetric === 'views' ? 'all' : 'views')}
        >
          <div className="flex items-center gap-0.5 sm:gap-1 mb-0.5">
            <div className="w-1 sm:w-2 h-1 sm:h-2 rounded-none bg-bone" />
            <span className="font-mono text-[11px] text-bone-2 uppercase">Views</span>
          </div>
          <p className={cn("type-numeric text-sm sm:text-lg", activeMetric === "views" || activeMetric === "all" ? "text-ember" : "text-bone")}>{totals.views}</p>
        </motion.div>
        <motion.div
          className={cn(
            "rounded-none min-h-11 min-w-0 cursor-pointer border p-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none [&_p]:break-all",
            activeMetric === 'errors' || activeMetric === 'all'
              ? SELECTED
              : "bg-surface-2 border-line-dark"
          )}
          role="button"
          tabIndex={0}
          aria-pressed={activeMetric === 'errors' || activeMetric === 'all'}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveMetric(activeMetric === 'errors' ? 'all' : 'errors'); } }}
          onClick={() => setActiveMetric(activeMetric === 'errors' ? 'all' : 'errors')}
        >
          <div className="flex items-center gap-0.5 sm:gap-1 mb-0.5">
            <div className="w-1 sm:w-2 h-1 sm:h-2 rounded-none bg-danger" />
            <span className="font-mono text-[11px] text-bone-2 uppercase">Errors</span>
          </div>
          <p className={cn("type-numeric text-sm sm:text-lg", activeMetric === "errors" || activeMetric === "all" ? "text-ember" : "text-danger")}>{totals.errors}</p>
        </motion.div>
      </div>

      {/* Chart - Shorter on mobile */}
      <div className="relative h-36 sm:h-44">
        <div className="absolute left-0 top-0 bottom-5 w-6 flex flex-col justify-between font-mono text-[11px] text-bone-2 type-numeric tabular-nums">
          <span>{maxValue}</span>
          <span>{Math.round(maxValue / 2)}</span>
          <span>0</span>
        </div>

        <div className="absolute left-8 right-0 top-0 bottom-0">
          <div className="absolute inset-0 bottom-5 flex flex-col justify-between pointer-events-none">
            {[0, 1, 2].map((i) => (
              <div key={i} className="border-t border-line-dark w-full" />
            ))}
          </div>

          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 bottom-5 w-full h-full overflow-visible">
            <defs>
              <linearGradient id="subGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--blueprint)" stopOpacity="0.4" />
                <stop offset="100%" stopColor="var(--blueprint)" stopOpacity="0.05" />
              </linearGradient>
              <linearGradient id="viewGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--bone)" stopOpacity="0.3" />
                <stop offset="100%" stopColor="var(--bone)" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="errGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--danger)" stopOpacity="0.3" />
                <stop offset="100%" stopColor="var(--danger)" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <AnimatePresence>
              {(activeMetric === 'views' || activeMetric === 'all') && (
                <motion.path key="viewPaths-areaPath" d={viewPaths.areaPath} fill="url(#viewGrad)" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} />
              )}
              {(activeMetric === 'errors' || activeMetric === 'all') && (
                <motion.path key="errorPaths-areaPath" d={errorPaths.areaPath} fill="url(#errGrad)" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} />
              )}
              {(activeMetric === 'submissions' || activeMetric === 'all') && (
                <motion.path key="submissionPaths-areaPath" d={submissionPaths.areaPath} fill="url(#subGrad)" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} />
              )}
              {(activeMetric === 'views' || activeMetric === 'all') && (
                <motion.path key="viewPaths-linePath" d={viewPaths.linePath} fill="none" stroke="var(--bone)" strokeWidth="0.5" initial={false} />
              )}
              {(activeMetric === 'errors' || activeMetric === 'all') && (
                <motion.path key="errorPaths-linePath" d={errorPaths.linePath} fill="none" stroke="var(--danger)" strokeWidth="0.5" initial={false} />
              )}
              {(activeMetric === 'submissions' || activeMetric === 'all') && (
                <motion.path key="submissionPaths-linePath" d={submissionPaths.linePath} fill="none" stroke="var(--blueprint)" strokeWidth="0.5" initial={false} />
              )}
            </AnimatePresence>
          </svg>

          {/* Hover zones */}
          <div className="absolute inset-0 bottom-5 flex">
            {chartData.map((entry, idx) => (
              <div
                key={entry.day}
                className="flex-1 relative"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <AnimatePresence>
                  {hoveredIndex === idx && (
                    <Fragment key={entry.day}>
                      <motion.div
                        className="absolute top-0 bottom-0 left-1/2 w-px bg-surface-2"
                        initial={false}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.1 }}
                      />
                      <motion.div
                        className={cn("absolute bottom-full z-20 mb-2 w-44 max-w-[70vw]", idx < 4 ? "left-0" : idx > 9 ? "right-0" : "left-1/2 -translate-x-1/2")}
                        initial={false}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.1 }}
                      >
                        <div className="bg-void border border-line-dark rounded-none px-2.5 py-1.5 font-mono text-[11px] whitespace-normal">
                          <p className="font-medium text-bone mb-1">
                            {new Date(entry.day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          </p>
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap justify-between gap-3">
                              <span className="text-blueprint">Submissions</span>
                              <span className="text-bone type-numeric tabular-nums">{entry.form_submissions}</span>
                            </div>
                            <div className="flex flex-wrap justify-between gap-3">
                              <span className="text-bone">Views</span>
                              <span className="text-bone type-numeric tabular-nums">{entry.announcement_views}</span>
                            </div>
                            <div className="flex flex-wrap justify-between gap-3">
                              <span className="text-danger">Errors</span>
                              <span className="text-bone type-numeric tabular-nums">{entry.form_errors}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    </Fragment>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          {/* X-axis */}
          <div className="absolute bottom-0 left-0 right-0 h-5 flex justify-between font-mono text-[11px] text-bone-2">
            {chartData.filter((_, i) => i === 0 || i === 6 || i === 13).map((entry) => (
              <span key={entry.day}>
                {new Date(entry.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// RAW EVENTS LOG SECTION
// ============================================================================

interface RawEventsLogProps {
  events: RawTelemetryEvent[];
  isLoading: boolean;
}

function RawEventsLog({ events, isLoading }: RawEventsLogProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter(e => e.event_name === filter);
  }, [events, filter]);

  const eventTypes = useMemo(() => {
    const types = new Set(events.map(e => e.event_name));
    return Array.from(types);
  }, [events]);

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      <div className="relative mb-3 flex min-w-0 flex-wrap items-center justify-between gap-3 sm:mb-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-bone-2">
            <List className="w-3 sm:w-4 h-3 sm:h-4" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-bone">Events</h3>
            <p className="hidden sm:block text-sm text-bone-2 mt-0.5">{events.length} recent</p>
          </div>
          <SectionInfo tone="neutral" title="Events">
            <p>A live log of the most recent tracked actions across the app.</p>
            <p>Use the dropdown to filter by type, and tap any row to expand its session, user, and technical details.</p>
          </SectionInfo>
        </div>
        <div className="relative w-full min-w-0 sm:w-40">
        <select
          aria-label="Filter events by type"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-2 pl-3 pr-9 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember [color-scheme:light]"
        >
          <option value="all">All</option>
          {eventTypes.map(type => (
            <option key={type} value={type}>{EVENT_TYPE_META[type]?.label?.substring(0, 10) || type}</option>
          ))}
        </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-1.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-[65px] rounded-none border border-line-dark bg-surface-2 motion-safe:animate-pulse" />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="text-center py-4 text-bone-2 text-sm">
          No events found
        </div>
      ) : (
        <div className="space-y-1 max-h-[360px] overflow-y-auto pr-0.5">
          {filteredEvents.slice(0, 20).map((event) => {
            const meta = EVENT_TYPE_META[event.event_name];
            const isExpanded = expanded === event.id;
            const colorClass = meta?.color === 'red' ? "border-danger/40 bg-paper" : "border-line-light bg-paper";

            return (
              <motion.div
                key={event.id}
                className={cn(
                  "min-h-11 rounded-none border p-3 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none hover:border-ink/50",
                  colorClass,
                  isExpanded && "border-ember"
                )}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpanded(isExpanded ? null : event.id); } }}
                onClick={() => setExpanded(isExpanded ? null : event.id)}
              >
                <div className={cn("flex min-h-11 items-center justify-between gap-2", isExpanded && "-m-3 mb-0 border-b border-ember bg-ember/10 p-3 [&_p]:text-ember")}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={cn("p-1 rounded-none bg-paper-2 shrink-0", meta?.color === "red" ? "text-danger" : "text-ink-2")}>
                      {meta?.icon || <Activity className="w-3 h-3" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] sm:text-sm font-medium text-ink truncate">{meta?.label || event.event_name}</p>
                      <p className="font-mono text-[11px] text-ink-2 truncate">
                        {new Date(event.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {event.form_type && ` · ${FORM_TYPE_LABELS[event.form_type] || event.form_type}`}
                      </p>
                    </div>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="w-3 h-3 text-ink-2 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-ink-2 shrink-0" />
                  )}
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      key="details"
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.1 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2 pt-2 border-t border-line-light space-y-1">
                        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                          <div>
                            <span className="text-ink-2">Session:</span>
                            <p className="text-ink-2 font-mono truncate">{event.session_id?.slice(-8)}</p>
                          </div>
                          <div>
                            <span className="text-ink-2">User:</span>
                            <p className="text-ink-2 font-mono truncate">{event.user_id?.slice(-8) || 'Anon'}</p>
                          </div>
                        </div>
                        <div>
                          <span className="font-mono text-[11px] text-ink-2">Properties:</span>
                          <pre className="mt-1 p-1.5 rounded-none bg-paper-2 font-mono text-[11px] text-ink-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-all">
                            {JSON.stringify(event.properties, null, 2)}
                          </pre>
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

// ============================================================================
// ROUTE ANALYTICS SECTION
// ============================================================================

interface RouteAnalyticsProps {
  routes: Array<{ route: string; event_count: number; unique_sessions: number }>;
  isLoading: boolean;
}

function RouteAnalytics({ routes, isLoading }: RouteAnalyticsProps) {
  const maxCount = Math.max(...routes.map(r => r.event_count), 1);

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      <div className="relative flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-4">
        <div className="p-1 sm:p-2 rounded-none bg-surface-2 text-blueprint">
          <MapPin className="w-3 sm:w-4 h-3 sm:h-4" />
        </div>
        <div>
          <h3 className="font-display text-base font-semibold text-bone">Routes</h3>
          <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Events by page</p>
        </div>
        <SectionInfo tone="neutral" title="Routes">
          <p>Which pages generate the most activity.</p>
          <p>A longer bar means more tracked events happened on that page during the window.</p>
        </SectionInfo>
      </div>

      {isLoading ? (
        <div className="space-y-1.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-11 rounded-none border border-line-dark bg-surface-2 motion-safe:animate-pulse" />
          ))}
        </div>
      ) : routes.length === 0 ? (
        <div className="text-center py-4 text-bone-2 text-sm">No route data</div>
      ) : (
        <div className="space-y-1.5">
          {routes.slice(0, 6).map((route) => {
            const width = (route.event_count / maxCount) * 100;
            return (
              <motion.div
                key={route.route}
                initial={false}
                animate={{ opacity: 1 }}
              >
                <div className="flex items-center justify-between mb-0.5">
                  <span className="font-mono text-[11px] sm:text-sm text-bone-2 truncate font-mono">{route.route}</span>
                  <span className="font-mono text-[11px] text-bone-2 type-numeric tabular-nums ml-2 shrink-0">
                    {route.event_count}
                  </span>
                </div>
                <div className="h-1 sm:h-1.5 rounded-none bg-surface-2 overflow-hidden">
                  <motion.div
                    className="h-full rounded-none bg-blueprint"
                    initial={false} style={{ width: `${width}%` }}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

// ============================================================================
// ERROR BREAKDOWN SECTION
// ============================================================================

interface ErrorBreakdownSectionProps {
  errors: Array<{ form_type: string | null; error_code: string | null; field_name: string | null; count: number }>;
  isLoading: boolean;
}

function ErrorBreakdownSection({ errors, isLoading }: ErrorBreakdownSectionProps) {
  const [expandedError, setExpandedError] = useState<string | null>(null);

  return (
    <motion.div
      className={PANEL}
    >
      <FrameTicks />
      <div className="relative flex items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-4">
        <div className="p-1 sm:p-2 rounded-none bg-danger/10 text-danger">
          <AlertTriangle className="w-3 sm:w-4 h-3 sm:h-4" />
        </div>
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <div className="min-w-0">
            <h3 className="font-display text-base font-semibold text-bone">Errors</h3>
            <p className="hidden sm:block text-sm text-bone-2 mt-0.5">Form submission errors</p>
          </div>
          <SectionInfo tone="neutral" title="Errors">
            <p>Form submission errors grouped by type and field.</p>
            <p>Tap a row to see the form, the error code, and how many times it happened — a fast way to spot fields that trip people up.</p>
          </SectionInfo>
        </div>
        {errors.length > 0 && (
          <div className="text-right shrink-0">
            <p className="text-sm sm:text-lg font-bold text-danger type-numeric tabular-nums">{errors.reduce((sum, e) => sum + e.count, 0)}</p>
            <p className="font-mono text-[11px] text-bone-2">Total</p>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-1.5">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-[65px] rounded-none border border-line-dark bg-surface-2 motion-safe:animate-pulse" />
          ))}
        </div>
      ) : errors.length === 0 ? (
        <div className="text-center py-4">
          <CheckCircle2 className="w-6 h-6 text-bone mx-auto mb-1" />
          <p className="inline-flex items-center gap-2 text-sm text-bone-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />No errors</p>
        </div>
      ) : (
        <div className="space-y-1 max-h-[360px] overflow-y-auto pr-0.5">
          {errors.map((error) => {
            const errorKey = `${error.form_type}-${error.error_code}-${error.field_name}`;
            const isExpanded = expandedError === errorKey;

            return (
              <motion.div
                key={errorKey}
                initial={false}
                animate={{ opacity: 1 }}
                className="rounded-none bg-paper border border-line-light overflow-hidden"
              >
                <div
                  className={cn("flex min-h-11 cursor-pointer items-center justify-between border-b p-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none", isExpanded ? "border-ember bg-ember/10 [&_p]:text-ember" : "border-transparent hover:bg-ink/5")}
                  role="button"
                  tabIndex={0}
                  aria-expanded={isExpanded}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setExpandedError(isExpanded ? null : errorKey); } }}
                  onClick={() => setExpandedError(isExpanded ? null : errorKey)}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="p-1 rounded-none bg-danger/10 text-danger shrink-0">
                      <XCircle className="w-3 h-3" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] sm:text-sm font-medium text-ink truncate">
                        {error.error_code || 'Unknown'}
                      </p>
                      <p className="font-mono text-[11px] text-ink-2 truncate">
                        {error.form_type ? FORM_TYPE_LABELS[error.form_type] : 'Unknown'}
                        {error.field_name && ` · ${error.field_name}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-danger type-numeric tabular-nums">{error.count}</span>
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3 text-ink-2" />
                    ) : (
                      <ChevronRight className="w-3 h-3 text-ink-2" />
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      key="details"
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.1 }}
                      className="overflow-hidden"
                    >
                      <div className="px-2 pb-2 pt-1 border-t border-danger/40 bg-danger/10">
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 [overflow-wrap:anywhere]">
                            <span className="text-ink-2">Form Type:</span>
                            <span className="text-ink-2 font-medium">
                              {error.form_type ? FORM_TYPE_META[error.form_type]?.fullName || FORM_TYPE_LABELS[error.form_type] : 'Unknown'}
                            </span>
                          </div>
                          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 [overflow-wrap:anywhere]">
                            <span className="text-ink-2">Error Code:</span>
                            <span className="text-ink-2 font-mono">{error.error_code || 'UNKNOWN'}</span>
                          </div>
                          {error.field_name && (
                            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 [overflow-wrap:anywhere]">
                              <span className="text-ink-2">Field:</span>
                              <span className="text-ink-2 font-mono">{error.field_name}</span>
                            </div>
                          )}
                          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 [overflow-wrap:anywhere]">
                            <span className="text-ink-2">Occurrences:</span>
                            <span className="text-danger font-bold type-numeric tabular-nums">{error.count}</span>
                          </div>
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

// ============================================================================
// LOADING SKELETON
// ============================================================================

function TelemetrySkeleton() {
  return (
    <div role="status" aria-label="Loading telemetry" className="space-y-4 motion-safe:animate-pulse sm:space-y-5 [&_.bg-surface-2]:bg-bone/10">
      <div className="space-y-2">
        <div className="mb-3 h-11 w-32 border border-line-dark bg-surface-2" />
        <div className="grid grid-cols-1 gap-1.5 sm:hidden">
          {[...Array(7)].map((_, i) => (
            <div key={i} className="h-11 border border-line-dark bg-surface-2" />
          ))}
        </div>
        <div className="hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-28 border border-line-dark bg-surface-2" />
          ))}
        </div>
      </div>
      <div className={PANEL}>
        <FrameTicks />
        <div className="mb-3 h-11 w-48 bg-surface-2" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-[105px] border border-line-dark bg-surface-2 sm:h-[252px] xl:h-[181px]" />
          ))}
        </div>
      </div>
      <div className="h-[330px] border border-line-dark bg-surface-2 sm:h-[324px]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="h-48 border border-line-dark bg-surface-2" />
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function AdminTelemetry() {
  const [selectedDays, setSelectedDays] = useState(14);
  const [now] = useState(() => Date.now());

  const dateRange = useMemo<DateRange>(() => ({
    from: new Date(now - selectedDays * 24 * 60 * 60 * 1000),
    to: new Date(now),
  }), [selectedDays, now]);

  // Fetch all data
  const { data, isLoading, error, refetch, isRefetching } = useTelemetryStats(dateRange);
  const { data: rawEvents, isLoading: rawEventsLoading } = useRawTelemetryEvents(100);
  const { data: errorBreakdown, isLoading: errorsLoading } = useErrorBreakdown();
  const { data: routeStats, isLoading: routesLoading } = useRouteStats();

  const hasData = data && data.summary.total_events > 0;

  return (
    <DashboardLayout title="Telemetry Dashboard" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-4 bg-void px-1 text-bone sm:space-y-5 sm:px-4">
        {/* Compact Header */}
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className={cn(PANEL, "grid grid-cols-[minmax(0,1fr)_auto] gap-3 lg:flex lg:flex-wrap lg:items-end lg:justify-between")}
        >
          <FrameTicks />
          {/* Compact alternate title retained for mobile chrome. */}
          <div className="sr-only sm:hidden">
            <Database className="w-4 h-4 text-bone shrink-0" />
            <p className="type-novel text-base text-bone" aria-hidden="true">Telemetry</p>
          </div>

          {/* Editorial title stays visible on first paint. */}
          <div className="col-span-2 min-w-0">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.14em] text-bone-2">01 / System observability</p>
            <div className="flex items-center gap-2">
              <Database className="hidden h-5 w-5 shrink-0 text-blueprint sm:block" aria-hidden />
              <h1 className="type-novel text-[clamp(1.65rem,5vw,2.75rem)] text-bone">Telemetry <span className="type-editorial-alt italic">Dashboard</span></h1>
            </div>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone-2">
              Complete analytics for forms, announcements, and system health
            </p>
          </div>

          {/* Mobile-only compact date selector */}
          <div className="col-span-2 grid min-w-0 grid-cols-4 gap-1 sm:hidden">
            {DATE_RANGE_OPTIONS.map((option) => (
              <button
                key={option.days}
                aria-pressed={selectedDays === option.days}
                onClick={() => setSelectedDays(option.days)}
                className={cn(
                  CONTROL,
                  selectedDays === option.days
                    ? SELECTED
                    : SECONDARY
                )}
              >
                {option.days}d
              </button>
            ))}
          </div>

          {/* Desktop date selector */}
          <div className="col-span-2 hidden min-w-0 flex-wrap items-center gap-2 sm:flex">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              {DATE_RANGE_OPTIONS.map((option) => (
                <button
                  key={option.days}
                  aria-pressed={selectedDays === option.days}
                  onClick={() => setSelectedDays(option.days)}
                  className={cn(
                    CONTROL,
                    selectedDays === option.days
                      ? SELECTED
                      : SECONDARY
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isRefetching}
              aria-label="Refresh telemetry"
              className={cn(
                CONTROL, SECONDARY,
                "disabled:cursor-wait disabled:border-dashed disabled:bg-transparent disabled:text-bone-3"
              )}
            >
              <RefreshCw className={cn("w-4 h-4", isRefetching && "motion-safe:animate-spin")} aria-hidden />
            </button>
          </div>

          {/* Mobile refresh button */}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isRefetching}
            aria-label="Refresh telemetry"
            className={cn(CONTROL, SECONDARY, "col-span-2 w-full gap-2 sm:hidden disabled:cursor-wait disabled:border-dashed disabled:bg-transparent disabled:text-bone-3")}
          >
            <RefreshCw className={cn("w-4 h-4", isRefetching && "motion-safe:animate-spin")} aria-hidden />
            <span>Refresh telemetry</span>
          </button>
        </motion.div>

        {/* Gamification — always visible for program admins */}
        <GamificationAnalyticsSection days={selectedDays} />

        {/* Content */}
        {isLoading ? (
          <TelemetrySkeleton />
        ) : error ? (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            role="alert"
            className={cn(PANEL, "border-danger/50 text-center")}
          >
            <FrameTicks />
            <AlertTriangle className="w-6 h-6 sm:w-8 sm:h-8 text-danger mx-auto mb-2 sm:mb-3" />
            <h3 className="font-display text-base font-semibold text-bone mb-1.5 sm:mb-2">Error Loading Data</h3>
            <p className="text-sm sm:text-sm text-bone-2 mb-3 sm:mb-4 break-words">{error.message}</p>
            <button
              onClick={() => refetch()}
              className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center border px-5 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            >
              Try Again
            </button>
          </motion.div>
        ) : !hasData ? (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            className={cn(PANEL, "flex flex-col items-center justify-center py-8 text-center sm:py-12")}
          >
            <FrameTicks />
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-none bg-surface-2 flex items-center justify-center mb-3 sm:mb-4">
              <Activity className="w-6 h-6 sm:w-8 sm:h-8 text-bone" />
            </div>
            <h3 className="font-display text-base font-semibold text-bone mb-1.5 sm:mb-2">No Telemetry Data Yet</h3>
            <p className="text-sm sm:text-sm text-bone-2 max-w-md">
              Telemetry data will appear here once users start interacting with forms and announcements.
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={false}
            className="anim-stagger space-y-4 sm:space-y-5"
          >
            {/* Summary Stats */}
            <SummarySection data={data} />

            {/* Form Performance */}
            <FormPerformanceSection
              completionTimes={data.forms.completion_times}
              byType={data.forms.by_type}
            />

            {/* Activity Timeline */}
            <TimelineSection data={data.timeline} />

            {/* Two Column Layout — single column on mobile with reduced gap */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-5">
              <AnnouncementSection data={data.announcements} />
              <DuplicateSection data={data.duplicates} />
            </div>

            {/* Mobile: single-column Routes, Errors and Events */}
            <div className="sm:hidden">
              <div className="grid grid-cols-1 gap-3">
                <div className="min-w-0">
                  <RouteAnalytics routes={routeStats || []} isLoading={routesLoading} />
                </div>
                <div className="min-w-0">
                  <ErrorBreakdownSection errors={errorBreakdown || []} isLoading={errorsLoading} />
                </div>
                <div className="min-w-0">
                  <RawEventsLog events={rawEvents || []} isLoading={rawEventsLoading} />
                </div>
              </div>
            </div>
            <div className="hidden sm:grid lg:grid-cols-3 gap-3 lg:gap-5">
              <RouteAnalytics routes={routeStats || []} isLoading={routesLoading} />
              <ErrorBreakdownSection errors={errorBreakdown || []} isLoading={errorsLoading} />
              <RawEventsLog events={rawEvents || []} isLoading={rawEventsLoading} />
            </div>

            {/* Compact Footer */}
            <motion.div
              className="text-center font-mono text-[11px] sm:text-sm text-bone-2 pt-1.5 sm:pt-4 border-t border-line-dark"
            >
              <p>
                {new Date(data.period.from).toLocaleDateString()} → {new Date(data.period.to).toLocaleDateString()} · {data.summary.total_events} events
              </p>
              <p className="mt-0.5 hidden sm:block">
                Privacy: All data is aggregated per GDPR compliance.
              </p>
            </motion.div>
          </motion.div>
        )}
      </div>
    </DashboardLayout>
  );
}
