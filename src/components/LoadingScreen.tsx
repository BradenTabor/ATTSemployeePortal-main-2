import { memo } from "react";

interface LoadingScreenProps {
  message?: string;
}

/** A single signal rail; reduced-motion users get a static ember segment. */
export function LoadingRail() {
  return (
    <div aria-hidden="true" className="relative h-px w-full overflow-hidden bg-line-dark">
      <span className="absolute inset-y-0 left-0 w-1/4 bg-ember motion-safe:animate-[loading-sweep_1.8s_linear_infinite]" />
    </div>
  );
}

/** Shared geometry for session restoration and lazy route content. No fake data. */
export function RouteSkeleton({ pathname, showHeading = true }: { pathname: string; showHeading?: boolean }) {
  const isDashboard = pathname === "/admin" || pathname.endsWith("dashboard");
  const isGrid = pathname === "/forms" || pathname === "/resources";
  const isForm = pathname.startsWith("/dashboard/forms/") || pathname.startsWith("/forms/") || pathname === "/settings";

  return (
    <div aria-hidden="true" className="w-full min-w-0 space-y-6">
      {showHeading && (
        <div className="space-y-4 border-b border-line-dark py-6 sm:py-10">
          <div className="h-3 w-32 bg-surface-3" />
          <div className="h-10 w-3/4 max-w-lg bg-surface-3 sm:h-14" />
          <div className="h-3 w-1/2 max-w-sm bg-surface-2" />
        </div>
      )}

      {isDashboard && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="space-y-5 border border-line-dark bg-surface-1 p-5">
              <div className="h-3 w-2/3 bg-surface-3" />
              <div className="h-10 w-1/2 bg-surface-3" />
              <div className="h-3 w-3/4 bg-surface-2" />
            </div>
          ))}
        </div>
      )}

      {isGrid ? (
        <>
          <div className="h-12 w-full border border-line-dark bg-surface-1" />
          <div className="flex flex-wrap gap-2">
            {["w-20", "w-28", "w-24"].map((width) => (
              <div key={width} className={`h-11 border border-line-dark bg-surface-1 ${width}`} />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="space-y-5 border border-line-dark bg-surface-1 p-6">
                <div className="h-10 w-10 border border-line-dark bg-surface-2" />
                <div className="h-5 w-2/3 bg-surface-3" />
                <div className="h-3 w-full bg-surface-2" />
                <div className="h-3 w-3/4 bg-surface-2" />
              </div>
            ))}
          </div>
        </>
      ) : isForm ? (
        <div className="grid gap-6 border border-line-dark bg-surface-1 p-5 sm:grid-cols-2 sm:p-8">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="space-y-3">
              <div className="h-3 w-1/3 bg-surface-3" />
              <div className="h-12 border border-line-dark bg-void" />
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-line-dark border border-line-dark bg-surface-1">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="space-y-4 p-5 sm:p-6">
              <div className="h-4 w-1/2 bg-surface-3 sm:w-1/3" />
              <div className="h-3 w-full bg-surface-2" />
              <div className="h-3 w-2/3 bg-surface-2" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Minimal public/first-boot screen, independent of the old centered splash CSS. */
function LoadingScreenComponent({ message = "Loading employee portal…" }: LoadingScreenProps) {
  return (
    <div className="min-h-dvh-safe w-full bg-void px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top,0px))] font-body text-bone" aria-busy="true" aria-label="Employee portal loading">
      <div className="mx-auto w-full max-w-[1320px] lg:px-7">
        <div className="flex min-h-14 items-center gap-4 border-b border-line-dark pb-4">
          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center border border-line-dark bg-surface-2 font-display text-sm font-extrabold tracking-tight">ATTS</span>
          <p className="font-mono text-sm uppercase tracking-[0.12em] text-bone-2">Employee portal</p>
        </div>
        <div className="max-w-xl space-y-6 py-12 sm:py-24">
          <p className="font-display text-[clamp(2.5rem,7vw,4rem)] font-bold leading-none tracking-tight">All Terrain</p>
          <p className="text-sm text-bone-2">Tree Service · Field operations</p>
          <LoadingRail />
          <p className="text-sm text-bone-2" role="status" aria-live="polite">{message}</p>
          <div aria-hidden="true" className="space-y-4 border border-line-dark bg-surface-1 p-6">
            <div className="h-3 w-1/3 bg-surface-3" />
            <div className="h-3 w-3/4 bg-surface-2" />
          </div>
        </div>
      </div>
    </div>
  );
}

const LoadingScreen = memo(LoadingScreenComponent);
export default LoadingScreen;
