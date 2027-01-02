/**
 * Auto-Save Indicator Component
 * 
 * A compact indicator showing save status with animated states.
 * 
 * @module AutoSaveIndicator
 */

import { motion, AnimatePresence } from 'framer-motion';
import { Cloud, CloudOff, Check, Loader2 } from 'lucide-react';

interface AutoSaveIndicatorProps {
  /** Current save status */
  status: 'idle' | 'saving' | 'saved' | 'error';
  /** Last saved timestamp */
  lastSaved: Date | null;
  /** Whether there are unsaved changes */
  hasUnsavedChanges: boolean;
  /** Additional CSS classes */
  className?: string;
}

function formatLastSaved(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffMs / (1000 * 60));

  if (diffSecs < 10) return 'Just now';
  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function AutoSaveIndicator({
  status,
  lastSaved,
  hasUnsavedChanges,
  className = '',
}: AutoSaveIndicatorProps) {
  const getStatusConfig = () => {
    if (hasUnsavedChanges) {
      return {
        icon: Loader2,
        text: 'Saving...',
        color: 'text-bone-2',
        spin: true,
      };
    }

    switch (status) {
      case 'saving':
        return {
          icon: Loader2,
          text: 'Saving...',
          color: 'text-bone',
          spin: true,
        };
      case 'saved':
        return {
          icon: Check,
          text: lastSaved ? `Saved ${formatLastSaved(lastSaved)}` : 'Saved',
          color: 'text-bone',
          spin: false,
        };
      case 'error':
        return {
          icon: CloudOff,
          text: 'Save failed',
          color: 'text-danger',
          spin: false,
        };
      default:
        return {
          icon: Cloud,
          text: lastSaved ? `Saved ${formatLastSaved(lastSaved)}` : 'Auto-save on',
          color: 'text-bone-2',
          spin: false,
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={config.text}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className={`inline-flex min-w-0 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-2.5 py-2 ${className}`}
      >
        {status === 'saved' && !hasUnsavedChanges && (
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
        )}
        <Icon
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 ${config.color} ${config.spin ? 'animate-spin motion-reduce:animate-none' : ''}`}
        />
        <span className={`font-mono text-[11px] uppercase tracking-[0.08em] ${config.color}`}>
          {config.text}
        </span>
      </motion.div>
    </AnimatePresence>
  );
}

export default AutoSaveIndicator;
