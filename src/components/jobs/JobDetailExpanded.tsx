import { memo, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Briefcase,
  MapPin,
  Calendar,
  FileText,
  ClipboardList,
  Target,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Clock,
  Wrench,
  Ruler,
  Plus,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  calculateJobProgress,
  formatDateForDisplay,
  formatProgressLabel,
  calculateMilestoneProgress,
  calculateSpanProgress,
  formatSpanProgressLabel,
  getSpanProgressColors,
} from '../../lib/jobProgressUtils';
import { JobProgressBar } from './JobProgressBar';
import { JobProgressUpdateForm } from './JobProgressUpdateForm';
import type { JobProgressTracker, JOB_STATUS_CONFIG } from '../../types/jobs';

interface JobDetailExpandedProps {
  job: JobProgressTracker;
  onJobUpdate?: () => void;
}

const statusConfig: typeof JOB_STATUS_CONFIG = {
  active: {
    label: 'Active',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
    textColor: 'text-bone-2',
  },
  completed: {
    label: 'Completed',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
    textColor: 'text-bone',
  },
  paused: {
    label: 'Paused',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
    textColor: 'text-bone-2',
  },
  cancelled: {
    label: 'Cancelled',
    bgColor: 'bg-danger/10',
    borderColor: 'border-danger/40',
    textColor: 'text-danger',
  },
};

