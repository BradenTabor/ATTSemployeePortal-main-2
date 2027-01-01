import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  MapPin,
  TrendingDown,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { cn } from '../../lib/utils';
import type { JobProgressUpdate } from '../../types/jobs';
import { logger } from '../../lib/logger';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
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
  // Enhanced metrics
  avgSpansPerDay: number;
  prevAvgSpansPerDay: number;
  efficiency: number; // feet per span
  velocityChange: number; // velocity trend
  rank: number;
  contributionPercent: number; // % of total spans
}

const pageSize = 8;

const CONTROL =
  "min-h-11 rounded-none border px-3 py-2 text-sm transition-colors duration-150 " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember " +
  "motion-reduce:transition-none";

function FrameTicks({ paper = false, darkHeader = false }: { paper?: boolean; darkHeader?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px !m-0", paper ? "text-ink/50" : "text-bone/60")}>
      <span className={cn("absolute left-0 top-0 h-2 w-2 border-l border-t border-current", darkHeader && "text-bone/60")} />
      <span className={cn("absolute right-0 top-0 h-2 w-2 border-r border-t border-current", darkHeader && "text-bone/60")} />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function LoadingRows() {
  return (
    <>
      {Array.from({ length: 4 }, (_, index) => (
        <tr key={index} aria-hidden="true" className="h-16">
          <td className="px-2 py-3"><span className="block h-3 w-3 bg-ink/10" /></td>
          <td className="px-2 py-3"><span className="block h-3 w-4/5 bg-ink/10" /></td>
          <td className="px-2 py-3"><span className="ml-auto block h-4 w-8 bg-ink/10" /></td>
          <td className="hidden px-2 py-3 sm:table-cell"><span className="ml-auto block h-3 w-10 bg-ink/10" /></td>
          <td className="hidden px-2 py-3 md:table-cell"><span className="ml-auto block h-3 w-8 bg-ink/10" /></td>
          <td className="px-2 py-3"><span className="ml-auto block h-5 w-12 border border-line-light bg-ink/5" /></td>
        </tr>
      ))}
    </>
  );
}

// Compact inline pagination component - Mobile optimized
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
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-light bg-paper px-3 py-2 text-ink">
      <span className="font-mono text-[11px] text-ink-2">
        {totalItems} {label}
      </span>
      <div className="flex items-center gap-0.5 sm:gap-1">
        <button
          aria-label="Previous page"
          disabled={currentPage === 1 || loading}
          onClick={onPrev}
          className={cn(CONTROL, "cta-paper cta-shape-tab flex min-w-11 items-center justify-center disabled:cursor-not-allowed disabled:border-dashed disabled:!bg-transparent disabled:!text-ink-2")}
        >
          <ChevronLeft aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </button>
        <span className="min-w-[50px] px-2 text-center font-mono text-[11px] text-ink-2">
          {currentPage} / {totalPages}
        </span>
        <button
          aria-label="Next page"
          disabled={currentPage >= totalPages || loading}
          onClick={onNext}
          className={cn(CONTROL, "cta-paper cta-shape-tab flex min-w-11 items-center justify-center disabled:cursor-not-allowed disabled:border-dashed disabled:!bg-transparent disabled:!text-ink-2")}
        >
          <ChevronRight aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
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
  if (!active) return null;
  return (
    <motion.span
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1 }}
      className="inline-flex max-w-full items-center gap-1 border border-ember bg-ember/10 pl-3 font-mono text-[11px] text-ember"
    >
      <span className="min-w-0 break-words">{label}</span>
      <button type="button" onClick={onRemove} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember" aria-label={`Remove ${label} filter`}>
        <X className="w-2.5 h-2.5" aria-hidden />
      </button>
    </motion.span>
  );
}

