import { useMemo, useCallback, Suspense, lazy, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, Link } from "react-router-dom";
import { HardHat, Shield, Truck, Users, CalendarCheck } from "lucide-react";
import IncidentLoggingModal from "../../components/admin/IncidentLoggingModal";
import SafetyIncidentsList from "../../components/admin/SafetyIncidentsList";
import SafetyPointsLeaderboard from "../../components/admin/SafetyPointsLeaderboard";
import { motion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { getCommonNavCards } from "../../components/admin/adminNavConfig";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleDashboard } from "../../lib/navigation";
import { WelcomeHeader } from "../../components/dashboard/WelcomeHeader";
import SectionLabel from "../../components/dashboard/SectionLabel";
import BrandedNavCard from "../../components/BrandedNavCard";
import { EnableNotificationsButton } from "../../components/notifications";
import { ScrollReveal } from "../../motion";
import { staggerContainer, staggerItem } from "../../motion/presets";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { logger } from "../../lib/logger";
import CrewStatusAnalytics from "./CrewStatusAnalytics";

const ThemedAnnouncementCard = lazy(() => import("../../components/ThemedAnnouncementCard"));

// Local presentation boundary for independently owned dashboard widgets.
const DASHBOARD_STYLES = `
  .gf-orbital {
    --dashboard-panel: var(--surface-1);
    --dashboard-text: var(--bone);
    --dashboard-muted: var(--bone-2);
    --dashboard-line: var(--line-dark);
    color: var(--dashboard-text);
  }
  .gf-orbital .orbital-paper {
    --dashboard-panel: var(--paper);
    --dashboard-text: var(--ink);
    --dashboard-muted: var(--ink-2);
    --dashboard-line: var(--line-light);
    color: var(--dashboard-text);
    background-color: var(--dashboard-panel);
  }
  .gf-orbital :where([class*="rounded-"]) { border-radius: 0 !important; }
  .gf-orbital :where(img[class*="rounded-full"], .orbital-status) { border-radius: 50% !important; }
  .gf-orbital :where([class*="shadow"], [class*="backdrop-blur"]) {
    box-shadow: none !important; backdrop-filter: none !important;
  }
  .gf-orbital :where([class*="gradient"], [style*="gradient"], .animate-shimmer) {
    background-image: none !important;
  }
  .gf-orbital :where([class*="bg-["], [class*="bg-purple"], [class*="bg-rose"], [class*="bg-emerald"], [class*="bg-green"], [class*="bg-verdant"], [class*="bg-lime"], [class*="bg-orange"], [class*="bg-amber"], [class*="bg-yellow"], [class*="bg-blue"], [class*="bg-white"], [class*="bg-ink"], [class*="bg-black"], [class*="bg-surface"]) {
    background-color: var(--dashboard-panel) !important;
  }
  .gf-orbital :where([class*="border-"]) { border-color: var(--dashboard-line); }
  .gf-orbital :where([class*="text-white"], [class*="text-bone"], [class*="text-gray"], [class*="text-slate"], [class*="text-purple"], [class*="text-emerald"], [class*="text-green"], [class*="text-verdant"], [class*="text-lime"], [class*="text-orange"], [class*="text-amber"], [class*="text-yellow"]) {
    color: var(--dashboard-muted) !important;
  }
  .gf-orbital :where(.text-transparent, [class*="title-gradient"]) {
    color: var(--dashboard-text) !important; -webkit-text-fill-color: currentColor;
  }
  .gf-orbital :where(h1, h2, h3, h4, strong) { color: var(--dashboard-text) !important; }
  .gf-orbital :where([class*="text-rose"], [class*="text-red"], .text-danger) { color: var(--danger) !important; }
  .gf-orbital :where([class*="text-blue"], [class*="text-sky"], .text-blueprint) { color: var(--blueprint) !important; }
  .gf-orbital :where(.font-mono, .type-instrument, [class*="text-[10px]"], [class*="text-[11px]"]) {
    font-family: var(--font-mono); font-size: 11px; line-height: 1.5;
    letter-spacing: .1em;
  }
  .gf-orbital :where(.type-numeric, .tabular-nums, [class*="text-3xl"], [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]):not(h1):not(h2):not(h3) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums;
    letter-spacing: -.03em;
  }
  .gf-orbital .orbital-welcome :is(h1, h2) {
    font-family: var(--font-novel); font-size: clamp(1.75rem, 4vw, 3.25rem);
    font-weight: 700; letter-spacing: -.035em; line-height: 1.05;
  }
  .gf-orbital .orbital-welcome :is(.type-editorial, .type-editorial-alt, em) {
    font-family: var(--font-editorial-alt); font-style: italic; font-weight: 400;
  }
  .gf-orbital :where(button, a) {
    min-height: 44px; touch-action: manipulation;
    transition-property: color, background-color, border-color;
  }
  .gf-orbital :where(button) { color: var(--dashboard-text); border-color: var(--dashboard-line); }
  .gf-orbital :where(button, a):hover { border-color: var(--ember); }
  .gf-orbital .orbital-primary:hover { background-color: #ff5a1f !important; }
  .gf-orbital .orbital-status { background-color: var(--verdant) !important; }
  .gf-orbital .orbital-status-warning { background-color: var(--amber) !important; }
  .gf-orbital .orbital-status-danger { background-color: var(--danger) !important; }
  .gf-orbital .orbital-frame { position: relative; }
  .gf-orbital .orbital-frame::after {
    content: ''; pointer-events: none; position: absolute; inset: -1px;
    border: 1px solid currentColor; opacity: .55;
    clip-path: polygon(0 0, 8px 0, 8px 1px, calc(100% - 8px) 1px, calc(100% - 8px) 0, 100% 0, 100% 8px, calc(100% - 1px) 8px, calc(100% - 1px) calc(100% - 8px), 100% calc(100% - 8px), 100% 100%, calc(100% - 8px) 100%, calc(100% - 8px) calc(100% - 1px), 8px calc(100% - 1px), 8px 100%, 0 100%, 0 calc(100% - 8px), 1px calc(100% - 8px), 1px 8px, 0 8px);
  }
  .gf-orbital .orbital-skeleton :where([class*="bg-"]) { background-color: var(--surface-3) !important; }
  .gf-orbital .orbital-skeleton, .gf-orbital .orbital-skeleton * { animation: none !important; }
  .gf-orbital .orbital-paper :where([class*="bg-"]) { background-color: var(--paper) !important; }
  .gf-orbital .orbital-paper :where(p, span, a, button, label, li) { color: var(--dashboard-text); }

  .gf-orbital :is(.anim-glint, .emergency-glow-pulse)::after { display: none; }
  .gf-orbital .orbital-paper :where([class*="border-"]) { border-color: var(--line-light) !important; }
  .gf-orbital :is(.cta-ember, .orbital-primary) {
    background-color: var(--ember) !important; border-color: var(--ember) !important;
    color: var(--void) !important;
  }
  .gf-orbital :is(.cta-ember, .orbital-primary) * { color: inherit !important; }
  .gf-orbital :is([aria-selected="true"], [aria-pressed="true"]) {
    background-color: rgb(255 61 0 / .1) !important; border-color: var(--ember) !important;
    color: var(--ember) !important;
  }
  .gf-orbital :is([aria-selected="true"], [aria-pressed="true"]) * { color: var(--ember) !important; }
  .gf-orbital :is(a, button):hover :is(h3, h4) { color: var(--ember) !important; }
  .gf-orbital :is(span, div):is([class~="h-1.5"], [class~="h-2"], [class~="h-2.5"]):is([class*="bg-emerald"], [class*="bg-verdant"], [class*="bg-green"]) {
    border-radius: 50% !important; background-color: var(--verdant) !important;
  }
  .gf-orbital :where([role="progressbar"]) { background-color: var(--blueprint) !important; }
  .gf-orbital :where([class*="fill-emerald"], [class*="fill-green"], [class*="fill-lime"]) { fill: var(--blueprint); }
  .gf-orbital :where([class*="stroke-emerald"], [class*="stroke-green"], [class*="stroke-lime"]) { stroke: var(--blueprint); }
  .gf-orbital :where(button, a, input, select, summary):focus-visible {
    outline: 2px solid var(--ember); outline-offset: 2px;
  }
  .gf-orbital :is(.cta-ember, .orbital-primary) {
    border-radius: 18px 0 18px 0 !important;
  }
  .gf-orbital.orbital-modal :where([role="dialog"]) {
    background-color: var(--surface-1) !important;
    border: 1px solid var(--line-dark);
  }
  .gf-orbital.orbital-modal :where([class*="fixed"][class*="inset-0"]) {
    background-color: rgb(4 6 5 / .8) !important;
  }
  .gf-orbital .orbital-frame:empty { display: none; }
  .gf-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover {
    border-color: var(--ember) !important; background-color: #e6e4df !important;
  }
  .gf-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover :is(h3, h4, span, svg) {
    color: var(--ember) !important;
  }
  .gf-orbital .orbital-metrics :where(.type-numeric, [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums; letter-spacing: -.03em;
  }
  .gf-orbital :where(select) {
    min-height: 44px; appearance: none; padding-right: 2.25rem;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%238a9a8e' stroke-width='1.5'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E") !important;
    background-position: right .75rem center; background-repeat: no-repeat; background-size: 1rem;
  }
  .gf-orbital :is(button, input, select, textarea):disabled {
    background-color: transparent !important; color: var(--dashboard-muted) !important;
    border: 1px dashed var(--dashboard-line) !important;
  }
  @media (max-width: 639px) {
    .gf-orbital :where(.grid, .flex, section, article) { min-width: 0; }
    .gf-orbital :where(p, h1, h2, h3, h4) { overflow-wrap: anywhere; }
    .gf-orbital .orbital-welcome :is(h1, h2) { font-size: clamp(1.75rem, 7vw, 2.5rem); }
  }
  @media (prefers-reduced-motion: reduce) {
    .gf-orbital *, .gf-orbital *::before, .gf-orbital *::after {
      animation: none !important; transition: none !important;
      filter: none !important;
    }
    .gf-orbital :where([style*="transform"], [class*="animate-"]) { transform: none !important; }
  }
`;

