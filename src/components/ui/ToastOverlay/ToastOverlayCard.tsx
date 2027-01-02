import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  Info,
  X,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { type ToastState, type ToastType, ANIMATION_DURATION } from './types';

interface ToastOverlayCardProps {
  state: ToastState;
  onDismiss: () => void;
}

// CANOPY / ORBITAL toast tones — no gradients, glow or green fills.
const typeConfig: Record<ToastType, {
  icon: typeof CheckCircle2;
  iconClass: string;
  borderClass: string;
}> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-ember',
    borderClass: 'border-ember',
  },
  error: {
    icon: XCircle,
    iconClass: 'text-danger',
    borderClass: 'border-danger',
  },
  loading: {
    icon: Loader2,
    iconClass: 'text-bone animate-spin',
    borderClass: 'border-line-dark',
  },
  info: {
    icon: Info,
    iconClass: 'text-bone',
    borderClass: 'border-line-dark',
  },
};

export function ToastOverlayCard({ state, onDismiss }: ToastOverlayCardProps) {
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);

  const config = typeConfig[state.type];
  const IconComponent = config.icon;
  const isLoading = state.type === 'loading';
  const canDismiss = !state.lockBackground || state.type !== 'loading';

  return (
    <motion.div
      layout
      className={cn(
        'pointer-events-auto relative mx-auto w-full max-w-md overflow-hidden rounded-none border bg-void text-bone shadow-[0_18px_60px_rgba(0,0,0,0.65)]',
        config.borderClass,
      )}
      // Safe area aware placement (bounded card — never a full-screen sheet)
      style={{
        padding: 'max(18px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left))',
        paddingTop: '18px',
        paddingBottom: '18px',
      }}
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      {/* Corner ticks */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </div>

      {/* Close button (hidden during loading if locked) */}
      {canDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-2 top-2 z-10 flex min-h-11 min-w-11 items-center justify-center rounded-none border border-transparent text-bone-2 transition-colors duration-150 hover:border-line-dark hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}

      {/* Main content */}
      <div className="relative pr-8 text-left">
        <motion.div
          key={state.type}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: ANIMATION_DURATION.stateChange / 1000 }}
          className="mb-3 flex h-9 w-9 items-center justify-center border border-line-dark bg-surface-1"
        >
          <IconComponent className={cn('h-4.5 w-4.5', config.iconClass)} />
        </motion.div>

        <AnimatePresence mode="wait">
          {state.title && (
            <motion.h2
              key={`title-${state.id}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="mb-1.5 font-display text-xl font-semibold leading-tight tracking-[-0.02em] text-bone"
            >
              {state.title}
            </motion.h2>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.p
            key={`message-${state.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="max-w-sm text-sm leading-relaxed text-bone-2"
          >
            {state.message}
          </motion.p>
        </AnimatePresence>

        {/* Expandable details */}
        {state.details && (
          <div className="mt-3 w-full">
            <button
              type="button"
              onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
              aria-label={isDetailsExpanded ? 'Hide details' : 'Show details'}
              aria-expanded={isDetailsExpanded}
              className="flex min-h-11 w-full items-center gap-2 border-t border-line-dark py-2 text-left font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            >
              {isDetailsExpanded ? (
                <>Hide details <ChevronUp className="h-4 w-4" aria-hidden /></>
              ) : (
                <>Show details <ChevronDown className="h-4 w-4" aria-hidden /></>
              )}
            </button>
            <AnimatePresence>
              {isDetailsExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 border border-line-dark bg-surface-1 p-3">
                    <pre className="whitespace-pre-wrap text-left font-mono text-xs text-bone-2">
                      {state.details}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex w-full flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {state.type === 'error' && state.onRetry && (
            <button
              type="button"
              onClick={state.onRetry}
              aria-label="Try again"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-none border border-line-dark px-4 py-2.5 text-sm font-medium text-bone transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Try Again
            </button>
          )}

          {state.actions?.map((action, index) => (
            <button
              key={index}
              type="button"
              onClick={action.onClick}
              aria-label={typeof action.label === 'string' ? action.label : `Action ${index + 1}`}
              className={cn(
                'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-none border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:w-auto',
                action.variant === 'primary'
                  ? 'border-ember bg-ember text-void hover:bg-[#ff5a1f]'
                  : action.variant === 'destructive'
                    ? 'border-danger/60 bg-danger/10 text-danger hover:bg-danger/15'
                    : 'border-line-dark text-bone hover:bg-surface-2',
              )}
            >
              {action.label}
            </button>
          ))}

          {canDismiss && !isLoading && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Continue"
              className={cn(
                'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-none border px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:w-auto',
                state.type === 'error'
                  ? 'border-line-dark text-bone hover:bg-surface-2'
                  : 'border-ember bg-ember text-void hover:bg-[#ff5a1f]',
              )}
            >
              {state.type === 'success' ? 'Continue' : state.type === 'error' ? 'Close' : 'Got It'}
            </button>
          )}

          {isLoading && (
            <p className="animate-pulse text-sm text-bone-2">Please wait...</p>
          )}
        </div>
      </div>

      {/* Screen reader only status */}
      <span className="sr-only">
        {state.type === 'loading' ? 'Loading' : state.type === 'success' ? 'Success' : state.type === 'error' ? 'Error' : 'Information'}: {state.title ? `${state.title}. ` : ''}{state.message}
      </span>
    </motion.div>
  );
}
