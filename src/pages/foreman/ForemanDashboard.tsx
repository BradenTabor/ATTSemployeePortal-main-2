import { useMemo, useCallback, Suspense, lazy, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, AlertTriangle, RefreshCw, Briefcase, HardHat, LayoutGrid } from "lucide-react";
import { motion, MotionConfig, type Variants } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { FOREMAN_NAV_CARDS, getCommonNavCards } from "../../components/admin/adminNavConfig";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleDashboard } from "../../lib/navigation";
import { useUserAssignedJobs } from "../../hooks/jobs";
import BrandedNavCard from "../../components/BrandedNavCard";
import { EnableNotificationsButton } from "../../components/notifications";
import { ScrollReveal } from "../../motion";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { logger } from "../../lib/logger";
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
} from "../../components/dashboard";
import { CompactJobCard } from "../../components/jobs";
import { PERSISTENCE_KEYS } from "../../lib/persistence";
import type { JobProgressTracker } from "../../types/jobs";

// Lazy-loaded components
const ThemedAnnouncementCard = lazy(() => import("../../components/ThemedAnnouncementCard"));
const EnhancedRewardsCard = lazy(() => import("../../components/dashboard/EnhancedRewardsCard"));

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-[1] !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// Shared dashboard components retain their hooks, persistence and controls.
const DASHBOARD_STYLES = `
  .foreman-orbital .orbital-embed {
    --panel: var(--surface-1); --raised: var(--surface-2);
    --text: var(--bone); --muted: var(--bone-2); --hairline: var(--line-dark);
    min-width: 0; color: var(--text);
  }
  .foreman-orbital .orbital-paper {
    --panel: var(--paper); --raised: #E6E4DF;
    --text: var(--ink); --muted: var(--ink-2); --hairline: var(--line-light);
    background: var(--paper); color: var(--ink);
  }
  .foreman-orbital .orbital-embed * {
    border-radius: 0 !important; box-shadow: none !important;
    text-shadow: none !important; backdrop-filter: none !important;
    background-image: none !important; filter: none !important;
  }
  .foreman-orbital .orbital-embed [class*="bg-"] { background-color: var(--panel) !important; }
  .foreman-orbital .orbital-embed [class*="border-"] { border-color: var(--hairline) !important; }
  .foreman-orbital .orbital-embed [class*="text-"] { color: var(--text) !important; }
  .foreman-orbital .orbital-embed :is(p, [class*="text-xs"], [class*="text-sm"]) { color: var(--muted) !important; }
  .foreman-orbital .orbital-embed [class*="blur-"] { filter: none !important; }
  .foreman-orbital .orbital-embed :is(.font-mono, .type-instrument) { font-size: 11px !important; letter-spacing: .12em; }
  .foreman-orbital .orbital-embed :is(.type-numeric, .tabular-nums, .text-3xl, .text-4xl) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums;
  }
  .foreman-orbital .orbital-welcome :is(h1, h2) {
    font-family: var(--font-novel); font-size: clamp(1.9rem, 5vw, 3.5rem) !important;
    font-weight: 700; letter-spacing: -.035em; line-height: 1.05;
    white-space: normal; overflow-wrap: anywhere;
  }
  .foreman-orbital .orbital-welcome :is(h1, h2) :is(.type-editorial, .type-editorial-alt, em) {
    font-family: var(--font-editorial-alt); font-style: italic; font-weight: 400;
  }
  .foreman-orbital .orbital-embed :is(button, a, [role="button"]) {
    min-height: 44px; max-width: 100%;
    transition: color 150ms, border-color 150ms, background-color 150ms;
  }
  .foreman-orbital .orbital-embed button { background-color: var(--raised) !important; }
  .foreman-orbital .orbital-embed :is(button, a):hover { border-color: var(--text) !important; }
  .foreman-orbital :is(button, a):focus-visible { outline: 2px solid var(--ember) !important; outline-offset: 2px; }
  .foreman-orbital .orbital-embed :is([aria-selected="true"], [aria-pressed="true"], [data-state="active"]) {
    border-color: var(--ember) !important; color: var(--ember) !important; background-color: #FF3D001A !important;
  }
  .foreman-orbital .orbital-embed :is([aria-selected="true"], [aria-pressed="true"], [data-state="active"]) * { color: var(--ember) !important; }
  .foreman-orbital .orbital-embed :is([class*="text-red-"], [class*="text-danger"], [role="alert"]) { color: var(--danger) !important; }
  .foreman-orbital .orbital-embed :is([class*="border-red-"], [class*="border-danger"]) { border-color: var(--danger) !important; }
  .foreman-orbital .orbital-embed .animate-pulse { animation: none !important; background-color: var(--raised) !important; }
  .foreman-orbital .orbital-skeleton [class*="bg-"] { background-color: var(--hairline) !important; }
  .foreman-orbital .orbital-embed .rounded-full:is(.h-2.w-2, .h-1\\.5.w-1\\.5) {
    border-radius: 50% !important; background-color: #3DDC84 !important;
  }
  .foreman-orbital .orbital-embed [class*="bg-verdant"] { border-radius: 50% !important; background-color: var(--verdant) !important; }
  .foreman-orbital .orbital-info, .foreman-orbital .orbital-info :is(p, span, svg) { color: var(--blueprint) !important; }
  @media (max-width: 639px) {
    .foreman-orbital .orbital-embed .grid { grid-template-columns: minmax(0, 1fr); }
    .foreman-orbital .orbital-welcome > div { padding: 20px 16px !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .foreman-orbital *, .foreman-orbital *::before, .foreman-orbital *::after {
      animation: none !important; transition: none !important; transform: none !important;
      filter: none !important; opacity: 1 !important;
    }
  }
`;

