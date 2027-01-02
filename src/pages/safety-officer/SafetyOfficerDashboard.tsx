import { useMemo, useCallback, Suspense, lazy, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, Link } from "react-router-dom";
import { Shield, ShieldCheck, FileText, ClipboardCheck, FileBarChart, ChevronDown } from "lucide-react";
import IncidentLoggingModal from "../../components/admin/IncidentLoggingModal";
import SafetyIncidentsList from "../../components/admin/SafetyIncidentsList";
import { motion, AnimatePresence } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { SAFETY_OFFICER_NAV_CARDS, getCommonNavCards } from "../../components/admin/adminNavConfig";
import { useAuth } from "../../contexts/AuthContext";
import { getRoleDashboard } from "../../lib/navigation";
import { WelcomeHeader } from "../../components/dashboard/WelcomeHeader";
import BrandedNavCard from "../../components/BrandedNavCard";
import { EnableNotificationsButton } from "../../components/notifications";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { logger } from "../../lib/logger";
import { useMotionConfig } from "../../motion/hooks";
import { DashboardCardThemeProvider } from "../../contexts/DashboardCardThemeContext";
import { useInspectionReadinessStatus } from "../../hooks/queries/useInspectionReadinessStatus";
import { use300ACertification } from "../../hooks/queries/useOSHA300A";

import DaysSinceIncident from "../../components/dashboard/DaysSinceIncident";
import ComplianceRatesWidget from "../../components/dashboard/ComplianceRatesWidget";
import RiskScoreWidget from "../../components/dashboard/RiskScoreWidget";
import CertExpirationWarnings from "../../components/dashboard/CertExpirationWarnings";
import OverdueFormAlerts from "../../components/dashboard/OverdueFormAlerts";
import IncidentTrendChart from "../../components/dashboard/IncidentTrendChart";
import BodyPartHeatMap from "../../components/dashboard/BodyPartHeatMap";
import CrewSiteOverview from "../../components/dashboard/CrewSiteOverview";
import SafetyFlagsWidget from "../../components/dashboard/SafetyFlagsWidget";

import PostingReminder from "../../components/safety/PostingReminder";
import RapidReportingTimer from "../../components/safety/RapidReportingTimer";
import CorrectiveActionList from "../../components/safety/CorrectiveActionList";
import NearMissTrend from "../../components/safety/NearMissTrend";
import NearMissCategoryBreakdown from "../../components/safety/NearMissCategoryBreakdown";
import { SectionLabel } from "./components";

const ThemedAnnouncementCard = lazy(() => import("../../components/ThemedAnnouncementCard"));

const CURRENT_YEAR = new Date().getFullYear();

const STATUS_DOT: Record<string, string> = {
  compliant: "orbital-status",
  warning: "orbital-status orbital-status-warning",
  "non-compliant": "orbital-status orbital-status-danger",
};

