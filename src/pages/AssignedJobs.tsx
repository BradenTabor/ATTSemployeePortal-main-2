import { memo, useCallback, useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardList,
  FileText,
  Inbox,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Ruler,
  Sparkles,
  Target,
  Wrench,
  AlertTriangle,
  X,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useUserAssignedJobs } from '../hooks/jobs';
import { TextEffect } from '../components/ui/TextEffect';
import { getDeviceCapabilities } from '../lib/mobilePerf';
import { cn } from '../lib/utils';
import {
  calculateJobProgress,
  formatDateForDisplay,
  calculateMilestoneProgress,
  calculateSpanProgress,
  formatSpanProgressLabel,
  getSpanProgressColors,
} from '../lib/jobProgressUtils';
import { JobProgressBar } from '../components/jobs/JobProgressBar';
import { JobProgressUpdateForm } from '../components/jobs/JobProgressUpdateForm';
import { StackedJobCard } from '../components/jobs/StackedJobCard';
import { QuickProgressModal } from '../components/jobs/QuickProgressModal';
import { useCanViewJobProgress } from '../hooks/useCanViewJobProgress';
import type { JobProgressTracker, JOB_STATUS_CONFIG, JobGroup } from '../types/jobs';
import { Z } from "@/lib/zIndex";

// ============================================================================
// CONSTANTS
// ============================================================================

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const JOBS_PER_PAGE = 6;

// ============================================================================
// STATUS CONFIG
// ============================================================================

const statusConfig: typeof JOB_STATUS_CONFIG = {
  active: {
    label: 'Active',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
    textColor: 'text-bone-2',
  },
  completed: {
    label: 'Completed',
    bgColor: 'bg-surface-1',
    borderColor: 'border-line-dark',
    textColor: 'text-bone-2',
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

// ============================================================================
// SKELETON LOADERS - Mobile-optimized
// ============================================================================

const JobCardSkeleton = memo(function JobCardSkeleton() {
  return (
    <div className="rounded-none border border-line-dark bg-surface-1 p-3 sm:p-4 motion-safe:animate-pulse motion-reduce:animate-none min-h-[60px]">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex-1">
          <div className="h-4 w-28 sm:w-32 bg-bone/15 rounded-none mb-1.5" />
          <div className="h-3 w-16 sm:w-20 bg-bone/15 rounded-none" />
        </div>
        <div className="h-6 sm:h-7 w-10 sm:w-12 bg-bone/15 rounded-none" />
      </div>
    </div>
  );
});


// ============================================================================
// EMPTY & ERROR STATES - Mobile-friendly
// ============================================================================

const EmptyJobsState = memo(function EmptyJobsState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-16 h-16 sm:w-20 sm:h-20 rounded-none    flex items-center justify-center mb-4 sm:mb-5 border border-line-dark"
      >
        <Inbox className="w-8 h-8 sm:w-10 sm:h-10 text-bone-2" />
      </motion.div>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="text-base sm:text-lg text-bone-2 font-semibold"
      >
        No Active Assignments
      </motion.p>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="text-sm text-bone-2 mt-1.5 sm:mt-2 max-w-[280px] sm:max-w-xs"
      >
        Jobs assigned to you will appear here. Check back later!
      </motion.p>
    </div>
  );
});

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

const ErrorState = memo(function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 sm:py-12 px-4 text-center">
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-none bg-danger/10 flex items-center justify-center mb-3 sm:mb-4 border border-danger/40">
        <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-danger" />
      </div>
      <p className="text-sm sm:text-base text-danger font-semibold max-w-[280px] sm:max-w-none">{message}</p>
      {onRetry && (
        <motion.button
          whileTap={{ opacity: 0.85 }}
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-none bg-danger/10 border border-danger/40 text-danger text-sm font-medium min-h-[48px] touch-manipulation active:bg-danger/10"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </motion.button>
      )}
    </div>
  );
});

