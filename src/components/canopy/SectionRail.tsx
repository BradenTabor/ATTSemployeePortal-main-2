import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface RailSection {
  id: string;
  label: string;
  /** Optional live count shown as a chip */
  count?: number;
}

interface SectionRailProps {
  sections: RailSection[];
  active: string;
  onJump: (id: string) => void;
  className?: string;
}

/**
 * SectionRail — the instrument index for a long page.
 * Desktop: a hairline numbered index with an ember selection bar.
 * Mobile: a masked horizontal strip that keeps the selected chip in view.
 * Sticky hosts use top-[var(--app-header-h)] on mobile and
 * lg:top-[calc(var(--app-header-h)+16px)] on desktop. DashboardLayout also
 * exposes --app-section-rail-top and --app-section-rail-desktop-top aliases.
 * Apply offsets to the tall page-owned host, rather than nesting sticky rails.
 */
export function SectionRail({ sections, active, onJump, className }: SectionRailProps) {
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const mobileStripRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = activeTabRef.current;
    const strip = mobileStripRef.current;
    if (!el || !strip || el.getClientRects().length === 0) return;
    const tabRect = el.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    // Scroll only the chip strip: scrollIntoView can also move the page's
    // vertical scroll container and pull the sticky navigation under its header.
    strip.scrollTo({
      left: strip.scrollLeft + tabRect.left - stripRect.left - (strip.clientWidth - tabRect.width) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [active, reducedMotion]);

  return (
    <nav aria-label="Page sections" className={cn("relative isolate bg-void", className)}>
      {/* desktop vertical */}
      <ul className="hidden border-t border-line-dark lg:flex lg:flex-col">
        {sections.map((s, i) => {
          const isActive = s.id === active;
          return (
            <li key={s.id} className="relative border-b border-line-dark">
              <button
                type="button"
                onClick={() => onJump(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "group relative flex min-h-11 w-full items-center gap-3 rounded-none py-3 pl-4 pr-3 text-left transition-colors duration-150 ease-canopy focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none",
                  isActive ? "bg-surface-2 text-bone" : "text-bone-2 hover:bg-surface-1 hover:text-bone"
                )}
              >
                {isActive && (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ember" />
                )}
                <span className={cn("type-instrument w-5 shrink-0", isActive ? "text-ember" : "text-bone-2")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug tracking-[-0.01em]">{s.label}</span>
                {s.count !== undefined && s.count > 0 && (
                  <span className={cn("type-instrument shrink-0 rounded-none border bg-void px-1.5 py-0.5", isActive ? "border-ember text-ember" : "border-line-dark text-bone-2")}>
                    {s.count}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* mobile horizontal */}
      <div
        ref={mobileStripRef}
        className="flex max-w-full scroll-px-6 gap-2 overflow-x-auto px-6 py-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)",
        }}
      >
        {sections.map((s, i) => {
          const isActive = s.id === active;
          return (
            <button
              key={s.id}
              ref={isActive ? activeTabRef : undefined}
              type="button"
              onClick={() => onJump(s.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "type-instrument relative flex min-h-11 shrink-0 items-center gap-2 rounded-none border px-3 py-2 transition-colors duration-150 ease-canopy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none",
                isActive ? "border-ember bg-surface-3 text-ember" : "border-line-dark bg-surface-2 text-bone-2 hover:bg-surface-3 hover:text-bone"
              )}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {s.label}
              {s.count !== undefined && s.count > 0 && (
                <span className={cn("rounded-none border bg-void px-1.5 py-0.5", isActive ? "border-ember text-ember" : "border-line-dark text-bone-2")}>{s.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default SectionRail;
