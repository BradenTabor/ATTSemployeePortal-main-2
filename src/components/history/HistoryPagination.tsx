import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AdvancedPagination } from "../ui/AdvancedPagination";
import { HistoryFrameTicks } from "./HistoryPageShell";
import { cn } from "../../lib/utils";

export interface HistoryPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  label?: string;
  variant?: "emerald" | "amber" | "purple";
  compact?: boolean;
  showPageSizeSelector?: boolean;
  className?: string;
}

export const HistoryPagination = memo(function HistoryPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  label = "items",
  variant = "emerald",
  compact = false,
  showPageSizeSelector = false,
  className,
}: HistoryPaginationProps) {
  const prefersReducedMotion = useReducedMotion();
  if (totalItems === 0) return null;

  const rangeStart = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const rangeEnd = Math.min(currentPage * pageSize, totalItems);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.3, ease: [0.4, 0, 0.2, 1] }}
      className={cn(
        "relative flex min-w-0 flex-col gap-4 border border-line-dark bg-surface-1 px-4 py-5 text-bone sm:px-5",
        className
      )}
    >
      <HistoryFrameTicks />
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] leading-relaxed text-bone-2">
        <span>
          Showing{" "}
          <span className="font-medium text-bone tabular-nums">
            {rangeStart}–{rangeEnd}
          </span>{" "}
          of{" "}
          <span className="font-medium text-bone tabular-nums">
            {totalItems.toLocaleString()}
          </span>{" "}
          {label}
        </span>
      </div>
      <AdvancedPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={showPageSizeSelector ? onPageSizeChange : undefined}
        showPageSizeSelector={showPageSizeSelector}
        showTotalItems={false}
        showJumpToPage={true}
        variant={variant}
        compact={compact}
      />
    </motion.div>
  );
});

export default HistoryPagination;
