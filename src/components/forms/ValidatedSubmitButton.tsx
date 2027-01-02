/**
 * ValidatedSubmitButton Component
 * 
 * Enhanced submit button that shows validation status and error count.
 * Works with existing button states (loading, disabled).
 */

import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface ValidatedSubmitButtonProps {
  /**
   * Click handler. Omit when type="submit" and form onSubmit handles submit.
   */
  onClick?: () => void;
  
  /**
   * Whether button is disabled (from existing form state)
   */
  disabled?: boolean;
  
  /**
   * Whether form is submitting (from existing form state)
   */
  loading?: boolean;
  
  /**
   * Number of validation errors
   */
  errorCount?: number;
  
  /**
   * Button label
   */
  label?: string;
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Button type (default: 'button' to prevent form submission)
   */
  type?: 'button' | 'submit';
  
  /**
   * Optional data-testid for E2E tests
   */
  dataTestId?: string;
}

/**
 * ValidatedSubmitButton component
 */
export function ValidatedSubmitButton({
  onClick,
  disabled = false,
  loading = false,
  errorCount = 0,
  label = 'Submit',
  className,
  type = 'button',
  dataTestId,
}: ValidatedSubmitButtonProps) {
  const reduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const hasErrors = errorCount > 0;
  const isDisabled = disabled || loading || hasErrors;

  // Tooltip and aria-label content
  const tooltipContent = hasErrors
    ? `Fix ${errorCount} ${errorCount === 1 ? 'issue' : 'issues'} before submitting`
    : loading
    ? 'Submitting...'
    : label;
  const ariaLabel = hasErrors
    ? tooltipContent
    : loading
    ? `${label} — Submitting...`
    : label;

  return (
    <div 
      className="relative min-w-0"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <button
        type={type}
        onClick={onClick ?? undefined}
        disabled={isDisabled}
        data-testid={dataTestId}
        className={cn(
          'relative inline-flex max-w-full items-center justify-center gap-2 border',
          'px-6 py-3 font-semibold transition-colors duration-150 motion-reduce:transition-none',
          'min-h-[44px]', // Touch target
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
          hasErrors
            ? 'rounded-none border-dashed border-line-dark bg-surface-2 text-bone-2 cursor-not-allowed'
            : loading
            ? 'rounded-none border-dashed border-line-dark bg-surface-2 text-bone-2 cursor-wait'
            : isDisabled
            ? 'rounded-none border-dashed border-line-dark bg-surface-2 text-bone-2'
            : 'cta-ember cta-shape-leaf',
          'disabled:opacity-100 disabled:cursor-not-allowed disabled:border-dashed',
          className
        )}
        aria-label={ariaLabel}
        aria-busy={loading}
        title={tooltipContent}
      >
        {/* Loading spinner */}
        {loading && (
          <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
        )}

        {/* Error icon (when errors exist but not loading) */}
        {hasErrors && !loading && (
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
        )}

        {/* Button label */}
        <span className="min-w-0 break-words">{label}</span>

        {/* Error count badge */}
        <AnimatePresence>
          {hasErrors && !loading && (
            <motion.span
              key="error-count"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-none border border-danger bg-surface-1 px-1 font-mono text-[11px] font-medium text-danger"
              aria-label={`${errorCount} errors`}
            >
              {errorCount > 9 ? '9+' : errorCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      {hasErrors && !loading && (
        <p className="mt-2 break-words text-sm text-danger">{tooltipContent}</p>
      )}

      {/* Tooltip on hover (desktop only) */}
      <AnimatePresence>
        {tooltipContent && isHovered && (
          <motion.div
            key="submit-tooltip"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none absolute bottom-full left-0 z-50 mb-2 hidden w-max max-w-[min(22rem,calc(100vw-4rem))] break-words rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-sm text-bone sm:block"
          >
            {tooltipContent}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