function JobDetailExpandedComponent({ job, onJobUpdate }: JobDetailExpandedProps) {
  const reduceMotion = useReducedMotion();
  const isSpanBased = job.tracking_type === 'job_progress';
  const [showProgressForm, setShowProgressForm] = useState(false);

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
  
  const progress = isSpanBased
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const, daysExceeded: 0, daysRemaining: 0, totalDays: 0, elapsedDays: 0 }
    : calculateJobProgress(job.start_date, job.end_date);
  const milestoneProgress = calculateMilestoneProgress(job.milestones || []);
  
  // Never show exceeded for span-based jobs
  const isExceeded = !isSpanBased && progress.status === 'exceeded';
  const status = statusConfig[job.status];

  return (
    <div
      className="relative mx-auto w-full min-w-0 max-w-[1320px] bg-paper px-5 py-5 text-ink sm:px-8 sm:py-8"
    >
      <FrameTicks />
      {/* Header */}
      <div className="-mx-5 -mt-5 mb-6 border-b border-line-dark bg-surface-1 px-5 py-5 text-bone sm:-mx-8 sm:-mt-8 sm:px-8 sm:py-8">
        {/* Status badge */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1 rounded-none font-mono text-[11px] border',
              status.bgColor,
              status.borderColor,
              status.textColor
            )}
          >
            <Briefcase aria-hidden="true" className="w-3 h-3" />
            <span aria-hidden="true" className={cn('h-1.5 w-1.5 rounded-full', job.status === 'active' || job.status === 'completed' ? 'bg-verdant-500' : job.status === 'cancelled' ? 'bg-danger' : 'bg-bone-2')} />
            {status.label}
          </span>

          {!isSpanBased && isExceeded && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none bg-danger/10 border border-danger/40 text-danger text-xs font-semibold">
              <AlertTriangle className="w-3 h-3" />
              Timeline Exceeded
            </span>
          )}
        </div>

        {/* Job name */}
        <h2 className="type-novel text-2xl sm:text-3xl font-bold text-bone mb-2 break-words">
          {job.job_name}
        </h2>

        {/* Location */}
        {job.job_location && (
          <p className="flex min-w-0 items-start gap-2 break-words [overflow-wrap:anywhere] text-bone-2">
            <MapPin className="w-4 h-4 text-bone-2" />
            {job.job_location}
          </p>
        )}
      </div>

      {/* Progress section - Span-based */}
      {isSpanBased && spanProgress && spanProgressColors && (
        <div
          className={cn(
            'rounded-none border p-4 mb-6',
            'border-line-light',
            'bg-paper-2'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Ruler className="w-4 h-4 text-ink-2" />
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Span Progress</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-none font-mono text-[11px] border border-line-light bg-paper-2 text-ink-2">
                {job.span_progress_metric === 'feet' ? 'FEET' : 'SPANS'}
              </span>
            </div>
            <motion.button
              onClick={() => setShowProgressForm(true)}
              className="cta-ember cta-shape-leaf min-h-11 shrink-0 inline-flex items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"

            >
              <Plus className="w-4 h-4" />
              Add Update
            </motion.button>
          </div>
          
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <span className="text-ink-2 text-sm">
              {formatSpanProgressLabel(spanProgress)}
            </span>
            <span className={cn('font-mono text-lg font-bold tabular-nums', 'text-ink')}>
              {spanProgress.percentage}%
            </span>
          </div>
          
          <div className={cn(
            'relative w-full h-4 rounded-none overflow-hidden',
            'bg-paper-2'
          )}>
            <motion.div
              initial={false}
              animate={{ width: `${spanProgress.percentage}%` }}
              transition={{ duration: reduceMotion ? 0 : 0.15 }}
              className={cn(
                'absolute inset-y-0 left-0 rounded-none ',
                'bg-ink'
              )}
            />
          </div>
          
          {/* Span stats */}
          <div className="grid grid-cols-1 gap-3 mt-4 sm:grid-cols-3">
            <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
              <p className="font-mono text-[11px] uppercase text-ink-2 mb-1">Completed</p>
              <p className="break-all font-mono text-lg font-bold tabular-nums text-ink-2">
                {spanProgress.completed.toLocaleString()}
              </p>
            </div>
            <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
              <p className="font-mono text-[11px] uppercase text-ink-2 mb-1">Estimated</p>
              <p className="break-all font-mono text-lg font-bold tabular-nums text-ink">
                {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '—'}
              </p>
            </div>
            <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
              <p className="font-mono text-[11px] uppercase text-ink-2 mb-1">Remaining</p>
              <p className="break-all font-mono text-lg font-bold tabular-nums text-ink">
                {spanProgress.total > 0 ? spanProgress.remaining.toLocaleString() : '—'}
              </p>
            </div>
          </div>
          
          {spanProgress.total === 0 && (
            <div className="rounded-none border border-line-light bg-paper-2 p-3 mt-3">
              <p className="text-xs text-ink-2">
                No estimated total set. Contact admin to set an estimate for accurate progress tracking.
              </p>
            </div>
          )}
        </div>
      )}
      
      {/* Progress section - Timeline-based */}
      {!isSpanBased && (
        <>
          <div
            className={cn(
              'rounded-none border p-4 mb-6',
              isExceeded
                ? 'border-danger/40 bg-danger/10'
                : 'border-line-light bg-paper-2'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Progress</span>
              <span
                className={cn(
                  'font-mono text-lg font-bold tabular-nums',
                  isExceeded ? 'text-danger' : 'text-ink-2'
                )}
              >
                {progress.percentage}%
              </span>
            </div>
            <div className="[&_*]:!rounded-none [&_*]:!bg-none [&_*]:!shadow-none [&_[class*='bg-']]:!bg-paper-3 [&_[class*='text-']]:!text-ink-2 [&_[class*='border-']]:!border-line-light [&_[class*='absolute']]:!bg-ink [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none">
            <JobProgressBar
              startDate={job.start_date}
              endDate={job.end_date}
              size="lg"
              showLabel={false}
              showExceededBadge={false}
            />
            </div>
            <p
              className={cn(
                'text-xs mt-2',
                isExceeded ? 'text-danger' : 'text-ink-2'
              )}
            >
              {formatProgressLabel(progress)}
            </p>
          </div>

          {/* Timeline */}
          <div className="grid grid-cols-1 gap-4 mb-6 sm:grid-cols-2">
            <div className="rounded-none border border-line-light bg-paper-2 p-4">
              <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mb-1">
                <Calendar className="w-3.5 h-3.5" />
                Start Date
              </div>
              <p className="text-ink font-semibold">
                {formatDateForDisplay(job.start_date)}
              </p>
            </div>
            <div className="rounded-none border border-line-light bg-paper-2 p-4">
              <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mb-1">
                <Clock className="w-3.5 h-3.5" />
                End Date
              </div>
              <p className="text-ink font-semibold">
                {formatDateForDisplay(job.end_date)}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Description */}
      {job.job_description && (
        <div className="mb-6">
          <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mb-2">
            <FileText className="w-3.5 h-3.5" />
            Description
          </div>
          <p className="text-ink text-sm leading-relaxed break-words bg-paper-2 rounded-none p-4 border border-line-light">
            {job.job_description}
          </p>
        </div>
      )}

      {/* Specs */}
      {job.job_specs && (
        <div className="mb-6">
          <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mb-2">
            <Wrench className="w-3.5 h-3.5" />
            Job Specifications
          </div>
          <p className="text-ink text-sm leading-relaxed break-words bg-paper-2 rounded-none p-4 border border-line-light whitespace-pre-wrap">
            {job.job_specs}
          </p>
        </div>
      )}

      {/* Milestones */}
      {job.milestones && job.milestones.length > 0 && (
        <div className="mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em]">
              <Target className="w-3.5 h-3.5" />
              Milestones
            </div>
            <span className="text-xs font-semibold text-ink-2">
              {milestoneProgress.completed} / {milestoneProgress.total} complete
            </span>
          </div>

          <div className="space-y-2">
            {job.milestones.map((milestone) => (
              <motion.div
                key={milestone.id}
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : 0.15 }}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-none border',
                  milestone.is_completed
                    ? 'bg-paper-2 border-line-light'
                    : 'bg-paper-2 border-line-light'
                )}
              >
                {milestone.is_completed ? (
                  <CheckCircle2 className="w-5 h-5 text-ink-2 flex-shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-5 h-5 text-ink-2 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      'break-words font-medium text-sm',
                      milestone.is_completed
                        ? 'text-ink-2 line-through'
                        : 'text-ink'
                    )}
                  >
                    {milestone.title}
                  </p>
                  {milestone.description && (
                    <p className="break-words text-xs text-ink-2 mt-0.5">
                      {milestone.description}
                    </p>
                  )}
                  {milestone.target_date && (
                    <p className="text-xs text-ink-2 mt-1">
                      Target: {formatDateForDisplay(milestone.target_date)}
                    </p>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Notes */}
      {job.notes && (
        <div>
          <div className="flex items-center gap-2 text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mb-2">
            <ClipboardList className="w-3.5 h-3.5" />
            Notes
          </div>
          <p className="text-ink-2 text-sm leading-relaxed break-words bg-paper-2 rounded-none p-4 border border-line-light whitespace-pre-wrap">
            {job.notes}
          </p>
        </div>
      )}

      {/* Progress Update Form */}
      {showProgressForm && (
        <JobProgressUpdateForm
          job={job}
          onSubmit={() => {
            setShowProgressForm(false);
            onJobUpdate?.(); // Refresh the job data
          }}
          onCancel={() => setShowProgressForm(false)}
        />
      )}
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

export const JobDetailExpanded = memo(JobDetailExpandedComponent);
export default JobDetailExpanded;