// ============================================================================
// CIRCUIT FILTER - Ultra-compact for very small screens
// ============================================================================

interface CircuitFilterProps {
  circuits: string[];
  activeCircuit: string;
  onChange: (circuit: string) => void;
}

const CircuitFilter = memo(function CircuitFilter({
  circuits,
  activeCircuit,
  onChange,
}: CircuitFilterProps) {
  if (circuits.length <= 1) return null;

  return (
    <div className="w-full min-w-0 pb-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onChange('All')}
          aria-label="Show all circuits"
          aria-pressed={activeCircuit === 'All'}
          className={cn(
            'flex items-center gap-1 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-none border text-[11px] sm:text-sm font-medium transition-colors min-h-[44px] sm:min-h-[44px] touch-manipulation whitespace-nowrap snap-start',
            '  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]',
            activeCircuit === 'All'
              ? 'bg-ember/10 text-ember border-ember'
              : 'bg-surface-2 text-bone-2 border-line-dark active:bg-surface-2'
          )}
        >
          <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden />
          All
        </button>
        {circuits.map((circuit) => (
          <button
            key={circuit}
            type="button"
            onClick={() => onChange(circuit)}
            aria-label={`Filter by circuit ${circuit}`}
            aria-pressed={activeCircuit === circuit}
            className={cn(
              'flex items-center gap-1 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-none border text-[11px] sm:text-sm font-medium transition-colors min-h-[44px] sm:min-h-[44px] touch-manipulation whitespace-nowrap snap-start',
              '  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]',
              activeCircuit === circuit
                ? 'bg-ember/10 text-ember border-ember'
                : 'bg-surface-2 text-bone-2 border-line-dark active:bg-surface-2'
            )}
          >
            <MapPin className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 flex-shrink-0" aria-hidden />
            <span className="max-w-[80px] sm:max-w-none truncate">{circuit}</span>
          </button>
        ))}
      </div>
    </div>
  );
});

// ============================================================================
// PAGINATION - Mobile-first with large touch targets
// ============================================================================

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPrevious: () => void;
  onNext: () => void;
}

const Pagination = memo(function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPrevious,
  onNext,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex items-center justify-between pt-3 sm:pt-4 mt-2 sm:mt-3 border-t border-line-dark">
      <span className="text-[11px] sm:text-xs text-bone-2">
        {startItem}–{endItem} of {totalItems}
      </span>
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={currentPage === 1}
          aria-label="Previous page"
          className={cn(
            'p-2 sm:p-2.5 rounded-none border transition-all min-h-[44px] min-w-[44px] flex items-center justify-center touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D] disabled:focus-visible:ring-0',
            '',
            currentPage === 1
              ? 'border-dashed border-line-dark text-bone-2 cursor-not-allowed'
              : 'border-line-dark text-bone-2 active:bg-surface-2 active:border-line-dark'
          )}
        >
          <ChevronLeft className="w-5 h-5" aria-hidden />
        </button>
        <span className="text-xs sm:text-sm text-bone-2 px-1.5 sm:px-2 tabular-nums font-medium min-w-[44px] sm:min-w-[48px] text-center" aria-live="polite">
          {currentPage}/{totalPages}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={currentPage === totalPages}
          aria-label="Next page"
          className={cn(
            'p-2 sm:p-2.5 rounded-none border transition-all min-h-[44px] min-w-[44px] flex items-center justify-center touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D] disabled:focus-visible:ring-0',
            '',
            currentPage === totalPages
              ? 'border-dashed border-line-dark text-bone-2 cursor-not-allowed'
              : 'border-line-dark text-bone-2 active:bg-surface-2 active:border-line-dark'
          )}
        >
          <ChevronRight className="w-5 h-5" aria-hidden />
        </button>
      </div>
    </div>
  );
});

// ============================================================================
// JOB LIST ITEM - Ultra-compact for very small screens
// ============================================================================

