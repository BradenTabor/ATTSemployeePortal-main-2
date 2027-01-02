import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle } from "lucide-react";
import { HistoryFrameTicks } from "./HistoryPageShell";
import { cn } from "../../lib/utils";

export interface HistoryErrorStateProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

export const HistoryErrorState = memo(function HistoryErrorState({
  message,
  onRetry,
  className,
}: HistoryErrorStateProps) {
  const prefersReducedMotion = useReducedMotion();
  return (
      <motion.div
        role="alert"
        initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.25, ease: [0.4, 0, 0.2, 1] }
        }
        className={cn(
          "relative flex min-w-0 flex-wrap items-center gap-3 border border-danger/60 bg-surface-1 px-5 py-4 text-danger",
          className
        )}
      >
        <HistoryFrameTicks />
        <div className="shrink-0 border border-danger/40 p-2">
          <AlertCircle className="w-4 h-4 text-danger" aria-hidden />
        </div>
        <p className="min-w-0 flex-1 basis-40 break-words text-sm leading-relaxed text-bone">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 shrink-0 border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors hover:border-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            Retry
          </button>
        )}
      </motion.div>
  );
});

export default HistoryErrorState;
