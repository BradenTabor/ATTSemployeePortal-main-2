import { memo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, ArrowLeft, X } from "lucide-react";
import { cn } from "../../lib/utils";

export interface HistoryPageShellProps {
  subtitle: string;
  title: string;
  description: string;
  badgeLabel?: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  filterHint?: string;
  className?: string;
  variant?: "emerald" | "amber";
  totalCount?: number | null;
  backTo?: string;
  headingLevel?: "h1" | "h2";
}

export function HistoryFrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function HistoryLoadingState() {
  return (
    <div role="status" aria-label="Loading submissions" className="grid min-w-0 gap-4 lg:grid-cols-2">
      <span className="sr-only">Loading submissions…</span>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} aria-hidden="true" className="relative space-y-5 border border-line-dark bg-surface-1 p-5 text-bone-2">
          <HistoryFrameTicks />
          <div className="flex items-center justify-between gap-4">
            <div className="h-5 w-3/5 bg-bone/20 motion-safe:animate-pulse" />
            <div className="h-7 w-16 border border-line-dark bg-bone/10" />
          </div>
          <div className="h-3 w-2/5 bg-bone/15 motion-safe:animate-pulse" />
          <div className="flex gap-3 border-t border-line-dark pt-4">
            <div className="h-4 w-20 bg-bone/20" />
            <div className="h-4 w-24 bg-bone/15" />
          </div>
        </div>
      ))}
    </div>
  );
}

export const HistoryPageShell = memo(function HistoryPageShell({
  subtitle,
  title,
  description,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filterHint,
  className,
  totalCount,
  backTo = "/forms-history",
  headingLevel: Heading = "h2",
}: HistoryPageShellProps) {
  const navigate = useNavigate();

  const handleClear = useCallback(() => onSearchChange(""), [onSearchChange]);
  const words = title.split(" ");
  const accent = words.pop();

  return (
    <div className={cn("w-full min-w-0 space-y-5", className)}>
        <header className="relative border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
          <HistoryFrameTicks />
          {/* Back navigation */}
          <button
            type="button"
            onClick={() => navigate(backTo)}
            className="mb-5 inline-flex min-h-11 items-center gap-2 border border-line-dark px-3 text-sm text-bone-2 transition-colors hover:border-bone hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
            Forms History
          </button>

          {/* Title block */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1 min-w-0">
              <p
                className={cn(
                  "font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2"
                )}
              >
                {subtitle}
              </p>
              <Heading className="type-novel mt-3 text-[clamp(1.875rem,5vw,3.5rem)] text-bone">
                {words.join(" ")}{" "}<span className="type-editorial-alt">{accent}</span>
              </Heading>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone-2">
                {description}
              </p>
            </div>
            {totalCount != null && (
              <div
                className={cn(
                  "inline-flex w-fit shrink-0 items-center border border-line-dark px-3 py-2 font-mono text-[11px] tabular-nums text-bone-2"
                )}
              >
                {totalCount.toLocaleString()} total
              </div>
            )}
          </div>
        </header>

      {/* Compact search bar */}
      <div>
        <div className="relative text-ink">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2 pointer-events-none"
            aria-hidden
          />
          <input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className={cn(
              "min-h-12 w-full min-w-0 rounded-none border border-line-light bg-paper py-3 pl-11 pr-14 text-base text-ink outline-none transition-colors placeholder:text-ink-2 hover:border-ink focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            )}
            aria-label="Search submissions"
          />
          {searchValue && (
            <button
              type="button"
              onClick={handleClear}
              className={cn(
                "absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ink-2 hover:bg-paper-3 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              )}
              aria-label="Clear search"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>
          )}
        </div>
        {filterHint && <p className="mt-2 text-xs leading-relaxed text-bone-2">{filterHint}</p>}
      </div>
    </div>
  );
});

export default HistoryPageShell;
