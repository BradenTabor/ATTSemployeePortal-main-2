import { memo, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Briefcase, Search, Filter, SlidersHorizontal, Layers, Link2, Unlink, CheckSquare, Square, X, ChevronDown } from 'lucide-react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { JobCard } from './JobCard';
import { JobDetailModal } from './JobDetailModal';
import { toast } from '../../lib/toast';
import { cn } from '../../lib/utils';
import type { JobProgressTracker, JobStatus, JobFormData, CrewMember, TrackingType } from '../../types/jobs';

interface JobListProps {
  jobs: JobProgressTracker[];
  crewMembers: CrewMember[];
  crewLoading?: boolean;
  loading: boolean;
  onUpdate: (jobId: string, data: JobFormData, userId: string) => Promise<{ success: boolean; error?: string }>;
  onDelete: (jobId: string) => Promise<{ success: boolean; error?: string }>;
  onStatusChange: (jobId: string, status: JobStatus) => Promise<{ success: boolean; error?: string }>;
  onToggleMilestone: (milestoneId: string, isCompleted: boolean, userId: string) => Promise<{ success: boolean; error?: string }>;
  onStackJobs?: (jobIds: string[]) => Promise<{ success: boolean; error?: string; groupId?: string }>;
  onUnstackJobs?: (jobIds: string[]) => Promise<{ success: boolean; error?: string }>;
  userId: string;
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

function JobListComponent({
  jobs,
  crewMembers,
  crewLoading,
  loading,
  onUpdate,
  onDelete,
  onStatusChange,
  onToggleMilestone,
  onStackJobs,
  onUnstackJobs,
  userId,
}: JobListProps) {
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

  // Track selected job by ID only - the actual job data comes from the jobs array
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  // Multi-select mode for stacking jobs
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedForStack, setSelectedForStack] = useState<Set<string>>(new Set());
  const [isStacking, setIsStacking] = useState(false);

  // Derive selectedJob from jobs array using selectedJobId
  // This ensures the modal always shows fresh data after updates
  const selectedJob = useMemo(() => {
    if (!selectedJobId) return null;
    return jobs.find(job => job.id === selectedJobId) || null;
  }, [jobs, selectedJobId]);

  // Close modal if the selected job was deleted
  const prevSelectedJobRef = useRef(selectedJob);
  useEffect(() => {
    // If we had a selected job but now it's gone (deleted), close the modal
    if (selectedJobId && prevSelectedJobRef.current && !selectedJob) {
      // Schedule state update asynchronously to avoid synchronous setState in effect
      queueMicrotask(() => setSelectedJobId(null));
    }
    prevSelectedJobRef.current = selectedJob;
  }, [selectedJob, selectedJobId]);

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

