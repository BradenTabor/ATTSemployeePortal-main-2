import { useId } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "../../../lib/utils";

interface CollapsibleSectionProps {
  title: string;
  icon: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  required?: boolean;
  badge?: string;
  badgeColor?: string;
}

export function CollapsibleSection({
  title,
  icon,
  isOpen,
  onToggle,
  children,
  required,
  badge,
  badgeColor = "white",
}: CollapsibleSectionProps) {
  const contentId = useId();
  const reduceMotion = useReducedMotion();
  const sectionTransition = {
    duration: reduceMotion ? 0.15 : 0.45,
    ease: [0.2, 0.7, 0.2, 1] as const,
  };
  return (
    <div className={cn(
      "min-w-0 rounded-none border border-line-dark transition-colors duration-150",
      isOpen
        ? "border-l-ember bg-surface-2"
        : "bg-surface-1"
    )}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? contentId : undefined}
        className={cn(
          "flex min-h-11 w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
          isOpen
            ? "bg-ember/5"
            : "hover:bg-surface-2"
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <span className={cn(
            "shrink-0 transition-colors duration-150",
            isOpen ? "text-ember" : "text-bone-2"
          )} aria-hidden="true">
            {icon}
          </span>
          <span className="min-w-0 flex-1 font-body text-[13px] font-semibold leading-snug text-bone">{title}</span>
          {required && <span className="text-bone-2 text-[13px] font-semibold">*</span>}
          {badge && (
            <span className={cn(
              "rounded-none px-1.5 py-1 font-mono text-[11px] font-medium leading-snug",
              badgeColor === "red" ? "bg-danger/10 text-danger" : "bg-surface-3 text-bone-2"
            )}>
              {badge}
            </span>
          )}
        </div>
        <motion.div
          animate={{ rotate: reduceMotion ? 0 : isOpen ? 180 : 0 }}
          transition={sectionTransition}
          aria-hidden="true"
        >
          <ChevronDown className={cn(
            "h-4 w-4 shrink-0 transition-colors duration-150",
            isOpen ? "text-ember" : "text-bone-2"
          )} />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="section-content"
            id={contentId}
            initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={sectionTransition}
            className="overflow-hidden"
          >
            <div className="min-w-0 space-y-4 px-3 pb-4 pt-3 text-[13px] leading-relaxed text-bone-2">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
