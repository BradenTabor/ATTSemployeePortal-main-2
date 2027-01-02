import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}

/** Rise + fade on first view. Reduced motion: opacity-only, <=150ms. */
export function Reveal({ children, delay = 0, y = 16, className }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={
        reduce
          ? { duration: 0.15 }
          : { duration: 0.45, delay, ease: [0.2, 0.7, 0.2, 1] }
      }
    >
      {children}
    </motion.div>
  );
}