interface JobListItemProps {
  job: JobProgressTracker;
  isSelected: boolean;
  onSelect: (jobId: string) => void;
}

const JobListItem = memo(function JobListItem({
  job,
  isSelected,
  onSelect,
}: JobListItemProps) {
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
    return getSpanProgressColors(spanProgress.percentage);
  }, [spanProgress]);

  const progress = isSpanBased
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const }
    : calculateJobProgress(job.start_date, job.end_date);

  const isExceeded = !isSpanBased && progress.status === 'exceeded';

  return (
    <button
      type="button"
      onClick={() => onSelect(job.id)}
      aria-label={`View job ${job.job_name}${job.circuit ? `, circuit ${job.circuit}` : ''}${isSelected ? ', selected' : ''}`}
      aria-pressed={isSelected}
      className={cn(
        'w-full text-left rounded-none border p-2.5 sm:p-3 transition-all min-h-[52px] touch-manipulation overflow-hidden',
        '   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]',
        isSelected
          ? 'border-ember bg-ember/10 text-ember'
          : isSpanBased
            ? 'border-line-dark bg-surface-1 hover:border-ember'
            : isExceeded
              ? 'border-danger/40 bg-surface-1 hover:border-danger'
              : 'border-line-dark bg-surface-1 hover:border-ember'
      )}
    >
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Briefcase
              className={cn(
                'w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0',
                isSelected ? 'text-ember' : isExceeded && !isSpanBased ? 'text-danger' : ''
              )}
              style={{
                color: isSelected || isExceeded ? undefined : 'var(--bone-2)'
              }}
            />
            <h4 className="font-semibold text-[12px] sm:text-sm text-inherit truncate leading-snug flex-1 min-w-0">
              {job.job_name}
            </h4>
          </div>
          {(job.job_location || (canViewProgress && isSpanBased && spanProgress)) && (
            <div className="flex items-center gap-1 mt-0.5 ml-4 sm:ml-5 text-[10px] sm:text-[11px] text-bone-2">
              {job.job_location && <span className="truncate">{job.job_location}</span>}
              {canViewProgress && isSpanBased && spanProgress && (
                <span className="text-bone-2 flex-shrink-0">
                  • {spanProgress.completed}/{spanProgress.total > 0 ? spanProgress.total : '?'}
                </span>
              )}
            </div>
          )}
        </div>

        {canViewProgress ? (
          <div
            className={cn(
              'flex-shrink-0 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none text-[10px] sm:text-xs font-bold tabular-nums',
              isSpanBased && spanProgressColors
                ? 'border border-line-dark bg-surface-2 text-bone'
                : isExceeded
                  ? 'bg-danger/10 border border-danger/40 text-danger'
                  : 'bg-surface-2 border border-line-dark text-bone-2'
            )}
          >
            {isSpanBased && spanProgress ? spanProgress.percentage : progress.percentage}%
          </div>
        ) : (
          <div className="flex-shrink-0 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none bg-surface-2 border border-line-dark">
            <Lock className="w-3 h-3 text-bone-2" />
          </div>
        )}
      </div>
    </button>
  );
});

// ============================================================================
// JOB DETAIL PANEL - Mobile-first full-screen design
// ============================================================================

interface JobDetailPanelProps {
  job: JobProgressTracker;
  onJobUpdate: () => void;
  onClose: () => void;
}

