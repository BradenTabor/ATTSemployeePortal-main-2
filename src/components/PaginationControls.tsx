import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number | null;
  loading: boolean;
  pageSize: number;
  onPreviousClick: () => void;
  onNextClick: () => void;
  label?: string;
}

const navigationButton = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 border border-line-dark bg-surface-2 px-3 py-2 text-sm font-medium text-bone transition-colors hover:border-ember hover:bg-ember/10 hover:text-ember disabled:cursor-not-allowed disabled:border-line-dark disabled:bg-surface-1 disabled:text-bone-2 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";

/** Shared, keyboard-accessible pagination for list and history pages. */
export function PaginationControls({
  currentPage,
  totalPages,
  totalItems,
  loading,
  pageSize,
  onPreviousClick,
  onNextClick,
  label = "items",
}: PaginationControlsProps) {
  const startItem = totalItems ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = Math.min(currentPage * pageSize, totalItems || 0);

  return (
    <motion.div
      initial={false}
      className="relative flex min-w-0 flex-col items-center justify-between gap-4 border border-line-dark bg-surface-1 px-4 py-5 text-bone sm:flex-row sm:px-6"
      aria-busy={loading}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone" />
      <div className="text-center text-sm text-bone-2 sm:text-left" aria-live="polite">
        <span className="font-mono tabular-nums text-bone">{startItem}</span>
        {" - "}
        <span className="font-mono tabular-nums text-bone">{endItem}</span>
        {" of "}
        <span className="font-mono tabular-nums text-bone">{totalItems || 0}</span>
        <span> {label}</span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <motion.button
          type="button"
          disabled={currentPage === 1 || loading}
          onClick={onPreviousClick}
          aria-label="Previous page"
          className={navigationButton}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Previous</span>
        </motion.button>
        <div className="px-2 py-2 text-center text-sm tabular-nums text-bone-2" aria-live="polite">
          Page <span className="font-semibold text-bone">{currentPage}</span> of{" "}
          <span className="font-semibold text-bone">{totalPages}</span>
        </div>
        <motion.button
          type="button"
          disabled={currentPage >= totalPages || loading}
          onClick={onNextClick}
          aria-label="Next page"
          className={navigationButton}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </motion.button>
      </div>
    </motion.div>
  );
}
