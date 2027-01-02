/**
 * CrewStatusAnalytics Component
 *
 * Displays job progress analytics with span-based performance metrics
 * Styled with the CANOPY / ORBITAL field operations system
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
  X,
  Loader2,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { cn } from '../../lib/utils';
import type { JobProgressUpdate } from '../../types/jobs';
import { logger } from '../../lib/logger';
import {
  differenceInDays,
  endOfMonth,
  endOfWeek,
  isWithinInterval,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
  subWeeks,
} from 'date-fns';
import { Z } from "@/lib/zIndex";

type DateRangeOption = 'last7' | 'last30' | 'month' | 'custom';

interface EnrichedUpdate extends Omit<JobProgressUpdate, 'circuit'> {
  job_name?: string;
  circuit?: string | null;
}

interface AggregatedRow {
  id: string;
  label: string;
  circuit?: string | null;
  currentSpans: number;
  previousSpans: number;
  currentFeet: number;
  previousFeet: number;
  avgSpansPerDay: number;
  prevAvgSpansPerDay: number;
  efficiency: number;
  velocityChange: number;
  rank: number;
  contributionPercent: number;
}

const pageSize = 5;

// CANOPY / ORBITAL surfaces
const THEME = {
  border: 'border-line-dark',
  bg: 'bg-surface-1',
};

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px !m-0", paper ? "text-ink-2" : "text-bone-3")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// Compact inline pagination component
function CompactPagination({
  currentPage,
  totalPages,
  totalItems,
  loading,
  onPrev,
  onNext,
  label,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  loading: boolean;
  onPrev: () => void;
  onNext: () => void;
  label: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between px-3 py-2 bg-paper-2 border-t border-line-light">
      <span className="text-[11px] text-ink-2">
        {totalItems} {label}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={currentPage === 1 || loading}
          onClick={onPrev}
          aria-label="Previous page"
          className="min-h-11 min-w-11 flex items-center justify-center p-1.5 rounded-none border border-line-light bg-paper text-ink-2 hover:bg-paper-3 hover:text-ink disabled:border-dashed disabled:text-ink-2 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
        </button>
        <span className="text-[11px] text-ink-2 px-2 min-w-[50px] text-center" aria-live="polite">
          {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={currentPage >= totalPages || loading}
          onClick={onNext}
          aria-label="Next page"
          className="min-h-11 min-w-11 flex items-center justify-center p-1.5 rounded-none border border-line-light bg-paper text-ink-2 hover:bg-paper-3 hover:text-ink disabled:border-dashed disabled:text-ink-2 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

// Filter chip component
function FilterChip({
  label,
  active,
  onRemove,
}: {
  label: string;
  active: boolean;
  onRemove: () => void;
}) {
  const reduceMotion = useReducedMotion();
  if (!active) return null;
  return (
    <motion.span
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.15 }}
      className="inline-flex max-w-full items-center gap-1 border border-ember px-2 rounded-none bg-ember/10 text-ember text-[11px] font-mono"
    >
      <span className="min-w-0 break-words">{label}</span>
      <button type="button" onClick={onRemove} className="min-h-11 min-w-11 shrink-0 flex items-center justify-center hover:bg-ember/10 rounded-none p-0.5 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1" aria-label={`Remove ${label} filter`}>
        <X className="w-2.5 h-2.5" aria-hidden />
      </button>
    </motion.span>
  );
}

export default function CrewStatusAnalytics() {
  const reduceMotion = useReducedMotion();
  const [updates, setUpdates] = useState<EnrichedUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeOption>('last7');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [jobPage, setJobPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [jobDropdownOpen, setJobDropdownOpen] = useState(false);

  const getWindows = useCallback(() => {
    const today = new Date();
    if (dateRange === 'last7') {
      const currentStart = startOfWeek(today, { weekStartsOn: 1 });
      const currentEnd = endOfWeek(today, { weekStartsOn: 1 });
      const previousStart = subWeeks(currentStart, 1);
      const previousEnd = subDays(currentStart, 1);
      return { currentStart, currentEnd, previousStart, previousEnd };
    }
    if (dateRange === 'last30') {
      const currentStart = subDays(today, 29);
      const currentEnd = today;
      const previousStart = subDays(currentStart, 30);
      const previousEnd = subDays(currentStart, 1);
      return { currentStart, currentEnd, previousStart, previousEnd };
    }
    if (dateRange === 'month') {
      const currentStart = startOfMonth(today);
      const currentEnd = endOfMonth(today);
      const prevRef = subMonths(today, 1);
      const previousStart = startOfMonth(prevRef);
      const previousEnd = endOfMonth(prevRef);
      return { currentStart, currentEnd, previousStart, previousEnd };
    }
    // custom
    const start = customStart ? new Date(customStart) : subDays(today, 6);
    const end = customEnd ? new Date(customEnd) : today;
    const windowLength = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);
    const previousEnd = subDays(start, 1);
    const previousStart = subDays(start, windowLength);
    return { currentStart: start, currentEnd: end, previousStart, previousEnd };
  }, [customEnd, customStart, dateRange]);

  const fetchUpdates = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { previousStart } = getWindows();
      const earliest = previousStart.toISOString().slice(0, 10);

      const { data, error: fetchError } = await supabase
        .from('job_progress_updates')
        .select(`
          *,
          job:job_progress_trackers(
            id,
            job_name,
            circuit,
            tracking_type
          )
        `)
        .gte('date', earliest)
        .order('date', { ascending: false });

      if (fetchError) {
        setError(fetchError.message || 'Failed to load progress updates');
        setUpdates([]);
        return;
      }

      type UpdateRow = EnrichedUpdate & {
        job?: {
          job_name?: string | null;
          circuit?: string | null;
        } | null;
      };

      const rows: UpdateRow[] = (data ?? []) as UpdateRow[];
      const enriched: EnrichedUpdate[] = rows.map((row) => ({
        ...row,
        job_name: row.job?.job_name ?? row.job_name,
        circuit: row.job?.circuit ?? row.circuit,
      }));

      setUpdates(enriched);
    } catch (err) {
      logger.error('Unexpected error loading progress updates', err);
      setError('Unexpected error loading progress updates');
    } finally {
      setLoading(false);
    }
  }, [getWindows]);

  useEffect(() => {
    fetchUpdates();
  }, [fetchUpdates]);

  const filterSelections = useCallback(
    (source: EnrichedUpdate[]) =>
      source.filter((u) => {
        if (selectedJobIds.length > 0 && !selectedJobIds.includes(u.job_id)) return false;
        return true;
      }),
    [selectedJobIds]
  );

  const { currentWindow, previousWindow, windowDays } = useMemo(() => {
    const { currentStart, currentEnd, previousStart, previousEnd } = getWindows();
    const days = differenceInDays(currentEnd, currentStart) + 1;
    return {
      currentWindow: { start: currentStart, end: currentEnd },
      previousWindow: { start: previousStart, end: previousEnd },
      windowDays: days,
    };
  }, [getWindows]);

  const { currentUpdates, previousUpdates } = useMemo(() => {
    const selected = filterSelections(updates);
    return {
      currentUpdates: selected.filter((u) =>
        isWithinInterval(new Date(u.date), { start: currentWindow.start, end: currentWindow.end })
      ),
      previousUpdates: selected.filter((u) =>
        isWithinInterval(new Date(u.date), { start: previousWindow.start, end: previousWindow.end })
      ),
    };
  }, [currentWindow.end, currentWindow.start, filterSelections, previousWindow.end, previousWindow.start, updates]);

  const metrics = useMemo(() => {
    const currentSpans = currentUpdates.reduce((sum, u) => sum + u.spans_completed, 0);
    const previousSpans = previousUpdates.reduce((sum, u) => sum + u.spans_completed, 0);
    const currentFeet = currentUpdates.reduce((sum, u) => sum + u.total_feet_completed, 0);
    const previousFeet = previousUpdates.reduce((sum, u) => sum + u.total_feet_completed, 0);
    const jobCount = new Set(currentUpdates.map((u) => u.job_id)).size;

    const changePct = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return ((curr - prev) / prev) * 100;
    };

    return {
      currentWeek: { totalSpans: currentSpans, totalFeet: currentFeet, jobCount },
      previousWeek: { totalSpans: previousSpans, totalFeet: previousFeet, jobCount: new Set(previousUpdates.map((u) => u.job_id)).size },
      percentChange: {
        spans: changePct(currentSpans, previousSpans),
        feet: changePct(currentFeet, previousFeet),
      },
    };
  }, [currentUpdates, previousUpdates]);

  const aggregateRows = useCallback(
    (scope: 'job' | 'user'): AggregatedRow[] => {
      const map = new Map<string, Omit<AggregatedRow, 'rank' | 'contributionPercent'>>();

      const addToMap = (update: EnrichedUpdate, bucket: 'current' | 'previous') => {
        const key = scope === 'job' ? update.job_id : update.user_id;
        const label =
          scope === 'job'
            ? update.job_name || 'Unknown Job'
            : update.full_name || update.email || 'Unknown User';

        const existing = map.get(key) || {
          id: key,
          label,
          circuit: scope === 'job' ? update.circuit : undefined,
          currentSpans: 0,
          previousSpans: 0,
          currentFeet: 0,
          previousFeet: 0,
          avgSpansPerDay: 0,
          prevAvgSpansPerDay: 0,
          efficiency: 0,
          velocityChange: 0,
        };

        if (bucket === 'current') {
          existing.currentSpans += update.spans_completed;
          existing.currentFeet += update.total_feet_completed;
        } else {
          existing.previousSpans += update.spans_completed;
          existing.previousFeet += update.total_feet_completed;
        }
        map.set(key, existing);
      };

      currentUpdates.forEach((u) => addToMap(u, 'current'));
      previousUpdates.forEach((u) => addToMap(u, 'previous'));

      const totalCurrentSpans = currentUpdates.reduce((sum, u) => sum + u.spans_completed, 0);

      const enrichedRows = Array.from(map.values()).map((row) => {
        const avgSpansPerDay = windowDays > 0 ? row.currentSpans / windowDays : 0;
        const prevAvgSpansPerDay = windowDays > 0 ? row.previousSpans / windowDays : 0;
        const efficiency = row.currentSpans > 0 ? row.currentFeet / row.currentSpans : 0;

        let velocityChange = 0;
        if (prevAvgSpansPerDay > 0) {
          velocityChange = ((avgSpansPerDay - prevAvgSpansPerDay) / prevAvgSpansPerDay) * 100;
        } else if (avgSpansPerDay > 0) {
          velocityChange = 100;
        }

        const contributionPercent = totalCurrentSpans > 0
          ? (row.currentSpans / totalCurrentSpans) * 100
          : 0;

        return {
          ...row,
          avgSpansPerDay,
          prevAvgSpansPerDay,
          efficiency,
          velocityChange,
          contributionPercent,
          rank: 0,
        };
      });

      enrichedRows.sort((a, b) => b.currentSpans - a.currentSpans);
      enrichedRows.forEach((row, index) => {
        row.rank = index + 1;
      });

      return enrichedRows;
    },
    [currentUpdates, previousUpdates, windowDays]
  );

  const jobRows = useMemo(() => aggregateRows('job'), [aggregateRows]);
  const userRows = useMemo(() => aggregateRows('user'), [aggregateRows]);

  const jobTotalPages = Math.max(1, Math.ceil(jobRows.length / pageSize));
  const userTotalPages = Math.max(1, Math.ceil(userRows.length / pageSize));
  const pagedJobRows = jobRows.slice((jobPage - 1) * pageSize, jobPage * pageSize);
  const pagedUserRows = userRows.slice((userPage - 1) * pageSize, userPage * pageSize);

  const jobOptions = useMemo(() => {
    const map = new Map<string, string>();
    updates.forEach((u) => {
      if (u.job_id) {
        map.set(u.job_id, u.job_name || 'Unknown Job');
      }
    });
    return Array.from(map.entries());
  }, [updates]);

  const clearFilters = () => {
    setSelectedJobIds([]);
  };

  const hasActiveFilters = selectedJobIds.length > 0;

  // Loading state
  if (loading && updates.length === 0) {
    return (
      <div className={cn("relative rounded-none border p-5 sm:p-6", THEME.border, THEME.bg)}>
        <FrameTicks />
        <div role="status" className="flex flex-wrap items-center justify-center gap-3 py-12">
          <Loader2 aria-hidden="true" className="w-6 h-6 text-bone-2 motion-safe:animate-spin" />
          <span className="text-sm text-bone-2">Loading crew analytics...</span>
        </div>
        <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-20 border border-line-dark bg-bone/10 motion-safe:animate-pulse" />)}
        </div>
      </div>
    );
  }

  // Empty state
  if (!loading && jobRows.length === 0 && !error) {
    return (
      <div className={cn("relative rounded-none border p-5 sm:p-6", THEME.border, THEME.bg)}>
        <FrameTicks />
        <div className="py-8">
          <div className="w-12 h-12 rounded-none border border-line-dark bg-surface-2 flex items-center justify-center mb-4">
            <Users className="w-6 h-6 text-bone-2" aria-hidden="true" />
          </div>
          <p className="type-novel text-2xl text-bone">No progress data <em className="type-editorial-alt">yet</em></p>
          <p className="text-xs mt-2 text-bone-2">
            Job progress updates will appear here once crews start logging their work.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-5">
      {/* Summary Stats */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 1, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-3"
      >
        <div className={cn("relative min-w-0 rounded-none border p-4", THEME.border, THEME.bg)}>
          <FrameTicks />
          <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Total Spans</p>
          <p className="type-novel text-[clamp(1.5rem,5vw,2rem)] tabular-nums text-bone mt-2">{metrics.currentWeek.totalSpans}</p>
          <div className={cn(
            "inline-flex items-center gap-1 mt-1 text-[11px] font-medium",
            metrics.percentChange.spans >= 0 ? "text-bone" : "text-danger"
          )}>
            {metrics.percentChange.spans >= 0 ? <TrendingUp className="w-3 h-3" aria-hidden="true" /> : <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            {metrics.percentChange.spans >= 0 ? '+' : ''}{metrics.percentChange.spans.toFixed(0)}%
          </div>
        </div>
        <div className={cn("relative min-w-0 rounded-none border p-4", THEME.border, THEME.bg)}>
          <FrameTicks />
          <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Total Feet</p>
          <p className="type-novel text-[clamp(1.5rem,5vw,2rem)] tabular-nums text-bone mt-2">{metrics.currentWeek.totalFeet.toLocaleString()}</p>
          <div className={cn(
            "inline-flex items-center gap-1 mt-1 text-[11px] font-medium",
            metrics.percentChange.feet >= 0 ? "text-bone" : "text-danger"
          )}>
            {metrics.percentChange.feet >= 0 ? <TrendingUp className="w-3 h-3" aria-hidden="true" /> : <TrendingDown className="w-3 h-3" aria-hidden="true" />}
            {metrics.percentChange.feet >= 0 ? '+' : ''}{metrics.percentChange.feet.toFixed(0)}%
          </div>
        </div>
        <div className={cn("relative min-w-0 rounded-none border p-4", THEME.border, THEME.bg)}>
          <FrameTicks />
          <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Active Jobs</p>
          <p className="type-novel text-[clamp(1.5rem,5vw,2rem)] tabular-nums text-bone mt-2">{metrics.currentWeek.jobCount}</p>
          <p className="text-[11px] text-bone-2 mt-1">with updates</p>
        </div>
        <div className={cn("relative min-w-0 rounded-none border p-4", THEME.border, THEME.bg)}>
          <FrameTicks />
          <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Top Performers</p>
          <p className="type-novel text-[clamp(1.5rem,5vw,2rem)] tabular-nums text-bone mt-2">{userRows.length}</p>
          <p className="text-[11px] text-bone-2 mt-1">crew members</p>
        </div>
      </motion.div>

      {/* Compact Filters */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 1, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0.1 : 0.25, delay: reduceMotion ? 0 : 0.05 }}
        className={cn("relative min-w-0 rounded-none border", THEME.border, THEME.bg)}
      >
        <FrameTicks />
        {/* Filter Header */}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          aria-label={showFilters ? "Hide filters" : "Show filters"}
          aria-expanded={showFilters}
          className="min-h-11 w-full flex items-center justify-between px-4 py-2.5 hover:bg-surface-2 transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 rounded-none"
        >
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-ember" aria-hidden />
            <span className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Filters</span>
            {hasActiveFilters && (
              <span className="ml-1 border border-ember px-1.5 py-0.5 rounded-none bg-ember/10 text-ember font-mono text-[11px] tabular-nums">
                {selectedJobIds.length}
              </span>
            )}
          </div>
          <ChevronDown className={cn("w-4 h-4 text-bone-2 transition-transform motion-reduce:transition-none", showFilters && "rotate-180")} aria-hidden />
        </button>

        {/* Active Filter Chips */}
        <AnimatePresence>
          {hasActiveFilters && !showFilters && (
            <motion.div
              key="active-filters"
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
              className="px-4 pb-2 flex flex-wrap gap-1"
            >
              {selectedJobIds.map(id => {
                const job = jobOptions.find(([jid]) => jid === id);
                return (
                  <FilterChip
                    key={id}
                    label={job?.[1] || id}
                    active
                    onRemove={() => setSelectedJobIds(prev => prev.filter(x => x !== id))}
                  />
                );
              })}
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear all filters"
                className="min-h-11 px-3 text-[11px] text-bone-2 hover:text-bone focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember rounded-none"
              >
                Clear all
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expandable Filter Panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              key="filter-panel"
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
            >
              <div className={cn(
                "px-4 pt-1 space-y-3 border-t border-line-dark relative transition-colors motion-reduce:transition-none",
                jobDropdownOpen ? "pb-48" : "pb-4"
              )}>
                {/* Date Range Row */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: 'last7', label: '7 Days' },
                    { value: 'last30', label: '30 Days' },
                    { value: 'month', label: 'Month' },
                    { value: 'custom', label: 'Custom' },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDateRange(opt.value as DateRangeOption)}
                      aria-label={`Filter by ${opt.label}`}
                      aria-pressed={dateRange === opt.value}
                      className={cn(
                        "min-h-11 px-3 py-2 rounded-none text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1",
                        dateRange === opt.value
                          ? "bg-ember/10 text-ember border border-ember"
                          : "bg-surface-2 text-bone-2 border border-line-dark hover:bg-surface-3"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Custom Date Inputs */}
                {dateRange === 'custom' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="relative group block min-w-0 space-y-2 text-sm text-bone-2">Start date
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 bottom-3.5 h-4 w-4 text-ink-2" />
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      aria-label="Start date"
                      className="min-h-11 w-full min-w-0 rounded-none bg-paper border border-line-light pl-3 pr-9 py-2 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember [color-scheme:light]"
                      placeholder="Start"
                    />
                    </label>
                    <label className="relative group block min-w-0 space-y-2 text-sm text-bone-2">End date
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 bottom-3.5 h-4 w-4 text-ink-2" />
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      aria-label="End date"
                      className="min-h-11 w-full min-w-0 rounded-none bg-paper border border-line-light pl-3 pr-9 py-2 text-base text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember [color-scheme:light]"
                      placeholder="End"
                    />
                    </label>
                  </div>
                )}

                {/* Jobs Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setJobDropdownOpen(!jobDropdownOpen)}
                    aria-label={selectedJobIds.length ? `${selectedJobIds.length} job(s) selected` : "Filter by job"}
                    aria-expanded={jobDropdownOpen}
                    aria-haspopup="listbox"
                    className="relative min-h-11 w-full flex items-center justify-between pl-3 pr-9 py-2 rounded-none bg-paper border border-line-light text-sm text-ink hover:bg-paper-2 transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]"
                  >
                    <span className={selectedJobIds.length ? 'text-ink' : 'text-ink-2'}>
                      {selectedJobIds.length ? `${selectedJobIds.length} job${selectedJobIds.length > 1 ? 's' : ''} selected` : 'All Jobs'}
                    </span>
                    <ChevronDown className={cn("absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2 transition-transform motion-reduce:transition-none", jobDropdownOpen && "rotate-180")} aria-hidden />
                  </button>
                  <AnimatePresence>
                    {jobDropdownOpen && (
                      <motion.div key="job-options" style={{ zIndex: Z.dropdown }}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                        transition={{ duration: reduceMotion ? 0.1 : 0.15 }}
                        className="absolute top-full left-0 right-0 mt-1 rounded-none bg-paper border border-line-light max-h-48 overflow-y-auto"
                      >
                        {jobOptions.length === 0 ? (
                          <p className="px-3 py-3 text-sm text-ink-2">No jobs available</p>
                        ) : (
                          jobOptions.map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setSelectedJobIds(prev =>
                                  prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                                );
                              }}
                              aria-label={selectedJobIds.includes(id) ? `Deselect job ${label}` : `Select job ${label}`}
                              aria-pressed={selectedJobIds.includes(id)}
                              className="min-h-11 w-full flex items-center gap-2 px-3 py-2 text-sm text-ink hover:bg-paper-2 transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset"
                            >
                              <span className={cn(
                                "w-3.5 h-3.5 rounded-none border flex items-center justify-center text-[11px]",
                                selectedJobIds.includes(id)
                                  ? "bg-ember/10 border-ember text-ember"
                                  : "border-line-light"
                              )}>
                                {selectedJobIds.includes(id) && '✓'}
                              </span>
                              <span className="truncate">{label}</span>
                            </button>
                          ))
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    aria-label="Clear all filters"
                    className="min-h-11 px-3 text-[11px] text-bone-2 hover:text-ember transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember rounded-none"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {error && (
        <div role="alert" className="p-4 rounded-none border border-danger/40 bg-danger/10 text-bone text-sm">
          {error}
        </div>
      )}

      {/* Analytics Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* By Job Table */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 1, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.25, delay: reduceMotion ? 0 : 0.1 }}
          className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink"
        >
          <FrameTicks paper />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line-light bg-paper-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-none bg-paper-2">
                <TrendingUp className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">By Job</span>
            </div>
            <span className="text-[11px] text-ink-2">Top span producers</span>
          </div>

          <div className="min-w-0">
            <table className="block w-full text-sm text-left text-ink sm:table">
              <thead className="hidden sm:table-header-group text-[11px] uppercase text-ink-2 bg-paper-2 font-mono font-medium tracking-[0.14em]">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Job</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Spans</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap hidden sm:table-cell">Velocity</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Trend</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line-light sm:table-row-group">
                {pagedJobRows.map((row) => (
                  <tr key={row.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-2 p-3 hover:bg-paper-2 transition-colors motion-reduce:transition-none sm:table-row sm:p-0">
                    <td className="p-0 sm:px-3 sm:py-3">
                      <span className={cn(
                        "font-mono text-[11px] tabular-nums",
                        row.rank === 1 ? "text-ink" :
                        row.rank === 2 ? "text-ink-2" :
                        row.rank === 3 ? "text-ink-2" : "text-ink-2"
                      )}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="min-w-0 p-0 sm:px-3 sm:py-3 sm:max-w-[180px]">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-ink font-medium break-words" title={row.label}>
                          {row.label}
                        </span>
                        {row.circuit && (
                          <span className="text-[11px] text-ink-2 flex items-center gap-0.5 truncate">
                            <MapPin className="w-2.5 h-2.5 flex-shrink-0" aria-hidden="true" />
                            {row.circuit}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-0 text-right sm:px-3 sm:py-3">
                      <div className="flex flex-col items-end">
                        <span className="font-mono tabular-nums text-ink">{row.currentSpans}<span className="ml-1 text-[11px] text-ink-2 sm:hidden">spans</span></span>
                        <span className="text-[11px] text-ink-2">
                          {row.contributionPercent.toFixed(0)}% of total
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right hidden sm:table-cell">
                      <div className="flex flex-col items-end">
                        <span className="text-ink-2">{row.avgSpansPerDay.toFixed(1)}/day</span>
                        <span className="text-[11px] text-ink-2">
                          prev: {row.prevAvgSpansPerDay.toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td className="col-start-2 col-span-2 p-0 text-right sm:px-3 sm:py-3">
                      <div className={cn(
                        "inline-flex items-center gap-1 border border-line-light px-1.5 py-1 rounded-none text-[11px] font-mono tabular-nums",
                        row.velocityChange >= 0
                          ? "bg-paper-2 text-ink"
                          : "bg-paper-2 text-ink"
                      )}>
                        {row.velocityChange >= 0 ? (
                          <TrendingUp className="w-2.5 h-2.5" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="w-2.5 h-2.5" aria-hidden="true" />
                        )}
                        {row.velocityChange >= 0 ? '+' : ''}{row.velocityChange.toFixed(0)}%
                      </div>
                    </td>
                  </tr>
                ))}
                {pagedJobRows.length === 0 && (
                  <tr className="block sm:table-row">
                    <td className="block sm:table-cell px-3 py-6 text-center text-ink-2" colSpan={5}>
                      No progress updates in this period
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <CompactPagination
            currentPage={jobPage}
            totalPages={jobTotalPages}
            totalItems={jobRows.length}
            loading={loading}
            onPrev={() => setJobPage((p) => Math.max(1, p - 1))}
            onNext={() => setJobPage((p) => Math.min(jobTotalPages, p + 1))}
            label="jobs"
          />
        </motion.div>

        {/* By User Table */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 1, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.25, delay: reduceMotion ? 0 : 0.15 }}
          className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink"
        >
          <FrameTicks paper />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line-light bg-paper-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-none bg-paper-2">
                <Users className="w-3.5 h-3.5 text-ink" aria-hidden="true" />
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">By Crew Member</span>
            </div>
            <span className="text-[11px] text-ink-2">Top performers</span>
          </div>

          <div className="min-w-0">
            <table className="block w-full text-sm text-left text-ink sm:table">
              <thead className="hidden sm:table-header-group text-[11px] uppercase text-ink-2 bg-paper-2 font-mono font-medium tracking-[0.14em]">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Crew Member</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Spans</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap hidden sm:table-cell">Efficiency</th>
                  <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Trend</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-line-light sm:table-row-group">
                {pagedUserRows.map((row) => (
                  <tr key={row.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-start gap-2 p-3 hover:bg-paper-2 transition-colors motion-reduce:transition-none sm:table-row sm:p-0">
                    <td className="p-0 sm:px-3 sm:py-3">
                      <span className={cn(
                        "font-mono text-[11px] tabular-nums",
                        row.rank === 1 ? "text-ink" :
                        row.rank === 2 ? "text-ink-2" :
                        row.rank === 3 ? "text-ink-2" : "text-ink-2"
                      )}>
                        {row.rank}
                      </span>
                    </td>
                    <td className="min-w-0 p-0 sm:px-3 sm:py-3 sm:max-w-[180px]">
                      <span className="text-ink font-medium break-words block" title={row.label}>
                        {row.label}
                      </span>
                    </td>
                    <td className="p-0 text-right sm:px-3 sm:py-3">
                      <div className="flex flex-col items-end">
                        <span className="font-mono tabular-nums text-ink">{row.currentSpans}<span className="ml-1 text-[11px] text-ink-2 sm:hidden">spans</span></span>
                        <span className="text-[11px] text-ink-2">
                          {row.contributionPercent.toFixed(0)}% of total
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right text-ink-2 hidden sm:table-cell">
                      <div className="flex items-center justify-end gap-1">
                        <Zap className="w-2.5 h-2.5 text-blueprint" aria-hidden="true" />
                        <span>{row.efficiency.toFixed(0)} ft/span</span>
                      </div>
                    </td>
                    <td className="col-start-2 col-span-2 p-0 text-right sm:px-3 sm:py-3">
                      <div className={cn(
                        "inline-flex items-center gap-1 border border-line-light px-1.5 py-1 rounded-none text-[11px] font-mono tabular-nums",
                        row.velocityChange >= 0
                          ? "bg-paper-2 text-ink"
                          : "bg-paper-2 text-ink"
                      )}>
                        {row.velocityChange >= 0 ? (
                          <TrendingUp className="w-2.5 h-2.5" aria-hidden="true" />
                        ) : (
                          <TrendingDown className="w-2.5 h-2.5" aria-hidden="true" />
                        )}
                        {row.velocityChange >= 0 ? '+' : ''}{row.velocityChange.toFixed(0)}%
                      </div>
                    </td>
                  </tr>
                ))}
                {pagedUserRows.length === 0 && (
                  <tr className="block sm:table-row">
                    <td className="block sm:table-cell px-3 py-6 text-center text-ink-2" colSpan={5}>
                      No progress updates in this period
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <CompactPagination
            currentPage={userPage}
            totalPages={userTotalPages}
            totalItems={userRows.length}
            loading={loading}
            onPrev={() => setUserPage((p) => Math.max(1, p - 1))}
            onNext={() => setUserPage((p) => Math.min(userTotalPages, p + 1))}
            label="crew members"
          />
        </motion.div>
      </div>
    </div>
  );
}

