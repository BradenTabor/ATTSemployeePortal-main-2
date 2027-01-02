import { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { FileSearch } from "lucide-react";
import { HistoryFrameTicks } from "./HistoryPageShell";
import { cn } from "../../lib/utils";

export interface HistoryEmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

const defaultIcon = (
  <div className="flex h-14 w-14 items-center justify-center border border-line-dark bg-surface-2">
    <FileSearch className="w-7 h-7 text-bone-2" aria-hidden />
  </div>
);

export const HistoryEmptyState = memo(function HistoryEmptyState({
  title,
  description,
  icon = defaultIcon,
  action,
  className,
}: HistoryEmptyStateProps) {
  const prefersReducedMotion = useReducedMotion();
  return (
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.25, ease: [0.4, 0, 0.2, 1] }
        }
        className={cn(
          "relative flex min-w-0 flex-col items-center border border-line-dark bg-surface-1 px-5 py-14 text-center text-bone sm:px-8 sm:py-20",
          className
        )}
      >
        <HistoryFrameTicks />
        <div className="mb-5 flex justify-center">{icon}</div>
        <h3 className="type-novel mb-3 text-2xl text-bone">{title}</h3>
        <p className="mx-auto max-w-sm text-sm leading-relaxed text-bone-2">
          {description}
        </p>
        {action && <div className="mt-6">{action}</div>}
      </motion.div>
  );
});

export default HistoryEmptyState;