const PANEL = "orbital-frame rounded-none border border-line-dark bg-surface-1";

export default function GeneralForemanDashboard() {
  const { role, setSession, signOut } = useAuth();
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;

  // Keep shared navigation configuration and destinations
  const commonCards = useMemo(() => getCommonNavCards("purple"), []);

  // Sign out handler - must be called before any conditional returns
  const handleSignOut = useCallback(async () => {
    try {
      setSession(null);
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      logger.error("[GeneralForemanDashboard] Sign out failed:", error);
    }
  }, [navigate, setSession, signOut]);

  // Access control - redirect if not authorized (AFTER all hooks)
  if (role !== "general_foreman" && role !== "admin") {
    return (
      <DashboardLayout title="Access Denied" hideHeader>
        <div className="gf-orbital mx-auto flex min-h-[50vh] w-full max-w-[1320px] items-center justify-center px-5 py-6 sm:px-8">
          <div className="orbital-frame w-full max-w-md border border-line-dark bg-surface-1 p-6 text-left sm:p-8">
            <style>{DASHBOARD_STYLES}</style>
            <div className="w-14 h-14 rounded-none border border-line-dark bg-surface-2 flex items-center justify-center mx-auto mb-4">
              <HardHat className="w-7 h-7 text-danger" />
            </div>
            <h2 className="type-novel text-3xl text-bone mb-2">Access Denied</h2>
            <p className="text-bone-2 mb-6">You don't have permission to view this page.</p>
            <button
              onClick={() => navigate(getRoleDashboard(role))}
              className="orbital-primary min-h-11 border px-5 py-3 text-sm font-semibold transition-colors motion-reduce:transition-none"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="General Foreman Dashboard" hideHeader pageHeading>
      <div className="gf-orbital mx-auto w-full max-w-[1320px] bg-void px-5 pb-6 pt-3 sm:px-8 sm:pt-4">
        <style>{DASHBOARD_STYLES}</style>
        {/* Shared welcome header remains the single editorial title. */}
        <div className="orbital-welcome orbital-frame mb-4 border border-line-dark bg-surface-1 p-5 sm:mb-5 sm:p-6">
          <WelcomeHeader
            theme="purple"
            onSignOut={handleSignOut}
            subtitle="Oversee crew assignments, safety compliance, and equipment"
            roleBadgeText={role === "admin" ? "General Foreman · admin access" : "General Foreman"}
          />
        </div>

        {/* Main content area */}
        <div className="space-y-6 sm:space-y-8">
          {/* Announcements Section */}
          <ScrollReveal variant="fadeUp" delay={0}>
            <Suspense fallback={
              <div className="orbital-frame orbital-skeleton space-y-3 border border-line-dark bg-surface-1 p-5">
                <div className="h-3 w-32 bg-surface-3 rounded-none" />
                <div className="space-y-2">
                  <div className="h-3 w-full bg-surface-3 rounded-none" />
                  <div className="h-3 w-3/4 bg-surface-3 rounded-none" />
                </div>
              </div>
            }>
              <div className="orbital-paper orbital-frame min-w-0">
                <ThemedAnnouncementCard theme="purple" />
              </div>
            </Suspense>
          </ScrollReveal>

          {/* Common Features Section - single composition: job-site + foreman as one scene */}
          <ScrollReveal variant="fadeUp" delay={0.05}>
            <div className="space-y-3">
              <SectionLabel tone="purple" count={commonCards.length}>Common features</SectionLabel>
              <motion.div 
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3"
                variants={shouldReduceMotion ? undefined : staggerContainer}
                initial={false}
                animate="visible"
              >
                {commonCards.map((card) => (
                  <motion.div key={card.to} className="orbital-frame min-w-0 border border-line-dark bg-surface-1" variants={shouldReduceMotion ? undefined : staggerItem}>
                    <BrandedNavCard
                      title={card.title}
                      description={card.description}
                      icon={card.icon}
                      to={card.to}
                      variant="purple"
                      iconAsImage={card.iconAsImage}
                    />
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </ScrollReveal>

          {/* General Foreman Tools - 2-col asymmetric layout */}
          <ScrollReveal variant="fadeUp" delay={0.1}>
            <div className="space-y-3">
              <SectionLabel tone="purple">General Foreman tools</SectionLabel>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {/* Safety Compliance - hero card spanning 3 cols */}
                <Link
                  to="/general-foreman/safety-compliance"
                  className={`${PANEL} md:col-span-3 p-5 sm:p-6 group min-h-11 transition-colors duration-150 hover:border-ember motion-reduce:transition-none block`}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0">
                      <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-bone-2" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="type-novel text-xl sm:text-2xl font-semibold text-bone-50 group-hover:text-ember transition-colors">
                        Safety Compliance
                      </h3>
                      <p className="text-sm text-bone-2 mt-1 leading-relaxed">
                        Review JSA submissions, audit crew safety reports, and export compliance records.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-4 pt-3 border-t border-line-dark">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-bone-2">
                      <Shield className="w-3.5 h-3.5" aria-hidden />
                      JSA Review
                    </div>
                    <span className="font-mono text-[11px] text-bone-2 group-hover:text-ember transition-colors ml-auto">
                      View all &rarr;
                    </span>
                  </div>
                </Link>

                {/* Right column: 2 stacked smaller cards */}
                <div className="md:col-span-2 grid grid-cols-1 gap-3">
                  <Link
                    to="/crew-oversight"
                    className={`${PANEL} p-4 group min-h-11 transition-colors duration-150 hover:border-ember motion-reduce:transition-none block`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0">
                        <Users className="w-5 h-5 text-bone-2" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="type-novel text-sm text-bone group-hover:text-ember transition-colors">Crew Oversight</h4>
                        <p className="font-mono text-[11px] text-bone-2 mt-0.5">Monitor assignments and progress</p>
                      </div>
                    </div>
                  </Link>
                  <Link
                    to="/general-foreman/equipment-logs"
                    className={`${PANEL} p-4 group min-h-11 transition-colors duration-150 hover:border-ember motion-reduce:transition-none block`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0">
                        <Truck className="w-5 h-5 text-bone-2" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="type-novel text-sm text-bone group-hover:text-ember transition-colors">Equipment Logs</h4>
                        <p className="font-mono text-[11px] text-bone-2 mt-0.5">DVIR and inspections</p>
                      </div>
                    </div>
                  </Link>
                </div>
              </div>

              {/* Employee Attendance - full width card */}
              <Link
                to="/general-foreman/attendance"
                className={`${PANEL} p-4 group min-h-11 transition-colors duration-150 hover:border-ember motion-reduce:transition-none block`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0">
                    <CalendarCheck className="w-5 h-5 text-bone-2" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="type-novel text-sm text-bone group-hover:text-ember transition-colors">Employee Attendance</h4>
                    <p className="font-mono text-[11px] text-bone-2 mt-0.5">Track daily attendance for all crew members</p>
                  </div>
                  <span className="font-mono text-[11px] text-bone-2 group-hover:text-ember transition-colors flex-shrink-0 hidden sm:block">
                    Open &rarr;
                  </span>
                </div>
              </Link>
            </div>
          </ScrollReveal>

          {/* Safety Section - Side by Side on Desktop */}
          <ScrollReveal variant="fadeUp" delay={0.2}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Safety Incidents */}
              <div className="orbital-paper orbital-frame min-w-0">
                <SafetyIncidentsList onLogIncident={() => setShowIncidentModal(true)} />
              </div>
              
              {/* Safety leaderboard */}
              <div className="orbital-frame min-w-0 border border-line-dark bg-surface-1">
                <SafetyPointsLeaderboard
                theme="purple" 
                compact 
                maxEntries={5} 
                showAnalyticsLink={false}
                />
              </div>
            </div>
          </ScrollReveal>

          {/* Crew Status Analytics Section */}
          <ScrollReveal variant="fadeUp" delay={0.25}>
            <div className="orbital-frame orbital-metrics min-w-0">
              <CrewStatusAnalytics />
            </div>
          </ScrollReveal>

          {/* Push Notifications Toggle */}
          <ScrollReveal variant="fadeUp" delay={0.4}>
            <div className="flex justify-center">
              <EnableNotificationsButton variant="purple" />
            </div>
          </ScrollReveal>
        </div>
      </div>

      {/* Incident Logging Modal - portaled so it sits above layout */}
      {createPortal(
        <div className="gf-orbital orbital-modal">
          <IncidentLoggingModal
            isOpen={showIncidentModal}
            onClose={() => setShowIncidentModal(false)}
          />
        </div>,
        document.body
      )}
    </DashboardLayout>
  );
}
