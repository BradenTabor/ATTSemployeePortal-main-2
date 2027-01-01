import { useEffect, useState, useCallback, useMemo, Suspense, lazy, memo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, MotionConfig, type Variants } from "framer-motion";
import { Wrench, ChevronRight, Shield } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { MECHANIC_NAV_CARDS, getCommonNavCards } from "../../components/admin/adminNavConfig";
import { fetchDvirMetrics, type DvirMetrics } from "../../lib/dvirMetrics";
import { logger } from "../../lib/logger";
import { supabase } from "../../lib/supabaseClient";
import { AvatarDropdownPortal } from "../../components/dashboard/AvatarDropdownPortal";
import { EnableNotificationsButton } from "../../components/notifications";
import { Eyebrow } from "../../components/canopy/Eyebrow";
import { getDeviceCapabilities } from "../../lib/mobilePerf";

// Lazy-loaded components
const ThemedAnnouncementCard = lazy(() => import("../../components/ThemedAnnouncementCard"));
const FleetAiSummary = lazy(() => import("./components/FleetAiSummary"));
const PendingDefectsWidget = lazy(() => import("./components/PendingDefectsWidget"));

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

// Adapt shared widgets at this host, preserving their queries and interactions.
const DASHBOARD_STYLES = `
  .mechanic-orbital .orbital-embed {
    --panel: var(--surface-1); --raised: var(--surface-2);
    --text: var(--bone); --muted: var(--bone-2); --hairline: var(--line-dark);
    min-width: 0; color: var(--text);
  }
  .mechanic-orbital .orbital-paper {
    --panel: var(--paper); --raised: #E6E4DF;
    --text: var(--ink); --muted: var(--ink-2); --hairline: var(--line-light);
    background: var(--paper);
  }
  .mechanic-orbital .orbital-embed * {
    border-radius: 0 !important; box-shadow: none !important;
    text-shadow: none !important; backdrop-filter: none !important;
    background-image: none !important; filter: none !important;
  }
  .mechanic-orbital .orbital-embed [class*="bg-"] { background-color: var(--panel) !important; }
  .mechanic-orbital .orbital-embed [class*="border-"] { border-color: var(--hairline) !important; }
  .mechanic-orbital .orbital-embed [class*="text-"] { color: var(--text) !important; }
  .mechanic-orbital .orbital-embed :is(p, [class*="text-xs"], [class*="text-sm"]) { color: var(--muted) !important; }
  .mechanic-orbital .orbital-embed [class*="blur-"] { filter: none !important; }
  .mechanic-orbital .orbital-embed :is(.font-mono, .type-instrument) { font-size: 11px !important; letter-spacing: .12em; }
  .mechanic-orbital .orbital-embed :is(.type-numeric, .tabular-nums, .text-3xl, .text-4xl) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums;
  }
  .mechanic-orbital .orbital-embed :is(button, a) {
    min-height: 44px; max-width: 100%;
    transition: color 150ms, border-color 150ms, background-color 150ms;
  }
  .mechanic-orbital .orbital-embed button { background-color: var(--raised) !important; }
  .mechanic-orbital .orbital-embed :is(button, a):hover { border-color: var(--text) !important; }
  .mechanic-orbital :is(button, a):focus-visible { outline: 2px solid var(--ember) !important; outline-offset: 2px; }
  .mechanic-orbital .orbital-embed :is([aria-selected="true"], [aria-pressed="true"], [data-state="active"]) {
    border-color: var(--ember) !important; color: var(--ember) !important; background-color: #FF3D001A !important;
  }
  .mechanic-orbital .orbital-embed :is([aria-selected="true"], [aria-pressed="true"], [data-state="active"]) * { color: var(--ember) !important; }
  .mechanic-orbital .orbital-embed :is([class*="text-red-"], [class*="text-danger"], [role="alert"]) { color: var(--danger) !important; }
  .mechanic-orbital .orbital-embed :is([class*="border-red-"], [class*="border-danger"]) { border-color: var(--danger) !important; }
  .mechanic-orbital .orbital-embed .animate-pulse { animation: none !important; background-color: var(--raised) !important; }
  .mechanic-orbital .orbital-embed .rounded-full:is(.h-2.w-2, .h-1\\.5.w-1\\.5) {
    border-radius: 50% !important; background-color: #3DDC84 !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .mechanic-orbital *, .mechanic-orbital *::before, .mechanic-orbital *::after {
      animation: none !important; transition: none !important; transform: none !important;
      filter: none !important; opacity: 1 !important;
    }
  }
`;

