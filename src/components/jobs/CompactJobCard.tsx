import { memo, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MapPin, AlertTriangle, Briefcase, Target, Lock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { calculateJobProgress, calculateSpanProgress, getSpanProgressColors } from '../../lib/jobProgressUtils';
import { useCanViewJobProgress } from '../../hooks/useCanViewJobProgress';
import { JobProgressBar } from './JobProgressBar';
import type { JobProgressTracker } from '../../types/jobs';

// ============================================================================
// THEME CONFIGURATION
// ============================================================================

export type CompactJobCardTheme = 'emerald' | 'blue';

interface ThemeConfig {
  // Non-exceeded timeline job styles
  border: string;
  hoverBorder: string;
  // Progress badge
  progressBg: string;
  progressBorder: string;
  progressText: string;
  // Icon color
  iconColor: string;
  // Lock/restricted badge
  lockBg: string;
  lockBorder: string;
  lockColor: string;
  // Progress bar background (for restricted state)
  restrictedBg: string;
  restrictedBorder: string;
  restrictedText: string;
}

const compactJobCardThemeConfig: Record<CompactJobCardTheme, ThemeConfig> = {
  emerald: {
    border: 'border-line-dark',
    hoverBorder: 'hover:border-ember',
    progressBg: 'bg-surface-2',
    progressBorder: 'border-line-dark',
    progressText: 'text-bone-2',
    iconColor: 'var(--bone-2)',
    lockBg: 'bg-surface-2',
    lockBorder: 'border-line-dark',
    lockColor: 'text-bone-2',
    restrictedBg: 'bg-surface-2',
    restrictedBorder: 'border-line-dark',
    restrictedText: 'text-bone-2',
  },
  blue: {
    border: 'border-line-dark',
    hoverBorder: 'hover:border-ember',
    progressBg: 'bg-surface-2',
    progressBorder: 'border-line-dark',
    progressText: 'text-bone-2',
    iconColor: 'var(--bone-2)',
    lockBg: 'bg-surface-2',
    lockBorder: 'border-line-dark',
    lockColor: 'text-bone-2',
    restrictedBg: 'bg-surface-2',
    restrictedBorder: 'border-line-dark',
    restrictedText: 'text-bone-2',
  },
};

interface CompactJobCardProps {
  job: JobProgressTracker;
  className?: string;
  /** Color theme - defaults to emerald */
  theme?: CompactJobCardTheme;
}

function CompactJobCardComponent({ 
  job, 
  className,
  theme = 'emerald',
}: CompactJobCardProps) {
  const reduceMotion = useReducedMotion();
  const { canViewProgress } = useCanViewJobProgress();
  const isSpanBased = job.tracking_type === 'job_progress';
  const themeStyles = compactJobCardThemeConfig[theme];
  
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
  
  // Timeline-based progress (only for non-span jobs)
  const progress = isSpanBased 
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const, daysExceeded: 0, daysRemaining: 0, totalDays: 0, elapsedDays: 0 }
    : calculateJobProgress(job.start_date, job.end_date);
  
  // Never show exceeded for span-based jobs
  const isExceeded = !isSpanBased && progress.status === 'exceeded';

  // Neutral frame; timeline overruns retain the danger signal.
  const cardColors = isSpanBased
    ? 'border-line-dark hover:border-ember'
    : isExceeded
      ? 'border-danger/40 hover:border-danger'
      : `${themeStyles.border} ${themeStyles.hoverBorder}`;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0 : 0.15 }}
      aria-label={`${job.job_name}, ${isSpanBased && spanProgress ? spanProgress.percentage : progress.percentage}% complete${!isSpanBased && isExceeded ? ', timeline exceeded' : ''}`}
      className={cn(
        // Base card styles - more compact on mobile
        'relative min-w-0 rounded-none border bg-surface-1 text-bone overflow-hidden transition-colors motion-reduce:transition-none cursor-pointer',
        cardColors,
        className
      )}
    >
      <FrameTicks />
      <div
        className="w-full p-4 text-left min-h-11"
      >
        {/* Compact layout: Job info and progress in single row on mobile */}
        <div className="flex items-center justify-between gap-2 sm:gap-3 mb-1.5 sm:mb-2">
          {/* Left: Job name - optimized for mobile */}
          <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2">
            <Briefcase 
              className={cn(
                'w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0',
                isExceeded && !isSpanBased && 'text-danger'
              )}
              style={{
                color: isSpanBased ? 'var(--bone-2)' : isExceeded ? undefined : themeStyles.iconColor
              }}
            />
            <h4 className="type-novel text-base sm:text-lg text-bone break-words leading-tight">
              {job.job_name}
            </h4>
          </div>

          {/* Right: Progress percentage - more compact on mobile */}
          {canViewProgress ? (
            <div 
              className={cn(
                'flex-shrink-0 text-right',
                'px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none',
                isSpanBased && spanProgressColors
                  ? 'bg-surface-2 border border-line-dark'
                  : isExceeded
                    ? 'bg-danger/10 border border-danger/40'
                    : `${themeStyles.progressBg} border ${themeStyles.progressBorder}`
              )}
            >
              <span 
                className={cn(
                  'text-xs sm:text-sm md:text-base font-bold tabular-nums',
                  isSpanBased && spanProgressColors
                    ? 'text-bone'
                    : isExceeded ? 'text-danger' : themeStyles.progressText
                )}
              >
                {isSpanBased && spanProgress ? spanProgress.percentage : progress.percentage}%
              </span>
            </div>
          ) : (
            <div className={`flex-shrink-0 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none ${themeStyles.lockBg} border ${themeStyles.lockBorder}`}>
              <Lock className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${themeStyles.lockColor}`} />
            </div>
          )}
        </div>

        {/* Location - shown inline under name on mobile */}
        {job.job_location && (
          <p className="flex items-center gap-1 text-[11px] sm:text-xs text-bone-2 mb-1.5 sm:mb-2 ml-[18px] sm:ml-5 truncate">
            <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 flex-shrink-0" />
            <span className="truncate">{job.job_location}</span>
          </p>
        )}

        {/* Progress bar - more compact */}
        <div className="ml-[18px] sm:ml-5">
          {isSpanBased && spanProgress && spanProgressColors ? (
            // Span-based progress bar - show placeholder for restricted roles
            canViewProgress ? (
              <div className="space-y-0.5 sm:space-y-1">
                <div className={cn(
                  'relative w-full h-1 sm:h-1.5 rounded-none overflow-hidden',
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
                <div className="flex items-center gap-0.5 sm:gap-1 font-mono text-[11px] text-bone-2">
                  <Target className="w-2 h-2 sm:w-2.5 sm:h-2.5" />
                  <span className="truncate">{spanProgress.completed.toLocaleString()} / {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '?'} {spanProgress.metricLabel}</span>
                </div>
              </div>
            ) : (
              <div className={`flex items-center justify-center gap-1.5 py-1 sm:py-1.5 px-2 sm:px-3 rounded-none ${themeStyles.restrictedBg} border ${themeStyles.restrictedBorder}`}>
                <Lock className={`w-2 h-2 sm:w-2.5 sm:h-2.5 ${themeStyles.lockColor}`} />
                <span className={`font-mono text-[11px] ${themeStyles.restrictedText} font-medium truncate`}>Progress visible to management</span>
              </div>
            )
          ) : (
            // Timeline-based progress bar (JobProgressBar handles its own restriction)
            <div className="[&_*]:!rounded-none [&_*]:!bg-none [&_*]:!shadow-none [&_[class*='bg-']]:!bg-surface-2 [&_[class*='text-']]:!text-bone-2 [&_[class*='border-']]:!border-line-dark [&_[class*='absolute']]:!bg-bone [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none">
            <JobProgressBar
              startDate={job.start_date}
              endDate={job.end_date}
              size="sm"
              showLabel={false}
              showExceededBadge={false}
            />
            </div>
          )}
        </div>

        {/* Timeline exceeded badge - more compact on mobile */}
        {!isSpanBased && isExceeded && (
          <motion.div
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-1.5 sm:mt-2 ml-[18px] sm:ml-5"
          >
            <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none bg-danger/10 border border-danger/40 text-danger font-mono text-[11px] md:text-xs font-semibold">
              <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span className="hidden xs:inline">Timeline</span> Exceeded
            </span>
          </motion.div>
        )}
      </div>
    </motion.div>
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

export const CompactJobCard = memo(CompactJobCardComponent);
export default CompactJobCard;
