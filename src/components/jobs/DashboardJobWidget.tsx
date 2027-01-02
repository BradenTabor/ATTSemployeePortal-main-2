import { memo, useState, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  ChevronDown,
  MapPin,
  Calendar,
  Target,
  CheckCircle2,
  Circle,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  calculateJobProgress,
  formatDateRange,
  formatProgressLabel,
  calculateMilestoneProgress,
  calculateSpanProgress,
  formatSpanProgressLabel,
  getSpanProgressColors,
} from '../../lib/jobProgressUtils';
import { JobProgressBar } from './JobProgressBar';
import type { JobProgressTracker } from '../../types/jobs';

interface DashboardJobWidgetProps {
  jobs: JobProgressTracker[];
  loading: boolean;
  error: string | null;
}

interface JobWidgetCardProps {
  job: JobProgressTracker;
  defaultExpanded?: boolean;
}

function JobWidgetCard({ job, defaultExpanded = false }: JobWidgetCardProps) {
  const reduceMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const isSpanBased = job.tracking_type === 'job_progress';
  
  // Calculate span-based progress
  const spanProgress = useMemo(() => {
    if (!isSpanBased) return null;
    const progressUpdates = job.progress_updates || [];
    const totalSpans = progressUpdates.reduce((sum, u) => sum + (u.spans_completed || 0), 0);
    const totalFeet = progressUpdates.reduce((sum, u) => sum + (u.total_feet_completed || 0), 0);
    return calculateSpanProgress(
      totalSpans,
      totalFeet,
      job.estimated_total_spans,
      job.estimated_total_feet,
      job.span_progress_metric || 'spans'
    );
  }, [isSpanBased, job.progress_updates, job.estimated_total_spans, job.estimated_total_feet, job.span_progress_metric]);
  
  const spanProgressColors = useMemo(() => {
    if (!spanProgress) return null;
    return getSpanProgressColors(spanProgress.percentage);
  }, [spanProgress]);
  
  // Timeline progress (only for non-span jobs)
  const progress = isSpanBased
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const, daysExceeded: 0, daysRemaining: 0, totalDays: 0, elapsedDays: 0 }
    : calculateJobProgress(job.start_date, job.end_date);
  const milestoneProgress = calculateMilestoneProgress(job.milestones || []);
  
  // Never show exceeded for span-based jobs
  const isExceeded = !isSpanBased && progress.status === 'exceeded';

  // Neutral frame with a danger signal for timeline overruns.
  const cardColors = isSpanBased
    ? 'border-line-dark'
    : isExceeded
      ? 'border-danger/40'
      : 'border-line-dark';

  return (
    <motion.div
      layout={!reduceMotion}
      className={cn(
        'relative min-w-0 rounded-none border bg-surface-1 text-bone overflow-hidden transition-colors motion-reduce:transition-none',
        cardColors
      )}
    >
      <FrameTicks />
      {/* Header - Always visible with progress bar */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="min-h-11 w-full p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Briefcase 
                className={cn(
                  'w-4 h-4',
                  isExceeded && !isSpanBased && 'text-danger'
                )}
                style={{
                  color: isExceeded ? 'var(--danger)' : 'var(--bone-2)'
                }}
              />
              <h4 className="type-novel min-w-0 flex-1 text-lg text-bone break-words">{job.job_name}</h4>
              {isSpanBased && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-none font-mono text-[11px] border border-line-dark bg-surface-2 text-bone-2">
                  SPAN
                </span>
              )}
            </div>
            {job.job_location && (
              <p className="flex items-center gap-1.5 text-xs text-bone-2 mt-1">
                <MapPin className="w-3 h-3" />
                <span className="truncate">{job.job_location}</span>
              </p>
            )}
          </div>
          <ChevronDown className={cn(
            'w-4 h-4 text-bone-2 transition-transform motion-reduce:transition-none',
            isExpanded && 'rotate-180'
          )} />
        </div>

        {/* Progress bar - always visible */}
        {isSpanBased && spanProgress && spanProgressColors ? (
          // Span-based progress
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={cn('font-medium', 'text-bone')}>
                {spanProgress.percentage}%
              </span>
              <span className="text-bone-2">
                {formatSpanProgressLabel(spanProgress)}
              </span>
            </div>
            <div className={cn(
              'relative w-full h-2 rounded-none overflow-hidden',
              'bg-surface-2'
            )}>
              <motion.div
                initial={false}
                animate={{ width: `${spanProgress.percentage}%` }}
                transition={{ duration: reduceMotion ? 0 : 0.15 }}
                className={cn(
                  'absolute inset-y-0 left-0 rounded-none ',
                  'bg-bone'
                )}
              />
            </div>
          </div>
        ) : (
          // Timeline-based progress
          <div className="[&_*]:!rounded-none [&_*]:!bg-none [&_*]:!shadow-none [&_[class*='bg-']]:!bg-surface-2 [&_[class*='text-']]:!text-bone-2 [&_[class*='border-']]:!border-line-dark [&_[class*='absolute']]:!bg-bone [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none">
          <JobProgressBar
            startDate={job.start_date}
            endDate={job.end_date}
            size="sm"
            showExceededBadge={false}
          />
          </div>
        )}
      </button>

      {/* Expanded content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={false}
            animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3 border-t border-line-dark pt-3">
              {/* Timeline exceeded warning - only for timeline-based jobs */}
              {!isSpanBased && isExceeded && (
                <div className="flex items-center gap-2 p-2 rounded-none bg-danger/10 border border-danger/40">
                  <AlertTriangle className="w-4 h-4 text-danger" />
                  <span className="text-xs text-danger">
                    {formatProgressLabel(progress)}
                  </span>
                </div>
              )}

              {/* Span progress info for span-based jobs */}
              {isSpanBased && spanProgress && (
                <div className="flex items-center gap-2 p-2 rounded-none bg-surface-2 border border-line-dark">
                  <Target className="w-4 h-4 text-bone-2" />
                  <span className="text-xs text-bone-2">
                    {spanProgress.remaining > 0 
                      ? `${spanProgress.remaining.toLocaleString()} ${spanProgress.metricLabel} remaining`
                      : spanProgress.total > 0 
                        ? 'Target reached!' 
                        : 'No estimate set'}
                  </span>
                </div>
              )}

              {/* Timeline - only for timeline-based jobs */}
              {!isSpanBased && (
                <div className="flex items-center gap-2 text-xs text-bone-2">
                  <Calendar className="w-3.5 h-3.5 text-bone-2" />
                  <span>{formatDateRange(job.start_date, job.end_date)}</span>
                </div>
              )}

              {/* Description */}
              {job.job_description && (
                <p className="text-xs text-bone-2 line-clamp-2">
                  {job.job_description}
                </p>
              )}

              {/* Milestones */}
              {job.milestones && job.milestones.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-bone-2">
                      <Target className="w-3.5 h-3.5 text-bone-2" />
                      Milestones
                    </span>
                    <span className="text-bone-2">
                      {milestoneProgress.completed}/{milestoneProgress.total}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {job.milestones.slice(0, 3).map((milestone) => (
                      <div
                        key={milestone.id}
                        className="flex items-center gap-2 text-xs"
                      >
                        {milestone.is_completed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-bone-2" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-bone-2" />
                        )}
                        <span className={cn(
                          'truncate',
                          milestone.is_completed ? 'text-bone-2 line-through' : 'text-bone'
                        )}>
                          {milestone.title}
                        </span>
                      </div>
                    ))}
                    {job.milestones.length > 3 && (
                      <p className="text-xs text-bone-2 pl-5">
                        +{job.milestones.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function DashboardJobWidgetComponent({
  jobs,
  loading,
  error,
}: DashboardJobWidgetProps) {
  // Loading skeleton
  if (loading) {
    return (
      <div className="relative min-w-0 border border-line-dark bg-surface-1 p-5 text-bone space-y-4">
        <FrameTicks />
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-bone-2" />
          <div className="h-3 w-32 bg-bone/20 rounded-none motion-safe:animate-pulse" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="rounded-none border border-line-dark bg-bone/15 h-24 motion-safe:animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div role="alert" className="relative border border-danger/40 bg-surface-1 p-5 text-danger">
        <div className="flex items-center gap-2 text-danger">
          <AlertTriangle className="w-4 h-4" />
          <span className="text-sm">{error}</span>
        </div>
      </div>
    );
  }

  // Empty state - don't render if no jobs
  if (jobs.length === 0) {
    return null;
  }

  return (
    <div className="relative min-w-0 border border-line-dark bg-surface-1 p-5 text-bone space-y-4">
      <FrameTicks />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-bone-2" />
          <p className="type-novel text-lg text-bone">
            Your Assigned <em className="type-editorial-alt normal-case text-base">Jobs</em>
          </p>
        </div>
        <span className="font-mono text-[11px] text-bone-2">
          {jobs.length} active
        </span>
      </div>

      <div className="space-y-3">
        {jobs.map((job, index) => (
          <JobWidgetCard
            key={job.id}
            job={job}
            defaultExpanded={index === 0}
          />
        ))}
      </div>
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

export const DashboardJobWidget = memo(DashboardJobWidgetComponent);

