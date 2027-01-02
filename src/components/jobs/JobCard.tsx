import { memo, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MapPin, Users, Calendar, Target, ChevronRight } from 'lucide-react';
import { formatDateRange, calculateMilestoneProgress, calculateSpanProgress, getSpanProgressColors } from '../../lib/jobProgressUtils';
import { JobProgressBar } from './JobProgressBar';
import type { JobProgressTracker, JobStatus } from '../../types/jobs';
import { JOB_STATUS_CONFIG } from '../../types/jobs';

interface JobCardProps {
  job: JobProgressTracker;
  onClick: () => void;
  index?: number;
}

function JobCardComponent({ job, onClick, index = 0 }: JobCardProps) {
  const reduceMotion = useReducedMotion();
  const statusConfig = JOB_STATUS_CONFIG[job.status as JobStatus];
  const milestoneProgress = calculateMilestoneProgress(job.milestones || []);
  const crewAssignments = job.crew_assignments || [];
  const totalSpans = job.progress_updates?.reduce((sum, u) => sum + (u.spans_completed || 0), 0) || 0;
  const totalFeet =
    job.progress_updates?.reduce((sum, u) => sum + (u.total_feet_completed || 0), 0) || 0;

  // Calculate span-based progress
  const isSpanBased = job.tracking_type === 'job_progress';
  const spanProgress = useMemo(() => {
    if (!isSpanBased) return null;
    return calculateSpanProgress(
      totalSpans,
      totalFeet,
      job.estimated_total_spans,
      job.estimated_total_feet,
      job.span_progress_metric || 'spans'
    );
  }, [isSpanBased, totalSpans, totalFeet, job.estimated_total_spans, job.estimated_total_feet, job.span_progress_metric]);

  const spanProgressColors = useMemo(() => {
    if (!spanProgress) return null;
    return getSpanProgressColors(spanProgress.percentage);
  }, [spanProgress]);

  return (
    <motion.article
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.15 }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick();
        }
      }}
      style={{ animationDelay: `${Math.min(index, 5) * 0.06}s` }}
      className="anim-lift group relative h-full min-w-0 cursor-pointer space-y-4 border border-line-light bg-paper p-5 text-ink hover:!border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transform-none"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
      </span>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="type-novel break-words text-xl font-semibold text-ink transition-colors">
            {job.job_name}
          </h3>
          {(job.circuit || job.job_location) && (
            <p className="flex items-center gap-1.5 text-sm text-ink-2 mt-1">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-ink" />
              <span className="truncate">{job.circuit || job.job_location}</span>
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          {job.tracking_type === 'job_progress' && (
            <span className="inline-flex items-center border border-line-light px-2 py-1 font-mono text-[11px] text-ink-2">
              SPAN-BASED
            </span>
          )}
          <span
            className="inline-flex items-center gap-2 border border-line-light px-2 py-1 font-mono text-[11px] text-ink"
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${job.status === 'active' || job.status === 'completed' ? 'bg-verdant-500' : job.status === 'cancelled' ? 'bg-danger' : 'bg-ink-2'}`} />
            {statusConfig.label}
          </span>
        </div>
      </div>

      {/* Progress */}
      {isSpanBased && spanProgress && spanProgressColors ? (
        <div className="space-y-2">
          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="type-numeric text-sm text-ink">
                {spanProgress.percentage}%
              </span>
              <span className="min-w-0 break-words text-ink-2">
                {spanProgress.completed.toLocaleString()} / {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '?'} {spanProgress.metricLabel}
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden border border-line-light bg-paper-3">
              <motion.div
                initial={false}
                animate={{ width: `${spanProgress.percentage}%` }}
                transition={{ duration: reduceMotion ? 0 : 0.15 }}
                className="absolute inset-y-0 left-0 bg-ink motion-reduce:!transition-none"
              />
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Target aria-hidden="true" className="w-3.5 h-3.5 text-ink-2" />
              <div>
                <p className="text-ink-2">Spans</p>
                <p className="type-numeric break-all text-ink">{totalSpans.toLocaleString()}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 shrink-0 text-ink" />
              <div>
                <p className="text-ink-2">Feet</p>
                <p className="type-numeric break-all text-ink">{totalFeet.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3 [&_*]:!rounded-none [&_*]:!bg-none [&_*]:!shadow-none [&_[class*='bg-']]:!bg-paper-3 [&_[class*='text-']]:!text-ink-2 [&_[class*='border-']]:!border-line-light [&_[class*='absolute']]:!bg-ink [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none">
          <JobProgressBar
            startDate={job.start_date}
            endDate={job.end_date}
            size="md"
            showExceededBadge={false}
          />
          <div className="flex items-center gap-2 text-xs text-ink-2">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-ink" />
            <span>{formatDateRange(job.start_date, job.end_date)}</span>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-3">
        {/* Crew avatars */}
        <div className="flex items-center gap-2">
          {crewAssignments.length > 0 ? (
            <div className="flex items-center">
              <div className="flex -space-x-2">
                {crewAssignments.slice(0, 4).map((assignment, i) => {
                  const displayName = assignment.user_full_name || assignment.user_email;
                  const avatarInitial = (assignment.user_full_name?.[0] || assignment.user_email?.[0] || '?').toUpperCase();
                  return (
                    <div
                      key={assignment.id}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-line-light bg-ink text-[10px] font-bold text-paper"
                      style={{ zIndex: 4 - i }}
                      title={displayName}
                    >
                      {avatarInitial}
                    </div>
                  );
                })}
              </div>
              {crewAssignments.length > 4 && (
                <span className="ml-2 text-xs text-ink-2">
                  +{crewAssignments.length - 4}
                </span>
              )}
            </div>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-ink-2">
              <Users className="w-3.5 h-3.5" />
              No crew assigned
            </span>
          )}
        </div>

        {/* Milestones summary */}
        {milestoneProgress.total > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-ink-2">
            <Target className="w-3.5 h-3.5 shrink-0 text-ink" />
            <span>
              {milestoneProgress.completed}/{milestoneProgress.total} milestones
            </span>
          </div>
        )}

        {/* Arrow indicator */}
        <ChevronRight className="w-4 h-4 text-ink-2 group-hover:text-ink motion-safe:group-hover:translate-x-1 transition-colors" />
      </div>
    </motion.article>
  );
}

export const JobCard = memo(JobCardComponent);