export default function AdminJobProgress() {
  const { isAdmin } = useAuth();
  const [updates, setUpdates] = useState<EnrichedUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeOption>('last7');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [jobPage, setJobPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [jobDropdownOpen, setJobDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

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
    if (!isAdmin) return;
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
    } catch (error) {
      logger.error('Unexpected error loading progress updates', error);
      setError('Unexpected error loading progress updates');
    } finally {
      setLoading(false);
    }
  }, [getWindows, isAdmin]);

  useEffect(() => {
    fetchUpdates();
  }, [fetchUpdates]);

  const filterSelections = useCallback(
    (source: EnrichedUpdate[]) =>
      source.filter((u) => {
        if (selectedJobIds.length > 0 && !selectedJobIds.includes(u.job_id)) return false;
        if (selectedUserIds.length > 0 && !selectedUserIds.includes(u.user_id)) return false;
        return true;
      }),
    [selectedJobIds, selectedUserIds]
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

  /**
   * ENHANCED ANALYTICS LOGIC
   * 
   * This aggregation function now calculates advanced metrics for each job/user:
   * 
   * 1. **Average Spans Per Day** (avgSpansPerDay / prevAvgSpansPerDay):
   *    - Normalizes productivity across different time windows
   *    - Formula: totalSpans / windowDays
   *    - Enables fair comparison between periods of different lengths
   * 
   * 2. **Efficiency Score** (efficiency):
   *    - Measures feet completed per span
   *    - Formula: currentFeet / currentSpans (or 0 if no spans)
   *    - Higher values indicate larger/more complex spans
   * 
   * 3. **Velocity Change** (velocityChange):
   *    - Compares current vs previous daily rate (not just totals)
   *    - Formula: ((currRate - prevRate) / prevRate) * 100
   *    - More accurate trend indicator than raw change %
   *    - Accounts for partial periods (e.g., mid-week comparisons)
   * 
   * 4. **Rank** (rank):
   *    - Position in the sorted list (1 = top performer)
   *    - Sorted by currentSpans descending
   * 
   * 5. **Contribution Percent** (contributionPercent):
   *    - What % of total current spans this entity produced
   *    - Formula: (entitySpans / totalSpans) * 100
   *    - Shows relative impact on overall productivity
   */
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

      // Calculate derived metrics
      const totalCurrentSpans = currentUpdates.reduce((sum, u) => sum + u.spans_completed, 0);
      
      const enrichedRows = Array.from(map.values()).map((row) => {
        // Average spans per day (normalized rate)
        const avgSpansPerDay = windowDays > 0 ? row.currentSpans / windowDays : 0;
        const prevAvgSpansPerDay = windowDays > 0 ? row.previousSpans / windowDays : 0;
        
        // Efficiency: feet per span
        const efficiency = row.currentSpans > 0 ? row.currentFeet / row.currentSpans : 0;
        
        // Velocity change: rate-based comparison (more accurate than raw %)
        let velocityChange = 0;
        if (prevAvgSpansPerDay > 0) {
          velocityChange = ((avgSpansPerDay - prevAvgSpansPerDay) / prevAvgSpansPerDay) * 100;
        } else if (avgSpansPerDay > 0) {
          velocityChange = 100; // New activity
        }
        
        // Contribution percentage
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
          rank: 0, // Will be set after sorting
        };
      });

      // Sort by currentSpans descending and assign ranks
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

  const userOptions = useMemo(() => {
    const map = new Map<string, string>();
    updates.forEach((u) => {
      if (u.user_id) {
        map.set(u.user_id, u.full_name || u.email || u.user_id);
      }
    });
    return Array.from(map.entries());
  }, [updates]);

  const clearFilters = () => {
    setSelectedJobIds([]);
    setSelectedUserIds([]);
  };

  const hasActiveFilters = selectedJobIds.length > 0 || selectedUserIds.length > 0;

  if (!isAdmin) {
    return (
      <DashboardLayout title="Job Progress Analytics" pageHeading>
        <div className="flex min-h-[240px] items-center justify-center p-5">
          <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-8 text-center text-bone">
            <FrameTicks />
            <AlertTriangle aria-hidden="true" className="mx-auto mb-3 h-10 w-10 text-danger" />
            <p>Admins only</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const emptyState =
    !loading && jobRows.length === 0 ? (
      <div className="relative border border-line-light bg-paper p-6 text-ink-2">
        <FrameTicks paper />
        <p className="type-novel text-xl text-ink">No progress updates yet</p>
        <p className="text-xs mt-1">
          Create a span-based job and start logging updates to see analytics.
        </p>
      </div>
    ) : null;

  return (
    <DashboardLayout title="Job Progress Analytics" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-4 px-4 pb-6 pt-4 text-bone sm:px-6 sm:pt-6 motion-reduce:[&_*]:!transform-none">
        <header className="relative border border-line-dark bg-surface-1 p-4 sm:p-6">
          <FrameTicks />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
            <span>Admin • Analytics</span>
            <span className="inline-flex items-center gap-2 border border-line-dark bg-surface-2 px-2 py-1">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
              Live
            </span>
          </div>
          <h1 className="type-novel max-w-3xl text-[clamp(1.9rem,4.5vw,3.75rem)] text-bone">
            Job Progress <span className="type-editorial-alt">Analytics</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
            Span-based performance trends with week-over-week deltas
          </p>
        </header>

        <div className="space-y-4">
          {/* Compact Filters */}
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            className="relative border border-line-dark bg-surface-1"
          >
            <FrameTicks />
            {/* Filter Header */}
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              aria-label={showFilters ? "Hide filters" : "Show filters"}
              aria-expanded={showFilters}
              className={cn(CONTROL, "flex w-full items-center justify-between border-transparent px-4 text-bone hover:bg-surface-2")}
            >
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-bone-2" aria-hidden />
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Filters</span>
                {hasActiveFilters && (
                  <span className="ml-1 border border-ember bg-ember/10 px-1.5 py-0.5 font-mono text-[11px] text-ember">
                    {selectedJobIds.length + selectedUserIds.length}
                  </span>
                )}
              </div>
              <ChevronDown className={cn("h-4 w-4 text-bone-2 transition-transform motion-reduce:transition-none", showFilters && "rotate-180")} aria-hidden />
            </button>

            {/* Active Filter Chips */}
            <AnimatePresence>
              {hasActiveFilters && !showFilters && (
                <motion.div
                  key="active-filters"
                  initial={false}
                  animate={enableAnimations ? { height: 'auto', opacity: 1 } : { opacity: 1 }}
                  exit={enableAnimations ? { height: 0, opacity: 0 } : { opacity: 0 }}
                  transition={{ duration: enableAnimations ? 0.25 : 0.1 }}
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
                  {selectedUserIds.map(id => {
                    const user = userOptions.find(([uid]) => uid === id);
                    return (
                      <FilterChip
                        key={id}
                        label={user?.[1] || id}
                        active
                        onRemove={() => setSelectedUserIds(prev => prev.filter(x => x !== id))}
                      />
                    );
                  })}
                  <button
                    onClick={clearFilters}
                    className={cn(CONTROL, "cta-ink cta-shape-tab font-mono text-[11px]")}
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
                  initial={false}
                  animate={enableAnimations ? { height: 'auto', opacity: 1 } : { opacity: 1 }}
                  exit={enableAnimations ? { height: 0, opacity: 0 } : { opacity: 0 }}
                  transition={{ duration: enableAnimations ? 0.25 : 0.1 }}
                >
                  <div className={cn(
                    "relative space-y-3 border-t border-line-dark px-4 pt-3",
                    (jobDropdownOpen || userDropdownOpen) ? "pb-48" : "pb-4"
                  )}>
                    {/* Date Range Row */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { value: 'last7', label: '7 Days' },
                        { value: 'last30', label: '30 Days' },
                        { value: 'month', label: 'Month' },
                        { value: 'custom', label: 'Custom' },
                      ].map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => setDateRange(opt.value as DateRangeOption)}
                          aria-pressed={dateRange === opt.value}
                          className={cn(
                            CONTROL + " font-mono text-[11px]",
                            dateRange === opt.value
                              ? "border-ember bg-ember/10 text-ember"
                              : "border-line-dark bg-surface-2 text-bone-2 hover:bg-surface-3 hover:text-bone"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {/* Custom Date Inputs */}
                    {dateRange === 'custom' && (
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="date"
                          value={customStart}
                          onChange={(e) => setCustomStart(e.target.value)}
                          className={cn(CONTROL, "min-w-0 flex-[1_1_140px] border-line-dark bg-void text-base text-bone [color-scheme:dark] focus:border-ember")}
                          aria-label="Start"
                          placeholder="Start"
                        />
                        <input
                          type="date"
                          value={customEnd}
                          onChange={(e) => setCustomEnd(e.target.value)}
                          className={cn(CONTROL, "min-w-0 flex-[1_1_140px] border-line-dark bg-void text-base text-bone [color-scheme:dark] focus:border-ember")}
                          aria-label="End"
                          placeholder="End"
                        />
                      </div>
                    )}

                    {/* Job & User Filters */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* Jobs Dropdown */}
                      <div className="relative">
                        <button
                          onClick={() => { setJobDropdownOpen(!jobDropdownOpen); setUserDropdownOpen(false); }}
                          aria-expanded={jobDropdownOpen}
                          className={cn(CONTROL, "cta-shape-tab flex w-full items-center justify-between gap-2", selectedJobIds.length || jobDropdownOpen ? "border-ember bg-ember/10 text-ember" : "cta-ink")}
                        >
                          <span className={selectedJobIds.length ? 'text-ember' : 'text-bone-2'}>
                            {selectedJobIds.length ? `${selectedJobIds.length} job${selectedJobIds.length > 1 ? 's' : ''} selected` : 'All Jobs'}
                          </span>
                          <ChevronDown aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0 text-bone-2 transition-transform motion-reduce:transition-none", jobDropdownOpen && "rotate-180")} />
                        </button>
                        <AnimatePresence>
                          {jobDropdownOpen && (
                            <motion.div key="job-options" style={{ zIndex: Z.dropdown }}
                              initial={false}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto border border-line-dark bg-surface-2"
                            >
                              {jobOptions.length === 0 ? (
                                <p className="px-3 py-4 text-sm text-bone-2">No jobs available</p>
                              ) : (
                                jobOptions.map(([id, label]) => (
                                  <button
                                    key={id}
                                    onClick={() => {
                                      setSelectedJobIds(prev =>
                                        prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                                      );
                                    }}
                                    className={cn(CONTROL, "flex w-full items-center gap-2 text-left", selectedJobIds.includes(id) ? "border-ember bg-ember/10 text-ember" : "border-transparent text-bone-2 hover:bg-surface-3 hover:text-bone")}
                                  >
                                    <span className={cn(
                                      "flex h-4 w-4 shrink-0 items-center justify-center border text-[11px]",
                                      selectedJobIds.includes(id)
                                        ? "border-ember bg-ember/10 text-ember"
                                        : "border-bone/40"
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

                      {/* Users Dropdown */}
                      <div className="relative">
                        <button
                          onClick={() => { setUserDropdownOpen(!userDropdownOpen); setJobDropdownOpen(false); }}
                          aria-expanded={userDropdownOpen}
                          className={cn(CONTROL, "cta-shape-tab flex w-full items-center justify-between gap-2", selectedUserIds.length || userDropdownOpen ? "border-ember bg-ember/10 text-ember" : "cta-ink")}
                        >
                          <span className={selectedUserIds.length ? 'text-ember' : 'text-bone-2'}>
                            {selectedUserIds.length ? `${selectedUserIds.length} user${selectedUserIds.length > 1 ? 's' : ''} selected` : 'All Users'}
                          </span>
                          <ChevronDown aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0 text-bone-2 transition-transform motion-reduce:transition-none", userDropdownOpen && "rotate-180")} />
                        </button>
                        <AnimatePresence>
                          {userDropdownOpen && (
                            <motion.div key="user-options" style={{ zIndex: Z.dropdown }}
                              initial={false}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto border border-line-dark bg-surface-2"
                            >
                              {userOptions.length === 0 ? (
                                <p className="px-3 py-4 text-sm text-bone-2">No users available</p>
                              ) : (
                                userOptions.map(([id, label]) => (
                                  <button
                                    key={id}
                                    onClick={() => {
                                      setSelectedUserIds(prev =>
                                        prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
                                      );
                                    }}
                                    className={cn(CONTROL, "flex w-full items-center gap-2 text-left", selectedUserIds.includes(id) ? "border-ember bg-ember/10 text-ember" : "border-transparent text-bone-2 hover:bg-surface-3 hover:text-bone")}
                                  >
                                    <span className={cn(
                                      "flex h-4 w-4 shrink-0 items-center justify-center border text-[11px]",
                                      selectedUserIds.includes(id)
                                        ? "border-ember bg-ember/10 text-ember"
                                        : "border-bone/40"
                                    )}>
                                      {selectedUserIds.includes(id) && '✓'}
                                    </span>
                                    <span className="truncate">{label}</span>
                                  </button>
                                ))
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        aria-label="Clear all filters"
                        className={cn(CONTROL, "cta-ink cta-shape-tab font-mono text-[11px]")}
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
            <div role="alert" className="break-words border border-danger/50 bg-danger/10 p-4 text-sm text-danger">
              {error}
            </div>
          )}

          {emptyState}

          {/* Analytics Tables - Mobile Optimized Stack */}
          {!emptyState && (
            <div className="anim-stagger grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
              {/* By Job Table */}
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                className="anim-lift relative min-w-0 border border-line-light bg-paper text-ink motion-reduce:transform-none motion-reduce:transition-none"
              >
                <FrameTicks paper darkHeader />
                <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line-dark bg-surface-2 px-4 py-3 text-bone">
                  <div className="flex items-center gap-2">
                    <div className="border border-line-dark p-1.5">
                      <TrendingUp aria-hidden="true" className="h-3.5 w-3.5 text-bone-2" />
                    </div>
                    <span className="type-novel text-lg text-bone">By Job</span>
                  </div>
                  <span className="font-mono text-[11px] text-bone-2">Top span producers</span>
                </div>
                
                {/* Fixed table layout keeps each ledger inside the mobile viewport. */}
                <div className="min-w-0">
                  <table aria-busy={loading} className="w-full table-fixed text-left text-xs text-ink">
                    <thead className="border-b border-line-light bg-paper font-mono text-[11px] uppercase tracking-[0.04em] text-ink-2">
                      <tr>
                        <th className="w-[9%] px-2 py-3 font-medium">#</th>
                        <th className="px-2 py-3 font-medium">Job</th>
                        <th className="w-[25%] px-2 py-3 text-right font-medium sm:w-[16%]">Spans</th>
                        <th className="hidden w-[18%] px-2 py-3 text-right font-medium sm:table-cell">Velocity</th>
                        <th className="hidden w-[18%] px-2 py-3 text-right font-medium md:table-cell">Feet/Span</th>
                        <th className="w-[25%] px-2 py-3 text-right font-medium sm:w-[18%]">Trend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-light">
                      {loading ? <LoadingRows /> : pagedJobRows.map((row) => (
                        <tr key={row.id} className="h-16 transition-colors hover:bg-ink/5 motion-reduce:transition-none">
                          <td className="px-2 py-3">
                            <span className={cn(
                              "font-mono text-[11px] font-medium",
                              row.rank === 1 ? "text-ink" : "text-ink-2"
                            )}>
                              {row.rank}
                            </span>
                          </td>
                          <td className="min-w-0 px-2 py-3">
                            <div className="flex flex-col gap-0.5">
                              <span className="truncate font-medium text-ink" title={row.label}>
                                {row.label}
                              </span>
                              {row.circuit && (
                                <span className="flex items-center gap-1 truncate text-[11px] text-ink-2">
                                  <MapPin aria-hidden="true" className="w-2.5 h-2.5 flex-shrink-0" />
                                  {row.circuit}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className="flex flex-col items-end">
                              <span className="type-numeric text-sm text-ink">{row.currentSpans}</span>
                              <span className="text-[11px] leading-relaxed text-ink-2">
                                {row.contributionPercent.toFixed(0)}% of total
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right sm:table-cell">
                            <div className="flex flex-col items-end">
                              <span className="font-mono text-[11px] text-ink">{row.avgSpansPerDay.toFixed(1)}/day</span>
                              <span className="text-[11px] leading-relaxed text-ink-2">
                                prev: {row.prevAvgSpansPerDay.toFixed(1)}
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right font-mono text-[11px] text-ink-2 md:table-cell">
                            <div className="flex items-center justify-end gap-1">
                              <Zap aria-hidden="true" className="h-3 w-3 text-ink-2" />
                              <span>{row.efficiency.toFixed(0)}</span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className={cn(
                              "inline-flex max-w-full flex-wrap items-center justify-end gap-1 border px-1 py-1 font-mono text-[11px] font-medium",
                              row.velocityChange >= 0 
                                ? "border-line-light bg-ink/5 text-ink"
                                : "border-ink/30 bg-transparent text-ink-2"
                            )}>
                              {row.velocityChange >= 0 ? (
                                <TrendingUp aria-hidden="true" className="h-3 w-3 shrink-0" />
                              ) : (
                                <TrendingDown aria-hidden="true" className="h-3 w-3 shrink-0" />
                              )}
                              {row.velocityChange >= 0 ? '+' : ''}{row.velocityChange.toFixed(0)}%
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!loading && pagedJobRows.length === 0 && (
                        <tr>
                          <td className="px-4 py-8 text-center text-sm text-ink-2" colSpan={6}>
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
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.05 }}
                className="anim-lift relative min-w-0 border border-line-light bg-paper text-ink motion-reduce:transform-none motion-reduce:transition-none"
              >
                <FrameTicks paper darkHeader />
                <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line-dark bg-surface-2 px-4 py-3 text-bone">
                  <div className="flex items-center gap-2">
                    <div className="border border-line-dark p-1.5">
                      <Users aria-hidden="true" className="h-3.5 w-3.5 text-bone-2" />
                    </div>
                    <span className="type-novel text-lg text-bone">By User</span>
                  </div>
                  <span className="font-mono text-[11px] text-bone-2">Team performers</span>
                </div>
                
                {/* Fixed table layout keeps each ledger inside the mobile viewport. */}
                <div className="min-w-0">
                  <table aria-busy={loading} className="w-full table-fixed text-left text-xs text-ink">
                    <thead className="border-b border-line-light bg-paper font-mono text-[11px] uppercase tracking-[0.04em] text-ink-2">
                      <tr>
                        <th className="w-[9%] px-2 py-3 font-medium">#</th>
                        <th className="px-2 py-3 font-medium">User</th>
                        <th className="w-[25%] px-2 py-3 text-right font-medium sm:w-[16%]">Spans</th>
                        <th className="hidden w-[18%] px-2 py-3 text-right font-medium sm:table-cell">Velocity</th>
                        <th className="hidden w-[18%] px-2 py-3 text-right font-medium md:table-cell">Feet/Span</th>
                        <th className="w-[25%] px-2 py-3 text-right font-medium sm:w-[18%]">Trend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-light">
                      {loading ? <LoadingRows /> : pagedUserRows.map((row) => (
                        <tr key={row.id} className="h-16 transition-colors hover:bg-ink/5 motion-reduce:transition-none">
                          <td className="px-2 py-3">
                            <span className={cn(
                              "font-mono text-[11px] font-medium",
                              row.rank === 1 ? "text-ink" : "text-ink-2"
                            )}>
                              {row.rank}
                            </span>
                          </td>
                          <td className="min-w-0 px-2 py-3">
                            <span className="block truncate font-medium text-ink" title={row.label}>
                              {row.label}
                            </span>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className="flex flex-col items-end">
                              <span className="type-numeric text-sm text-ink">{row.currentSpans}</span>
                              <span className="text-[11px] leading-relaxed text-ink-2">
                                {row.contributionPercent.toFixed(0)}% of total
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right sm:table-cell">
                            <div className="flex flex-col items-end">
                              <span className="font-mono text-[11px] text-ink">{row.avgSpansPerDay.toFixed(1)}/day</span>
                              <span className="text-[11px] leading-relaxed text-ink-2">
                                prev: {row.prevAvgSpansPerDay.toFixed(1)}
                              </span>
                            </div>
                          </td>
                          <td className="hidden px-2 py-3 text-right font-mono text-[11px] text-ink-2 md:table-cell">
                            <div className="flex items-center justify-end gap-1">
                              <Zap aria-hidden="true" className="h-3 w-3 text-ink-2" />
                              <span>{row.efficiency.toFixed(0)}</span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right">
                            <div className={cn(
                              "inline-flex max-w-full flex-wrap items-center justify-end gap-1 border px-1 py-1 font-mono text-[11px] font-medium",
                              row.velocityChange >= 0 
                                ? "border-line-light bg-ink/5 text-ink"
                                : "border-ink/30 bg-transparent text-ink-2"
                            )}>
                              {row.velocityChange >= 0 ? (
                                <TrendingUp aria-hidden="true" className="h-3 w-3 shrink-0" />
                              ) : (
                                <TrendingDown aria-hidden="true" className="h-3 w-3 shrink-0" />
                              )}
                              {row.velocityChange >= 0 ? '+' : ''}{row.velocityChange.toFixed(0)}%
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!loading && pagedUserRows.length === 0 && (
                        <tr>
                          <td className="px-4 py-8 text-center text-sm text-ink-2" colSpan={6}>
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
                  label="users"
                />
              </motion.div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
