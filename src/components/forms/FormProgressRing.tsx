/**
 * Form Progress Ring Component
 * 
 * A circular progress indicator showing form completion percentage.
 * Uses the CANOPY / ORBITAL instrument palette and reduced-motion-safe transitions.
 * 
 * @module FormProgressRing
 */

import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';

interface FormProgressRingProps {
  /** Progress percentage (0-100) */
  progress: number;
  /** Size in pixels (default: 48) */
  size?: number;
  /** Stroke width (default: 3) */
  strokeWidth?: number;
  /** Show percentage text in center */
  showText?: boolean;
  /** Additional CSS classes */
  className?: string;
}

export function FormProgressRing({
  progress,
  size = 48,
  strokeWidth = 3,
  showText = true,
  className = '',
}: FormProgressRingProps) {
  const reduceMotion = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;
  const isComplete = progress >= 100;

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center text-bone ${className}`}>
      {/* Background circle */}
      <svg
        width={size}
        height={size}
        className="transform -rotate-90"
      >
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line-dark)"
          strokeWidth={strokeWidth}
        />
        
        {/* Progress arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ember)"
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
        />
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center">
        {isComplete ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <CheckCircle2 className="w-5 h-5 text-bone" />
          </motion.div>
        ) : showText ? (
          <span className="font-mono text-[11px] font-medium tabular-nums text-bone">
            {Math.round(progress)}%
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Compact progress bar variant for mobile
 */
interface FormProgressBarProps {
  progress: number;
  className?: string;
  showLabel?: boolean;
}

export function FormProgressBar({
  progress,
  className = '',
  showLabel = true,
}: FormProgressBarProps) {
  const reduceMotion = useReducedMotion();
  const isComplete = progress >= 100;

  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`}>
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-none bg-surface-3">
        <motion.div
          className="h-full rounded-none bg-ember"
          initial={false}
          animate={{ width: `${Math.min(progress, 100)}%` }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }}
        />
      </div>
      {showLabel && (
        <span className={`min-w-[36px] text-right font-mono text-[11px] font-medium tabular-nums ${
          isComplete ? 'text-bone' : 'text-bone-2'
        }`}>
          {Math.round(progress)}%
        </span>
      )}
    </div>
  );
}

export default FormProgressRing;
