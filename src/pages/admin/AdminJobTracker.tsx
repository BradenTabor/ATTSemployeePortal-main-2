import { useState, useMemo, useCallback, memo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase,
  Shield,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useJobs, useCrewMembers } from '../../hooks/jobs';
import { calculateJobProgress } from '../../lib/jobProgressUtils';
import { JobList, JobCreationForm, JobTrackerErrorBoundary } from '../../components/jobs';
import type { JobFormData, JobStatus } from '../../types/jobs';
import { toast } from '../../lib/toast';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { Z } from "@/lib/zIndex";
import { useModalOverlay } from "../../hooks/useModalOverlay";

function AdminJobTracker() {
  const { role, user } = useAuth();
  const isAdmin = role === 'admin';
  const userId = user?.id || '';

  const {
    jobs,
    loading: jobsLoading,
    createJob,
    updateJob,
    deleteJob,
    updateJobStatus,
    toggleMilestone,
    stackJobs,
    unstackJobs,
  } = useJobs();

  const { crewMembers, loading: crewLoading } = useCrewMembers();

  const [showCreateForm, setShowCreateForm] = useState(false);

  // Calculate job statistics
  const jobStats = useMemo(() => {
    const stats = {
      active: 0,
      completed: 0,
      paused: 0,
      exceeded: 0,
      totalMilestones: 0,
      completedMilestones: 0,
      totalCrew: new Set<string>(),
    };

    jobs.forEach(job => {
      if (job.status === 'active') stats.active++;
      if (job.status === 'completed') stats.completed++;
      if (job.status === 'paused') stats.paused++;

      // Check if active timeline-based job has exceeded timeline
      // Span-based jobs don't have timeline exceeded status
      if (job.status === 'active' && job.tracking_type !== 'job_progress') {
        const progress = calculateJobProgress(job.start_date, job.end_date);
        if (progress.status === 'exceeded') stats.exceeded++;
      }

      // Count milestones
      job.milestones?.forEach(m => {
        stats.totalMilestones++;
        if (m.is_completed) stats.completedMilestones++;
      });

      // Count unique crew members
      job.crew_assignments?.forEach(a => stats.totalCrew.add(a.user_id));
    });

    return stats;
  }, [jobs]);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  const handleCreateJob = useCallback(async (data: JobFormData) => {
    const result = await createJob(data, userId);
    if (result.success) {
      setShowCreateForm(false);
      toast.success(`Job "${data.job_name}" created successfully`);
    } else {
      toast.error(result.error || 'Failed to create job');
    }
    return result;
  }, [createJob, userId]);

  const handleUpdateJob = useCallback(async (jobId: string, data: JobFormData) => {
    const result = await updateJob(jobId, data, userId);
    if (result.success) {
      toast.success('Job updated successfully');
    } else {
      toast.error(result.error || 'Failed to update job');
    }
    return result;
  }, [updateJob, userId]);

  const handleDeleteJob = useCallback(async (jobId: string) => {
    const result = await deleteJob(jobId);
    if (result.success) {
      toast.success('Job deleted successfully');
    } else {
      toast.error(result.error || 'Failed to delete job');
    }
    return result;
  }, [deleteJob]);

  const handleStatusChange = useCallback(async (jobId: string, status: JobStatus) => {
    const result = await updateJobStatus(jobId, status);
    if (result.success) {
      toast.success(`Job status updated to ${status}`);
    } else {
      toast.error(result.error || 'Failed to update status');
    }
    return result;
  }, [updateJobStatus]);

  const handleToggleMilestone = useCallback(async (milestoneId: string, isCompleted: boolean) => {
    const result = await toggleMilestone(milestoneId, isCompleted, userId);
    if (result.success) {
      toast.success(isCompleted ? 'Milestone completed' : 'Milestone uncompleted');
    } else {
      toast.error(result.error || 'Failed to update milestone');
    }
    return result;
  }, [toggleMilestone, userId]);

  // Access denied for non-admins
  if (!isAdmin) {
    return (
      <DashboardLayout title="Job Tracker" pageHeading>
        <div className="relative border border-line-dark bg-surface-1 p-6 text-bone">
          <FrameTicks />
          <Shield className="mb-4 h-8 w-8 text-danger" />
          <h2 className="type-novel text-2xl">Access Denied</h2>
          <p className="mt-2 text-sm text-bone-2">You do not have permission to view this page.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Job Progress Tracker" pageHeading>
      <div className={`mx-auto w-full min-w-0 max-w-[1320px] space-y-5 px-4 pb-4 pt-4 sm:px-6 sm:pt-6 ${enableAnimations ? 'anim-stagger' : ''}`}>
        <header className="relative border border-line-dark bg-surface-1 p-5 text-bone sm:p-7">
          <FrameTicks />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
            <span>Admin • Job Management</span>
            <span className="flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" aria-hidden />{jobs.length} total jobs</span>
          </div>
          <h1 className="type-novel text-[clamp(1.9rem,5vw,3.5rem)] leading-[1.05] tracking-tight">
            Job Progress <span className="type-editorial-alt italic">Tracker</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
            Create, assign, and monitor job timelines with real-time progress tracking
          </p>
        </header>

        <JobTrackerErrorBoundary>
          <div className="space-y-4">
            <AnimatePresence>
              {jobStats.exceeded > 0 && (
                <motion.div key="exceeded" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                  className="border border-danger/40 bg-surface-1 p-4 text-bone" role="alert">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-danger" />
                    <div>
                      <p className="text-sm font-semibold">
                        {jobStats.exceeded} job{jobStats.exceeded !== 1 ? 's have' : ' has'} exceeded their timeline
                      </p>
                      <p className="mt-1 text-xs text-bone-2">Review and update status or extend deadlines as needed.</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-dark pb-4">
              <div className="min-w-0">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">All Jobs</h3>
                <p className="mt-1 text-xs text-bone-2">Manage and monitor job progress</p>
              </div>
              <button onClick={() => setShowCreateForm(true)}
                className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
                <Plus className="h-4 w-4" />Create Job
              </button>
            </div>

            <JobList
              jobs={jobs}
              crewMembers={crewMembers}
              crewLoading={crewLoading}
              loading={jobsLoading}
              onUpdate={handleUpdateJob}
              onDelete={handleDeleteJob}
              onStatusChange={handleStatusChange}
              onToggleMilestone={handleToggleMilestone}
              onStackJobs={stackJobs}
              onUnstackJobs={unstackJobs}
              userId={userId}
            />
          </div>
        </JobTrackerErrorBoundary>

        {createPortal(
          <AnimatePresence>
            {showCreateForm && (
              <CreateJobDialog key="create-job" onClose={() => setShowCreateForm(false)}>
                <JobCreationForm
                  crewMembers={crewMembers}
                  crewLoading={crewLoading}
                  onSubmit={handleCreateJob}
                  onCancel={() => setShowCreateForm(false)}
                />
              </CreateJobDialog>
            )}
          </AnimatePresence>, document.body
        )}
      </div>
    </DashboardLayout>
  );
}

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

function CreateJobDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: Z.modal });
  return (
    <motion.div style={{ zIndex }} initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-3 sm:p-4" onClick={onClose}>
      <motion.div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="job-form-title" initial={false}
        className="relative max-h-[90dvh] w-full min-w-0 max-w-2xl overflow-y-auto border border-line-light bg-paper p-4 text-ink sm:p-6"
        onClick={(e) => e.stopPropagation()}>
        <FrameTicks />
        {children}
      </motion.div>
    </motion.div>
  );
}

export default memo(AdminJobTracker);
