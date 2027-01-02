import { memo, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useModalOverlay } from '../../hooks/useModalOverlay';
import {
  X,
  MapPin,
  Calendar,
  FileText,
  ClipboardList,
  StickyNote,
  Users,
  Target,
  CheckCircle2,
  Circle,
  Edit3,
  Trash2,
  Play,
  Pause,
  Check,
  XCircle,
  Loader2,
  Undo2,
  Ruler,
  Lock,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  formatDateForDisplay,
  formatDateRange,
  calculateMilestoneProgress,
  calculateSpanProgress,
  formatSpanProgressLabel,
  getSpanProgressColors,
} from '../../lib/jobProgressUtils';
import { JobProgressBar } from './JobProgressBar';
import { JobCreationForm } from './JobCreationForm';
import { useCanViewJobProgress } from '../../hooks/useCanViewJobProgress';
import type { JobProgressTracker, JobStatus, JobFormData, CrewMember } from '../../types/jobs';
import { JOB_STATUS_CONFIG } from '../../types/jobs';

interface JobDetailModalProps {
  job: JobProgressTracker;
  crewMembers: CrewMember[];
  crewLoading?: boolean;
  onClose: () => void;
  onUpdate: (jobId: string, data: JobFormData, userId: string) => Promise<{ success: boolean; error?: string }>;
  onDelete: (jobId: string) => Promise<{ success: boolean; error?: string }>;
  onStatusChange: (jobId: string, status: JobStatus) => Promise<{ success: boolean; error?: string }>;
  onToggleMilestone: (milestoneId: string, isCompleted: boolean, userId: string) => Promise<{ success: boolean; error?: string }>;
  userId: string;
}

