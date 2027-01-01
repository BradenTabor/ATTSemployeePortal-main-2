/**
 * ReturnButton — the CANOPY return dock.
 *
 * One dock for "get me out of here": a solid bottom bar at every viewport,
 * with square navigation controls left and reward shortcuts right —
 * Back (in-app history, else the role home) and the role dashboard.
 *
 * It is mounted once at the router root (outside <Routes>) so it survives
 * route transitions and never inherits a PageWrapper transform, which would
 * otherwise turn `position: fixed` into "absolute inside the animating page"
 * and let the dock drift or disappear mid-transition. It deliberately stays
 * inside the app shell's stacking context (not portaled to <body>) so
 * body-portaled modal overlays continue to cover it.
 */

import { memo, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Home } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getRoleDashboard } from "../lib/navigation";
import { getDeviceCapabilities } from "../lib/mobilePerf";
import { cn } from "../lib/utils";
import { EASE_CANOPY } from "../motion/presets";

/** Routes that render outside the authenticated shell or deliberately gate the dashboard. */
const HIDDEN_PREFIXES = ["/reset-password", "/verify/", "/safety-briefing"];

/**
 * The Daily JSA wizard is a full-screen `fixed inset-0` app with its own
 * always-visible top-bar Back and a fixed Prev/Save/Next footer that the dock
 * would sit on top of. Tree Felling JSA is a normal in-flow page and keeps it.
 */
function isFullScreenWizard(path: string): boolean {
  if (path.startsWith("/forms/jsa/tree-felling")) return false;
  return path === "/forms/jsa" || path.startsWith("/forms/jsa/");
}

interface DockPlan {
  homeTarget: string;
  /** Full destination name for the accessible label */
  homeLabel: string;
  /** Compact label shown on wider screens next to the home glyph */
  homeShort: string;
  /** Back is meaningless on the role home itself */
  showBack: boolean;
}

function planDock(role: string | null | undefined, path: string): DockPlan | null {
  if (path === "/" || HIDDEN_PREFIXES.some((p) => path.startsWith(p)) || isFullScreenWizard(path)) {
    return null;
  }

  const home = getRoleDashboard(role);
  if (path === home) {
    // The admin hub is its own home; the main crew dashboard is the way out.
    if (role === "admin") {
      return { homeTarget: "/dashboard", homeLabel: "Main Dashboard", homeShort: "Main", showBack: false };
    }
    return null;
  }

  return role === "admin"
    ? { homeTarget: home, homeLabel: "Admin Dashboard", homeShort: "Admin", showBack: true }
    : { homeTarget: home, homeLabel: "Dashboard", homeShort: "Dashboard", showBack: true };
}

const SEGMENT =
  "relative flex h-11 min-w-[44px] items-center gap-2 rounded-none font-mono text-[11px] lg:text-sm uppercase tracking-[0.12em] " +
  "text-bone transition-colors duration-150 ease-canopy hover:bg-surface-3 hover:text-ember active:bg-surface-2 " +
  "motion-reduce:transition-none";

// Mounted once with the router-root dock, even on routes where it is hidden.
// Keep every consumer (shell, document spacer and reward shortcuts) on the
// same responsive geometry, including the mobile home-indicator inset.
const DOCK_GEOMETRY = `
  :root {
    --canopy-dock-height: calc(52px + env(safe-area-inset-bottom, 0px));
    --canopy-dock-inset: calc(4px + env(safe-area-inset-bottom, 0px));
    --canopy-dock-clearance: calc(var(--canopy-dock-height) + 48px);
  }
  @media (min-width: 1024px) {
    :root {
      --canopy-dock-height: calc(44px + env(safe-area-inset-bottom, 0px));
      --canopy-dock-inset: env(safe-area-inset-bottom, 0px);
    }
  }
  /* Paint the shared hairline inside the opaque bar, never over paper. */
  .canopy-return-dock::before {
    top: 0;
    bottom: auto;
  }
`;

function ReturnButtonComponent() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { role, session, loading } = useAuth();

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reduce = caps.prefersReducedMotion;

  const plan = useMemo(
    () => (session && !loading ? planDock(role, pathname) : null),
    [session, loading, role, pathname]
  );

  const goBack = useCallback(() => {
    // React Router keeps its own history index; on the first entry (deep link /
    // PWA launch) there is nothing in-app to pop, so fall back to the role home.
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(plan?.homeTarget ?? getRoleDashboard(role));
  }, [navigate, plan, role]);

  const goHome = useCallback(() => {
    if (plan) navigate(plan.homeTarget);
  }, [navigate, plan]);

  return (
    <>
      <style>{DOCK_GEOMETRY}</style>
      {/* DashboardLayout reserves space inside its own scroll viewport. Other
          pages need an in-flow spacer so their final controls clear the dock. */}
      {plan && (
        <div
          aria-hidden="true"
          className="h-[var(--canopy-dock-clearance)] shrink-0 [body:has([data-scroll-container])_&]:hidden"
        />
      )}
      <AnimatePresence>
        {plan && (
          <motion.nav
            key="return-dock"
            aria-label="Return navigation"
            data-testid="return-dock"
            className="canopy-return-dock fixed inset-x-0 bottom-0 z-40 flex h-[var(--canopy-dock-height)] items-center bg-void pb-[env(safe-area-inset-bottom,0px)] pl-[max(12px,env(safe-area-inset-left,0px))] pr-[calc(116px+env(safe-area-inset-right,0px))]"
            initial={reduce ? false : { opacity: 1, y: 12 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: reduce ? 0.15 : 0.45, ease: EASE_CANOPY }}
          >
            <div className="relative flex items-stretch rounded-none border-x border-line-dark bg-void">
              <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
              <span aria-hidden="true" className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-bone-2" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b border-l border-bone-2" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone-2" />

              {plan.showBack && (
                <>
                  <button
                    type="button"
                    onClick={goBack}
                    aria-label="Go back"
                    data-testid="return-dock-back"
                    className={cn(SEGMENT, "group/back pl-3.5 pr-4")}
                  >
                    <ArrowLeft
                      className="h-4 w-4 text-bone-2 transition-transform duration-150 ease-canopy motion-safe:group-hover/back:-translate-x-0.5"
                      aria-hidden
                    />
                    Back
                  </button>
                  <span aria-hidden className="my-2.5 w-px bg-line-dark" />
                </>
              )}

              <button
                type="button"
                onClick={goHome}
                aria-label={`Return to ${plan.homeLabel}`}
                title={`Return to ${plan.homeLabel}`}
                data-testid="return-dock-home"
                className={cn(SEGMENT, plan.showBack ? "px-3.5 lg:pr-4" : "pl-3.5 pr-4")}
              >
                <Home className="h-4 w-4 text-bone-2" aria-hidden />
                <span className={plan.showBack ? "hidden lg:inline" : undefined}>{plan.homeShort}</span>
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}

export default memo(ReturnButtonComponent);