  // Handle search input change - include setter in deps for React Compiler
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
  }, [setSearchQuery]);

  // Handle status filter change - include setter in deps for React Compiler
  const handleStatusChange = useCallback((value: JobStatus | 'all') => {
    setStatusFilter(value);
  }, [setStatusFilter]);

  const handleTrackingChange = useCallback((value: TrackingType | 'all') => {
    setTrackingFilter(value);
  }, [setTrackingFilter]);

  // Clear search - include setter in deps for React Compiler
  const clearSearch = useCallback(() => {
    setSearchQuery('');
  }, [setSearchQuery]);

  // Clear status filter - include setter in deps for React Compiler
  const clearStatusFilter = useCallback(() => {
    setStatusFilter('all');
  }, [setStatusFilter]);

  const clearTrackingFilter = useCallback(() => {
    setTrackingFilter('all');
  }, [setTrackingFilter]);

  // Toggle selection mode
  const toggleSelectionMode = useCallback(() => {
    setSelectionMode(prev => {
      if (prev) {
        // Clear selections when exiting selection mode
        setSelectedForStack(new Set());
      }
      return !prev;
    });
  }, []);

  // Toggle job selection for stacking
  const toggleJobSelection = useCallback((jobId: string) => {
    setSelectedForStack(prev => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  }, []);

  // Clear all selections
  const clearSelections = useCallback(() => {
    setSelectedForStack(new Set());
  }, []);

  // Stack selected jobs
  const handleStackJobs = useCallback(async () => {
    if (!onStackJobs || selectedForStack.size < 2) return;

    setIsStacking(true);
    try {
      const result = await onStackJobs(Array.from(selectedForStack));
      if (result.success) {
        toast.success(`${selectedForStack.size} jobs stacked together`);
        setSelectedForStack(new Set());
        setSelectionMode(false);
      } else {
        toast.error(result.error || 'Failed to stack jobs');
      }
    } catch {
      toast.error('An error occurred while stacking jobs');
    } finally {
      setIsStacking(false);
    }
  }, [onStackJobs, selectedForStack]);

  // Unstack all jobs in a group
  const handleUnstackGroup = useCallback(async (groupId: string) => {
    if (!onUnstackJobs) return;

    const jobsInGroup = jobs.filter(j => j.job_group_id === groupId);
    if (jobsInGroup.length === 0) return;

    try {
      const result = await onUnstackJobs(jobsInGroup.map(j => j.id));
      if (result.success) {
        toast.success(`${jobsInGroup.length} jobs unstacked`);
      } else {
        toast.error(result.error || 'Failed to unstack jobs');
      }
    } catch {
      toast.error('An error occurred while unstacking jobs');
    }
  }, [onUnstackJobs, jobs]);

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

  // Group jobs by job_group_id for stacked display (when not in selection mode)
  type DisplayItem =
    | { type: 'group'; groupId: string; jobs: JobProgressTracker[] }
    | { type: 'job'; job: JobProgressTracker };

  const displayItems = useMemo<DisplayItem[]>(() => {
    // In selection mode, show all jobs individually for easy selection
    if (selectionMode) {
      return filteredJobs.map(job => ({ type: 'job' as const, job }));
    }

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
  }, [filteredJobs, selectionMode]);

  // Loading skeleton mirrors the filter bar and paper job cards.
  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1320px] min-w-0 space-y-4 px-5 sm:px-8" role="status" aria-label="Loading jobs">
        <div className="relative border border-line-dark bg-surface-1 p-4 sm:p-5">
          <FrameTicks />
          <div className="mb-4 h-11 w-28 bg-surface-3" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-11 border border-line-light bg-paper" />)}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="relative min-h-[272px] space-y-5 border border-line-light bg-paper p-5 text-ink-2">
              <FrameTicks />
              <div className="flex justify-between gap-3"><div className="h-6 w-3/5 bg-paper-3" /><div className="h-6 w-16 border border-line-light" /></div>
              <div className="h-4 w-1/2 bg-paper-3" />
              <div className="space-y-3 border-y border-line-light py-5"><div className="h-3 w-full bg-paper-3" /><div className="h-4 w-2/3 bg-paper-3" /></div>
              <div className="h-5 w-2/5 bg-paper-3" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading jobs…</span>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] min-w-0 space-y-4 px-5 sm:px-8">
      <AnimatePresence>
        {selectionMode && (
          <motion.div key="selection" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="relative border border-ember bg-surface-1 p-4 text-bone">
            <FrameTicks />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Layers className="h-5 w-5 text-ember" />
                <div>
                  <p className="text-sm font-semibold">{selectedForStack.size} job{selectedForStack.size !== 1 ? 's' : ''} selected</p>
                  <p className="mt-1 text-xs text-bone-2">Select 2+ jobs to stack them together</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedForStack.size > 0 && (
                  <button onClick={clearSelections} className={DARK_BUTTON}><X className="h-3.5 w-3.5" />Clear</button>
                )}
                <button onClick={handleStackJobs} disabled={selectedForStack.size < 2 || isStacking}
                  className={cn(DARK_BUTTON, 'disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent disabled:text-bone-3', selectedForStack.size >= 2 && 'border-ember bg-ember/10 text-ember')}>
                  <Link2 className="h-4 w-4" />{isStacking ? 'Stacking...' : 'Stack Jobs'}
                </button>
                <button onClick={toggleSelectionMode} className={DARK_BUTTON}>Done</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative border border-line-dark bg-surface-1 p-4 text-bone sm:p-5">
        <FrameTicks />
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-bone-2" />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Filters</span>
          </div>
          {onStackJobs && !selectionMode && (
            <button onClick={toggleSelectionMode} className={DARK_BUTTON}><Layers className="h-3.5 w-3.5" />Stack Jobs</button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="relative min-w-0">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <input type="text" placeholder="Search jobs..." value={searchQuery} onChange={(e) => handleSearchChange(e.target.value)}
              aria-label="Search jobs" className={FIELD} />
          </div>
          <div className="relative min-w-0">
            <Filter aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <select value={statusFilter} onChange={(e) => handleStatusChange(e.target.value as JobStatus | 'all')}
              aria-label="Filter jobs by status" className={FIELD}>
              {STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
          <div className="relative min-w-0">
            <Filter aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <select value={trackingFilter} onChange={(e) => handleTrackingChange(e.target.value as TrackingType | 'all')}
              aria-label="Filter jobs by tracking mode" className={FIELD}>
              {TRACKING_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>

        {(searchQuery || statusFilter !== 'all') && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line-dark pt-4">
            {searchQuery && (
              <span className={FILTER_CHIP}>
                <span className="min-w-0 break-all">Search: {searchQuery}</span>
                <button type="button" onClick={clearSearch} className={CHIP_CLOSE} aria-label="Clear search">✕</button>
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className={FILTER_CHIP}>
                <span>Status: {statusFilter}</span>
                <button type="button" onClick={clearStatusFilter} className={CHIP_CLOSE} aria-label="Clear status filter">✕</button>
              </span>
            )}
            {trackingFilter !== 'all' && (
              <span className={FILTER_CHIP}>
                <span>Mode: {trackingFilter === 'job_progress' ? 'Span-based' : 'Timeline'}</span>
                <button type="button" onClick={clearTrackingFilter} className={CHIP_CLOSE} aria-label="Clear tracking filter">✕</button>
              </span>
            )}
          </div>
        )}
      </div>

      {displayItems.length === 0 ? (
        <div className="relative border border-line-light bg-paper p-6 py-12 text-ink sm:py-16">
          <FrameTicks />
          <div className="mx-auto max-w-sm space-y-3">
            <Briefcase className="h-7 w-7 text-ink-2" aria-hidden />
            <h3 className="type-novel text-2xl font-semibold">No Jobs <span className="type-editorial-alt">Found</span></h3>
            <p className="text-sm text-ink-2">
              {searchQuery || statusFilter !== 'all' ? 'Adjust your filters to see more jobs.' : 'Create your first job to get started.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {displayItems.map((item, index) => {
              if (item.type === 'group') {
                const groupJobs = item.jobs;
                return (
                  <motion.div key={`group-${item.groupId}`} initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                    className="relative mb-3 min-w-0">
                    <div aria-hidden className="absolute inset-x-2 bottom-[-8px] top-2 border border-line-light bg-paper-3" />
                    <div aria-hidden className="absolute inset-x-1 bottom-[-4px] top-1 border border-line-light bg-paper-2" />
                    <div className="relative border border-line-light bg-paper p-4 text-ink">
                      <FrameTicks />
                      <div className="mb-3 flex items-center justify-between gap-3 border-b border-line-light pb-3">
                        <span className="flex items-center gap-2 font-mono text-[11px] tracking-[0.12em]"><Layers className="h-4 w-4" />{groupJobs.length} STACKED</span>
                        {onUnstackJobs && (
                          <button onClick={(e) => { e.stopPropagation(); handleUnstackGroup(item.groupId); }}
                            className="flex min-h-11 min-w-11 items-center justify-center border border-line-light text-ink-2 hover:border-danger hover:text-danger focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                            title="Unstack all jobs"><Unlink className="h-4 w-4" /></button>
                        )}
                      </div>
                      <div className="space-y-2">
                        {groupJobs.map((job, jobIndex) => (
                          <button key={job.id} onClick={() => setSelectedJobId(job.id)}
                            className={cn('min-h-11 w-full border border-line-light p-3 text-left transition-colors hover:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none', jobIndex === 0 ? 'bg-paper' : 'bg-paper-2')}>
                            <span className="flex flex-wrap items-center justify-between gap-2">
                              <span className="flex min-w-0 flex-1 items-center gap-2"><Briefcase className="h-4 w-4 shrink-0 text-ink-2" /><span className="min-w-0 break-words text-sm font-medium">{job.job_name}</span></span>
                              <span className="inline-flex items-center gap-2 border border-line-light px-2 py-1 font-mono text-[11px]">
                                <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', job.status === 'active' || job.status === 'completed' ? 'bg-verdant-500' : job.status === 'cancelled' ? 'bg-danger' : 'bg-ink-2')} />
                                {job.status}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                );
              } else {
                const job = item.job;
                return (
                  <div key={job.id} className="relative min-w-0">
                    {selectionMode && (
                      <button onClick={() => toggleJobSelection(job.id)} aria-label={`Select ${job.job_name} for stacking`} aria-pressed={selectedForStack.has(job.id)}
                        className={cn('absolute right-2 top-2 z-10 flex min-h-11 min-w-11 items-center justify-center border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember', selectedForStack.has(job.id) ? 'border-ember bg-ember/10 text-ember' : 'border-line-light bg-paper text-ink-2 hover:border-ember')}>
                        {selectedForStack.has(job.id) ? <CheckSquare className="h-5 w-5" /> : <Square className="h-5 w-5" />}
                      </button>
                    )}
                    <div className={cn(selectionMode && 'pt-12', selectionMode && selectedForStack.has(job.id) && 'outline outline-1 outline-ember bg-ember/10')}>
                      <JobCard job={job} onClick={() => selectionMode ? toggleJobSelection(job.id) : setSelectedJobId(job.id)} index={index} />
                    </div>
                  </div>
                );
              }
            })}
          </AnimatePresence>
        </div>
      )}

      <div className="border-t border-line-dark pt-4 font-mono text-[11px] leading-relaxed text-bone-2">
        Showing {filteredJobs.length} job{filteredJobs.length !== 1 ? 's' : ''} ({displayItems.filter(i => i.type === 'group').length} stacked group{displayItems.filter(i => i.type === 'group').length !== 1 ? 's' : ''})
      </div>
      <AnimatePresence>
        {selectedJob && (
          <JobDetailModal key={selectedJob.id} job={selectedJob} crewMembers={crewMembers} crewLoading={crewLoading}
            onClose={() => setSelectedJobId(null)} onUpdate={onUpdate} onDelete={onDelete}
            onStatusChange={onStatusChange} onToggleMilestone={onToggleMilestone} userId={userId} />
        )}
      </AnimatePresence>
    </div>
  );
}

const DARK_BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-xs text-bone hover:border-bone-2 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none';
const FIELD = 'min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-3 pl-10 pr-9 text-base text-ink placeholder:text-ink-2 focus:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember sm:text-sm';
const FILTER_CHIP = 'inline-flex max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 text-xs text-ember';
const CHIP_CLOSE = 'flex min-h-11 min-w-11 shrink-0 items-center justify-center hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

export const JobList = memo(JobListComponent);
