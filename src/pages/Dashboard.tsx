import { useCallback, memo, useMemo, Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { ScrollReveal } from '../motion';
import {
  RefreshCw,
  AlertTriangle,
  Briefcase,
  LayoutGrid,
  Pin,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUserAssignedJobs } from '../hooks/jobs';
import { useProfileDiscoveryToast } from '../hooks/useProfileDiscoveryToast';
import { useGamificationWelcomeOnMount } from '@/hooks/gamification/useGamificationWelcomeOnMount';
import DashboardLayout from '../layouts/DashboardLayout';
import { PERSISTENCE_KEYS } from '../lib/persistence';
import {
  perfMark,
  perfMeasure,
  initLongTaskObserver,
} from '../lib/mobilePerf';
import { logger } from '../lib/logger';
import { getRoleDashboard } from '../lib/navigation';
import { trackDashboardAction } from '../lib/telemetry';
import { useTotalPoints } from '../hooks/useAnnouncementRewards';
import type { JobProgressTracker } from '../types/jobs';

// Dashboard components
import {
  ExpandableSection,
  WelcomeHeader,
  CompactComplianceStrip,
  DashboardGrid,
  StackedLayout,
  FloatingActionButton,
  PinnedFavorites,
  PullToRefresh,
  WelcomeHeaderSkeleton,
  JobsSectionSkeleton,
  EnhancedNavCardsSkeleton,
  EnhancedEmptyJobsState,
  FeaturedAnnouncementSection,
  GoodCatchPrompt,
} from '../components/dashboard';
import { CompactJobCard, StackedJobCard } from '../components/jobs';
import { EnableNotificationsButton } from '../components/notifications/EnableNotificationsButton';
import { OfflineModeBanner } from '../components/OfflineModeBanner';
import { RecentlySynced } from '../components/RecentlySynced';

// Lazy-loaded components for code splitting
const NavCards = lazy(() => import('../components/NavCards'));
const ProgressWidget = lazy(
  () => import('../components/gamification/ProgressWidget')
);

// Local presentation boundary for independently owned dashboard widgets.
const DASHBOARD_STYLES = `
  .employee-orbital {
    --dashboard-panel: var(--surface-1);
    --dashboard-text: var(--bone);
    --dashboard-muted: var(--bone-2);
    --dashboard-line: var(--line-dark);
    color: var(--dashboard-text);
  }
  .employee-orbital .orbital-paper {
    --dashboard-panel: var(--paper);
    --dashboard-text: var(--ink);
    --dashboard-muted: var(--ink-2);
    --dashboard-line: var(--line-light);
    color: var(--dashboard-text);
    background-color: var(--dashboard-panel);
  }
  .employee-orbital :where([class*="rounded-"]) { border-radius: 0 !important; }
  .employee-orbital :where(img[class*="rounded-full"], .orbital-status) { border-radius: 50% !important; }
  .employee-orbital :where([class*="shadow"], [class*="backdrop-blur"]) {
    box-shadow: none !important; backdrop-filter: none !important;
  }
  .employee-orbital :where([class*="gradient"], [style*="gradient"], .animate-shimmer) {
    background-image: none !important;
  }
  .employee-orbital :where([class*="bg-["], [class*="bg-purple"], [class*="bg-rose"], [class*="bg-emerald"], [class*="bg-green"], [class*="bg-verdant"], [class*="bg-lime"], [class*="bg-orange"], [class*="bg-amber"], [class*="bg-yellow"], [class*="bg-blue"], [class*="bg-white"], [class*="bg-ink"], [class*="bg-black"], [class*="bg-surface"]) {
    background-color: var(--dashboard-panel) !important;
  }
  .employee-orbital :where([class*="border-"]) { border-color: var(--dashboard-line); }
  .employee-orbital :where([class*="text-white"], [class*="text-bone"], [class*="text-gray"], [class*="text-slate"], [class*="text-purple"], [class*="text-emerald"], [class*="text-green"], [class*="text-verdant"], [class*="text-lime"], [class*="text-orange"], [class*="text-amber"], [class*="text-yellow"]) {
    color: var(--dashboard-muted) !important;
  }
  .employee-orbital :where(.text-transparent, [class*="title-gradient"]) {
    color: var(--dashboard-text) !important; -webkit-text-fill-color: currentColor;
  }
  .employee-orbital :where(h1, h2, h3, h4, strong) { color: var(--dashboard-text) !important; }
  .employee-orbital :where([class*="text-rose"], [class*="text-red"], .text-danger) { color: var(--danger) !important; }
  .employee-orbital :where([class*="text-blue"], [class*="text-sky"], .text-blueprint) { color: var(--blueprint) !important; }
  .employee-orbital :where(.font-mono, .type-instrument, [class*="text-[10px]"], [class*="text-[11px]"]) {
    font-family: var(--font-mono); font-size: 11px; line-height: 1.5;
    letter-spacing: .1em;
  }
  .employee-orbital :where(.type-numeric, .tabular-nums, [class*="text-3xl"], [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]):not(h1):not(h2):not(h3) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums;
    letter-spacing: -.03em;
  }
  .employee-orbital .orbital-welcome :is(h1, h2) {
    font-family: var(--font-novel); font-size: clamp(1.75rem, 4vw, 3.25rem);
    font-weight: 700; letter-spacing: -.035em; line-height: 1.05;
  }
  .employee-orbital .orbital-welcome :is(.type-editorial, .type-editorial-alt, em) {
    font-family: var(--font-editorial-alt); font-style: italic; font-weight: 400;
  }
  .employee-orbital :where(button, a) {
    min-height: 44px; touch-action: manipulation;
    transition-property: color, background-color, border-color;
  }
  .employee-orbital :where(button) { color: var(--dashboard-text); border-color: var(--dashboard-line); }
  .employee-orbital :where(button, a):hover { border-color: var(--ember); }
  .employee-orbital .orbital-primary:hover { background-color: #ff5a1f !important; }
  .employee-orbital .orbital-status { background-color: var(--verdant) !important; }
  .employee-orbital .orbital-status-warning { background-color: var(--amber) !important; }
  .employee-orbital .orbital-status-danger { background-color: var(--danger) !important; }
  .employee-orbital .orbital-frame { position: relative; }
  .employee-orbital .orbital-frame::after {
    content: ''; pointer-events: none; position: absolute; inset: -1px;
    border: 1px solid currentColor; opacity: .55;
    clip-path: polygon(0 0, 8px 0, 8px 1px, calc(100% - 8px) 1px, calc(100% - 8px) 0, 100% 0, 100% 8px, calc(100% - 1px) 8px, calc(100% - 1px) calc(100% - 8px), 100% calc(100% - 8px), 100% 100%, calc(100% - 8px) 100%, calc(100% - 8px) calc(100% - 1px), 8px calc(100% - 1px), 8px 100%, 0 100%, 0 calc(100% - 8px), 1px calc(100% - 8px), 1px 8px, 0 8px);
  }
  .employee-orbital .orbital-skeleton :where([class*="bg-"]) { background-color: var(--surface-3) !important; }
  .employee-orbital .orbital-skeleton, .employee-orbital .orbital-skeleton * { animation: none !important; }
  .employee-orbital .orbital-paper :where([class*="bg-"]) { background-color: var(--paper) !important; }
  .employee-orbital .orbital-paper :where(p, span, a, button, label, li) { color: var(--dashboard-text); }

  .employee-orbital :is(.anim-glint, .emergency-glow-pulse)::after { display: none; }
  .employee-orbital .orbital-paper :where([class*="border-"]) { border-color: var(--line-light) !important; }
  .employee-orbital :is(.cta-ember, .orbital-primary) {
    background-color: var(--ember) !important; border-color: var(--ember) !important;
    color: var(--void) !important;
  }
  .employee-orbital :is(.cta-ember, .orbital-primary) * { color: inherit !important; }
  .employee-orbital :is([aria-selected="true"], [aria-pressed="true"]) {
    background-color: rgb(255 61 0 / .1) !important; border-color: var(--ember) !important;
    color: var(--ember) !important;
  }
  .employee-orbital :is([aria-selected="true"], [aria-pressed="true"]) * { color: var(--ember) !important; }
  .employee-orbital :is(a, button):hover :is(h3, h4) { color: var(--ember) !important; }
  .employee-orbital :is(span, div):is([class~="h-1.5"], [class~="h-2"], [class~="h-2.5"]):is([class*="bg-emerald"], [class*="bg-verdant"], [class*="bg-green"]) {
    border-radius: 50% !important; background-color: var(--verdant) !important;
  }
  .employee-orbital :where([role="progressbar"]) { background-color: var(--blueprint) !important; }
  .employee-orbital :where([class*="fill-emerald"], [class*="fill-green"], [class*="fill-lime"]) { fill: var(--blueprint); }
  .employee-orbital :where([class*="stroke-emerald"], [class*="stroke-green"], [class*="stroke-lime"]) { stroke: var(--blueprint); }
  .employee-orbital .orbital-frame:empty { display: none; }
  .employee-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover {
    border-color: var(--ember) !important; background-color: #e6e4df !important;
  }
  .employee-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover :is(h3, h4, span, svg) {
    color: var(--ember) !important;
  }
  .employee-orbital .orbital-metrics :where(.type-numeric, [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums; letter-spacing: -.03em;
  }
  .employee-orbital :where(select) {
    min-height: 44px; appearance: none; padding-right: 2.25rem;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%238a9a8e' stroke-width='1.5'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E") !important;
    background-position: right .75rem center; background-repeat: no-repeat; background-size: 1rem;
  }
  .employee-orbital :is(button, input, select, textarea):disabled {
    background-color: transparent !important; color: var(--dashboard-muted) !important;
    border: 1px dashed var(--dashboard-line) !important;
  }
  @media (max-width: 639px) {
    .employee-orbital :where(.grid, .flex, section, article) { min-width: 0; }
    .employee-orbital :where(p, h1, h2, h3, h4) { overflow-wrap: anywhere; }
    .employee-orbital .orbital-welcome :is(h1, h2) { font-size: clamp(1.75rem, 7vw, 2.5rem); }
  }
  @media (prefers-reduced-motion: reduce) {
    .employee-orbital *, .employee-orbital *::before, .employee-orbital *::after {
      animation: none !important; transition: none !important;
      transform: none !important; filter: none !important;
    }
  }
`;

// ============================================================================
// ERROR STATE
// ============================================================================

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

const ErrorState = memo(function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="orbital-frame flex flex-col items-start justify-center border border-danger/30 bg-surface-1 p-5 text-left">
      <div className="mb-3 flex h-10 w-10 items-center justify-center border border-danger/30 bg-surface-2">
        <AlertTriangle className="w-5 h-5 text-danger" />
      </div>
      <p className="text-sm text-danger font-medium">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          aria-label="Try again"
          className="mt-3 inline-flex min-h-11 items-center gap-2 border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors hover:border-ember hover:text-ember focus-visible:outline-ember motion-reduce:transition-none"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden />
          Try Again
        </button>
      )}
    </div>
  );
});