// Local presentation boundary for independently owned dashboard widgets.
const DASHBOARD_STYLES = `
  .safety-orbital {
    --dashboard-panel: var(--surface-1);
    --dashboard-text: var(--bone);
    --dashboard-muted: var(--bone-2);
    --dashboard-line: var(--line-dark);
    color: var(--dashboard-text);
  }
  .safety-orbital .orbital-paper {
    --dashboard-panel: var(--paper);
    --dashboard-text: var(--ink);
    --dashboard-muted: var(--ink-2);
    --dashboard-line: var(--line-light);
    color: var(--dashboard-text);
    background-color: var(--dashboard-panel);
  }
  .safety-orbital :where([class*="rounded-"]) { border-radius: 0 !important; }
  .safety-orbital :where(img[class*="rounded-full"], .orbital-status) { border-radius: 50% !important; }
  .safety-orbital :where([class*="shadow"], [class*="backdrop-blur"]) {
    box-shadow: none !important; backdrop-filter: none !important;
  }
  .safety-orbital :where([class*="gradient"], [style*="gradient"], .animate-shimmer) {
    background-image: none !important;
  }
  .safety-orbital :where([class*="bg-["], [class*="bg-purple"], [class*="bg-rose"], [class*="bg-emerald"], [class*="bg-green"], [class*="bg-verdant"], [class*="bg-lime"], [class*="bg-orange"], [class*="bg-amber"], [class*="bg-yellow"], [class*="bg-blue"], [class*="bg-white"], [class*="bg-ink"], [class*="bg-black"], [class*="bg-surface"]) {
    background-color: var(--dashboard-panel) !important;
  }
  .safety-orbital :where([class*="border-"]) { border-color: var(--dashboard-line); }
  .safety-orbital :where([class*="text-white"], [class*="text-bone"], [class*="text-gray"], [class*="text-slate"], [class*="text-purple"], [class*="text-emerald"], [class*="text-green"], [class*="text-verdant"], [class*="text-lime"], [class*="text-orange"], [class*="text-amber"], [class*="text-yellow"]) {
    color: var(--dashboard-muted) !important;
  }
  .safety-orbital :where(.text-transparent, [class*="title-gradient"]) {
    color: var(--dashboard-text) !important; -webkit-text-fill-color: currentColor;
  }
  .safety-orbital :where(h1, h2, h3, h4, strong) { color: var(--dashboard-text) !important; }
  .safety-orbital :where([class*="text-rose"], [class*="text-red"], .text-danger) { color: var(--danger) !important; }
  .safety-orbital :where([class*="text-blue"], [class*="text-sky"], .text-blueprint) { color: var(--blueprint) !important; }
  .safety-orbital :where(.font-mono, .type-instrument, [class*="text-[10px]"], [class*="text-[11px]"]) {
    font-family: var(--font-mono); font-size: 11px; line-height: 1.5;
    letter-spacing: .1em;
  }
  .safety-orbital :where(.type-numeric, .tabular-nums, [class*="text-3xl"], [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]):not(h1):not(h2):not(h3) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums;
    letter-spacing: -.03em;
  }
  .safety-orbital .orbital-welcome :is(h1, h2) {
    font-family: var(--font-novel); font-size: clamp(1.75rem, 4vw, 3.25rem);
    font-weight: 700; letter-spacing: -.035em; line-height: 1.05;
  }
  .safety-orbital .orbital-welcome :is(.type-editorial, .type-editorial-alt, em) {
    font-family: var(--font-editorial-alt); font-style: italic; font-weight: 400;
  }
  .safety-orbital :where(button, a) {
    min-height: 44px; touch-action: manipulation;
    transition-property: color, background-color, border-color;
  }
  .safety-orbital :is(a, button, input, select, textarea):focus-visible { outline: 2px solid var(--ember); outline-offset: 2px; }
  .safety-orbital :where(button) { color: var(--dashboard-text); border-color: var(--dashboard-line); }
  .safety-orbital :where(button, a):hover { border-color: var(--ember); }
  .safety-orbital .orbital-primary:hover { background-color: #ff5a1f !important; }
  .safety-orbital .orbital-status { background-color: var(--verdant) !important; }
  .safety-orbital .orbital-status-warning { background-color: var(--amber) !important; }
  .safety-orbital .orbital-status-danger { background-color: var(--danger) !important; }
  .safety-orbital .orbital-frame { position: relative; }
  .safety-orbital .orbital-frame::after {
    content: ''; pointer-events: none; position: absolute; inset: -1px;
    border: 1px solid currentColor; opacity: .55;
    clip-path: polygon(0 0, 8px 0, 8px 1px, calc(100% - 8px) 1px, calc(100% - 8px) 0, 100% 0, 100% 8px, calc(100% - 1px) 8px, calc(100% - 1px) calc(100% - 8px), 100% calc(100% - 8px), 100% 100%, calc(100% - 8px) 100%, calc(100% - 8px) calc(100% - 1px), 8px calc(100% - 1px), 8px 100%, 0 100%, 0 calc(100% - 8px), 1px calc(100% - 8px), 1px 8px, 0 8px);
  }
  .safety-orbital .orbital-skeleton :where([class*="bg-"]) { background-color: rgb(228 234 225 / .2) !important; }
  .safety-orbital .orbital-skeleton, .safety-orbital .orbital-skeleton * { animation: none !important; }
  .safety-orbital .orbital-paper :where([class*="bg-"]) { background-color: var(--paper) !important; }
  .safety-orbital .orbital-paper :where(p, span, a, button, label, li) { color: var(--dashboard-text); }

  .safety-orbital :is(.anim-glint, .emergency-glow-pulse)::after { display: none; }
  .safety-orbital .orbital-paper :where([class*="border-"]) { border-color: var(--line-light) !important; }
  .safety-orbital :is(.cta-ember, .orbital-primary) {
    background-color: var(--ember) !important; border-color: var(--ember) !important;
    color: var(--void) !important;
  }
  .safety-orbital :is(.cta-ember, .orbital-primary) * { color: inherit !important; }
  .safety-orbital :is([aria-selected="true"], [aria-pressed="true"]) {
    background-color: rgb(255 61 0 / .1) !important; border-color: var(--ember) !important;
    color: var(--ember) !important;
  }
  .safety-orbital :is([aria-selected="true"], [aria-pressed="true"]) * { color: var(--ember) !important; }
  .safety-orbital :is(a, button):hover :is(h3, h4) { color: var(--ember) !important; }
  .safety-orbital :is(span, div):is([class~="h-1.5"], [class~="h-2"], [class~="h-2.5"]):is([class*="bg-emerald"], [class*="bg-verdant"], [class*="bg-green"]) {
    border-radius: 50% !important; background-color: var(--verdant) !important;
  }
  .safety-orbital :where([role="progressbar"]) { background-color: var(--blueprint) !important; }
  .safety-orbital :where([class*="fill-emerald"], [class*="fill-green"], [class*="fill-lime"]) { fill: var(--blueprint); }
  .safety-orbital :where([class*="stroke-emerald"], [class*="stroke-green"], [class*="stroke-lime"]) { stroke: var(--blueprint); }
  .safety-orbital .orbital-frame:empty { display: none; }
  .safety-orbital .orbital-paper :where(input, textarea, select) {
    min-height: 44px; border: 1px solid var(--line-light); border-radius: 0;
    background-color: var(--paper); color: var(--ink); color-scheme: light;
  }
  .safety-orbital .orbital-paper :where(input, textarea)::placeholder { color: var(--ink-2); }
  .safety-orbital :where([role="alert"]) { border-color: var(--danger); }
  .safety-orbital :where([role="alert"]) :is(p, span) { color: var(--danger); }
  .safety-orbital .orbital-welcome :is(h1, h2) { color: var(--bone); }
  .safety-orbital .orbital-welcome :is(h1, h2) em { color: var(--bone); }

  .safety-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover {
    border-color: var(--ember) !important; background-color: #e6e4df !important;
  }
  .safety-orbital .orbital-paper :is(a, button):not(:disabled):not([aria-disabled="true"]):hover :is(h3, h4, span, svg) {
    color: var(--ember) !important;
  }
  .safety-orbital .orbital-metrics :where(.type-numeric, [class*="text-4xl"], [class*="text-5xl"], [class*="text-6xl"]) {
    font-family: var(--font-numeric); font-variant-numeric: tabular-nums; letter-spacing: -.03em;
  }
  .safety-orbital :where(select) {
    min-height: 44px; appearance: none; padding-right: 2.25rem;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%238a9a8e' stroke-width='1.5'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E") !important;
    background-position: right .75rem center; background-repeat: no-repeat; background-size: 1rem;
  }
  .safety-orbital :is(button, input, select, textarea):disabled {
    background-color: transparent !important; color: var(--dashboard-muted) !important;
    border: 1px dashed var(--dashboard-line) !important;
  }
  @media (max-width: 639px) {
    .safety-orbital :where(.grid, .flex, section, article) { min-width: 0; }
    .safety-orbital :where(p, h1, h2, h3, h4) { overflow-wrap: anywhere; }
    .safety-orbital .orbital-welcome :is(h1, h2) { font-size: clamp(1.75rem, 7vw, 2.5rem); }
  }
  @media (prefers-reduced-motion: reduce) {
    .safety-orbital *, .safety-orbital *::before, .safety-orbital *::after {
      animation: none !important; transition: none !important;
      transform: none !important; filter: none !important;
    }
  }
`;