// Compact stagger animation
const staggerContainer = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.02 },
  },
};

const fadeUp: Variants = {
  hidden: { opacity: 1, y: 8 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }
  },
};

// =============================================================================
// COMPACT NAV CARD - Mobile-optimized, mechanic theme
// =============================================================================
const CompactNavCard = memo(function CompactNavCard({
  title,
  icon,
  to,
  description,
  comingSoon = false,
}: {
  title: string;
  icon: React.ReactNode;
  to: string;
  description?: string;
  comingSoon?: boolean;
}) {
  const navigate = useNavigate();

  if (comingSoon) {
    return (
      <div className="relative overflow-hidden border border-line-light bg-paper text-ink">
        <FrameTicks />
        <div className="flex min-h-11 items-center gap-3 px-4 py-3">
          <div className="w-10 h-10 border border-line-light flex items-center justify-center text-ink-2 flex-shrink-0 [&_svg]:!text-ink-2 [&>img]:max-w-[20px] [&>img]:max-h-[20px] [&>img]:object-contain">
            {icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="break-words text-sm font-semibold text-ink-2">{title}</span>
              <span className="type-instrument px-2 py-1 text-ink-2 border border-line-light flex-shrink-0">
                Soon
              </span>
            </div>
            {description && (
              <span className="mt-1 block text-sm text-ink-2">{description}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.button
      onClick={() => navigate(to)}
      className="group relative flex min-h-11 w-full items-center gap-3 border border-line-light bg-paper px-4 py-4 text-left text-ink transition-colors duration-150 hover:border-ember hover:bg-ember/10 active:border-ember active:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
    >
      <FrameTicks />
      <div className="w-10 h-10 border border-line-light flex items-center justify-center text-ink-2 group-hover:text-ember transition-colors motion-reduce:transition-none flex-shrink-0 [&_svg]:!text-ink-2 group-hover:[&_svg]:!text-ember [&>img]:max-w-[22px] [&>img]:max-h-[22px] [&>img]:object-contain">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <span className="block break-words text-base font-semibold text-ink group-hover:text-ember">{title}</span>
        {description && (
          <span className="mt-1 block text-sm text-ink-2">{description}</span>
        )}
      </div>
      <ChevronRight aria-hidden className="w-4 h-4 text-ink-2 group-hover:text-ember transition-colors motion-reduce:transition-none flex-shrink-0" />
    </motion.button>
  );
});

// =============================================================================
// QUICK ACTION GRID - Prominent action buttons
// =============================================================================
const QuickActionGrid = memo(function QuickActionGrid() {
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;
  
  const quickActions = [
    { label: "DVIR Queue", to: "/mechanic-dvir-center", icon: <Wrench className="w-5 h-5" />, primary: true },
    { label: "Parts & Repairs", to: "/mechanic/parts-repairs", icon: <Shield className="w-5 h-5" />, primary: false },
  ];
  
  return (
    <motion.div 
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      variants={shouldReduceMotion ? undefined : staggerContainer}
      initial={shouldReduceMotion ? false : "hidden"}
      animate="visible"
    >
      {quickActions.map((action) => (
        <motion.button
          key={action.to}
          onClick={() => navigate(action.to)}
          variants={shouldReduceMotion ? undefined : fadeUp}
          className={`group relative flex min-h-16 items-center gap-3 border px-5 py-4 text-left text-sm font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
            action.primary
              ? "border-ember bg-ember text-white hover:bg-[#d93400]"
              : "border-line-dark bg-surface-1 text-bone hover:border-bone-2 hover:bg-surface-2"
          }`}
        >
          <FrameTicks />
          <div className="flex min-w-0 items-center gap-3">
            <div aria-hidden className="shrink-0">
              {action.icon}
            </div>
            <span className="font-mono text-[11px] uppercase tracking-[0.12em]">{action.label}</span>
          </div>
        </motion.button>
      ))}
    </motion.div>
  );
});

// =============================================================================
// NAV SECTION - Grouped panel with mechanic theme
// =============================================================================
const NavSection = memo(function NavSection({
  title,
  cards,
}: {
  title: string;
  cards: Array<{ title: string; description?: string; icon?: React.ReactNode; to: string; comingSoon?: boolean }>;
}) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;

  return (
    <section className="relative overflow-hidden border border-line-light bg-paper text-ink">
      <FrameTicks />
      <div className="border-b border-line-light px-4 py-4">
        <div className="flex items-center gap-2">
          <div aria-hidden className="h-3 w-px shrink-0 bg-ink-2" />
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">{title}</p>
        </div>
      </div>
      <div className="p-3 sm:p-4">
        <motion.div
          className="space-y-2"
          variants={shouldReduceMotion ? undefined : staggerContainer}
          initial={shouldReduceMotion ? false : "hidden"}
          animate="visible"
        >
          {cards.map((card) => (
            <motion.div key={card.to} variants={shouldReduceMotion ? undefined : fadeUp}>
              <CompactNavCard
                title={card.title}
                description={card.description}
                icon={card.icon}
                to={card.to}
                comingSoon={card.comingSoon}
              />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
});

// =============================================================================
// MAIN DASHBOARD
// =============================================================================
export default function MechanicDashboard() {
  const navigate = useNavigate();
  const { role, user, signOut, setSession, fullName, avatarUrl } = useAuth();
  const unauthorized = role && role !== "mechanic" && role !== "admin";
  
  // Metrics state
  const [_dvirMetrics, setDvirMetrics] = useState<DvirMetrics | null>(null);
  const [_metricsLoading, setMetricsLoading] = useState(true);
  const [_equipmentCount, setEquipmentCount] = useState(0);
  const [_equipmentLoading, setEquipmentLoading] = useState(true);
  void _dvirMetrics; void _metricsLoading; void _equipmentCount; void _equipmentLoading;

  const displayName = fullName || user?.email?.split('@')[0] || 'Mechanic';
  const firstName = displayName.split(' ')[0];

  // Data fetching
  useEffect(() => {
    let isMounted = true;
    const loadMetrics = async (withSpinner: boolean) => {
      if (withSpinner) setMetricsLoading(true);
      try {
        const data = await fetchDvirMetrics();
        if (isMounted) setDvirMetrics(data);
      } catch (error) {
        logger.error("[MechanicDashboard] Failed to fetch DVIR metrics", error);
      } finally {
        if (isMounted) setMetricsLoading(false);
      }
    };
    loadMetrics(true);
    const interval = setInterval(() => loadMetrics(false), 60_000);
    return () => { isMounted = false; clearInterval(interval); };
  }, []);

  const loadEquipmentCount = useCallback(async () => {
    try {
      setEquipmentLoading(true);
      const { count, error } = await supabase
        .from("daily_equipment_inspections")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      setEquipmentCount(count ?? 0);
    } catch (error) {
      logger.error("[MechanicDashboard] Failed to load equipment count", error);
      setEquipmentCount(0);
    } finally {
      setEquipmentLoading(false);
    }
  }, []);

  useEffect(() => { loadEquipmentCount(); }, [loadEquipmentCount]);

  const handleSignOut = useCallback(async () => {
    try {
      setSession(null);
      await signOut();
      navigate('/', { replace: true });
    } catch (error) {
      logger.error("[MechanicDashboard] Sign out failed:", error);
    }
  }, [navigate, setSession, signOut]);

  // Memoized nav cards
  const commonCards = useMemo(() => getCommonNavCards("ember"), []);
  const activeCards = useMemo(() => MECHANIC_NAV_CARDS.filter(card => !card.comingSoon), []);
  const comingSoonCards = useMemo(() => MECHANIC_NAV_CARDS.filter(card => card.comingSoon), []);

  // Unauthorized check
  if (unauthorized) {
    return (
      <DashboardLayout title="Mechanic Panel" pageHeading>
        <div role="alert" className="mx-auto mt-5 max-w-[1320px] border border-danger/40 bg-surface-1 px-5 py-6 text-sm text-danger sm:px-8">
          You do not have permission to view the mechanic panel.
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Mechanic Panel" pageHeading>
      <MotionConfig reducedMotion="user">
      <div className="mechanic-orbital mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-8 pt-3 text-bone sm:px-8 sm:pt-5">
        <style>{DASHBOARD_STYLES}</style>
        
        {/* ============ COMPACT HERO HEADER ============ */}
        <motion.header
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          className="mb-4"
        >
          <div className="relative border border-line-dark bg-surface-1 px-4 py-5 sm:px-6 sm:py-6">
            <FrameTicks />

            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="[&_*]:!text-bone-2 [&_*]:!text-[11px]">
                <Eyebrow rule={false}>
                  <span className="inline-flex items-center gap-2">
                    <Wrench className="h-3 w-3" aria-hidden />
                    Mechanic{role === "admin" ? " · admin access" : ""}
                  </span>
                </Eyebrow>
                </div>
                <h1 className="type-novel mt-3 break-words text-[clamp(1.9rem,5vw,3.5rem)] text-bone">
                  Hey, <span className="type-editorial-alt text-bone">{firstName}</span>
                </h1>
                <p className="mt-3 text-sm text-bone-2">Keep the fleet running smooth.</p>
              </div>

              <div className="relative z-10 shrink-0">
                <AvatarDropdownPortal
                  email={user?.email}
                  role={role}
                  fullName={fullName || user?.email || ''}
                  avatarUrl={avatarUrl}
                  theme="ember"
                  onSignOut={handleSignOut}
                />
              </div>
            </div>
          </div>
        </motion.header>

        {/* ============ QUICK ACTIONS ============ */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          className="mb-4"
        >
          <QuickActionGrid />
        </motion.section>

        {/* ============ MAIN CONTENT ============ */}
        <div className="space-y-4 sm:space-y-6">
          
          {/* Announcements - Compact */}
          <motion.section
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
          >
            <Suspense fallback={
              <div role="status" aria-label="Loading announcements" className="relative border border-line-light bg-paper p-4">
                <FrameTicks />
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-4 h-4 bg-ink/15" />
                  <div className="h-3 w-20 bg-ink/15" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-full bg-ink/15" />
                  <div className="h-3 w-2/3 bg-ink/15" />
                </div>
              </div>
            }>
              <div className="orbital-embed orbital-paper relative"><FrameTicks /><ThemedAnnouncementCard theme="ember" /></div>
            </Suspense>
          </motion.section>

          {/* Fleet AI Summary */}
          <motion.section
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
          >
            <Suspense fallback={
              <div role="status" aria-label="Loading fleet summary" className="relative border border-line-dark bg-surface-1 p-4">
                <FrameTicks />
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 bg-bone/15" />
                  <div className="h-4 w-24 bg-bone/15" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="h-14 bg-bone/10" />
                  <div className="h-14 bg-bone/10" />
                  <div className="h-14 bg-bone/10" />
                </div>
              </div>
            }>
              <div className="orbital-embed relative"><FrameTicks /><FleetAiSummary /></div>
            </Suspense>
          </motion.section>

          {/* Pending Defects Widget - Jidoka Maintenance */}
          <motion.section
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
          >
            <Suspense fallback={
              <div role="status" aria-label="Loading pending defects" className="relative border border-line-light bg-paper p-4">
                <FrameTicks />
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 bg-ink/15" />
                  <div className="h-4 w-32 bg-ink/15" />
                </div>
                <div className="space-y-2">
                  <div className="h-12 bg-ink/10" />
                  <div className="h-12 bg-ink/10" />
                </div>
              </div>
            }>
              <div className="orbital-embed orbital-paper relative"><FrameTicks /><PendingDefectsWidget /></div>
            </Suspense>
          </motion.section>

          {/* Navigation Cards - Collapsible sections */}
          <motion.section
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            {/* Common Features */}
            <NavSection title="Quick Links" cards={commonCards} />
            
            {/* Mechanic Tools */}
            <NavSection title="Mechanic Tools" cards={activeCards} />
            
            {/* Coming Soon */}
            {comingSoonCards.length > 0 && (
              <NavSection title="Coming Soon" cards={comingSoonCards} />
            )}
          </motion.section>

          {/* Notifications Toggle - Minimal */}
          <motion.section
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            className="pt-2"
          >
            <div className="orbital-embed flex justify-center">
              <EnableNotificationsButton variant="ember" />
            </div>
          </motion.section>
        </div>
      </div>
      </MotionConfig>
    </DashboardLayout>
  );
}