// ============================================================================
// NAVIGABLE JOB CARD - Navigates to Assigned Jobs page on click
// ============================================================================

interface NavigableJobCardProps {
  job: JobProgressTracker;
}

const FOCUS_RING = 'min-h-11 rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';

const NavigableJobCard = memo(
  function NavigableJobCard({ job }: NavigableJobCardProps) {
    return (
      <Link
        to={`/assigned-jobs?job=${job.id}`}
        className={`block cursor-pointer ${FOCUS_RING}`}
        aria-label={`View job ${job.job_name || job.id}`}
        onClick={() => trackDashboardAction({ action: 'job_card_click', job_id: job.id })}
      >
        <motion.div
          whileHover={{ opacity: 0.9 }}
          whileTap={{ opacity: 0.8 }}
          transition={{ duration: 0.15 }}
          className="orbital-frame rounded-none"
        >
          <CompactJobCard job={job} />
        </motion.div>
      </Link>
    );
  },
  (prevProps, nextProps) => {
    const prev = prevProps.job;
    const next = nextProps.job;
    return (
      prev.id === next.id &&
      prev.status === next.status &&
      (prev.progress_updates?.length ?? 0) === (next.progress_updates?.length ?? 0) &&
      (prev.milestones?.filter((m) => m.is_completed).length ?? 0) ===
        (next.milestones?.filter((m) => m.is_completed).length ?? 0)
    );
  }
);

