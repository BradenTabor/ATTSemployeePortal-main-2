/**
 * Offline Mode Banner
 *
 * Persistent banner shown on the dashboard (and optionally globally) that
 * communicates offline status, queued submission count, last sync timestamp,
 * and provides a manual "Sync now" button.
 *
 * Suppresses the global sync chip while this inline notice is present.
 */

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  RefreshCw,
  ChevronDown,
  Clock,
  List,
  AlertTriangle,
} from 'lucide-react';
import { useOfflineQueueContext } from '../hooks/useOfflineQueueContext';
import { useNetworkStore } from '../lib/networkStatus';
import { useSyncHistory } from '../lib/syncHistory';
import { OfflineQueuePanel } from './OfflineQueuePanel';
import { cn } from '../lib/utils';

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Never';
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function OfflineModeBanner() {
  const { isOnline, queueLength, syncProgress, processQueueNow } = useOfflineQueueContext();
  const lastSyncAt = useNetworkStore((s) => s.lastSyncAt);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const lastCycleSummary = useSyncHistory((s) => s.lastCycleSummary);
  const unacknowledgedCount = useSyncHistory((s) => s.unacknowledgedCount);

  const isSyncing = syncing || syncProgress !== null;
  const show = !isOnline || queueLength > 0;

  const lastSyncText = useMemo(() => formatRelativeTime(lastSyncAt), [lastSyncAt]);
  const lastSyncStale = lastSyncAt ? Date.now() - lastSyncAt > 24 * 60 * 60 * 1000 : false;

  // Post-sync success state: online, queue empty, but recent syncs happened
  const showPostSyncSuccess = isOnline && queueLength === 0 && lastCycleSummary && !lastCycleSummary.acknowledged;

  if (!show) {
    // Confirmation uses a neutral frame; verdant is reserved for success dots.
    if (showPostSyncSuccess) {
      const { processed, failed } = lastCycleSummary;
      return (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="mb-3 rounded-none border border-line-dark bg-surface-1 p-3 text-bone"
          data-offline-banner="summary"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-line-dark bg-void" aria-hidden>
              <span className={cn('h-1.5 w-1.5', failed === 0 ? 'bg-verdant-500' : 'bg-ember')} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-bone">
                {failed === 0
                  ? `${processed} submission${processed !== 1 ? 's' : ''} synced successfully`
                  : `${processed} synced, ${failed} need attention`
                }
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-bone-2 sm:text-sm">
                {failed === 0
                  ? 'All your offline submissions have been confirmed on the server.'
                  : 'Some submissions encountered issues. Check the queue for details.'
                }
              </p>
            </div>
            {unacknowledgedCount > 0 && (
              <div className="shrink-0 rounded-none border border-line-dark px-2 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
                {unacknowledgedCount} new
              </div>
            )}
          </div>
          {lastSyncAt && (
            <div className="mt-3 flex items-center gap-2 border-t border-line-dark pt-3 text-[13px] text-bone-2 sm:text-sm">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>Synced {lastSyncText}</span>
            </div>
          )}
        </motion.div>
      );
    }

    // Even when online and queue is empty, show the "Last synced" indicator
    // if there's a lastSyncAt timestamp (for user confidence)
    if (lastSyncAt) {
      return (
        <div className="mb-3 flex items-center gap-2 text-[13px] text-bone-2 sm:text-sm">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            Last synced: {lastSyncText}
          </span>
        </div>
      );
    }
    return null;
  }

  const handleSync = async () => {
    if (!isOnline || queueLength === 0 || isSyncing) return;
    setSyncError(null);
    setSyncing(true);
    try {
      await processQueueNow();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed. Try again or open the queue for details.';
      setSyncError(message);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className="mb-3 rounded-none border border-line-dark bg-surface-1 p-3 text-bone"
      data-offline-banner="mode"
      role="status"
      aria-live="polite"
    >
      {/* Main row */}
      <div className="flex flex-wrap items-start gap-3">
        {/* Text */}
        <div className="min-w-0 flex-1 basis-40">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 bg-ember" aria-hidden />
            <span className="font-mono text-[11px] font-medium uppercase leading-5 tracking-[0.12em] text-ember">
              {isOnline ? 'QUEUED' : 'OFFLINE'}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-bone">
            {!isOnline ? "You're offline" : "Pending submissions"}
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-bone-2 sm:text-sm">
            {!isOnline ? (
              queueLength > 0
                ? `${queueLength} submission${queueLength !== 1 ? 's' : ''} queued. They'll sync when you're back online.`
                : "Network actions are unavailable offline. Reconnect to retry; supported forms save to your device for queued sync."
            ) : isSyncing ? (
              syncProgress
                ? `Syncing ${syncProgress.current} of ${syncProgress.total}${syncProgress.hasPhotos ? ' (with photos)' : ''}...`
                : 'Syncing...'
            ) : (
              `${queueLength} submission${queueLength !== 1 ? 's' : ''} ready to sync.`
            )}
          </p>
        </div>

        {/* Actions */}
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {queueLength > 0 && (
            <button
              type="button"
              onClick={handleSync}
              disabled={!isOnline || isSyncing}
              aria-disabled={!isOnline || isSyncing}
              title={!isOnline ? 'Reconnect to sync queued submissions' : undefined}
              // This panel stays dark even on paper. Supply its disabled tokens
              // to the shared rule rather than competing with its !important border.
              className="inline-flex min-h-11 items-center gap-2 rounded-none border px-3 py-2 text-sm font-medium transition-colors [--line-dark:rgba(224,222,215,0.35)] [--canopy-disabled-text:rgba(224,222,215,0.72)] enabled:border-ember enabled:bg-transparent enabled:text-bone enabled:hover:bg-surface-2 enabled:active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <RefreshCw className={cn("h-3.5 w-3.5 shrink-0", isOnline && isSyncing && "motion-safe:animate-spin")} aria-hidden />
              {!isOnline ? 'Sync when online' : isSyncing ? 'Syncing...' : syncError ? 'Retry' : 'Sync now'}
            </button>
          )}

          {queueLength > 0 && (
            <>
              <button
                type="button"
                onClick={() => setPanelOpen(true)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-void text-bone-2 transition-colors hover:bg-surface-2 active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label="View queue details"
                title="View queue"
              >
                <List className="h-4 w-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((current) => !current)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-void text-bone-2 transition-colors hover:bg-surface-2 active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label={expanded ? 'Collapse details' : 'Expand details'}
                aria-expanded={expanded}
              >
                <ChevronDown className={cn("h-4 w-4 motion-safe:transition-transform", expanded && "rotate-180 motion-reduce:rotate-0")} aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>

      {syncError && (
        <div role="alert" className="mt-3 flex items-start gap-2 rounded-none border border-line-dark border-l-ember bg-void p-3 text-[13px] leading-relaxed text-bone-2 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-ember" aria-hidden />
          <span>{syncError}</span>
        </div>
      )}

      {/* Last sync timestamp */}
      {lastSyncAt && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line-dark pt-3 text-[13px] text-bone-2 sm:text-sm">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>Last synced: {lastSyncText}</span>
          {lastSyncStale && queueLength > 0 && (
            <span className="text-bone-2">(over 24h ago)</span>
          )}
        </div>
      )}

      {/* Expanded details */}
        {expanded && (
          <motion.div
            key="offline-details"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="mt-3 border-t border-line-dark pt-3 text-[13px] leading-relaxed text-bone-2 sm:text-sm"
          >
            {isSyncing && (
              <p>
                Your data is saved locally and will continue syncing if interrupted.
              </p>
            )}
            {!isOnline && (
              <p>
                Forms you submit while offline are saved to your device and will
                automatically sync when connectivity returns.
              </p>
            )}
          </motion.div>
        )}
    </motion.div>

    {/* Queue management panel */}
    <OfflineQueuePanel open={panelOpen} onClose={() => setPanelOpen(false)} />
    </>
  );
}