// Animation variants
const containerVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 1, y: 6 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: {
      duration: 0.45,
      ease: [0.2, 0.7, 0.2, 1],
    }
  },
};

// ============================================================================
// ERROR STATE
// ============================================================================

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

const ErrorState = function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="relative flex flex-col items-start justify-center border border-danger/40 bg-paper p-5 text-left">
      <FrameTicks />
      <div className="mb-3 flex h-10 w-10 items-center justify-center border border-danger/40">
        <AlertTriangle aria-hidden className="h-5 w-5 text-danger" />
      </div>
      <p className="break-words text-sm font-medium text-danger">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex min-h-11 items-center gap-2 border border-line-light bg-paper px-4 py-3 text-sm font-medium text-ink transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <RefreshCw aria-hidden className="h-4 w-4" />
          Try Again
        </button>
      )}
    </div>
  );
};

// ============================================================================
// NAVIGABLE JOB CARD
// ============================================================================

interface NavigableJobCardProps {
  job: JobProgressTracker;
}

const NavigableJobCard = function NavigableJobCard({ job }: NavigableJobCardProps) {
  const navigate = useNavigate();

  const handleClick = useCallback(() => {
    navigate(`/assigned-jobs?job=${job.id}`);
  }, [navigate, job.id]);

  return (
    <motion.div
      onClick={handleClick}
      className="relative min-h-11 cursor-pointer border border-line-light bg-paper text-ink"
    >
      <FrameTicks />
      <CompactJobCard job={job} theme="blue" />
    </motion.div>
  );
};

// ============================================================================
// ASSIGNED JOBS SECTION (Blue themed)
// ============================================================================

