import { useMemo, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase,
  HardHat,
  AlertTriangle,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useJobs } from '../../hooks/jobs';
import { calculateJobProgress } from '../../lib/jobProgressUtils';
import { CrewOversightJobList, JobTrackerErrorBoundary } from '../../components/jobs';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function CrewOversight() {
  const { role } = useAuth();
  const isAuthorized = role === 'general_foreman' || role === 'admin';

  const {
    jobs,
    loading: jobsLoading,
  } = useJobs();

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
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;

  // Access denied for unauthorized users
  if (!isAuthorized) {
    return (
      <DashboardLayout title="Crew Oversight" pageHeading>
        <div className="w-full max-w-[1320px] mx-auto px-5 py-6 sm:px-8">
          <div role="alert" className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <div className="w-12 h-12 border border-danger/40 flex items-center justify-center mb-4">
              <HardHat className="w-6 h-6 text-danger" aria-hidden="true" />
            </div>
            <h2 className="type-novel text-2xl text-bone mb-2">Access <em className="type-editorial">denied</em></h2>
            <p className="text-sm text-bone-2">
              You do not have permission to view this page.
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Crew Oversight" pageHeading>
      <div className="w-full min-w-0 max-w-[1320px] mx-auto px-5 sm:px-8 pb-6 pt-4 sm:pt-6">
        {/* Field operations summary; the layout owns the page heading. */}
        <header className="mb-4 sm:mb-6">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0.1 : 0.25, ease: 'easeOut' }}
            className="relative border border-line-dark bg-surface-1 p-5 sm:p-6"
          >
            <FrameTicks />
            <div className="flex flex-wrap items-center gap-2 mb-5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-line-dark text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.12em]">
                <HardHat className="w-3.5 h-3.5" aria-hidden />
                General Foreman
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 border border-line-dark font-mono text-[11px] text-bone-2 tabular-nums">
                <Briefcase className="w-3 h-3" aria-hidden />
                {jobs.length} jobs
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 border border-line-dark font-mono text-[11px] text-bone-2 tabular-nums">
                <Users className="w-3 h-3" aria-hidden />
                {jobStats.totalCrew.size} crew
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div>
                <h2 className="type-novel text-bone text-[clamp(1.75rem,4vw,2.75rem)] leading-tight">
                  Field <em className="type-editorial">overview</em>
                </h2>
                <p className="text-sm leading-relaxed text-bone-2 mt-2">
                  Monitor crew assignments and job progress
                </p>
              </div>
            </div>
          </motion.div>
        </header>

        <JobTrackerErrorBoundary>
          <div className="space-y-3 sm:space-y-4">
            {/* Warning banner for exceeded jobs - Compact */}
            <AnimatePresence>
              {jobStats.exceeded > 0 && (
                <motion.div
                  key="exceeded-jobs"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: shouldReduceMotion ? 0.1 : 0.25 }}
                  role="alert"
                  className="border border-danger/40 bg-surface-1 p-4"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-danger">
                        {jobStats.exceeded} job{jobStats.exceeded !== 1 ? 's' : ''} exceeded timeline
                      </p>
                      <p className="text-sm text-bone-2 mt-1">
                        Contact admin to review and update status.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Section header - Compact */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.1 : 0.25 }}
              className="flex items-center gap-3 border-b border-line-dark pb-4 pt-2"
            >
              <div className="p-2 border border-line-dark bg-surface-1">
                <Briefcase className="w-4 h-4 text-bone-2" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">All Jobs</h2>
                <p className="mt-1 text-sm text-bone-2">View crew assignments and progress</p>
              </div>
            </motion.div>

            {/* Read-only job list */}
            <CrewOversightJobList
              jobs={jobs}
              loading={jobsLoading}
            />
          </div>
        </JobTrackerErrorBoundary>
      </div>
    </DashboardLayout>
  );
}

export default memo(CrewOversight);