// ============================================================================
// NAVIGABLE STACKED JOB CARD
// ============================================================================

interface NavigableStackedJobCardProps {
  jobs: JobProgressTracker[];
}

const NavigableStackedJobCard = memo(function NavigableStackedJobCard({ 
  jobs 
}: NavigableStackedJobCardProps) {
  const navigate = useNavigate();

  const handleSelectJob = useCallback((jobId: string) => {
    navigate(`/assigned-jobs?job=${jobId}`);
  }, [navigate]);

  return (
    <StackedJobCard
      jobs={jobs}
      onSelectJob={handleSelectJob}
    />
  );
});

// ============================================================================
// ASSIGNED JOBS SECTION
// ============================================================================

interface AssignedJobsSectionProps {
  jobs: JobProgressTracker[];
  loading: boolean;
  error: string | null;
  onRefetch: () => void;
  /** When true, only render body (grid + show more) for use inside ExpandableSection */
  hideHeader?: boolean;
}

type JobDisplayItem = 
  | { type: 'group'; groupId: string; jobs: JobProgressTracker[] }
  | { type: 'job'; job: JobProgressTracker };

const AssignedJobsSection = memo(function AssignedJobsSection({
  jobs,
  loading,
  error,
  onRefetch,
  hideHeader = false,
}: AssignedJobsSectionProps) {
  // Group jobs by job_group_id for stacked display
  const displayItems = useMemo(() => {
    const groupMap = new Map<string, JobProgressTracker[]>();
    const ungrouped: JobProgressTracker[] = [];
    
    jobs.forEach(job => {
      if (job.job_group_id) {
        const existing = groupMap.get(job.job_group_id) || [];
        existing.push(job);
        groupMap.set(job.job_group_id, existing);
      } else {
        ungrouped.push(job);
      }
    });
    
    const items: JobDisplayItem[] = [];
    
    const groups = Array.from(groupMap.entries());
    groups.sort((a, b) => {
      const aDate = new Date(a[1][0]?.created_at || 0).getTime();
      const bDate = new Date(b[1][0]?.created_at || 0).getTime();
      return bDate - aDate;
    });
    groups.forEach(([groupId, groupJobs]) => {
      items.push({ type: 'group', groupId, jobs: groupJobs });
    });
    
    ungrouped.forEach(job => items.push({ type: 'job', job }));
    
    return items;
  }, [jobs]);

  if (loading) {
    return <div className="orbital-skeleton"><JobsSectionSkeleton /></div>;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRefetch} />;
  }

  if (jobs.length === 0) {
    return <div className="orbital-paper p-4"><EnhancedEmptyJobsState /></div>;
  }

  /* Body only: grid + show more (for ExpandableSection) */
  if (hideHeader) {
    return (
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="orbital-paper min-w-0 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {displayItems.slice(0, 4).map((item, index) => (
            <motion.div
              key={item.type === 'group' ? `group-${item.groupId}` : item.job.id}
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.03, duration: 0.25 }}
            >
              {item.type === 'group' ? (
                <NavigableStackedJobCard jobs={item.jobs} />
              ) : (
                <NavigableJobCard job={item.job} />
              )}
            </motion.div>
          ))}
        </div>
        {displayItems.length > 4 && (
          <a
            href="/assigned-jobs"
            className={`flex items-center justify-center gap-2 py-2 rounded-none bg-surface-1 border border-line-dark hover:bg-surface-2 hover:border-ember transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
          >
            <span className="text-xs font-medium text-bone-2">
              +{displayItems.length - 4} more job{displayItems.length - 4 !== 1 ? 's' : ''}
            </span>
          </a>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="orbital-paper min-w-0 space-y-3"
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-none border border-line-dark bg-surface-2">
            <Briefcase className="h-4 w-4 text-bone-2" aria-hidden />
          </span>
          <div>
            <h3 className="type-display text-lg text-bone-50">Active Jobs</h3>
            <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-bone-400">
              {jobs.length} assignment{jobs.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        
        {/* View all link */}
        <a 
          href="/assigned-jobs"
          className={`tap-44 relative inline-block text-xs font-medium text-bone-2 hover:text-ember transition-colors ${FOCUS_RING}`}
        >
          View all →
        </a>
      </div>

      {/* Compact Jobs Grid/List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {displayItems.slice(0, 4).map((item, index) => (
          <motion.div
            key={item.type === 'group' ? `group-${item.groupId}` : item.job.id}
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ delay: index * 0.03, duration: 0.25 }}
          >
            {item.type === 'group' ? (
              <NavigableStackedJobCard jobs={item.jobs} />
            ) : (
              <NavigableJobCard job={item.job} />
            )}
          </motion.div>
        ))}
      </div>
      
      {/* Show more indicator if more than 4 jobs */}
      {displayItems.length > 4 && (
        <a 
          href="/assigned-jobs"
          className={`flex items-center justify-center gap-2 py-2 rounded-none bg-surface-1 border border-line-dark hover:bg-surface-2 hover:border-ember transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
        >
          <span className="text-xs font-medium text-bone-2">
            +{displayItems.length - 4} more job{displayItems.length - 4 !== 1 ? 's' : ''}
          </span>
        </a>
      )}
    </motion.div>
  );
});

