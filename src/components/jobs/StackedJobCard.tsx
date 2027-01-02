import { memo, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Layers, 
  ChevronDown, 
  Briefcase, 
  MapPin,
  Lock,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { 
  calculateJobProgress, 
  calculateSpanProgress, 
  getSpanProgressColors 
} from '../../lib/jobProgressUtils';
import { useCanViewJobProgress } from '../../hooks/useCanViewJobProgress';
import type { JobProgressTracker } from '../../types/jobs';

interface StackedJobCardProps {
  /** Array of jobs in this stack/group */
  jobs: JobProgressTracker[];
  /** Callback when a specific job is selected */
  onSelectJob: (jobId: string) => void;
  /** Currently selected job ID */
  selectedJobId?: string | null;
  /** Additional CSS classes */
  className?: string;
}

/**
 * A compact job item used within the stacked card when fanned out
 * Ultra-compact for very small screens
 */
const StackedJobItem = memo(function StackedJobItem({
  job,
  isSelected,
  onSelect,
}: {
  job: JobProgressTracker;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { canViewProgress } = useCanViewJobProgress();
  const isSpanBased = job.tracking_type === 'job_progress';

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
    return { ...getSpanProgressColors(spanProgress.percentage), bg: 'bg-surface-2', border: 'border-line-dark', text: 'text-bone' };
  }, [spanProgress]);

  const progress = isSpanBased
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const }
    : calculateJobProgress(job.start_date, job.end_date);

  const isExceeded = !isSpanBased && progress.status === 'exceeded';

  return (
    <motion.button
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onSelect}
      className={cn(
        'w-full min-w-0 text-left border p-3 min-h-[48px] touch-manipulation text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember',
        isSelected
          ? 'border-ember bg-ember/10 text-ember'
          : isSpanBased
            ? 'border-line-dark bg-surface-1 hover:border-bone-2 hover:bg-surface-2'
            : isExceeded
              ? 'border-danger/50 bg-surface-1 hover:bg-surface-2'
              : 'border-line-dark bg-surface-1 hover:border-bone-2 hover:bg-surface-2'
      )}
    >
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Briefcase
              className={cn(
                'w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0',
                isSelected ? 'text-ember' : isExceeded && !isSpanBased ? 'text-danger' : 'text-bone-2'
              )}
            />
            <h4 className={cn('font-semibold text-sm break-words leading-snug flex-1 min-w-0', isSelected ? 'text-ember' : 'text-bone')}>
              {job.job_name}
            </h4>
          </div>
          {job.job_location && (
            <p className="flex items-center gap-1 mt-0.5 ml-4 sm:ml-5 text-[11px] sm:text-[11px] text-bone-2">
              <MapPin className="w-2 h-2 sm:w-2.5 sm:h-2.5 flex-shrink-0" />
              <span className="truncate">{job.job_location}</span>
            </p>
          )}
        </div>

        {canViewProgress ? (
          <div
            className={cn(
              'flex-shrink-0 px-2 py-1 font-mono text-[11px] tabular-nums',
              isSpanBased && spanProgressColors
                ? cn(spanProgressColors.bg, 'border', spanProgressColors.border, spanProgressColors.text)
                : isExceeded
                  ? 'bg-danger/10 border border-danger/50 text-danger'
                  : 'bg-surface-2 border border-line-dark text-bone'
            )}
          >
            {isSpanBased && spanProgress ? spanProgress.percentage : progress.percentage}%
          </div>
        ) : (
          <div className="flex-shrink-0 px-1.5 sm:px-2 py-0.5 sm:py-1 bg-surface-2 border border-line-dark">
            <Lock className="w-3 h-3 text-bone-2" />
          </div>
        )}
      </div>
    </motion.button>
  );
});

/**
 * StackedJobCard - Displays multiple grouped jobs as a stacked card
 * 
 * When collapsed: Shows top job with visual indication of stacked jobs behind
 * When expanded: Fan-out animation reveals all jobs in the group
 */
