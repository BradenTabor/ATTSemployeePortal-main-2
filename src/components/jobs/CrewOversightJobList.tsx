import { memo, useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Briefcase, Search, Filter, SlidersHorizontal, Layers, ChevronDown } from 'lucide-react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { ReadOnlyJobCard } from './ReadOnlyJobCard';
import type { JobProgressTracker, JobStatus, TrackingType } from '../../types/jobs';

interface CrewOversightJobListProps {
  jobs: JobProgressTracker[];
  loading: boolean;
}

const STATUS_OPTIONS: { value: JobStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All Status' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const TRACKING_OPTIONS: { value: TrackingType | 'all'; label: string }[] = [
  { value: 'all', label: 'All Modes' },
  { value: 'timeline', label: 'Timeline' },
  { value: 'job_progress', label: 'Span-based' },
];

const isValidStatus = (value: string | null): value is JobStatus | 'all' => {
  return value === 'all' || value === 'active' || value === 'paused' || value === 'completed' || value === 'cancelled';
};

const isValidTracking = (value: string | null): value is TrackingType | 'all' => {
  return value === 'all' || value === 'timeline' || value === 'job_progress';
};

function CrewOversightJobListComponent({
  jobs,
  loading,
}: CrewOversightJobListProps) {
  const reduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Initialize state from URL params
  const urlStatus = searchParams.get('status');
  const urlSearch = searchParams.get('search') || '';
  const urlTracking = searchParams.get('mode');
  
  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>(
    isValidStatus(urlStatus) ? urlStatus : 'all'
  );
  const [trackingFilter, setTrackingFilter] = useState<TrackingType | 'all'>(
    isValidTracking(urlTracking) ? urlTracking : 'all'
  );

  const debouncedSearch = useDebouncedValue(searchQuery, 300);

  // Sync URL with filter state
  const updateUrlParams = useCallback((search: string, status: JobStatus | 'all', tracking: TrackingType | 'all') => {
    const params = new URLSearchParams();
    if (search) {
      params.set('search', search);
    }
    if (status !== 'all') {
      params.set('status', status);
    }
    if (tracking !== 'all') {
      params.set('mode', tracking);
    }
    setSearchParams(params, { replace: true });
  }, [setSearchParams]);

  // Update URL when debounced search or status changes
  useEffect(() => {
    updateUrlParams(debouncedSearch, statusFilter, trackingFilter);
  }, [debouncedSearch, statusFilter, trackingFilter, updateUrlParams]);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
  }, [setSearchQuery]);

  const handleStatusChange = useCallback((value: JobStatus | 'all') => {
    setStatusFilter(value);
  }, [setStatusFilter]);

  const handleTrackingChange = useCallback((value: TrackingType | 'all') => {
    setTrackingFilter(value);
  }, [setTrackingFilter]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, [setSearchQuery]);

  const clearStatusFilter = useCallback(() => {
    setStatusFilter('all');
  }, [setStatusFilter]);

  const clearTrackingFilter = useCallback(() => {
    setTrackingFilter('all');
  }, [setTrackingFilter]);

  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      const trackingType = job.tracking_type || 'timeline';

      // Status filter
      if (statusFilter !== 'all' && job.status !== statusFilter) {
        return false;
      }

      // Tracking filter
      if (trackingFilter !== 'all' && trackingType !== trackingFilter) {
        return false;
      }

      // Search filter
      if (debouncedSearch) {
        const searchLower = debouncedSearch.toLowerCase();
        const matchesName = job.job_name.toLowerCase().includes(searchLower);
        const matchesLocation = job.job_location?.toLowerCase().includes(searchLower);
        const matchesCircuit = job.circuit?.toLowerCase().includes(searchLower);
        const matchesDescription = job.job_description?.toLowerCase().includes(searchLower);
        if (!matchesName && !matchesLocation && !matchesDescription && !matchesCircuit) {
          return false;
        }
      }

      return true;
    });
  }, [jobs, statusFilter, debouncedSearch, trackingFilter]);

  // Group jobs by job_group_id for stacked display
  type DisplayItem = 
    | { type: 'group'; groupId: string; jobs: JobProgressTracker[] }
    | { type: 'job'; job: JobProgressTracker };
  
  const displayItems = useMemo<DisplayItem[]>(() => {
    const groupMap = new Map<string, JobProgressTracker[]>();
    const ungrouped: JobProgressTracker[] = [];
    
    filteredJobs.forEach(job => {
      if (job.job_group_id) {
        const existing = groupMap.get(job.job_group_id) || [];
        existing.push(job);
        groupMap.set(job.job_group_id, existing);
      } else {
        ungrouped.push(job);
      }
    });
    
    const items: DisplayItem[] = [];
    
    // Add grouped jobs
    groupMap.forEach((groupJobs, groupId) => {
      items.push({ type: 'group', groupId, jobs: groupJobs });
    });
    
    // Add ungrouped jobs
    ungrouped.forEach(job => {
      items.push({ type: 'job', job });
    });
    
    return items;
  }, [filteredJobs]);

  // Loading skeleton - Compact
  if (loading) {
    return (
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3 px-5 sm:space-y-4 sm:px-8">
        {/* Filter skeleton */}
        <div className="relative border border-line-light bg-paper p-4 text-ink">
          <div className="space-y-2 sm:grid sm:grid-cols-3 sm:gap-3 sm:space-y-0">
            <div className="h-11 rounded-none bg-ink/15 motion-safe:animate-pulse" />
            <div className="h-11 rounded-none bg-ink/15 motion-safe:animate-pulse" />
            <div className="h-11 rounded-none bg-ink/15 motion-safe:animate-pulse" />
          </div>
        </div>

        {/* Cards skeleton */}
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-none border border-line-dark bg-bone/15 h-40 motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3 px-5 sm:space-y-4 sm:px-8">
      {/* Filters */}
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.15 }}
        className="relative border border-line-light bg-paper p-4 text-ink"
      >
        <FrameTicks />
        <div className="flex items-center gap-1.5 mb-2.5 sm:mb-3">
          <SlidersHorizontal className="w-3.5 h-3.5 text-ink-2" />
          <span className="font-mono text-[11px] uppercase text-ink-2 font-medium tracking-[0.14em]">Filters</span>
        </div>

        <div className="space-y-2 sm:grid sm:grid-cols-3 sm:gap-3 sm:space-y-0">
          {/* Search */}
          <div className="relative">
            <Search aria-hidden="true" className="w-3.5 h-3.5 text-ink-2 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search jobs..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper pl-9 pr-9 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            />
          </div>

          {/* Status filter */}
          <div className="relative">
            <Filter aria-hidden="true" className="w-3.5 h-3.5 text-ink-2 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value as JobStatus | 'all')}
              className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper pl-9 pr-9 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember appearance-none cursor-pointer"
            >
              {STATUS_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>

          {/* Tracking filter */}
          <div className="relative">
            <Filter aria-hidden="true" className="w-3.5 h-3.5 text-ink-2 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={trackingFilter}
              onChange={(e) => handleTrackingChange(e.target.value as TrackingType | 'all')}
              className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper pl-9 pr-9 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember appearance-none cursor-pointer"
            >
              {TRACKING_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>

        {/* Active filters - Compact */}
        {(searchQuery || statusFilter !== 'all' || trackingFilter !== 'all') && (
          <motion.div
            initial={false}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            className="flex flex-wrap gap-1.5 pt-2.5 mt-2.5 border-t border-line-light"
          >
            {searchQuery && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-none border border-ember bg-ember/10 font-mono text-[11px] text-ember">
                <span className="truncate max-w-[80px]">{searchQuery}</span>
                <button
                  type="button"
                  onClick={clearSearch}
                  className="flex min-h-11 min-w-11 items-center justify-center text-ember hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  ✕
                </button>
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-none border border-ember bg-ember/10 font-mono text-[11px] text-ember">
                <span>{statusFilter}</span>
                <button
                  type="button"
                  onClick={clearStatusFilter}
                  className="flex min-h-11 min-w-11 items-center justify-center text-ember hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  ✕
                </button>
              </span>
            )}
            {trackingFilter !== 'all' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-none border border-ember bg-ember/10 font-mono text-[11px] text-ember">
                <span>{trackingFilter === 'job_progress' ? 'Span' : 'Time'}</span>
                <button
                  type="button"
                  onClick={clearTrackingFilter}
                  className="flex min-h-11 min-w-11 items-center justify-center text-ember hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  ✕
                </button>
              </span>
            )}
          </motion.div>
        )}
      </motion.div>

      {/* Jobs Display */}
      {displayItems.length === 0 ? (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className="relative border border-line-dark bg-surface-1 px-4 py-12 text-bone sm:py-16"
        >
          <FrameTicks />
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-none bg-surface-2 border border-line-dark mx-auto">
              <Briefcase className="w-5 h-5 text-ink-2" />
            </div>
            <h3 className="type-novel text-xl font-semibold text-bone">No <em className="type-editorial-alt">Jobs</em> Found</h3>
            <p className="text-xs sm:text-sm text-ember/60 max-w-xs mx-auto px-4">
              {searchQuery || statusFilter !== 'all' || trackingFilter !== 'all'
                ? 'Adjust your filters to see more jobs.'
                : 'No jobs are currently available.'}
            </p>
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className="space-y-3"
        >
          <AnimatePresence mode="popLayout">
            {displayItems.map((item, index) => {
              if (item.type === 'group') {
                // Render stacked group with expanded cards
                const groupJobs = item.jobs;
                return (
                  <motion.div
                    key={`group-${item.groupId}`}
                    layout={!reduceMotion}
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.15 }}
                  >
                    {/* Stacked group container */}
                    <div className="relative overflow-hidden border border-line-dark bg-surface-1 text-bone">
                      <FrameTicks />
                      {/* Stack header */}
                      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-line-dark bg-surface-2">
                        <Layers className="w-3.5 h-3.5 text-bone-2" />
                        <span className="font-mono text-[11px] text-bone-2 uppercase font-mono font-medium tracking-[0.14em]">
                          {groupJobs.length} Stacked
                        </span>
                      </div>
                      
                      {/* Expanded job cards in stack */}
                      <div className="p-2.5 sm:p-3 space-y-2.5 sm:space-y-3">
                        {groupJobs.map((job, jobIndex) => (
                          <ReadOnlyJobCard
                            key={job.id}
                            job={job}
                            index={jobIndex}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                );
              } else {
                // Render individual job card
                return (
                  <motion.div
                    key={item.job.id}
                    layout={!reduceMotion}
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reduceMotion ? 0 : 0.15 }}
                  >
                    <ReadOnlyJobCard
                      job={item.job}
                      index={index}
                    />
                  </motion.div>
                );
              }
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Result count - Compact */}
      {(() => {
        const stackedCount = displayItems.filter(i => i.type === 'group').length;
        return (
          <div className="text-center font-mono text-[11px] text-ember/40 pt-1">
            {filteredJobs.length} job{filteredJobs.length !== 1 ? 's' : ''}
            {stackedCount > 0 && <span> · {stackedCount} stacked</span>}
          </div>
        );
      })()}
    </div>
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

export const CrewOversightJobList = memo(CrewOversightJobListComponent);
