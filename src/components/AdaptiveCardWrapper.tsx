import React, { memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "../lib/utils";

interface AdaptiveCardWrapperProps {
  children: React.ReactNode;
  className?: string;
  /** Enable a single restrained reveal; retained for existing callers. */
  enablePulse?: boolean;
  revealDelay?: number;
}

/**
 * A finite compositor-only reveal replaces the ambient filter loop.
 * Reduced-motion users receive a static card, including on preference changes.
 */
function AdaptiveCardWrapperComponent({ 
  children, 
  className,
  enablePulse = true,
  revealDelay = 0,
}: AdaptiveCardWrapperProps) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion || !enablePulse ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduceMotion || !enablePulse ? 0 : 0.45,
        delay: reduceMotion || !enablePulse ? 0 : Math.min(revealDelay, 0.16),
        ease: [0.2, 0.7, 0.2, 1],
      }}
      data-orbital-motion
      className={cn("min-w-0 rounded-none", className)}
    >
      {children}
    </motion.div>
  );
}

export default memo(AdaptiveCardWrapperComponent);
