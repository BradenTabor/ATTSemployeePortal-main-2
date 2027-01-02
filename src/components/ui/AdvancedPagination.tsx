import { memo, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
} from "lucide-react";
import { Z } from "@/lib/zIndex";
import { HistoryFrameTicks } from "../history/HistoryPageShell";

interface AdvancedPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  showPageSizeSelector?: boolean;
  showTotalItems?: boolean;
  showJumpToPage?: boolean;
  variant?: "emerald" | "amber" | "purple";
  compact?: boolean;
}

const orbitalStyles = {
  active: "border border-ember bg-ember/10 text-ember",
  hover: "hover:border-bone hover:bg-surface-3 hover:text-bone",
  border: "border-line-dark",
  ring: "focus-visible:ring-ember",
};
const variantStyles = {
  emerald: orbitalStyles,
  amber: orbitalStyles,
  purple: orbitalStyles,
};

export const AdvancedPagination = memo(function AdvancedPagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 15, 25, 50],
  showPageSizeSelector = true,
  showTotalItems = true,
  showJumpToPage = true,
  variant = "emerald",
  compact = false,
}: AdvancedPaginationProps) {
  const prefersReducedMotion = useReducedMotion();
  const [jumpInputVisible, setJumpInputVisible] = useState(false);
  const [jumpValue, setJumpValue] = useState("");
  const styles = variantStyles[variant];

  // Calculate visible page numbers
  const visiblePages = useMemo(() => {
    const pages: (number | "ellipsis-start" | "ellipsis-end")[] = [];
    const maxVisible = compact ? 3 : 5;

    if (totalPages <= maxVisible + 2) {
      // Show all pages if total is small enough
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);

      // Calculate range around current page
      const end = Math.min(totalPages - 1, Math.max(2, currentPage - Math.floor(maxVisible / 2)) + maxVisible - 1);
      const start = end === totalPages - 1
        ? Math.max(2, end - maxVisible + 1)
        : Math.max(2, currentPage - Math.floor(maxVisible / 2));

      // Add ellipsis if needed before range
      if (start > 2) {
        pages.push("ellipsis-start");
      }

      // Add range
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      // Add ellipsis if needed after range
      if (end < totalPages - 1) {
        pages.push("ellipsis-end");
      }

      // Always show last page
      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  }, [currentPage, totalPages, compact]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const page = parseInt(jumpValue);
    if (page >= 1 && page <= totalPages) {
      onPageChange(page);
      setJumpInputVisible(false);
      setJumpValue("");
    }
  };

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  if (totalPages <= 1 && !showTotalItems) return null;

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 1 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
      className={`flex w-full min-w-0 flex-wrap items-center justify-between gap-4 ${compact ? "text-xs" : "text-sm"}`}
    >
      {/* Left side - Total items info */}
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {showTotalItems && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
            className="font-mono text-[11px] text-bone-2"
          >
            <span className="font-medium tabular-nums text-bone">{startItem}-{endItem}</span>
            <span className="mx-1">of</span>
            <span className="font-medium tabular-nums text-bone">{totalItems.toLocaleString()}</span>
          </motion.div>
        )}

        {showPageSizeSelector && onPageSizeChange && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
            className="relative flex items-center gap-2"
          >
            <span className="hidden font-mono text-[11px] text-bone-2 sm:inline">Show</span>
            <select
              aria-label="Items per page"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className={`min-h-11 bg-paper border ${styles.border} rounded-none pl-3 pr-9 py-2 text-sm text-ink
                focus:outline-none focus-visible:ring-1 ${styles.ring} appearance-none cursor-pointer
                transition-colors hover:border-ink min-w-[76px] motion-reduce:transition-none`}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-ink-2" aria-hidden />
          </motion.div>
        )}
      </div>

      {/* Right side - Pagination controls */}
      <div className="grid w-full min-w-0 grid-cols-4 items-center gap-2 sm:flex sm:w-auto sm:flex-wrap">
        {/* First page button */}
        <motion.button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark p-2 transition-colors disabled:border-dashed disabled:text-bone-3 disabled:cursor-not-allowed
            text-bone-2 focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring} ${styles.hover}`}
          title="First page"
          aria-label="Go to first page"
        >
          <ChevronsLeft className="w-4 h-4" aria-hidden />
        </motion.button>

        {/* Previous page button */}
        <motion.button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark p-2 transition-colors disabled:border-dashed disabled:text-bone-3 disabled:cursor-not-allowed
            text-bone-2 focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring} ${styles.hover}`}
          title="Previous page"
          aria-label="Go to previous page"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden />
        </motion.button>

        {/* Page numbers */}
        <div className="order-first col-span-4 flex min-w-0 flex-wrap items-center justify-center gap-1 sm:order-none">
          <AnimatePresence mode="popLayout">
            {visiblePages.map((page) => {
              if (page === "ellipsis-start" || page === "ellipsis-end") {
                return (
                  <motion.button
                    key={page}
                    type="button"
                    initial={prefersReducedMotion ? false : { opacity: 1 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    onClick={() => {
                      if (showJumpToPage) {
                        setJumpInputVisible(true);
                      }
                    }}
                    className={`min-w-11 min-h-11 flex items-center justify-center rounded-none border border-line-dark px-2 font-mono text-[11px] text-bone-2
                      ${showJumpToPage ? `${styles.hover} cursor-pointer focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring}` : "cursor-default"}`}
                    title={showJumpToPage ? "Jump to page" : undefined}
                    aria-label={showJumpToPage ? "Jump to page" : undefined}
                  >
                    <MoreHorizontal className="w-4 h-4" aria-hidden />
                  </motion.button>
                );
              }

              const isActive = page === currentPage;
              return (
                <motion.button
                  key={page}
                  type="button"
                  initial={prefersReducedMotion ? false : { opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                  onClick={() => onPageChange(page)}
                  className={`min-w-11 min-h-11 flex items-center justify-center rounded-none px-2 font-mono text-[11px] font-medium transition-colors focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring}
                    ${isActive
                      ? styles.active
                      : `text-bone-2 ${styles.hover} border border-line-dark`
                    }`}
                  aria-label={isActive ? `Page ${page}, current page` : `Go to page ${page}`}
                  aria-current={isActive ? "page" : undefined}
                >
                  {page}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Next page button */}
        <motion.button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark p-2 transition-colors disabled:border-dashed disabled:text-bone-3 disabled:cursor-not-allowed
            text-bone-2 focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring} ${styles.hover}`}
          title="Next page"
          aria-label="Go to next page"
        >
          <ChevronRight className="w-4 h-4" aria-hidden />
        </motion.button>

        {/* Last page button */}
        <motion.button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          className={`flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark p-2 transition-colors disabled:border-dashed disabled:text-bone-3 disabled:cursor-not-allowed
            text-bone-2 focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent ${styles.ring} ${styles.hover}`}
          title="Last page"
          aria-label="Go to last page"
        >
          <ChevronsRight className="w-4 h-4" aria-hidden />
        </motion.button>
      </div>

      {/* Jump to page modal */}
      <AnimatePresence>
        {jumpInputVisible && createPortal(
          <motion.div style={{ zIndex: Z.modal }}
            initial={prefersReducedMotion ? false : { opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 flex items-center justify-center bg-void/80 px-5 py-8 sm:px-8"
            onClick={() => setJumpInputVisible(false)}
          >
            <motion.form
              initial={prefersReducedMotion ? false : { opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleJumpSubmit}
              role="dialog"
              aria-modal="true"
              aria-label="Jump to page"
              className="relative w-full min-w-0 max-w-sm border border-line-dark bg-surface-1 p-5 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
            >
              <HistoryFrameTicks />
              <div className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Jump to page</div>
              <div className="flex min-w-0 gap-2">
                <input
                  aria-label="Page number"
                  type="number"
                  min={1}
                  max={totalPages}
                  value={jumpValue}
                  onChange={(e) => setJumpValue(e.target.value)}
                  placeholder={`1 - ${totalPages}`}
                  autoFocus
                  className={`min-h-11 min-w-0 flex-1 bg-paper border ${styles.border} rounded-none px-3 py-2 text-sm text-ink
                    focus:outline-none focus-visible:ring-1 ${styles.ring} transition-colors motion-reduce:transition-none`}
                />
                <button
                  type="submit"
                  aria-label="Go to page"
                  className={`cta-ember cta-shape-leaf min-h-11 border border-ember px-4 py-2 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-offset-2 ${styles.ring}`}
                >
                  Go
                </button>
              </div>
            </motion.form>
          </motion.div>, document.body
        )}
      </AnimatePresence>
    </motion.div>
  );
});

export default AdvancedPagination;
