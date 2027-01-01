import { lazy, ReactNode, Suspense } from "react";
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
  return (
    <div className="relative isolate h-dvh-safe w-full overflow-hidden pb-[calc(68px+env(safe-area-inset-bottom,0px))] font-body text-bone">
      <div
        data-scroll-container
        // The viewport ends above the 68px dock strip, so controls never cover
        // scrolling content. Extra end padding also clears focused last rows.
        // Padding is floored by the iOS safe-area insets (viewport-fit=cover) so
        // the InstrumentBar clears the status bar / Dynamic Island in standalone
        // mode and content never sits under the notch in landscape.
        className={`relative z-10 h-full overflow-y-auto overflow-x-hidden scroll-container scroll-smooth-touch scroll-pb-[calc(92px+env(safe-area-inset-bottom,0px))] motion-reduce:scroll-auto pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] lg:pl-[max(3rem,env(safe-area-inset-left))] lg:pr-[max(3rem,env(safe-area-inset-right))] ${
          hideHeader
            ? "pt-[env(safe-area-inset-top)]"
            : "pt-[max(0.25rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))]"
        } pb-[calc(92px+env(safe-area-inset-bottom,0px))]`}
      >
        {!hideHeader && (
          <InstrumentBar title={title} hideTitle={pageHeading} className="mx-auto mb-2 w-full max-w-[1320px] sm:mb-6" />
        )}

        <main className="relative mx-auto flex w-full min-w-0 max-w-[1320px] flex-col items-center justify-start pb-8">
          {title && !pageHeading && <h1 className="sr-only">{title}</h1>}
          {children}
        </main>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[calc(68px+env(safe-area-inset-bottom,0px))] border-t border-line-dark bg-void" />

      <Suspense fallback={null}>
        <CertificationResultOverlay />
      </Suspense>
    </div>
  );
}
