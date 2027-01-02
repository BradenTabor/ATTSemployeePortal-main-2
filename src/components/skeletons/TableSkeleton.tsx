import { cn } from "../../lib/utils";

export type TableSkeletonVariant = "emerald" | "gold" | "ember" | "purple";

const VARIANT_STYLES: Record<
  TableSkeletonVariant,
  { border: string; background: string; cell: string }
> = {
  emerald: {
    border: "border-line-light",
    background: "bg-paper",
    cell: "bg-ink/20",
  },
  gold: {
    border: "border-line-light",
    background: "bg-paper",
    cell: "bg-ink/20",
  },
  ember: {
    border: "border-line-light",
    background: "bg-paper",
    cell: "bg-ink/20",
  },
  purple: {
    border: "border-line-light",
    background: "bg-paper",
    cell: "bg-ink/20",
  },
};

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  variant?: TableSkeletonVariant;
  className?: string;
}

export default function TableSkeleton({
  rows = 5,
  columns = 4,
  variant = "emerald",
  className,
}: TableSkeletonProps) {
  const variantStyles = VARIANT_STYLES[variant] ?? VARIANT_STYLES.emerald;
  const safeColumns = Math.max(1, Math.min(columns, 6));
  const rowArray = Array.from({ length: rows });
  const colArray = Array.from({ length: safeColumns });

  return (
    <div
      className={cn(
        "relative min-w-0 overflow-hidden rounded-none border p-4 sm:p-6",
        variantStyles.border,
        variantStyles.background,
        className
      )}
      aria-hidden="true"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 border-b border-line-light pb-4">
          <span className="h-4 w-24 max-w-full bg-ink/25 motion-safe:animate-pulse" />
          <span className="h-4 w-16 max-w-full bg-ink/20 motion-safe:animate-pulse" />
        </div>
        {rowArray.map((_, rowIdx) => (
          <div
            key={`skeleton-row-${rowIdx}`}
            className="grid grid-cols-1 gap-3 border-b border-line-light pb-4 sm:[grid-template-columns:var(--skeleton-columns)]"
            style={{
              '--skeleton-columns': `repeat(${safeColumns}, minmax(0, 1fr))`,
            } as React.CSSProperties}
          >
            {colArray.map((__, colIdx) => (
              <div
                key={`skeleton-cell-${rowIdx}-${colIdx}`}
                className={cn(
                  "h-4 min-w-0 motion-safe:animate-pulse",
                  variantStyles.cell
                )}
              />
            ))}
          </div>
        ))}
      </div>
      {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
        <span key={corner} className={`pointer-events-none absolute h-2 w-2 border-ink/50 ${corner}`} />
      ))}
    </div>
  );
}