function StackedJobCardComponent({
  jobs,
  onSelectJob,
  selectedJobId,
  className,
}: StackedJobCardProps) {
  const { canViewProgress } = useCanViewJobProgress();
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Primary job is the first one in the stack
  const primaryJob = jobs[0];
  const stackCount = jobs.length;
  
  // Calculate aggregate progress for the collapsed view
  const aggregateProgress = useMemo(() => {
    let totalProgress = 0;
    let spanBasedCount = 0;
    let timelineExceededCount = 0;
    
    jobs.forEach(job => {
      const isSpanBased = job.tracking_type === 'job_progress';
      if (isSpanBased) {
        spanBasedCount++;
        const progressUpdates = job.progress_updates || [];
        const totalSpans = progressUpdates.reduce((sum, u) => sum + (u.spans_completed || 0), 0);
        const totalFeet = progressUpdates.reduce((sum, u) => sum + (u.total_feet_completed || 0), 0);
        const spanProgress = calculateSpanProgress(
          totalSpans,
          totalFeet,
          job.estimated_total_spans,
          job.estimated_total_feet,
          job.span_progress_metric || 'spans'
        );
        totalProgress += spanProgress.percentage;
      } else {
        const progress = calculateJobProgress(job.start_date, job.end_date);
        totalProgress += progress.percentage;
        if (progress.status === 'exceeded') timelineExceededCount++;
      }
    });
    
    return {
      averagePercentage: Math.round(totalProgress / jobs.length),
      hasSpanBased: spanBasedCount > 0,
      hasExceeded: timelineExceededCount > 0,
      isMixedType: spanBasedCount > 0 && spanBasedCount < jobs.length,
    };
  }, [jobs]);

  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  const handleJobSelect = useCallback((jobId: string) => {
    onSelectJob(jobId);
  }, [onSelectJob]);

  // Determine if any job in the stack is selected
  const hasSelectedJob = jobs.some(job => job.id === selectedJobId);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className={cn(
        'relative min-w-0 pb-3 text-bone',
        className
      )}
    >
      {/* Stacked cards background effect (visible when collapsed) */}
      <AnimatePresence>
        {!isExpanded && stackCount > 1 && (
          <motion.div key="stack-layers" initial={false} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} aria-hidden="true">
            {/* Third card shadow (if 3+ jobs) */}
            {stackCount >= 3 && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-x-2 inset-y-0 top-3 border border-line-dark bg-surface-3"
              />
            )}
            {/* Second card shadow */}
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-1 inset-y-0 top-1.5 border border-line-dark bg-surface-2"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main card container */}
      <motion.div
        className={cn(
          'relative min-w-0 border bg-surface-1',
          hasSelectedJob
            ? 'border-ember'
            : aggregateProgress.hasExceeded
              ? 'border-danger/50'
              : 'border-line-dark active:border-line-dark'
        )}
      >
        <FrameTicks />
        {/* Header - Always visible - Ultra-compact for small screens */}
        <button
          onClick={toggleExpanded}
          aria-expanded={isExpanded}
          className={cn('w-full min-w-0 text-left p-4 min-h-[60px] touch-manipulation hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember', hasSelectedJob && 'bg-ember/10')}
        >
          {/* Row 1: Stack badge + progress + chevron */}
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Stack badge */}
              <div className="flex items-center gap-1 px-1.5 py-0.5 bg-surface-2 border border-line-dark flex-shrink-0">
                <Layers className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-bone" />
                <span className="font-mono text-[11px] text-bone">{stackCount}</span>
              </div>
              <span className="text-[11px] sm:text-[11px] text-bone-2 uppercase hidden xs:inline font-mono font-medium tracking-[0.14em]">Stacked</span>
            </div>
            
            {/* Progress + Chevron */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
              {canViewProgress ? (
                <div
                  className={cn(
                    'px-2 py-1 border font-mono text-[11px] tabular-nums whitespace-nowrap',
                    aggregateProgress.hasExceeded
                      ? 'bg-danger/10 border-danger/50 text-danger'
                      : 'bg-surface-2 border-line-dark text-bone'
                  )}
                >
                  ~{aggregateProgress.averagePercentage}%
                </div>
              ) : (
                <div className="px-1.5 py-0.5 sm:py-1 bg-surface-2 border border-line-dark">
                  <Lock className="w-3 h-3 text-bone-2" />
                </div>
              )}
              <motion.div
                className={cn('p-2 bg-surface-2 border border-line-dark flex items-center justify-center motion-reduce:transform-none', isExpanded && 'rotate-180')}
              >
                <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
              </motion.div>
            </div>
          </div>

          {/* Row 2: Job name */}
          <div className="flex items-center gap-1.5 min-w-0">
            <Briefcase 
              className="w-3.5 h-3.5 flex-shrink-0 text-bone-2"
            />
            <h4 className="type-novel text-xl text-bone break-words flex-1 min-w-0">
              {primaryJob.job_name}
            </h4>
            {stackCount > 1 && (
              <span className="text-[11px] sm:text-xs text-bone-2 flex-shrink-0">
                +{stackCount - 1}
              </span>
            )}
          </div>

          {/* Row 3: Location (if exists) */}
          {primaryJob.job_location && (
            <p className="flex items-center gap-1 text-[11px] sm:text-[11px] text-bone-2 mt-0.5 ml-4 sm:ml-5">
              <MapPin className="w-2 h-2 sm:w-2.5 sm:h-2.5 flex-shrink-0" />
              <span className="truncate">{primaryJob.job_location}</span>
            </p>
          )}

          {/* Mixed type indicator */}
          {aggregateProgress.isMixedType && (
            <div className="mt-1 ml-4 sm:ml-5">
              <span className="text-[11px] sm:text-[11px] text-bone-2 uppercase font-mono font-medium tracking-[0.14em]">
                Mixed tracking
              </span>
            </div>
          )}
        </button>

        {/* Expanded content - Individual jobs */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              key="expanded-jobs"
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="overflow-hidden"
            >
              <div className="px-3 sm:px-4 pb-3 sm:pb-4 space-y-2 border-t border-line-dark pt-2.5 sm:pt-3">
                <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                  <span className="text-[11px] sm:text-xs text-bone-2 uppercase font-medium font-mono tracking-[0.14em]">
                    Select a job
                  </span>
                </div>
                
                {jobs.map((job) => (
                  <motion.div
                    key={job.id}
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <StackedJobItem
                      job={job}
                      isSelected={job.id === selectedJobId}
                      onSelect={() => handleJobSelect(job.id)}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

export const StackedJobCard = memo(StackedJobCardComponent);
export default StackedJobCard;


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