function JobDetailModalComponent({
  job,
  crewMembers,
  crewLoading,
  onClose,
  onUpdate,
  onDelete,
  onStatusChange,
  onToggleMilestone,
  userId,
}: JobDetailModalProps) {
  const reduceMotion = useReducedMotion();
  const { canViewProgress } = useCanViewJobProgress();
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [togglingMilestone, setTogglingMilestone] = useState<string | null>(null);

  // Optimistic state for milestones
  const [optimisticMilestones, setOptimisticMilestones] = useState<Record<string, boolean>>({});

  // Milestone confirmation dialog state
  const [milestoneToToggle, setMilestoneToToggle] = useState<{
    id: string;
    title: string;
    isCompleted: boolean;
  } | null>(null);

  const statusConfig = JOB_STATUS_CONFIG[job.status as JobStatus];

  // Merge optimistic state with actual milestones
  const milestonesWithOptimistic = (job.milestones || []).map(m => ({
    ...m,
    is_completed: optimisticMilestones[m.id] !== undefined ? optimisticMilestones[m.id] : m.is_completed,
  }));

  const milestoneProgress = calculateMilestoneProgress(milestonesWithOptimistic);
  const crewAssignments = job.crew_assignments || [];

  // Calculate span-based progress for job_progress tracking type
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

  const handleUpdate = useCallback(async (data: JobFormData) => {
    const result = await onUpdate(job.id, data, userId);
    if (result.success) {
      setIsEditing(false);
    }
    return result;
  }, [job.id, onUpdate, userId]);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    const result = await onDelete(job.id);
    if (result.success) {
      onClose();
    }
    setIsDeleting(false);
  }, [job.id, onDelete, onClose]);

  const handleStatusChange = useCallback(async (newStatus: JobStatus) => {
    setStatusUpdating(true);
    await onStatusChange(job.id, newStatus);
    setStatusUpdating(false);
  }, [job.id, onStatusChange]);

  // Open confirmation dialog when clicking a milestone
  const openMilestoneConfirm = useCallback((id: string, title: string, isCompleted: boolean) => {
    setMilestoneToToggle({ id, title, isCompleted });
  }, []);

  // Handle confirmed milestone toggle
  const handleConfirmedToggle = useCallback(async () => {
    if (!milestoneToToggle) return;

    const { id: milestoneId, isCompleted } = milestoneToToggle;
    const newState = !isCompleted;

    // Close the dialog
    setMilestoneToToggle(null);

    // Optimistically update the UI immediately
    setOptimisticMilestones(prev => ({ ...prev, [milestoneId]: newState }));
    setTogglingMilestone(milestoneId);

    const result = await onToggleMilestone(milestoneId, newState, userId);

    // If failed, revert the optimistic update
    if (!result.success) {
      setOptimisticMilestones(prev => {
        const next = { ...prev };
        delete next[milestoneId];
        return next;
      });
    } else {
      // Clear optimistic state after successful server update (data will refresh)
      setOptimisticMilestones(prev => {
        const next = { ...prev };
        delete next[milestoneId];
        return next;
      });
    }

    setTogglingMilestone(null);
  }, [milestoneToToggle, onToggleMilestone, userId]);

  // Cancel milestone toggle
  const cancelMilestoneToggle = useCallback(() => {
    setMilestoneToToggle(null);
  }, []);

  const statusActions = [
    { status: 'active' as JobStatus, icon: Play, label: 'Active', show: job.status !== 'active' },
    { status: 'paused' as JobStatus, icon: Pause, label: 'Pause', show: job.status === 'active' },
    { status: 'completed' as JobStatus, icon: Check, label: 'Complete', show: job.status !== 'completed' },
    { status: 'cancelled' as JobStatus, icon: XCircle, label: 'Cancel', show: job.status !== 'cancelled' },
  ].filter(a => a.show);

  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 100 });

  const { modalRef: confirmationRef } = useModalOverlay({ isOpen: !!milestoneToToggle, onClose: cancelMilestoneToggle, zIndex: 101 });

  const content = (
    <>
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-5 sm:p-8"
      style={{ zIndex }}
      onClick={onClose}
      aria-hidden
    >
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="job-detail-modal-title"
        initial={false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90dvh] w-full min-w-0 max-w-3xl overflow-y-auto border border-line-light bg-paper text-ink [&_button]:min-h-11 [&_button]:min-w-11 [&_button]:focus-visible:outline [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-ember [&_button:disabled]:border-dashed [&_button:disabled]:bg-transparent [&_button:disabled]:text-ink-2 [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transform-none"
      >
        <FrameTicks />
        {isEditing ? (
          <div className="p-4 sm:p-6">
            <JobCreationForm
              crewMembers={crewMembers}
              crewLoading={crewLoading}
              onSubmit={handleUpdate}
              onCancel={() => setIsEditing(false)}
              initialData={job}
              isEditing
            />
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line-dark bg-surface-1 p-4 text-bone sm:p-6">
              <div className="flex-1 min-w-0">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 border border-line-dark px-2 py-1 font-mono text-[11px] text-bone">
                    <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', job.status === 'active' || job.status === 'completed' ? 'bg-verdant-500' : job.status === 'cancelled' ? 'bg-danger' : 'bg-bone-2')} />
                    {statusConfig.label}
                  </span>
                  <span className="text-xs text-bone-2">
                    Created {formatDateForDisplay(job.created_at)}
                  </span>
                </div>
                <h2 id="job-detail-modal-title" className="type-novel break-words text-2xl font-semibold sm:text-3xl">{job.job_name}</h2>
                {job.job_location && (
                  <p className="flex items-center gap-2 text-sm text-bone-2 mt-1 [overflow-wrap:anywhere]">
                    <MapPin className="w-4 h-4 text-bone" />
                    {job.job_location}
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none flex items-center justify-center border border-line-dark p-2 rounded-none text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors"
                aria-label="Close job details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Progress */}
            <div className="border-b border-line-light bg-paper p-4 sm:p-6">
              {isSpanBased && spanProgress && spanProgressColors ? (
                // Span-based progress display
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center border border-line-light px-3 py-2 font-mono text-[11px] text-ink-2">
                      <Ruler className="w-3 h-3 mr-1.5" />
                      SPAN-BASED TRACKING
                    </span>
                  </div>

                  {canViewProgress ? (
                    <>
                      {/* Progress bar */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="type-numeric text-lg text-ink">
                            {spanProgress.percentage}%
                          </span>
                          <span className="text-ink-2">
                            {formatSpanProgressLabel(spanProgress)}
                          </span>
                        </div>
                        <div className="relative h-4 w-full overflow-hidden border border-line-light bg-paper-3">
                          <motion.div
                            initial={false}
                            animate={{ width: `${spanProgress.percentage}%` }}
                            transition={{ duration: reduceMotion ? 0 : 0.15 }}
                            className="absolute inset-y-0 left-0 bg-ink"
                          />
                        </div>
                      </div>

                      {/* Stats grid */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
                          <p className="text-xs text-ink-2 mb-1">Completed</p>
                          <p className="type-numeric break-all text-xl text-ink">
                            {spanProgress.completed.toLocaleString()}
                          </p>
                          <p className="font-mono text-[11px] text-ink-2">{spanProgress.metricLabel}</p>
                        </div>
                        <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
                          <p className="text-xs text-ink-2 mb-1">Estimated</p>
                          <p className="type-numeric break-all text-xl text-ink">
                            {spanProgress.total > 0 ? spanProgress.total.toLocaleString() : '—'}
                          </p>
                          <p className="font-mono text-[11px] text-ink-2">{spanProgress.metricLabel}</p>
                        </div>
                        <div className="rounded-none border border-line-light bg-paper-2 p-3 text-center">
                          <p className="text-xs text-ink-2 mb-1">Remaining</p>
                          <p className="type-numeric break-all text-xl text-ink">
                            {spanProgress.total > 0 ? spanProgress.remaining.toLocaleString() : '—'}
                          </p>
                          <p className="font-mono text-[11px] text-ink-2">{spanProgress.metricLabel}</p>
                        </div>
                      </div>

                      {/* No estimate warning */}
                      {spanProgress.total === 0 && (
                        <div className="rounded-none border border-line-light bg-paper-2 p-3">
                          <p className="text-xs text-ink-2">
                            No estimated total set. Edit this job to add an estimated total for accurate progress tracking.
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center justify-center gap-2 border border-line-light bg-paper-2 p-4">
                      <Lock className="w-4 h-4 text-ink-2" />
                      <span className="text-sm text-ink-2 font-medium">
                        Progress visible to management only
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                // Timeline-based progress display (JobProgressBar handles its own restriction)
                <div className="space-y-3 [&_*]:!rounded-none [&_*]:!bg-none [&_*]:!shadow-none [&_[class*='bg-']]:!bg-paper-3 [&_[class*='text-']]:!text-ink-2 [&_[class*='border-']]:!border-line-light [&_[class*='absolute']]:!bg-ink [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none">
                  <JobProgressBar
                    startDate={job.start_date}
                    endDate={job.end_date}
                    size="lg"
                  />
                  <div className="flex items-center gap-2 mt-3 text-sm text-ink-2">
                    <Calendar className="w-4 h-4 text-ink" />
                    <span>{formatDateRange(job.start_date, job.end_date)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Content */}
            <div className="space-y-4 p-4 sm:p-6">
              {/* Description & Specs */}
              {(job.job_description || job.job_specs) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {job.job_description && (
                    <div className="rounded-none border border-line-light bg-paper p-4">
                      <h4 className="flex items-center gap-2 text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                        <FileText className="w-4 h-4" />
                        Description
                      </h4>
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{job.job_description}</p>
                    </div>
                  )}
                  {job.job_specs && (
                    <div className="rounded-none border border-line-light bg-paper p-4">
                      <h4 className="flex items-center gap-2 text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                        <ClipboardList className="w-4 h-4" />
                        Specifications
                      </h4>
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{job.job_specs}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Crew */}
              <div className="rounded-none border border-line-light bg-paper p-4">
                <h4 className="flex items-center gap-2 text-[11px] uppercase text-ink-2 mb-3 font-mono font-medium tracking-[0.14em]">
                  <Users className="w-4 h-4" />
                  Assigned Crew ({crewAssignments.length})
                </h4>
                {crewAssignments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {crewAssignments.map((assignment) => {
                      const displayName = assignment.user_full_name || assignment.user_email;
                      const avatarInitial = (assignment.user_full_name?.[0] || assignment.user_email?.[0] || '?').toUpperCase();
                      return (
                        <div
                          key={assignment.id}
                          className="inline-flex max-w-full items-center gap-2 border border-line-light bg-paper-2 px-3 py-2"
                        >
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-paper">
                            {avatarInitial}
                          </div>
                          <div className="flex min-w-0 flex-col break-words [overflow-wrap:anywhere]">
                            <span className="text-sm text-ink font-medium">
                              {displayName}
                            </span>
                            {assignment.user_full_name && assignment.user_email && (
                              <span className="text-xs text-ink-2">
                                {assignment.user_email}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-ink-2">No crew members assigned</p>
                )}
              </div>

              {/* Milestones */}
              {milestonesWithOptimistic.length > 0 && (
                <div className="rounded-none border border-line-light bg-paper p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h4 className="flex items-center gap-2 text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                      <Target className="w-4 h-4" />
                      Milestones
                    </h4>
                    <span className="text-xs text-ink-2">
                      {milestoneProgress.completed}/{milestoneProgress.total} complete
                    </span>
                  </div>
                  <div className="space-y-2">
                    {milestonesWithOptimistic.map((milestone) => (
                      <motion.button
                        key={milestone.id}
                        onClick={() => openMilestoneConfirm(milestone.id, milestone.title, milestone.is_completed)}
                        disabled={togglingMilestone === milestone.id}
                        className={cn(
                          'w-full min-h-11 flex flex-wrap items-center gap-3 border p-3 text-left transition-colors hover:border-ember motion-reduce:transition-none',
                          milestone.is_completed
                            ? 'border-line-light bg-paper-2'
                            : 'border-line-light bg-paper hover:border-ember'
                        )}
                      >
                        {togglingMilestone === milestone.id ? (
                          <Loader2 className="w-5 h-5 text-ink motion-safe:animate-spin" />
                        ) : milestone.is_completed ? (
                          <motion.div
                            initial={false}
                            animate={{ scale: 1 }}
                            transition={{ duration: reduceMotion ? 0 : 0.15 }}
                          >
                            <CheckCircle2 className="h-5 w-5 text-ink" />
                          </motion.div>
                        ) : (
                          <Circle className="w-5 h-5 text-ink-2 group-hover:text-ink" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            'break-words text-sm font-medium transition-colors motion-reduce:transition-none',
                            milestone.is_completed ? 'text-ink-2 line-through' : 'text-ink'
                          )}>
                            {milestone.title}
                          </p>
                          {milestone.description && (
                            <p className="text-xs text-ink-2 mt-0.5 truncate">
                              {milestone.description}
                            </p>
                          )}
                        </div>
                        {milestone.target_date && (
                          <span className="text-xs text-ink-2">
                            {formatDateForDisplay(milestone.target_date)}
                          </span>
                        )}
                      </motion.button>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {job.notes && (
                <div className="rounded-none border border-line-light bg-paper p-4">
                  <h4 className="flex items-center gap-2 text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">
                    <StickyNote className="w-4 h-4" />
                    Notes
                  </h4>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{job.notes}</p>
                </div>
              )}
            </div>

            {/* Actions Footer */}
            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line-light bg-paper p-4 sm:p-6">
              {/* Status actions */}
              <div className="flex flex-wrap items-center gap-2">
                {statusActions.map((action) => (
                  <button
                    key={action.status}
                    onClick={() => handleStatusChange(action.status)}
                    disabled={statusUpdating}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-2 rounded-none text-xs font-semibold border transition-colors',
                      action.status === 'cancelled'
                        ? 'border-danger/40 text-danger hover:bg-danger/10'
                        : action.status === 'completed'
                        ? 'border-line-light text-ink hover:bg-paper-2'
                        : 'border-line-light text-ink-2 hover:bg-paper-2'
                    )}
                  >
                    {statusUpdating ? (
                      <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                    ) : (
                      <action.icon className="w-3.5 h-3.5" />
                    )}
                    {action.label}
                  </button>
                ))}
              </div>

              {/* Edit/Delete actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none border border-line-light text-ink text-xs font-semibold hover:bg-paper-2 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>

                <AnimatePresence>
                  {showDeleteConfirm ? (
                    <motion.div key="delete-confirmation"
                      initial={false}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0 }}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="text-xs text-danger">Delete?</span>
                      <button
                        onClick={handleDelete}
                        disabled={isDeleting}
                        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none px-3 py-2 rounded-none bg-danger/10 border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/10 transition-colors"
                      >
                        {isDeleting ? <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" /> : 'Yes'}
                      </button>
                      <button
                        onClick={() => setShowDeleteConfirm(false)}
                        className="px-3 py-2 rounded-none border border-line-light text-ink-2 text-xs font-semibold hover:bg-paper-2 transition-colors"
                      >
                        No
                      </button>
                    </motion.div>
                  ) : (
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </>
        )}
      </motion.div>

      {/* Milestone Confirmation Dialog */}
      <AnimatePresence>
        {milestoneToToggle && (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            key="milestone-confirmation"
            className="fixed inset-0 flex items-center justify-center bg-void/80 p-4"
            style={{ zIndex: 101 }}
            onClick={cancelMilestoneToggle}
          >
            <motion.div
              initial={false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.15 }}
              onClick={(e) => e.stopPropagation()}
              ref={confirmationRef} role="dialog" aria-modal="true" aria-labelledby="milestone-confirm-title"
              className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto border border-line-light bg-paper p-5 text-ink sm:p-6"
            >
              <FrameTicks />
              {/* Icon */}
              <div className="flex justify-center mb-4">
                <div className={cn(
                  'w-14 h-14 rounded-none flex items-center justify-center',
                  milestoneToToggle.isCompleted
                    ? 'bg-paper-2 border border-line-light'
                    : 'bg-ember/10 border border-ember'
                )}>
                  {milestoneToToggle.isCompleted ? (
                    <Undo2 className="w-7 h-7 text-ink-2" />
                  ) : (
                    <CheckCircle2 className="w-7 h-7 text-ember" />
                  )}
                </div>
              </div>

              {/* Title */}
              <h3 className="type-novel break-words text-xl text-ink text-center mb-2">
                {milestoneToToggle.isCompleted ? 'Undo' : 'Complete'} <em className="type-editorial-alt">Milestone?</em>
              </h3>

              {/* Description */}
              <p className="text-sm text-ink-2 text-center mb-2">
                {milestoneToToggle.isCompleted
                  ? 'Are you sure you want to mark this milestone as incomplete?'
                  : 'Are you sure you want to mark this milestone as complete?'}
              </p>

              {/* Milestone name */}
              <div className="rounded-none border border-line-light bg-paper-2 p-3 mb-6">
                <p className="break-words text-center text-sm font-medium text-ink">
                  "{milestoneToToggle.title}"
                </p>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-3">
                <button
                  onClick={cancelMilestoneToggle}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none flex-1 px-4 py-3 rounded-none border border-line-light text-ink-2 text-sm font-semibold hover:bg-paper-2 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmedToggle}
                  className="cta-ember cta-shape-leaf min-h-11 flex-1 border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                >
                  {milestoneToToggle.isCompleted ? 'Undo' : 'Complete'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
    </>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

export const JobDetailModal = memo(JobDetailModalComponent);

