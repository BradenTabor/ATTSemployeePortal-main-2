import { cn } from "../../lib/utils";

export type Variant = "emerald" | "gold" | "ember" | "purple";

const VARIANT_CLASSES: Record<
  Variant,
  { border: string; background: string }
> = {
  emerald: {
    border: "border-line-dark",
    background: "bg-surface-1",
  },
  gold: {
    border: "border-line-dark",
    background: "bg-surface-1",
  },
  ember: {
    border: "border-line-dark",
    background: "bg-surface-1",
  },
  purple: {
    border: "border-line-dark",
    background: "bg-surface-1",
  },
};

interface CardListSkeletonProps {
  rows?: number;
  variant?: Variant;
  className?: string;
}

export default function CardListSkeleton({
  rows = 3,
  variant = "emerald",
  className,
}: CardListSkeletonProps) {
  const styles = VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.emerald;
  const placeholders = Array.from({ length: rows });

  return (
    <div className={cn("min-w-0 space-y-4", className)} aria-hidden="true">
      {placeholders.map((_, idx) => (
        <div
          key={`card-skeleton-${idx}`}
          className={cn(
            "relative min-w-0 overflow-hidden rounded-none border p-4 sm:p-5",
            styles.border,
            styles.background
          )}
        >
          <div className="flex min-w-0 flex-col gap-3 motion-safe:animate-pulse">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="h-4 w-24 max-w-full bg-bone/25" />
              <span className="h-4 w-16 max-w-full bg-bone/15" />
            </div>
            <div className="h-5 w-40 max-w-full bg-bone/25" />
            <div className="space-y-2 border-t border-line-dark pt-3">
              <div className="h-3 w-full bg-bone/20" />
              <div className="h-3 w-3/4 bg-bone/20" />
              <div className="h-3 w-2/3 bg-bone/15" />
            </div>
          </div>
          {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
            <span key={corner} className={`pointer-events-none absolute h-2 w-2 border-bone/50 ${corner}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

