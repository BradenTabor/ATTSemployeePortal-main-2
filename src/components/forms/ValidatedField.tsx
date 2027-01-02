/**
 * ValidatedField Component
 * 
 * Wrapper component for form fields with validation feedback.
 * Provides error states, inline messages, and accessibility support.
 */

import { ReactNode, cloneElement, isValidElement } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Loader2, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface ValidatedFieldProps {
  /**
   * Field label
   */
  label: string;
  
  /**
   * Error message to display
   */
  error?: string;
  
  /**
   * Whether field has been touched/interacted with
   */
  touched?: boolean;
  
  /**
   * Whether field is required
   */
  required?: boolean;
  
  /**
   * Field content (input, select, etc.)
   */
  children: ReactNode;
  
  /**
   * Callback when field loses focus
   */
  onBlur?: () => void;
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Field ID for accessibility (used in aria-describedby)
   */
  fieldId?: string;
  
  /**
   * Show success indicator when valid
   */
  showSuccess?: boolean;
  
  /**
   * Helper/hint text
   */
  hint?: string;
  
  /**
   * Whether field is currently validating (async)
   */
  validating?: boolean;
}

/**
 * ValidatedField component
 */
export function ValidatedField({
  label,
  error,
  touched = false,
  required = false,
  children,
  onBlur,
  className,
  fieldId,
  showSuccess = false,
  hint,
  validating = false,
}: ValidatedFieldProps) {
  const reduceMotion = useReducedMotion();
  const showError = touched && error;
  const showSuccessIndicator = touched && !error && showSuccess;
  const errorId = fieldId ? `${fieldId}-error` : undefined;
  const hintId = fieldId && !showError ? `${fieldId}-hint` : undefined;

  return (
    <div className={cn('min-w-0 space-y-2 text-bone', className)}>
      {/* Label */}
      <label
        htmlFor={fieldId}
        className="type-instrument block text-bone-2"
      >
        {label}
        {required && <span className="ml-1 text-danger">*</span>}
      </label>

      {/* Field container */}
      <div className="relative min-w-0">
        {/* Field content with error/success styling */}
        <div
          className={cn(
            'relative min-w-0 bg-paper text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]',
            '[&_:is(input,select,textarea)]:rounded-none [&_:is(input,select,textarea)]:border [&_:is(input,select,textarea)]:border-line-light [&_:is(input,select,textarea)]:bg-paper [&_:is(input,select,textarea)]:text-ink [&_:is(input,select,textarea)]:shadow-none [&_:is(input,select,textarea)]:[color-scheme:light]',
            '[&_input]:accent-ember [&_input]:placeholder:text-ink-2 [&_textarea]:placeholder:text-ink-2 [&_input:not([type=checkbox]):not([type=radio])]:min-h-11 [&_input:not([type=checkbox]):not([type=radio])]:min-w-0 [&_input:not([type=checkbox]):not([type=radio])]:pr-10 [&_select]:min-h-11 [&_select]:min-w-0 [&_select]:appearance-none [&_select]:pr-9 [&_textarea]:min-h-11 [&_textarea]:min-w-0 [&_textarea]:pr-10',
            showError && 'outline outline-1 outline-danger',
            showSuccessIndicator && 'outline outline-1 outline-ink-2'
          )}
          onBlur={onBlur}
        >
          {isValidElement(children) && fieldId
            ? cloneElement(children as React.ReactElement, {
                'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
                'aria-invalid': showError ? true : undefined,
              })
            : children}
        </div>

        {isValidElement(children) && children.type === 'select' && !showError && !showSuccessIndicator && !validating && (
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
        )}

        {/* Error icon overlay */}
        {showError && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            <AlertCircle className="h-4 w-4 text-[#AD232A]" />
          </div>
        )}

        {/* Success icon overlay */}
        {showSuccessIndicator && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            <CheckCircle2 className="h-4 w-4 text-ink-2" />
          </div>
        )}

        {/* Validating indicator */}
        <AnimatePresence mode="wait">
          {validating && !showError && (
            <motion.div
              key="validating"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            >
              <Loader2 className="h-4 w-4 text-ink-2 motion-safe:animate-spin" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Error message */}
      <AnimatePresence mode="wait">
        {showError && (
          <motion.p
            key="field-error"
            id={errorId}
            role="alert"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex items-start gap-2 border-l border-danger pl-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </motion.p>
        )}
      </AnimatePresence>

      {/* Hint text (shown when no error) */}
      {!showError && hint && (
        <p
          id={hintId}
          className="break-words text-sm text-bone-2"
        >
          {hint}
        </p>
      )}
    </div>
  );
}
