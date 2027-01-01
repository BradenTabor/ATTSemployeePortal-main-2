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
 * Desktop: a hairline numbered index with a verdant selection bar.
 * Mobile: a horizontal scrollable strip with underlined selection.
 */
export function SectionRail({ sections, active, onJump, className }: SectionRailProps) {
  return (
    <nav aria-label="Page sections" className={cn("relative", className)}>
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
                  "group relative flex min-h-11 w-full items-center gap-3 rounded-none py-3 pl-4 pr-3 text-left transition-colors duration-150 ease-canopy focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-verdant-500 motion-reduce:transition-none",
                  isActive ? "bg-surface-2 text-bone" : "text-bone-2 hover:bg-surface-1 hover:text-bone"
                )}
              >
                {isActive && (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-verdant-500" />
                )}
                <span className={cn("type-instrument w-5 shrink-0", isActive ? "text-verdant-500" : "text-bone-2")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug tracking-[-0.01em]">{s.label}</span>
                {s.count !== undefined && s.count > 0 && (
                  <span className="type-instrument shrink-0 rounded-none border border-line-dark px-1.5 py-0.5 text-bone-2">
                    {s.count}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* mobile horizontal */}
      <div className="flex max-w-full gap-2 overflow-x-auto py-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.map((s, i) => {
          const isActive = s.id === active;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onJump(s.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "type-instrument relative flex min-h-11 shrink-0 items-center gap-2 rounded-none border border-line-dark px-3 py-2 transition-colors duration-150 ease-canopy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-verdant-500 motion-reduce:transition-none",
                isActive ? "bg-surface-2 text-bone" : "bg-surface-1 text-bone-2 hover:bg-surface-2 hover:text-bone"
              )}
            >
              {isActive && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-verdant-500" />}
              <span className={isActive ? "text-verdant-500" : "text-bone-2"}>{String(i + 1).padStart(2, "0")}</span>
              {s.label}
              {s.count !== undefined && s.count > 0 && (
                <span className="rounded-none border border-line-dark px-1.5 py-0.5 text-bone-2">{s.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default SectionRail;
