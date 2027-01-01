import { lazy, ReactNode, Suspense, useLayoutEffect, useRef } from "react";
import { InstrumentBar } from "../components/canopy/InstrumentBar";

// Only renders when a graded test result is waiting; keep its hooks/UI out of the startup bundle.
const CertificationResultOverlay = lazy(() =>
  import("../components/certifications/CertificationResultOverlay").then((m) => ({
    default: m.CertificationResultOverlay,
  }))
);

interface DashboardLayoutProps {
  title?: string;
  children: ReactNode;
  hideHeader?: boolean;
  /** When true, the page renders the visible document <h1>; layout shows logo only (no duplicate title). */
  pageHeading?: boolean;
}

/**
 * DashboardLayout — the CANOPY shell.
 *
 *   ┌───────────────────────────────────────────┐
 *   │ Understory (WebGL atmosphere) — rendered  │
 *   │ ONCE by <AppAtmosphere> in App.tsx so the │
 *   │ shader survives route changes.            │
 *   │  ┌─────────────────────────────────────┐  │
 *   │  │ InstrumentBar                       │  │
 *   │  │ ───────── hairline ─────────        │  │
 *   │  │ <main>                              │  │
 *   │  └─────────────────────────────────────┘  │
 *   │  ◐ Return dock (mounted at router root)   │
 *   └───────────────────────────────────────────┘
 *
 * Height uses the dynamic viewport (100dvh) so the scroll container never
 * hides its last rows behind the mobile browser toolbar. The return dock is
 * rendered once by <AnimatedRoutes> so it stays fixed through route
 * transitions instead of remounting with each page.
 */
export default function DashboardLayout({
  title,
  children,
  hideHeader = false,
  pageHeading = false,
}: DashboardLayoutProps) {
  const layoutRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const layout = layoutRef.current;
    const header = headerRef.current;
    if (!layout || !header || hideHeader) return;

    // Include the border, optional desktop title and iOS safe area in every
    // sticky consumer's offset. CSS provides the first-paint fallback.
    const measureHeader = () => {
      layout.style.setProperty("--app-header-h", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    };
    measureHeader();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measureHeader);
    observer?.observe(header);
    window.addEventListener("resize", measureHeader);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measureHeader);
      layout.style.removeProperty("--app-header-h");
    };
  }, [hideHeader]);

  return (
    <div
      ref={layoutRef}
      className={`relative isolate h-dvh-safe w-full overflow-hidden font-body text-bone [--canopy-dock-clearance:calc(var(--canopy-dock-height)+48px)] [--app-section-rail-top:var(--app-header-h)] [--app-section-rail-desktop-top:calc(var(--app-header-h)+16px)] ${hideHeader ? "[--app-header-h:0px]" : "[--app-header-h:calc(56px+env(safe-area-inset-top,0px))] sm:[--app-header-h:calc(64px+env(safe-area-inset-top,0px))]"}`}
    >
      <div
        data-scroll-container
        // Keep the scroll viewport full-height; content passes cleanly under
        // the solid dock. Main owns the matching bottom padding so final rows
        // and focused fields clear the dock, safe area and 48px breathing room.
        // Safe-area top padding belongs inside the opaque header so its
        // background always paints from y=0, including in standalone mode.
        className="relative z-10 h-full overflow-y-auto overflow-x-hidden scroll-container scroll-smooth-touch scroll-pb-[var(--canopy-dock-clearance)] motion-reduce:scroll-auto"
      >
        {!hideHeader && (
          <InstrumentBar ref={headerRef} title={title} hideTitle={pageHeading} className="pl-[max(1.25rem,env(safe-area-inset-left,0px))] pr-[max(1.25rem,env(safe-area-inset-right,0px))] pt-[env(safe-area-inset-top,0px)] lg:pl-[max(3rem,env(safe-area-inset-left,0px))] lg:pr-[max(3rem,env(safe-area-inset-right,0px))]" />
        )}

        <main className={`relative z-0 mx-auto flex w-full min-w-0 max-w-[calc(1320px+2.5rem)] flex-col items-center justify-start pl-[max(1.25rem,env(safe-area-inset-left,0px))] pr-[max(1.25rem,env(safe-area-inset-right,0px))] pb-[calc(var(--canopy-dock-clearance)+2rem)] lg:max-w-[calc(1320px+6rem)] lg:pl-[max(3rem,env(safe-area-inset-left,0px))] lg:pr-[max(3rem,env(safe-area-inset-right,0px))] ${hideHeader ? "pt-[env(safe-area-inset-top,0px)]" : "pt-2 sm:pt-6"}`}>
          {title && !pageHeading && <h1 className="sr-only">{title}</h1>}
          {children}
        </main>
      </div>

      <Suspense fallback={null}>
        <CertificationResultOverlay />
      </Suspense>
    </div>
  );
}
