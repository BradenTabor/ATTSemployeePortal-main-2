/**
 * Recently Synced Items
 *
 * Dashboard component that shows confirmed offline submissions after sync.
 * Displays for up to 1 hour after sync, with a dismiss button to acknowledge.
 *
 * Visual hierarchy:
 * - Neutral confirmation ledger with a verdant status dot
 * - Per-item detail: form type, photo count, timestamp
 * - Dismiss button to clear (marks items as acknowledged)
 * - Auto-hides after all items are acknowledged
 */

import { useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Camera,
  X,
  Clock,
} from 'lucide-react';
import { useSyncHistory, getFormLabel, type SyncedItem } from '../lib/syncHistory';
import { cn } from '../lib/utils';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function formatSyncTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

function SyncedItemRow({ item }: { item: SyncedItem }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <CheckCircle2 className="w-4 h-4 text-bone-2 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-sm text-bone">
          {getFormLabel(item.formType)}
        </span>
        {item.hadPhotos && (
          <span className="inline-flex items-center gap-1 ml-2 text-xs text-bone-2">
            <Camera className="w-3 h-3" />
            {item.photoCount}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1 text-xs text-bone-2 shrink-0">
        <Clock className="w-3 h-3" />
        {formatSyncTime(item.syncedAt)}
      </div>
    </div>
  );
}

export function RecentlySynced() {
  const items = useSyncHistory((s) => s.items);
  const unacknowledgedCount = useSyncHistory((s) => s.unacknowledgedCount);
  const acknowledgeAll = useSyncHistory((s) => s.acknowledgeAll);
  const pruneExpired = useSyncHistory((s) => s.pruneExpired);

  // Prune expired items every 60 seconds
  useEffect(() => {
    const timer = setInterval(pruneExpired, 60_000);
    return () => clearInterval(timer);
  }, [pruneExpired]);

  const handleDismiss = useCallback(() => {
    acknowledgeAll();
  }, [acknowledgeAll]);

  // Only show unacknowledged items
  const unacknowledged = items.filter((i) => !i.acknowledged);

  return (
    <AnimatePresence>
      {unacknowledged.length > 0 && <motion.div
        key="recently-synced"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="relative mb-3 min-w-0 border border-line-dark bg-surface-1 text-bone"
      >
        <FrameTicks />
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line-dark px-5 py-3">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-verdant-500" />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">
              {unacknowledgedCount} submission{unacknowledgedCount !== 1 ? 's' : ''} synced
            </span>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark text-bone-2 transition-colors hover:bg-surface-2 hover:text-bone motion-reduce:transition-none"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Items */}
        <div className="divide-y divide-line-dark px-5">
          {unacknowledged.map((item) => (
            <SyncedItemRow key={item.id} item={item} />
          ))}
        </div>

        {/* Footer confirmation */}
        <div className={cn(
          "px-5 py-3 border-t border-line-dark text-xs text-bone-2",
          "bg-surface-2"
        )}>
          All offline submissions have been confirmed on the server.
        </div>
      </motion.div>}
    </AnimatePresence>
  );
}
