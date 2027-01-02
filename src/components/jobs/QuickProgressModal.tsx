import { memo, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Briefcase, MapPin, Ruler, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { calculateSpanProgress, getSpanProgressColors } from '../../lib/jobProgressUtils';
import { JobProgressUpdateForm } from './JobProgressUpdateForm';
import { useCanViewJobProgress } from '../../hooks/useCanViewJobProgress';
import type { JobProgressTracker } from '../../types/jobs';
import { Z } from "@/lib/zIndex";

interface QuickProgressModalProps {
  jobs: JobProgressTracker[];
  isOpen: boolean;
  onClose: () => void;
  onJobUpdate: () => void;
}

function QuickProgressModalComponent({
  jobs,
  isOpen,
  onClose,
  onJobUpdate,
}: QuickProgressModalProps) {
  const { canViewProgress } = useCanViewJobProgress();
  const [selectedJob, setSelectedJob] = useState<JobProgressTracker | null>(null);

  // Filter to only show active span-based jobs
  const eligibleJobs = useMemo(() => {
    return jobs.filter(
      (job) => job.tracking_type === 'job_progress' && job.status === 'active'
    );
  }, [jobs]);

  const handleClose = () => {
    setSelectedJob(null);
    onClose();
  };

  const handleJobSelect = (job: JobProgressTracker) => {
    setSelectedJob(job);
  };

  const handleBack = () => {
    setSelectedJob(null);
  };

  const handleFormSubmit = () => {
    setSelectedJob(null);
    onJobUpdate();
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (selectedJob ? (
      <JobProgressUpdateForm
        key="update"
        job={selectedJob}
        onSubmit={handleFormSubmit}
        onCancel={handleBack}
      />
      ) : (
      <motion.div key="select-job" style={{ zIndex: Z.modal }}
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center bg-void/80 px-5 py-5 sm:px-8"
        onClick={handleClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Select a job for a quick progress update"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={cn(
            'relative w-full min-w-0 max-w-md border border-line-dark bg-surface-1 text-bone',
            'flex flex-col',
            'max-h-[calc(100dvh-2.5rem)]'
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <FrameTicks />
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 px-4 py-4 border-b border-line-dark">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <div aria-hidden className="w-1.5 h-1.5 rounded-full bg-verdant-500 shrink-0" />
                <span className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">
                  Quick Progress Update
                </span>
              </div>
              <h3 className="type-novel text-2xl text-bone mt-2">Select a <span className="type-editorial-alt">Job</span></h3>
            </div>
            <button
              onClick={handleClose}
              className="min-w-11 min-h-11 shrink-0 border border-line-dark text-bone-2 flex items-center justify-center hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember touch-manipulation"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Job List */}
          <div className="min-h-0 flex-1 overflow-y-auto bg-paper p-4 text-ink">
            {eligibleJobs.length === 0 ? (
              <div className="flex flex-col items-start justify-center py-8">
                <div className="w-12 h-12 border border-line-light flex items-center justify-center mb-4">
                  <Briefcase aria-hidden className="w-6 h-6 text-ink-2" />
                </div>
                <p className="type-novel text-xl mb-2">No eligible jobs</p>
                <p className="text-ink-2 text-sm">
                  You don't have any active span-based jobs assigned.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {eligibleJobs.map((job) => (
                  <JobSelectionCard
                    key={job.id}
                    job={job}
                    canViewProgress={canViewProgress}
                    onSelect={() => handleJobSelect(job)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Footer hint */}
          {eligibleJobs.length > 0 && (
            <div className="shrink-0 px-4 py-4 border-t border-line-dark">
              <p className="text-[11px] text-bone-2 font-mono">
                Tap a job to add a progress update
              </p>
            </div>
          )}
        </motion.div>
      </motion.div>
      ))}
    </AnimatePresence>,
    document.body
  );
}

// Job selection card component
interface JobSelectionCardProps {
  job: JobProgressTracker;
  canViewProgress: boolean;
  onSelect: () => void;
}

const JobSelectionCard = memo(function JobSelectionCard({
  job,
  canViewProgress,
  onSelect,
}: JobSelectionCardProps) {
  const spanProgress = useMemo(() => {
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
  }, [job.progress_updates, job.estimated_total_spans, job.estimated_total_feet, job.span_progress_metric]);

  const progressColors = useMemo(() => {
    return { ...getSpanProgressColors(spanProgress.percentage), bg: 'bg-paper-3', border: 'border-line-light', text: 'text-ink', gradient: 'bg-ink' };
  }, [spanProgress.percentage]);

  return (
    <motion.button
      whileTap={{ opacity: 0.85 }}
      onClick={onSelect}
      className={cn(
        'w-full min-w-0 min-h-11 text-left border border-line-light bg-paper p-3 text-ink touch-manipulation',
        'hover:border-ember hover:bg-ember/10 focus-visible:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Briefcase aria-hidden className="w-3.5 h-3.5 flex-shrink-0 text-ink-2" />
            <h4 className="type-novel text-lg break-words">{job.job_name}</h4>
          </div>
          {job.job_location && (
            <p className="flex items-center gap-1.5 text-xs text-ink-2 ml-5">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{job.job_location}</span>
            </p>
          )}
          {job.circuit && (
            <p className="flex items-center gap-1.5 text-xs text-ink-2 ml-5 mt-0.5">
              <Ruler className="w-3 h-3 flex-shrink-0" />
              <span className="truncate">{job.circuit}</span>
            </p>
          )}
        </div>
        
        {/* Progress indicator */}
        {canViewProgress && (
          <div
            className={cn(
              'flex-shrink-0 px-2 py-1 font-mono text-[11px] tabular-nums',
              progressColors.bg,
              'border',
              progressColors.border,
              progressColors.text
            )}
          >
            {spanProgress.percentage}%
          </div>
        )}
      </div>

      {/* Progress bar - only show if user can view progress */}
      {canViewProgress && (
        <div className="mt-2 ml-5">
          <div className={cn('relative w-full h-1.5 overflow-hidden', progressColors.bg)}>
            <motion.div
              initial={false}
              style={{ width: `${spanProgress.percentage}%` }}
              transition={{ duration: 0.15 }}
              className={cn('absolute inset-y-0 left-0', progressColors.gradient)}
            />
          </div>
          <p className="text-[11px] font-mono text-ink-2 mt-2 break-words">
            {spanProgress.completed.toLocaleString()} / {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '?'} {spanProgress.metricLabel}
          </p>
        </div>
      )}
    </motion.button>
  );
});

export const QuickProgressModal = memo(QuickProgressModalComponent);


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