export default function SafetyOfficerDashboard() {
  const { role, setSession, signOut } = useAuth();
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [commonCollapsed, setCommonCollapsed] = useState(true);
  const shouldReduceMotion = caps.prefersReducedMotion || caps.isLowEnd;
  const commonCards = useMemo(() => getCommonNavCards("redwhite"), []);
  const { variants } = useMotionConfig();
  const inspectionStatus = useInspectionReadinessStatus();
  const { data: osha300aCert } = use300ACertification(CURRENT_YEAR - 1);

  const handleSignOut = useCallback(async () => {
    try {
      setSession(null);
      await signOut();
      navigate("/", { replace: true });
    } catch (error) {
      logger.error("[SafetyOfficerDashboard] Sign out failed:", error);
    }
  }, [navigate, setSession, signOut]);

  if (role !== "safety_officer" && role !== "admin") {
    return (
      <DashboardLayout title="Access Denied">
        <div className="safety-orbital mx-auto flex min-h-[50vh] w-full max-w-[1320px] items-center justify-center px-5 py-6 sm:px-8">
          <div className="orbital-frame w-full max-w-md border border-line-dark bg-surface-1 p-6 text-left sm:p-8">
            <style>{DASHBOARD_STYLES}</style>
            <div className="w-16 h-16 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center mx-auto mb-5">
              <Shield className="w-8 h-8 text-danger" aria-hidden />
            </div>
            <h2 className="type-novel text-3xl text-bone mb-2">Access Denied</h2>
            <p className="text-bone-2 text-sm mb-6">You don&apos;t have permission to view this page.</p>
            <button
              onClick={() => navigate(getRoleDashboard(role))}
              className="orbital-primary rounded-none min-h-11 border px-5 py-3 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Safety Officer Dashboard" pageHeading>
      <div className="safety-orbital relative mx-auto w-full max-w-[1320px] px-5 pb-6 pt-3 sm:px-8 sm:pt-4">
        <style>{DASHBOARD_STYLES}</style>

        <div className="relative z-10">
          <DashboardCardThemeProvider cardClass="orbital-frame rounded-none border border-line-dark bg-surface-1" subtleClass="rounded-none border border-line-dark bg-surface-2">
          <div className="orbital-welcome orbital-frame relative mb-5 border border-line-dark bg-surface-1 p-5 sm:p-7">
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">01 / Safety operations</p>
            <WelcomeHeader
              theme="redwhite"
              onSignOut={handleSignOut}
              subtitle="Monitor safety compliance, track incidents, and protocols"
              roleBadgeText={role === "admin" ? "Safety Officer · admin access" : "Safety Officer"}
            />
          </div>

          <div className="space-y-6 sm:space-y-8">
            {/* Quick access — spotlight command bar */}
            <div className="space-y-3">
              <SectionLabel className="px-0.5">Quick access</SectionLabel>
              <nav className="orbital-paper orbital-frame grid grid-cols-1 gap-px border border-line-light sm:grid-cols-3" aria-label="Quick access">
                <Link
                  to="/emergency-action-plan"
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset"
                >
                  <FileText className="w-4 h-4 text-bone-2 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-bone block leading-snug">Emergency Action Plan</span>
                    <span className="font-mono text-[11px] text-bone-2">Reference doc</span>
                  </div>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT.compliant}`} aria-label="Available" />
                </Link>
                <Link
                  to="/inspection-readiness"
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper-3 border-t sm:border-t-0 sm:border-l border-line-light transition-colors duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset"
                >
                  <ClipboardCheck className="w-4 h-4 text-bone-2 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-bone block leading-snug">Inspection Readiness</span>
                    <span className="font-mono text-[11px] text-bone-2 tabular-nums">
                      {inspectionStatus.isLoading ? "..." : `${inspectionStatus.compliant}/${inspectionStatus.compliant + inspectionStatus.warning + inspectionStatus.nonCompliant}`}
                    </span>
                  </div>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[inspectionStatus.aggregate]}`} aria-label={inspectionStatus.aggregate} />
                </Link>
                <Link
                  to="/safety-officer/osha-300a"
                  className="flex items-center gap-3 px-4 py-3.5 hover:bg-paper-3 border-t sm:border-t-0 sm:border-l border-line-light transition-colors duration-150 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset"
                >
                  <FileBarChart className="w-4 h-4 text-bone-2 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-bone block leading-snug">OSHA 300A Summary</span>
                    <span className="font-mono text-[11px] text-bone-2">
                      {osha300aCert ? "Certified" : "Not certified"}
                    </span>
                  </div>
                  <span className={`w-2 h-2 rounded-full shrink-0 ${osha300aCert ? STATUS_DOT.compliant : STATUS_DOT.warning}`} aria-label={osha300aCert ? "Certified" : "Not certified"} />
                </Link>
              </nav>
            </div>

            {/* Critical alerts — region always present (a11y + E2E). When both
                widgets render nothing (no active deadlines / outside posting
                window) the grid collapses via :empty and a calm "all clear"
                line shows in its place — pure CSS, no duplicated query logic. */}
            <section className="space-y-3" aria-label="Critical alerts">
              <SectionLabel className="px-0.5">Critical alerts</SectionLabel>
              <div className="peer grid grid-cols-1 gap-3 [&:empty]:hidden">
                <RapidReportingTimer />
                <PostingReminder />
              </div>
              <div className="orbital-frame hidden peer-[:empty]:flex items-center gap-2.5 rounded-none border border-line-dark bg-surface-1 px-4 py-3">
                <span className="orbital-status h-2 w-2 shrink-0" aria-hidden /><ShieldCheck className="w-4 h-4 text-bone-2 shrink-0" aria-hidden />
                <span className="text-sm text-bone-2">No active reporting deadlines — all clear.</span>
              </div>
            </section>

            {/* At a glance — hero KPI band (single deliberate motion moment) */}
            <section className="space-y-3" aria-label="Key metrics">
              <SectionLabel className="px-0.5">At a glance</SectionLabel>
              <motion.div
                className="orbital-metrics grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr]"
                variants={shouldReduceMotion ? undefined : variants.staggerContainer}
                initial={false}
                animate={shouldReduceMotion ? undefined : "visible"}
              >
                <motion.div variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                  <DaysSinceIncident />
                </motion.div>
                <motion.div variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                  <RiskScoreWidget />
                </motion.div>
                <motion.div variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                  <ComplianceRatesWidget />
                </motion.div>
                <motion.div variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                  <SafetyFlagsWidget />
                </motion.div>
                <motion.div
                  variants={shouldReduceMotion ? undefined : variants.staggerItem}
                  className="sm:col-span-2 lg:col-span-2"
                >
                  <CertExpirationWarnings />
                </motion.div>
              </motion.div>
            </section>

            {/* Action items */}
            <section className="space-y-3" aria-label="Actionable lists">
              <SectionLabel className="px-0.5">Action items</SectionLabel>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="orbital-paper orbital-frame min-w-0">
                  <OverdueFormAlerts />
                </div>
                <div className="orbital-paper orbital-frame min-w-0">
                  <CorrectiveActionList />
                </div>
              </div>
            </section>

            {/* Trends & analytics */}
            <section className="space-y-3" aria-label="Analytics">
              <SectionLabel className="px-0.5">Trends &amp; analytics</SectionLabel>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <IncidentTrendChart />
                <div className="space-y-3">
                  <NearMissTrend />
                  <NearMissCategoryBreakdown />
                </div>
              </div>
            </section>

            {/* Operations — detailed views */}
            <section className="space-y-3" aria-label="Detailed views">
              <SectionLabel className="px-0.5">Operations</SectionLabel>
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
                <CrewSiteOverview />
                <BodyPartHeatMap />
                <div className="lg:col-span-2 xl:col-span-1">
                  <div className="orbital-paper orbital-frame min-w-0">
                    <SafetyIncidentsList onLogIncident={() => setShowIncidentModal(true)} />
                  </div>
                </div>
              </div>
            </section>

            {/* Announcements */}
            <Suspense
              fallback={
                <div role="status" aria-label="Loading announcements" className="orbital-frame orbital-skeleton space-y-3 border border-line-dark bg-surface-1 p-4">
                  <div className="h-3 w-24 bg-bone/20 rounded-none" aria-hidden />
                  <div className="h-3 w-full bg-bone/20 rounded-none" aria-hidden />
                </div>
              }
            >
              <div className="orbital-paper orbital-frame min-w-0">
                <ThemedAnnouncementCard theme="redwhite" />
              </div>
            </Suspense>

            {/* Navigation — Safety Tools */}
            <div className="space-y-3">
              <SectionLabel className="px-0.5">Safety Tools</SectionLabel>
              <motion.div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                variants={shouldReduceMotion ? undefined : variants.staggerContainer}
                initial={false}
                animate="visible"
              >
                {SAFETY_OFFICER_NAV_CARDS.map((card) => (
                  <motion.div key={card.to} className="orbital-frame min-w-0 border border-line-dark bg-surface-1" variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                    <BrandedNavCard
                      title={card.title}
                      description={card.description}
                      icon={card.icon}
                      to={card.to}
                      variant="redwhite"
                      comingSoon={card.comingSoon}
                    />
                  </motion.div>
                ))}
              </motion.div>
            </div>

            {/* Common Features — collapsed by default */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setCommonCollapsed((v) => !v)}
                className="flex min-h-11 w-full items-center justify-between gap-2 border border-line-dark bg-surface-1 p-4 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ember rounded-none"
                aria-expanded={!commonCollapsed}
              >
                <SectionLabel className="px-0.5" count={commonCards.length}>Common Features</SectionLabel>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-bone-2 transition-transform duration-150 motion-reduce:transition-none ${commonCollapsed ? "" : "rotate-180"}`}
                  aria-hidden
                />
              </button>
              <AnimatePresence initial={false}>
                {!commonCollapsed && (
                  <motion.div
                    key="common-features"
                    initial={shouldReduceMotion ? false : { height: 0, opacity: 1 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: shouldReduceMotion ? 0.1 : 0.25, ease: [0.25, 0.1, 0.25, 1] }}
                    className="overflow-hidden"
                  >
                    <motion.div
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1"
                      variants={shouldReduceMotion ? undefined : variants.staggerContainer}
                      initial={false}
                      animate="visible"
                    >
                      {commonCards.map((card) => (
                        <motion.div key={card.to} className="orbital-frame min-w-0 border border-line-dark bg-surface-1" variants={shouldReduceMotion ? undefined : variants.staggerItem}>
                          <BrandedNavCard
                            title={card.title}
                            description={card.description}
                            icon={card.icon}
                            to={card.to}
                            variant="redwhite"
                            iconAsImage={card.iconAsImage}
                          />
                        </motion.div>
                      ))}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex justify-center pt-4">
              <EnableNotificationsButton variant="redwhite" />
            </div>
          </div>
          </DashboardCardThemeProvider>
        </div>
      </div>

      {createPortal(
        <IncidentLoggingModal isOpen={showIncidentModal} onClose={() => setShowIncidentModal(false)} />,
        document.body
      )}
    </DashboardLayout>
  );
}