// ============================================================================
// MAIN DASHBOARD COMPONENT
// ============================================================================

function Dashboard() {
  const navigate = useNavigate();
  const { user, signOut, setSession, role } = useAuth();

  // State for compliance sync with QuickActions
  const [complianceState, setComplianceState] = useState({
    dvir: false,
    equipment: false,
    jsa: false,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { data: rewardPoints = 0 } = useTotalPoints();

  // Preserve scroll position when navigating away and back
  useEffect(() => {
    const scrollKey = 'dashboard-scroll-position';
    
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

  // Initialize long task observer in dev mode
  useEffect(() => {
    const cleanup = initLongTaskObserver();
    return () => cleanup?.();
  }, []);

  // Show one-time discovery toast for Profile/Settings pages
  useProfileDiscoveryToast({ delay: 4000, duration: 10000 });
  useGamificationWelcomeOnMount();

  // Dashboard success metrics: track view on mount
  useEffect(() => {
    trackDashboardAction({ action: 'view' });
  }, []);

  // Fetch user's assigned jobs
  const {
    assignedJobs,
    loading: jobsLoading,
    error: jobsError,
    refetch: refetchJobs,
  } = useUserAssignedJobs(user?.id);

  // Handle compliance change from MissionControlCard
  const handleComplianceChange = useCallback((dvir: boolean, equipment: boolean, jsa: boolean) => {
    setComplianceState({ dvir, equipment, jsa });
  }, []);

  // Stable sign out handler
  const handleSignOut = useCallback(async () => {
    perfMark('sign-out');
    try {
      setSession(null);
      await signOut();
      navigate('/', { replace: true });
    } catch (error) {
      logger.error('[Dashboard] Sign out failed:', error);
    } finally {
      perfMeasure('sign-out');
    }
  }, [navigate, setSession, signOut]);

  // Pull to refresh handler
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    trackDashboardAction({ action: 'pull_refresh' });
    try {
      await refetchJobs();
      // Small delay for visual feedback
      await new Promise(resolve => setTimeout(resolve, 500));
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchJobs]);

  // Determine if jobs should be elevated (shown before announcements)
  const hasActiveJobs = assignedJobs.length > 0;
  const allFormsComplete = complianceState.dvir && complianceState.equipment && complianceState.jsa;

  // Get current job name for welcome message
  const currentJobName = useMemo(() => {
    if (assignedJobs.length > 0) {
      const activeJob = assignedJobs.find(j => j.status === 'active') || assignedJobs[0];
      return activeJob?.job_name;
    }
    return undefined;
  }, [assignedJobs]);

  // Send role users to their dashboard (e.g. notification links to /dashboard).
  // Admin can navigate the entire app, so allow them to stay on /dashboard when they choose.
  const roleDashboard = getRoleDashboard(role);
  if (role !== 'admin' && roleDashboard !== '/dashboard') {
    return <Navigate to={roleDashboard} replace />;
  }

  return (
    <DashboardLayout title="Employee Hub" pageHeading>
      <PullToRefresh onRefresh={handleRefresh} isRefreshing={isRefreshing}>
        <div className="employee-orbital mx-auto w-full max-w-[1320px] bg-void px-5 pb-6 pt-3 sm:px-8 sm:pt-4" data-testid="dashboard">
          <style>{DASHBOARD_STYLES}</style>

          {/* Offline Mode Banner - shows when offline or submissions queued */}
          <OfflineModeBanner />

          {/* Recently Synced Confirmations - shows after offline submissions sync */}
          <RecentlySynced />

          {/* ============================================================ */}
          {/* TIER 1: Welcome Header - Compact identity + status */}
          {/* ============================================================ */}
          <div className="orbital-welcome mb-4 border-b border-line-dark pb-4 sm:mb-5">
            <Suspense fallback={<div className="orbital-skeleton"><WelcomeHeaderSkeleton /></div>}>
              <WelcomeHeader
                allFormsComplete={allFormsComplete}
                activeJobsCount={assignedJobs.length}
                currentJobName={currentJobName}
                rewardPoints={rewardPoints}
                onSignOut={handleSignOut}
              />
            </Suspense>
          </div>

          {/* ============================================================ */}
          {/* TIER 2: Compliance Strip - #1 morning action for field crews */}
          {/* Elevated above announcements for immediate form access */}
          {/* ============================================================ */}
          <div className="mb-4 sm:mb-5">
            <ScrollReveal variant="fadeUp" delay={0.05}>
              <CompactComplianceStrip onComplianceChange={handleComplianceChange} />
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 2.5: Featured Announcement - Safety briefing awareness */}
          {/* ============================================================ */}
          <div className="mb-4 sm:mb-5">
            <ScrollReveal variant="fadeUp" delay={0.1}>
              <div className="orbital-paper orbital-frame min-w-0">
                <FeaturedAnnouncementSection />
              </div>
            </ScrollReveal>
          </div>

          {/* Good-catch prompt: "Did you spot anything yesterday?" — field roles, dismissible for the day */}
          <GoodCatchPrompt />

          {/* ============================================================ */}
          {/* TIER 3: Primary Content Grid */}
          {/* Two columns on md+ screens: Jobs | Announcements+Rewards */}
          {/* Single column stacked on mobile */}
          {/* ============================================================ */}
          <div className="mb-4 sm:mb-5">
            <ScrollReveal variant="fadeUp" delay={0.15}>
              <DashboardGrid
                gap="md"
                primaryWider={hasActiveJobs}
                primary={
                  <StackedLayout gap="sm">
                    {/* Active Jobs Section - Collapsible like Foreman dashboard */}
                    <ExpandableSection
                      id="dashboard-active-jobs"
                      title="Active Jobs"
                      subtitle={
                        jobsLoading
                          ? 'Loading...'
                          : jobsError
                            ? 'Error'
                            : assignedJobs.length === 0
                              ? 'No assignments'
                              : `${assignedJobs.length} assignment${assignedJobs.length !== 1 ? 's' : ''}`
                      }
                      index={1}
                      icon={<Briefcase className="h-5 w-5 text-bone-2" aria-hidden />}
                      storageKey="dashboard_active_jobs_expanded"
                      defaultOpen={true}
                      theme="emerald"
                      ariaLabel="Active Jobs section. Expand to view assigned jobs."
                      headerAction={
                        <a
                          href="/assigned-jobs"
                          className={`tap-44 relative inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-300 hover:text-ember transition-colors ${FOCUS_RING}`}
                        >
                          View all <ArrowUpRight className="h-3 w-3" aria-hidden />
                        </a>
                      }
                    >
                      {jobsLoading && <div className="orbital-skeleton"><JobsSectionSkeleton /></div>}
                      {!jobsLoading && jobsError && (
                        <ErrorState message={jobsError} onRetry={refetchJobs} />
                      )}
                      {!jobsLoading && !jobsError && assignedJobs.length === 0 && (
                        <div className="orbital-paper p-4">
                          <EnhancedEmptyJobsState />
                        </div>
                      )}
                      {!jobsLoading && !jobsError && assignedJobs.length > 0 && (
                        <AssignedJobsSection
                          hideHeader
                          jobs={assignedJobs}
                          loading={false}
                          error={null}
                          onRefetch={refetchJobs}
                        />
                      )}
                    </ExpandableSection>

                    {/* Pinned Favorites - Below jobs on mobile, visible always */}
                    <div className="block md:hidden">
                      <PinnedFavorites showTitle={false} />
                    </div>
                  </StackedLayout>
                }
                secondary={
                  <StackedLayout gap="sm">
                    {/* Rewards Card */}
                    <Suspense fallback={
                      <div className="orbital-frame orbital-skeleton h-[120px] border border-line-dark bg-surface-1 p-4">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-none bg-surface-3" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 w-28 bg-surface-3 rounded-none" />
                            <div className="h-3 w-40 bg-surface-3 rounded-none" />
                          </div>
                        </div>
                      </div>
                    }>
                      <div className="orbital-frame min-w-0">
                        <ProgressWidget theme="emerald" />
                      </div>
                    </Suspense>
                    
                    {/* Pinned Favorites - In right column on desktop */}
                    <div className="hidden md:block">
                      <PinnedFavorites showTitle={true} />
                    </div>
                  </StackedLayout>
                }
              />
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 4: All Tools (Expandable) - Full width */}
          {/* ============================================================ */}
          <ScrollReveal variant="fadeUp" delay={0.2}>
            <ExpandableSection
              id="dashboard-all-tools"
              title="All Tools"
              subtitle="Forms, resources & more"
              index={2}
              icon={<LayoutGrid className="h-5 w-5 text-bone-2" aria-hidden />}
              storageKey={PERSISTENCE_KEYS.ALL_TOOLS}
              defaultOpen={false}
              ariaLabel="All Tools section. Expand to browse forms and resources. Tap and hold any item to pin it to your Quick Access shortcuts above."
            >
              <div className="space-y-4">
                {/* Pin hint message */}
                <div className="flex items-start gap-3 border border-line-dark bg-surface-1 px-4 py-3">
                  <Pin className="h-3.5 w-3.5 shrink-0 text-blueprint" aria-hidden />
                  <p className="font-mono text-[11px] uppercase tracking-[0.15em] leading-relaxed text-bone-2">
                    <span className="hidden sm:inline">Long-press or right-click any tile to </span>
                    <span className="sm:hidden">Long-press a tile to </span>
                    <span className="text-bone">pin it to quick access</span>
                  </p>
                </div>

                {/* Navigation Cards */}
                <Suspense fallback={<div className="orbital-skeleton"><EnhancedNavCardsSkeleton /></div>}>
                  <NavCards />
                </Suspense>
              </div>
            </ExpandableSection>
          </ScrollReveal>

          {/* ============================================================ */}
          {/* TIER 5: Push Notifications Toggle */}
          {/* ============================================================ */}
          <ScrollReveal variant="fadeUp" delay={0.25}>
            <div className="flex justify-center mt-4">
              <EnableNotificationsButton variant="green" />
            </div>
          </ScrollReveal>
        </div>
      </PullToRefresh>

      {/* ============================================================ */}
      {/* Floating Action Button (appears on scroll) */}
      {/* ============================================================ */}
      <FloatingActionButton scrollThreshold={400} showScrollToTop={true} />
    </DashboardLayout>
  );
}

export default memo(Dashboard);