const JobDetailPanel = memo(function JobDetailPanel({
  job,
  onJobUpdate,
  onClose,
}: JobDetailPanelProps) {
  const { canViewProgress } = useCanViewJobProgress();
  const isSpanBased = job.tracking_type === 'job_progress';
  const [showProgressForm, setShowProgressForm] = useState(false);
  const [showAllMilestones, setShowAllMilestones] = useState(false);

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
    ? { percentage: spanProgress?.percentage ?? 0, status: 'in_progress' as const }
    : calculateJobProgress(job.start_date, job.end_date);
  const milestoneProgress = calculateMilestoneProgress(job.milestones || []);

  const isExceeded = !isSpanBased && progress.status === 'exceeded';
  const status = statusConfig[job.status];

  const displayedMilestones = showAllMilestones 
    ? job.milestones 
    : job.milestones?.slice(0, 3);

  // Use portal to render at document body level - CENTERED modal
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 bg-void/80"
      style={{ zIndex: Z.modal, 
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15, ease: [0.25, 0.8, 0.25, 1] }}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'w-full max-w-md sm:max-w-lg overflow-hidden flex flex-col',
          'relative rounded-none border bg-void',
          isSpanBased ? 'border-line-dark' : isExceeded ? 'border-danger/40' : 'border-line-dark'
        )}
        style={{
          maxHeight: 'calc(100dvh - 48px)',
          background: 'var(--void)',
        }}
      >
        <FrameTicks />
        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <div className="p-3.5 sm:p-5">
            {/* Close Button - positioned at top right */}
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={onClose}
                className="p-2 sm:p-2.5 rounded-none bg-surface-2 border border-line-dark active:bg-surface-2 active:border-line-dark transition-colors min-h-[44px] min-w-[44px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center touch-manipulation focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]"
                aria-label="Close job detail"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5 text-bone-2" aria-hidden />
              </button>
            </div>
          
          {/* Header */}
          <div className="mb-4">
            <div className="flex items-center flex-wrap gap-2 mb-3">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-xs font-semibold border',
                  status.bgColor, status.borderColor, status.textColor
                )}
              >
                {(job.status === 'active' || job.status === 'completed') && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-verdant-500" />}
                <Briefcase className="w-3 h-3" />
                {status.label}
              </span>
              {isSpanBased && (
                <span className="inline-flex items-center px-2 py-1 rounded-none text-[10px] font-semibold border border-blueprint/30 bg-blueprint/10 text-blueprint">
                  SPAN TRACKING
                </span>
              )}
              {!isSpanBased && isExceeded && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-none bg-danger/10 border border-danger/40 text-danger text-xs font-semibold">
                  <AlertTriangle className="w-3 h-3" />
                  Exceeded
                </span>
              )}
            </div>
            <h2 className="type-novel text-2xl text-bone leading-tight mb-1">
              {job.job_name}
            </h2>
            {job.job_location && (
              <p className="flex items-center gap-2 text-sm text-bone-2">
                <MapPin className="w-3.5 h-3.5 text-bone-2" />
                {job.job_location}
              </p>
            )}
          </div>

        {/* Span-based Progress */}
        {isSpanBased && spanProgress && spanProgressColors && (
          <div className={cn('rounded-none border p-4 mb-4', canViewProgress ? 'border-line-dark bg-surface-1' : 'border-line-dark bg-surface-1')}>
            {canViewProgress ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Ruler className="w-4 h-4 text-blueprint" />
                    <span className="text-sm font-medium text-bone-2">
                      {formatSpanProgressLabel(spanProgress)}
                    </span>
                  </div>
                  <span className={cn('text-lg font-bold', 'text-bone')}>
                    {spanProgress.percentage}%
                  </span>
                </div>
                <div className={cn('relative w-full h-3 rounded-none overflow-hidden', 'bg-surface-2')}>
                  <motion.div
                    initial={false} style={{ width: `${spanProgress.percentage}%` }}
                    transition={{ duration: 0.15 }}
                    className={cn('absolute inset-y-0 left-0 rounded-none ', 'bg-bone')}
                  />
                </div>
                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div className="text-center p-2 rounded-none bg-surface-2">
                    <p className="text-[11px] text-bone-2 mb-0.5">Done</p>
                    <p className="text-base font-bold text-bone-2">{spanProgress.completed.toLocaleString()}</p>
                  </div>
                  <div className="text-center p-2 rounded-none bg-surface-2">
                    <p className="text-[11px] text-bone-2 mb-0.5">Goal</p>
                    <p className="text-base font-bold text-bone-2">{spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '—'}</p>
                  </div>
                  <div className="text-center p-2 rounded-none bg-surface-2">
                    <p className="text-[11px] text-bone-2 mb-0.5">Left</p>
                    <p className="text-base font-bold text-bone-2">{spanProgress.total > 0 ? spanProgress.remaining.toLocaleString() : '—'}</p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center gap-2 py-3">
                <Lock className="w-4 h-4 text-bone-2" />
                <span className="text-sm text-bone-2 font-medium">
                  Progress visible to management only
                </span>
              </div>
            )}
            
            {/* Add Update Button */}
            <motion.button
              whileTap={{ opacity: 0.85 }}
              onClick={() => setShowProgressForm(true)}
              className="w-full mt-4 inline-flex items-center justify-center gap-2 cta-ember cta-shape-leaf border px-4 py-3 text-sm font-semibold min-h-[48px] touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            >
              <Plus className="w-4 h-4" />
              Add Progress Update
            </motion.button>
          </div>
        )}

        {/* Timeline-based Progress */}
        {!isSpanBased && (
          <div className={cn('rounded-none border p-4 mb-4', canViewProgress ? (isExceeded ? 'border-danger/40 bg-danger/10' : 'border-line-dark bg-surface-2') : 'border-line-dark bg-surface-1')}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-bone-2">Timeline</span>
              {canViewProgress ? (
                <span className={cn('text-lg font-bold', isExceeded ? 'text-danger' : 'text-bone-2')}>
                  {progress.percentage}%
                </span>
              ) : (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-none bg-surface-2 border border-line-dark">
                  <Lock className="w-3 h-3 text-bone-2" />
                </div>
              )}
            </div>
            <div className="[&_*]:!rounded-none [&_*]:!bg-none [&_[class*='bg-emerald']]:!bg-bone [&_[class*='bg-green']]:!bg-bone [&_[class*='text-emerald']]:!text-bone-2"><JobProgressBar startDate={job.start_date} endDate={job.end_date} size="md" showLabel={false} showExceededBadge={false} /></div>
            <div className="flex items-center justify-between mt-3 text-xs text-bone-2">
              <span>{formatDateForDisplay(job.start_date)}</span>
              <span>{formatDateForDisplay(job.end_date)}</span>
            </div>
          </div>
        )}

        {/* Info Sections */}
        <div className="space-y-3">
          {job.job_description && (
            <div className="relative rounded-none border border-line-light bg-paper p-4">
              <FrameTicks /><div className="flex items-center gap-2 type-instrument text-ink-2 mb-2">
                <FileText className="w-3.5 h-3.5" />
                Description
              </div>
              <p className="text-sm text-ink-2 leading-relaxed">
                {job.job_description}
              </p>
            </div>
          )}

          {job.job_specs && (
            <div className="relative rounded-none border border-line-light bg-paper p-4">
              <FrameTicks /><div className="flex items-center gap-2 type-instrument text-ink-2 mb-2">
                <Wrench className="w-3.5 h-3.5" />
                Specifications
              </div>
              <p className="text-sm text-ink-2 leading-relaxed whitespace-pre-wrap">
                {job.job_specs}
              </p>
            </div>
          )}

          {job.milestones && job.milestones.length > 0 && (
            <div className="relative rounded-none border border-line-light bg-paper p-4">
              <div className="flex items-center justify-between mb-3">
                <FrameTicks /><div className="flex items-center gap-2 type-instrument text-ink-2">
                  <Target className="w-3.5 h-3.5" />
                  Milestones
                </div>
                <span className="text-xs font-semibold text-ink-2">
                  {milestoneProgress.completed}/{milestoneProgress.total}
                </span>
              </div>
              <div className="space-y-2">
                {displayedMilestones?.map((milestone) => (
                  <div
                    key={milestone.id}
                    className={cn(
                      'flex items-center gap-3 py-2 px-3 rounded-none text-sm',
                      milestone.is_completed ? 'bg-paper' : 'bg-paper'
                    )}
                  >
                    {milestone.is_completed ? (
                      <span className="inline-flex items-center gap-2"><span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" /><CheckCircle2 className="w-4 h-4 text-ink-2 flex-shrink-0" /></span>
                    ) : (
                      <Circle className="w-4 h-4 text-ink-2 flex-shrink-0" />
                    )}
                    <span className={cn(milestone.is_completed ? 'text-ink-2 line-through' : 'text-ink-2')}>
                      {milestone.title}
                    </span>
                  </div>
                ))}
              </div>
              {job.milestones.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllMilestones(!showAllMilestones)}
                  aria-label={showAllMilestones ? "Show less milestones" : `Show ${job.milestones.length - 3} more milestones`}
                  aria-expanded={showAllMilestones}
                  className="mt-3 text-xs text-ink-2 active:text-ink-2 min-h-[44px] px-3 -mx-3 touch-manipulation focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D] rounded-none"
                >
                  {showAllMilestones ? 'Show less' : `Show ${job.milestones.length - 3} more`}
                </button>
              )}
            </div>
          )}

          {job.notes && (
            <div className="relative rounded-none border border-line-light bg-paper p-4">
              <FrameTicks /><div className="flex items-center gap-2 type-instrument text-ink-2 mb-2">
                <ClipboardList className="w-3.5 h-3.5" />
                Notes
              </div>
              <p className="text-sm text-ink-2 leading-relaxed">
                {job.notes}
              </p>
            </div>
          )}
        </div>
          </div>
        </div>

        {showProgressForm && (
          <div className="border-t border-line-dark bg-paper p-5 text-ink [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_input]:!bg-paper [&_input]:!text-ink [&_textarea]:!bg-paper [&_textarea]:!text-ink [&_label]:!text-ink [&_p]:!text-ink-2 [&_button]:min-h-11 [&_button]:!border-line-light [&_button]:!bg-paper [&_button]:!text-ink [&_button[type=submit]]:!bg-ember [&_button[type=submit]]:!text-void [&_[class*='border-emerald']]:!border-line-light [&_[class*='text-emerald']]:!text-ink [&_[class*='bg-emerald']]:!bg-transparent [&_select]:!text-ink">
          <JobProgressUpdateForm
            job={job}
            onSubmit={() => {
              setShowProgressForm(false);
              onJobUpdate();
            }}
            onCancel={() => setShowProgressForm(false)}
          />
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body
  );
});

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