/** Body only: job grid + show more. Used when section is collapsible. Jobs specialist is only in section header icon. */
function ActiveJobsSectionBody({ jobs }: { jobs: JobProgressTracker[] }) {
  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-2.5"
    >
      {/* Compact Jobs Grid/List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {jobs.slice(0, 4).map((job, index) => (
          <motion.div
            key={job.id}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03, duration: 0.25 }}
          >
            <NavigableJobCard job={job} />
          </motion.div>
        ))}
      </div>

      {/* Show more indicator if more than 4 jobs */}
      {jobs.length > 4 && (
        <a
          href="/assigned-jobs"
          className="flex min-h-11 items-center justify-center gap-2 border border-line-light bg-paper px-4 py-3 transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
            +{jobs.length - 4} more job{jobs.length - 4 !== 1 ? 's' : ''}
          </span>
        </a>
      )}
    </motion.div>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ForemanDashboard() {
  const { role, user, setSession, signOut } = useAuth();
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;

  // State management
  const [complianceState, setComplianceState] = useState({
    dvir: false,
    equipment: false,
    jsa: false,
  });
  const [rewardPoints, setRewardPoints] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch user's assigned jobs
  const {
    assignedJobs,
    loading: jobsLoading,
    error: jobsError,
    refetch: refetchJobs,
  } = useUserAssignedJobs(user?.id);

  // Get nav cards with bluewhite theme
  const commonCards = useMemo(() => getCommonNavCards("bluewhite"), []);

  // Handle compliance change
  const handleComplianceChange = useCallback((dvir: boolean, equipment: boolean, jsa: boolean) => {
    setComplianceState({ dvir, equipment, jsa });
  }, []);

  // Sign out handler
  const handleSignOut = useCallback(async () => {
    try {
      setSession(null);
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      logger.error("[ForemanDashboard] Sign out failed:", error);
    }
  }, [navigate, setSession, signOut]);

  // Pull to refresh handler
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refetchJobs();
      await new Promise(resolve => setTimeout(resolve, 500));
    } finally {
      setIsRefreshing(false);
    }
  }, [refetchJobs]);

  // Derived state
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

  // Access control - redirect if not authorized
  if (role !== "foreman" && role !== "admin") {
    return (
      <DashboardLayout title="Access Denied">
        <div className="mx-auto w-full max-w-[1320px] py-5">
          <div role="alert" className="relative border border-danger/40 bg-surface-1 p-5 text-left sm:p-8">
            <FrameTicks />
            <div className="mb-4 flex h-12 w-12 items-center justify-center border border-danger/40">
              <Users aria-hidden className="h-6 w-6 text-danger" />
            </div>
            <h2 className="type-novel mb-3 text-3xl text-bone">Access Denied</h2>
            <p className="mb-6 text-bone-2">You don't have permission to view this page.</p>
            <button
              onClick={() => navigate(getRoleDashboard(role))}
              className="min-h-11 border border-ember bg-ember px-5 py-3 font-semibold text-white transition-colors hover:bg-[#d93400] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Foreman Dashboard" pageHeading>
      <MotionConfig reducedMotion="user">
      <PullToRefresh onRefresh={handleRefresh} isRefreshing={isRefreshing}>
        <div className="foreman-orbital mx-auto w-full min-w-0 max-w-[1320px] pb-8 pt-3 text-bone sm:pt-5">
          <style>{DASHBOARD_STYLES}</style>
          
          {/* ============================================================ */}
          {/* TIER 1: Welcome Header - Blue themed */}
          {/* ============================================================ */}
          <div className="orbital-embed orbital-welcome relative mb-4">
            <FrameTicks />
            <Suspense fallback={<div className="orbital-skeleton"><WelcomeHeaderSkeleton /></div>}>
              <WelcomeHeader
                theme="blue"
                roleBadgeText="Foreman"
                allFormsComplete={allFormsComplete}
                activeJobsCount={assignedJobs.length}
                currentJobName={currentJobName}
                rewardPoints={rewardPoints}
                onSignOut={handleSignOut}
              />
            </Suspense>
          </div>

          {/* ============================================================ */}
          {/* TIER 1.5: Featured Announcement */}
          {/* ============================================================ */}
          <div className="orbital-embed orbital-paper relative mb-4">
            <FrameTicks />
            <ScrollReveal variant="fadeUp" delay={0.02}>
              <Suspense fallback={
                <div role="status" aria-label="Loading announcements" className="orbital-skeleton space-y-3 border border-line-light bg-paper p-5">
                  <div className="h-3 w-32 bg-ink/15" />
                  <div className="space-y-2">
                    <div className="h-3 w-full bg-ink/15" />
                    <div className="h-3 w-3/4 bg-ink/15" />
                  </div>
                </div>
              }>
                <ThemedAnnouncementCard theme="bluewhite" />
              </Suspense>
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 2: Compliance Strip - Blue themed */}
          {/* ============================================================ */}
          <div className="orbital-embed relative mb-4">
            <FrameTicks />
            <ScrollReveal variant="fadeUp" delay={0.04}>
              <CompactComplianceStrip theme="blue" onComplianceChange={handleComplianceChange} />
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 3: Primary Content Grid */}
          {/* Two columns on md+ screens: Jobs | Rewards */}
          {/* ============================================================ */}
          <div className="orbital-embed mb-4">
            <ScrollReveal variant="fadeUp" delay={0.06}>
              <DashboardGrid
                gap="md"
                primaryWider={hasActiveJobs}
                primary={
                  <div className="orbital-paper relative min-w-0">
                  <FrameTicks />
                  <StackedLayout gap="sm">
                    {/* Active Jobs Section - Collapsible like Foreman Tools / All Tools */}
                    <ExpandableSection
                      id="foreman-active-jobs"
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
                      icon={<Briefcase className="h-5 w-5 text-ink-2" aria-hidden />}
                      storageKey="foreman_active_jobs_expanded"
                      defaultOpen={true}
                      theme="blue"
                      ariaLabel="Active Jobs section. Expand to view assigned jobs."
                      headerAction={
                        <a
                          href="/assigned-jobs"
                          className="relative inline-flex min-h-11 items-center border border-line-light px-3 font-mono text-[11px] font-medium text-ink transition-colors hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                        >
                          View all →
                        </a>
                      }
                    >
                      {jobsLoading && <div className="orbital-skeleton"><JobsSectionSkeleton /></div>}
                      {!jobsLoading && jobsError && (
                        <ErrorState message={jobsError} onRetry={refetchJobs} />
                      )}
                      {!jobsLoading && !jobsError && assignedJobs.length === 0 && (
                        <EnhancedEmptyJobsState />
                      )}
                      {!jobsLoading && !jobsError && assignedJobs.length > 0 && (
                        <ActiveJobsSectionBody jobs={assignedJobs} />
                      )}
                    </ExpandableSection>

                    {/* Pinned Favorites - Below jobs on mobile */}
                    <div className="block md:hidden">
                      <PinnedFavorites showTitle={false} theme="blue" />
                    </div>
                  </StackedLayout>
                  </div>
                }
                secondary={
                  <StackedLayout gap="sm">
                    {/* Rewards Card - Blue themed */}
                    <Suspense fallback={
                      <div role="status" aria-label="Loading rewards" className="orbital-skeleton relative min-h-[120px] border border-line-dark bg-surface-1 p-4">
                        <FrameTicks />
                        <div className="flex items-center gap-4">
                          <div className="h-14 w-14 shrink-0 bg-bone/15" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 w-28 max-w-full bg-bone/15" />
                            <div className="h-3 w-40 max-w-full bg-bone/10" />
                          </div>
                        </div>
                      </div>
                    }>
                      <EnhancedRewardsCard theme="blue" onPointsChange={setRewardPoints} />
                    </Suspense>
                    
                    {/* Pinned Favorites - In right column on desktop */}
                    <div className="hidden md:block">
                      <PinnedFavorites showTitle={true} theme="blue" />
                    </div>
                  </StackedLayout>
                }
              />
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 4: Foreman Tools (Expandable) */}
          {/* ============================================================ */}
          <div className="orbital-embed relative mb-4">
            <FrameTicks />
            <ScrollReveal variant="fadeUp" delay={0.08}>
              <ExpandableSection
                id="foreman-tools"
                title="Foreman Tools"
                subtitle="Crew management & reports"
                icon={<HardHat className="h-5 w-5 text-bone-2" aria-hidden />}
                storageKey={PERSISTENCE_KEYS.ALL_TOOLS}
                defaultOpen={true}
                ariaLabel="Foreman tools section. Expand to access crew management and reporting tools."
                theme="blue"
              >
                <motion.div 
                  className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-2.5 md:gap-3"
                  variants={shouldReduceMotion ? undefined : containerVariants}
                  initial={shouldReduceMotion ? false : "hidden"}
                  animate="visible"
                >
                  {FOREMAN_NAV_CARDS.map((card) => (
                    <motion.div key={card.to} variants={shouldReduceMotion ? undefined : itemVariants}>
                      <BrandedNavCard
                        title={card.title}
                        description={card.description}
                        icon={card.icon}
                        to={card.to}
                        variant="bluewhite"
                        comingSoon={card.comingSoon}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              </ExpandableSection>
            </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 5: All Tools (Expandable) */}
          {/* ============================================================ */}
          <div className="orbital-embed relative">
          <FrameTicks />
          <ScrollReveal variant="fadeUp" delay={0.12}>
            <ExpandableSection
              id="foreman-all-tools"
              title="All Tools"
              subtitle="Forms, resources & more"
              icon={<LayoutGrid className="h-5 w-5 text-bone-2" aria-hidden />}
              storageKey="foreman_all_tools_expanded"
              defaultOpen={false}
              ariaLabel="All Tools section. Expand to browse forms and resources."
              theme="blue"
            >
              <div className="space-y-4">
                {/* Pin hint message */}
                <div className="orbital-info flex items-start gap-3 border border-line-dark px-4 py-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center">
                    <svg aria-hidden className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                    </svg>
                  </div>
                  <p className="text-sm leading-relaxed">
                    <span className="font-semibold">Tip:</span>{' '}
                    <span className="hidden sm:inline">Long-press (mobile) or right-click (desktop) any item below to </span>
                    <span className="sm:hidden">Long-press any item to </span>
                    <span className="font-medium">pin it to Quick Access</span>
                  </p>
                </div>
                
                {/* Navigation Cards */}
                <Suspense fallback={<div className="orbital-skeleton"><EnhancedNavCardsSkeleton /></div>}>
                  <motion.div 
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 sm:gap-2.5 md:gap-3"
                    variants={shouldReduceMotion ? undefined : containerVariants}
                    initial={shouldReduceMotion ? false : "hidden"}
                    animate="visible"
                  >
                    {commonCards.map((card) => (
                      <motion.div key={card.to} variants={shouldReduceMotion ? undefined : itemVariants}>
                        <BrandedNavCard
                          title={card.title}
                          description={card.description}
                          icon={card.icon}
                          to={card.to}
                          variant="bluewhite"
                          iconAsImage={card.iconAsImage}
                        />
                      </motion.div>
                    ))}
                  </motion.div>
                </Suspense>
              </div>
            </ExpandableSection>
          </ScrollReveal>
          </div>

          {/* ============================================================ */}
          {/* TIER 6: Push Notifications Toggle */}
          {/* ============================================================ */}
          <ScrollReveal variant="fadeUp" delay={0.16}>
            <div className="orbital-embed mt-4 flex justify-center">
              <EnableNotificationsButton variant="bluewhite" />
            </div>
          </ScrollReveal>
        </div>
      </PullToRefresh>

      {/* ============================================================ */}
      {/* Floating Action Button (appears on scroll) */}
      {/* ============================================================ */}
      <div className="foreman-orbital"><div className="orbital-embed"><FloatingActionButton scrollThreshold={400} showScrollToTop={true} /></div></div>
      </MotionConfig>
    </DashboardLayout>
  );
}
