import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Users, Calendar, Target, Clock, FileText } from 'lucide-react';
import { cn } from '../../lib/utils';
import { formatDateRange, calculateMilestoneProgress, calculateSpanProgress, getSpanProgressColors } from '../../lib/jobProgressUtils';
import { JobProgressBar } from './JobProgressBar';
import type { JobProgressTracker, JobStatus } from '../../types/jobs';
import { JOB_STATUS_CONFIG } from '../../types/jobs';

interface ReadOnlyJobCardProps {
  job: JobProgressTracker;
  index?: number;
}

function ReadOnlyJobCardComponent({ job }: ReadOnlyJobCardProps) {
  const statusConfig = JOB_STATUS_CONFIG[job.status as JobStatus];
  const milestoneProgress = calculateMilestoneProgress(job.milestones || []);
  const crewAssignments = job.crew_assignments || [];
  const totalSpans = job.progress_updates?.reduce((sum, u) => sum + (u.spans_completed || 0), 0) || 0;
  const totalFeet = job.progress_updates?.reduce((sum, u) => sum + (u.total_feet_completed || 0), 0) || 0;
  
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
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="relative min-w-0 border border-line-light bg-paper p-4 text-ink space-y-4 sm:p-5"
    >
      <FrameTicks />
      {/* Header - Compact */}
      <div className="flex flex-col gap-3 border-b border-line-light pb-4">
        <div className="flex-1 min-w-0">
          <h3 className="type-novel text-xl text-ink break-words sm:text-2xl">
            {job.job_name}
          </h3>
          {(job.circuit || job.job_location) && (
            <p className="flex items-center gap-1 text-xs text-ink-2 mt-0.5">
              <MapPin className="w-3 h-3 text-ink flex-shrink-0" />
              <span className="truncate">{job.circuit || job.job_location}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-instrument inline-flex items-center px-2 py-1 border border-line-light text-ink-2">
            {job.tracking_type === 'job_progress' ? 'SPAN' : 'TIME'}
          </span>
          <span
            className={cn(
              'type-instrument inline-flex items-center gap-2 px-2 py-1 border border-line-light text-ink',
              job.status === 'cancelled' && 'border-danger/50 text-danger'
            )}
          >
            <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full shrink-0', job.status === 'active' || job.status === 'completed' ? 'bg-verdant-500' : job.status === 'cancelled' ? 'bg-danger' : 'bg-ink-2')} />
            {statusConfig.label}
          </span>
        </div>
      </div>

      {/* Description if exists - Compact */}
      {job.job_description && (
        <div className="flex items-start gap-1.5 p-2 bg-paper-2 border border-line-light">
          <FileText className="w-3 h-3 text-ink flex-shrink-0 mt-0.5" />
          <p className="text-xs text-ink-2 line-clamp-2 leading-relaxed">{job.job_description}</p>
        </div>
      )}

      {/* Progress Section - Enhanced Visibility */}
      {isSpanBased && spanProgress && spanProgressColors ? (
        <div className="space-y-2.5 p-3 border border-line-light">
          {/* Progress header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div aria-hidden className="w-1.5 h-1.5 rounded-full bg-verdant-500" />
              <span className="type-instrument text-ink-2">Progress</span>
            </div>
            <span className="font-mono text-lg tabular-nums text-ink">
              {spanProgress.percentage}%
            </span>
          </div>
          
          {/* Enhanced progress bar */}
          <div className="relative">
            <div className="relative w-full h-3 sm:h-4 overflow-hidden bg-paper-2 border border-line-light">
              <motion.div
                initial={false}
                style={{ width: `${spanProgress.percentage}%` }}
                transition={{ duration: 0.15 }}
                className="absolute inset-y-0 left-0 bg-ink"
              />
            </div>
            {/* Progress label */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2 font-mono text-[11px]">
              <span className="text-ink-2 font-medium">
                {spanProgress.completed.toLocaleString()} completed
              </span>
              <span className="text-ink-2">
                of {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '?'} {spanProgress.metricLabel}
              </span>
            </div>
          </div>
          
          {/* Stats row - Enhanced */}
          <div className="grid grid-cols-2 gap-2 text-[11px] sm:text-xs">
            <div className="flex min-w-0 flex-wrap items-center gap-2 p-2 bg-paper-2 border border-line-light">
              <div className="w-7 h-7 flex items-center justify-center">
                <Target className="w-3.5 h-3.5 text-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-ink-2 text-[11px] uppercase font-mono font-medium tracking-[0.14em]">Spans</p>
                <p className="text-ink font-mono text-sm break-all tabular-nums">{totalSpans.toLocaleString()}</p>
              </div>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 p-2 bg-paper-2 border border-line-light">
              <div className="w-7 h-7 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5 text-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-ink-2 text-[11px] uppercase font-mono font-medium tracking-[0.14em]">Feet</p>
                <p className="text-ink font-mono text-sm break-all tabular-nums">{totalFeet.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2 p-3 border border-line-light">
          {/* Progress header */}
          <div className="flex items-center gap-1.5">
            <div aria-hidden className="w-1.5 h-1.5 rounded-full bg-verdant-500" />
            <span className="type-instrument text-ink-2">Timeline Progress</span>
          </div>
          
          {/* Enhanced timeline progress */}
          <div className="bg-paper-2 p-2 border border-line-light">
            <JobProgressBar
              startDate={job.start_date}
              endDate={job.end_date}
              size="md"
              showExceededBadge={true}
            />
          </div>
          
          {/* Date range */}
          <div className="flex items-center gap-2 text-[11px] sm:text-xs">
            <div className="w-6 h-6 flex items-center justify-center">
              <Clock className="w-3 h-3 text-ink" />
            </div>
            <span className="text-ink-2 font-medium">{formatDateRange(job.start_date, job.end_date)}</span>
          </div>
        </div>
      )}

      {/* Crew Members Section - Compact */}
      <div className="p-2 bg-paper-2 border border-line-light">
        <div className="flex items-center gap-1.5 mb-2">
          <Users className="w-3 h-3 text-ink" />
          <span className="text-[11px] sm:text-xs text-ink uppercase font-mono font-medium tracking-[0.14em]">
            Crew ({crewAssignments.length})
          </span>
        </div>
        
        {crewAssignments.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {crewAssignments.map((assignment) => {
              const displayName = assignment.user_full_name || assignment.user_email || 'Unknown';
              const avatarInitial = (assignment.user_full_name?.[0] || assignment.user_email?.[0] || '?').toUpperCase();
              return (
                <div
                  key={assignment.id}
                  className="flex min-w-0 max-w-full items-center gap-1.5 px-2 py-1 bg-paper-2 border border-line-light"
                >
                  <div className="w-5 h-5 rounded-full border border-line-light flex items-center justify-center text-[11px] font-bold text-ink flex-shrink-0">
                    {avatarInitial}
                  </div>
                  <span className="min-w-0 text-xs text-ink truncate max-w-[160px]">{displayName}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-ink-2 italic">No crew assigned</p>
        )}
      </div>

      {/* Milestones Row - Compact */}
      {milestoneProgress.total > 0 && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 bg-paper-2 border border-line-light">
          <Target className="w-3 h-3 text-ink" />
          <span className="text-[11px] sm:text-xs text-ink-2">
            <span className="font-semibold text-ink">{milestoneProgress.completed}</span>
            <span className="text-ink-2">/{milestoneProgress.total} milestones</span>
          </span>
        </div>
      )}
    </motion.article>
  );
}

export const ReadOnlyJobCard = memo(ReadOnlyJobCardComponent);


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