function AssignedJobs() {
  // Preserve scroll position when navigating away and back
  useEffect(() => {
    const scrollKey = 'assigned-jobs-scroll-position';
    
    // Restore scroll position on mount
    const savedScroll = sessionStorage.getItem(scrollKey);
    if (savedScroll) {
      const scrollY = parseInt(savedScroll, 10);
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        window.scrollTo(0, scrollY);
      });
      // Clear after restore
      sessionStorage.removeItem(scrollKey);
    }

    // Save scroll position before navigation
    const handleBeforeUnload = () => {
      sessionStorage.setItem(scrollKey, String(window.scrollY));
    };

    // Save scroll position periodically (debounced)
    let scrollTimeout: ReturnType<typeof setTimeout>;
    const handleScroll = () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        sessionStorage.setItem(scrollKey, String(window.scrollY));
      }, 100);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      clearTimeout(scrollTimeout);
    };
  }, []);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedJobId = searchParams.get('job');
  const [activeCircuit, setActiveCircuit] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [showQuickProgress, setShowQuickProgress] = useState(false);

  const {
    assignedJobs,
    loading,
    error,
    refetch,
  } = useUserAssignedJobs(user?.id);

  // Extract unique circuits
  const circuits = useMemo(() => {
    const circuitSet = new Set<string>();
    assignedJobs.forEach(job => {
      const circuit = job.circuit || job.job_location;
      if (circuit) circuitSet.add(circuit);
    });
    return Array.from(circuitSet).sort();
  }, [assignedJobs]);

  // Filter jobs by circuit
  const filteredJobs = useMemo(() => {
    if (activeCircuit === 'All') return assignedJobs;
    return assignedJobs.filter(job => (job.circuit || job.job_location) === activeCircuit);
  }, [assignedJobs, activeCircuit]);

  // Group jobs by job_group_id for stacked display
  // Returns: { groups: JobGroup[], displayItems }
  const { displayItems } = useMemo(() => {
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
    
    const groups: JobGroup[] = Array.from(groupMap.entries()).map(([groupId, jobs]) => ({
      groupId,
      jobs,
    }));
    
    // Create a unified display list with proper ordering
    // Each item is either a group or an individual job
    type DisplayItem = 
      | { type: 'group'; group: JobGroup }
      | { type: 'job'; job: JobProgressTracker };
    
    const items: DisplayItem[] = [];
    
    // Add groups first (sorted by first job's created_at)
    groups.sort((a, b) => {
      const aDate = new Date(a.jobs[0]?.created_at || 0).getTime();
      const bDate = new Date(b.jobs[0]?.created_at || 0).getTime();
      return bDate - aDate;
    });
    groups.forEach(group => items.push({ type: 'group', group }));
    
    // Add ungrouped jobs
    ungrouped.forEach(job => items.push({ type: 'job', job }));
    
    return { jobGroups: groups, displayItems: items };
  }, [filteredJobs]);

  // For pagination, count groups as 1 item each
  const totalDisplayItems = displayItems.length;
  const totalPages = Math.max(1, Math.ceil(totalDisplayItems / JOBS_PER_PAGE));
  const paginatedDisplayItems = useMemo(() => {
    const start = (currentPage - 1) * JOBS_PER_PAGE;
    return displayItems.slice(start, start + JOBS_PER_PAGE);
  }, [displayItems, currentPage]);

  // Find selected job
  const selectedJob = useMemo(() => {
    if (!selectedJobId) return null;
    return assignedJobs.find(job => job.id === selectedJobId) || null;
  }, [assignedJobs, selectedJobId]);

  // Note: Removed auto-select since job details now show as overlay
  // Users tap a job to open the detail modal

  const handleSelectJob = useCallback((jobId: string) => {
    setSearchParams({ job: jobId });
  }, [setSearchParams]);

  const handleCloseJobDetail = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const handleCircuitChange = useCallback((circuit: string) => {
    setActiveCircuit(circuit);
    setCurrentPage(1); // Reset to first page when filter changes
    const jobsInCircuit = circuit === 'All' 
      ? assignedJobs 
      : assignedJobs.filter(j => (j.circuit || j.job_location) === circuit);
    if (jobsInCircuit.length > 0 && !jobsInCircuit.find(j => j.id === selectedJobId)) {
      setSearchParams({ job: jobsInCircuit[0].id }, { replace: true });
    }
  }, [assignedJobs, selectedJobId, setSearchParams]);

  // Hero config
  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  return (
    <DashboardLayout title="My Jobs" pageHeading>
      <div className="w-full max-w-[1320px] mx-auto px-5 sm:px-8 pb-4 pt-4 sm:pt-6">
        <header className="relative mb-6 border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
          <FrameTicks />
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="type-instrument text-bone-2">My Jobs</span>
            {assignedJobs.length > 0 && (
              <span className="type-instrument inline-flex items-center gap-2 border border-line-dark px-2.5 py-1.5 text-bone-2">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                {assignedJobs.length} Active
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <h1 className="type-novel text-[clamp(2rem,5vw,4rem)]">
                {enableAnimations ? (
                  <TextEffect as="span" preset="blurSlide" per="char" delay={0.15}>Your</TextEffect>
                ) : 'Your'}{' '}
                <span className="type-editorial-alt">Jobs</span>
              </h1>
              <p className="mt-3 text-sm text-bone-2">View details and submit progress</p>
            </div>
            <motion.button
              whileTap={{ opacity: 0.85 }}
              onClick={() => setShowQuickProgress(true)}
              className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center gap-2 border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            >
              <Plus className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Add Progress</span>
              <span className="sm:hidden">Add</span>
            </motion.button>
          </div>
        </header>

        <div className="space-y-4">
          {error && <ErrorState message={error} onRetry={refetch} />}

          {loading && !error && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <JobCardSkeleton key={`skeleton-${i}`} />
              ))}
            </div>
          )}

          {!loading && !error && assignedJobs.length === 0 && <EmptyJobsState />}

          {!loading && !error && assignedJobs.length > 0 && (
            <div className="space-y-2.5 sm:space-y-4">
              {/* Circuit Filter */}
              {circuits.length > 1 && (
                <CircuitFilter
                  circuits={circuits}
                  activeCircuit={activeCircuit}
                  onChange={handleCircuitChange}
                />
              )}

              {/* Assignment ledger */}
              <div className="relative rounded-none border border-line-dark bg-surface-1 p-3 sm:p-5">
                <div className="flex items-center justify-between mb-2 sm:mb-3">
                  <div className="flex items-center gap-1 sm:gap-2">
                    <Briefcase className="w-3 h-3 sm:w-4 sm:h-4 text-bone-2" />
                    <span className="type-instrument text-bone-2">
                      Select Job
                    </span>
                  </div>
                  <span className="text-[9px] sm:text-xs text-bone-2">
                    {filteredJobs.length} job{filteredJobs.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {displayItems.length > 0 ? (
                  <>
                    <div className="space-y-2 sm:space-y-2.5 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_[class*='border-emerald']]:!border-line-dark [&_[class*='text-emerald']]:!text-bone-2 [&_[class*='bg-emerald']]:!bg-surface-2 [&_*]:motion-reduce:!transform-none" >
                      {paginatedDisplayItems.map((item) => {
                        if (item.type === 'group') {
                          // Render stacked job card for grouped jobs
                          return (
                            <StackedJobCard
                              key={`group-${item.group.groupId}`}
                              jobs={item.group.jobs}
                              onSelectJob={handleSelectJob}
                              selectedJobId={selectedJobId}
                            />
                          );
                        } else {
                          // Render regular job item for ungrouped jobs
                          return (
                            <JobListItem
                              key={item.job.id}
                              job={item.job}
                              isSelected={item.job.id === selectedJobId}
                              onSelect={handleSelectJob}
                            />
                          );
                        }
                      })}
                    </div>
                    <Pagination
                      currentPage={currentPage}
                      totalPages={totalPages}
                      totalItems={totalDisplayItems}
                      pageSize={JOBS_PER_PAGE}
                      onPrevious={() => setCurrentPage(p => Math.max(1, p - 1))}
                      onNext={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    />
                  </>
                ) : (
                  <div className="py-10 sm:py-8 text-center">
                    <p className="text-sm text-bone-2">No jobs in this circuit</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Job Detail Overlay Modal */}
        <AnimatePresence mode="wait">
          {selectedJob && (
            <JobDetailPanel
              key={selectedJob.id}
              job={selectedJob}
              onJobUpdate={refetch}
              onClose={handleCloseJobDetail}
            />
          )}
        </AnimatePresence>

        {/* Quick Progress Modal */}
        <QuickProgressModal
          jobs={assignedJobs}
          isOpen={showQuickProgress}
          onClose={() => setShowQuickProgress(false)}
          onJobUpdate={refetch}
        />
      </div>
    </DashboardLayout>
  );
}

export default memo(AssignedJobs);
