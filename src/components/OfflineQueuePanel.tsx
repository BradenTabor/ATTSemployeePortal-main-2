/**
 * Offline Queue Management Panel
 *
 * Slide-out panel accessible from the OfflineModeBanner that shows:
 * - List of queued submissions with form type, timestamp, photo count
 * - Storage usage and remaining photo capacity
 * - Per-item discard / retry actions
 * - Conflict review tab
 * - "Sync all" button
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Trash2,
  RefreshCw,
  FileText,
  Camera,
  AlertTriangle,
  HardDrive,
  Clock,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import { cn } from '../lib/utils';
import { useOfflineQueueContext } from '../hooks/useOfflineQueueContext';
import { useStorageQuota } from '../hooks/useStorageQuota';
import { getConflicts, deleteConflict, type SyncConflict } from '../lib/syncConflicts';
import type { QueuedSubmission } from '../lib/offlineQueue';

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

interface OfflineQueuePanelProps {
  open: boolean;
  onClose: () => void;
}

type Tab = 'queue' | 'conflicts';

const FORM_LABELS: Record<string, string> = {
  jsa: 'JSA',
  dvir: 'DVIR',
  equipment: 'Equipment Inspection',
};

function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function QueueItem({
  item,
  onDiscard,
  onRetry,
}: {
  item: QueuedSubmission;
  onDiscard: (id: string) => void;
  onRetry: (id: string) => void;
}) {
  const hasPhotos = item.photoIds.length > 0;
  const isFailed = item.status === 'failed' || item.status === 'failed_manual';

  return (
    <div className={cn(
      "grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 border p-3",
      isFailed
        ? "bg-surface-1 border-danger/50"
        : item.status === 'syncing'
        ? "bg-surface-1 border-blueprint/50"
        : "bg-surface-1 border-line-dark"
    )}>
      <div className={cn(
        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark",
        isFailed ? "bg-surface-2" : "bg-surface-2"
      )}>
        <FileText className={cn("w-4 h-4", isFailed ? "text-danger" : "text-bone-2")} />
      </div>

      <div className="min-w-0 flex-1 break-words">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-bone">
            {FORM_LABELS[item.formType] || item.formType}
          </span>
          {hasPhotos && (
            <span className="inline-flex items-center gap-1 text-xs text-bone-2">
              <Camera className="w-3 h-3" />
              {item.photoIds.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <Clock className="w-3 h-3 text-bone-2" />
          <span className="text-xs text-bone-2">{formatTimestamp(item.timestamp)}</span>
        </div>
        {item.error && (
          <p className="text-xs text-danger mt-1 line-clamp-2">{item.error}</p>
        )}
      </div>

      <div className="col-start-2 flex flex-wrap items-center justify-end gap-2">
        {isFailed && (
          <button
            type="button"
            onClick={() => onRetry(item.id)}
            className="flex h-11 w-11 items-center justify-center border border-line-dark hover:bg-surface-2 text-bone transition-colors"
            title="Retry"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onDiscard(item.id)}
          className="flex h-11 w-11 items-center justify-center border border-line-dark hover:bg-surface-2 text-bone-2 hover:text-danger transition-colors"
          title="Discard"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function ConflictItem({
  conflict,
  onDelete,
}: {
  conflict: SyncConflict;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 border p-3 bg-surface-1 border-amber/40">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
        <AlertTriangle className="w-4 h-4 text-amber" />
      </div>

      <div className="min-w-0 flex-1 break-words">
        <span className="text-sm font-medium text-bone">
          {FORM_LABELS[conflict.formType] || conflict.formType}
        </span>
        <p className="text-xs text-bone-2 mt-0.5">{conflict.conflictReason}</p>
        <div className="flex items-center gap-2 mt-1">
          <Clock className="w-3 h-3 text-bone-2" />
          <span className="text-xs text-bone-2">{formatTimestamp(conflict.createdAt)}</span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(conflict.id)}
        className="flex h-11 w-11 items-center justify-center border border-line-dark hover:bg-surface-2 text-bone-2 hover:text-danger transition-colors shrink-0 col-start-2 justify-self-end"
        title="Dismiss"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function OfflineQueuePanel({ open, onClose }: OfflineQueuePanelProps) {
  const { userId, pendingItems, processQueueNow, removeFromQueue, retryManual, isOnline, syncProgress } = useOfflineQueueContext();
  const storage = useStorageQuota();
  const [activeTab, setActiveTab] = useState<Tab>('queue');
  const [storedConflicts, setConflicts] = useState<SyncConflict[]>([]);
  const conflicts = storedConflicts.filter(item => userId === undefined ||
    Boolean(userId && (item.payload.__offlineUserId || item.payload.user_id) === userId));
  const [syncing, setSyncing] = useState(false);
  const [discardConfirmId, setDiscardConfirmId] = useState<string | null>(null);
  const discardCancelRef = useRef<HTMLButtonElement>(null);

  // Load conflicts when tab is active
  useEffect(() => {
    if (open && activeTab === 'conflicts') {
      getConflicts().then(setConflicts);
    }
  }, [open, activeTab, userId]);

  const handleDiscard = useCallback(async (id: string) => {
    await removeFromQueue(id);
  }, [removeFromQueue]);

  const requestDiscard = useCallback((id: string) => setDiscardConfirmId(id), []);
  const confirmDiscard = useCallback(async () => {
    if (discardConfirmId) {
      await handleDiscard(discardConfirmId);
      setDiscardConfirmId(null);
    }
  }, [discardConfirmId, handleDiscard]);
  const cancelDiscard = useCallback(() => setDiscardConfirmId(null), []);

  useEffect(() => {
    if (discardConfirmId && discardCancelRef.current) {
      discardCancelRef.current.focus();
    }
  }, [discardConfirmId]);

  const handleDeleteConflict = useCallback(async (id: string) => {
    if (!conflicts.some(item => item.id === id)) return;
    await deleteConflict(id);
    setConflicts((prev) => prev.filter((c) => c.id !== id));
  }, [conflicts]);

  const handleClearConflicts = useCallback(async () => {
    await Promise.all(conflicts.map(item => deleteConflict(item.id)));
    setConflicts(prev => prev.filter(item => !conflicts.some(visible => visible.id === item.id)));
  }, [conflicts]);

  const [lastSyncResult, setLastSyncResult] = useState<{
    processed: number;
    failed: number;
    discarded: number;
  } | null>(null);

  const handleSyncAll = useCallback(async () => {
    setLastSyncResult(null);
    setSyncing(true);
    try {
      const result = await processQueueNow();
      setLastSyncResult(result);
    } finally {
      setSyncing(false);
    }
  }, [processQueueNow]);

  const handleRetry = useCallback(async (id: string) => {
    await retryManual(id);
    if (isOnline) await handleSyncAll();
  }, [retryManual, isOnline, handleSyncAll]);

  useEffect(() => {
    if (!open) setLastSyncResult(null);
  }, [open]);

  const isSyncing = syncing || syncProgress !== null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[60] bg-void/80"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="[&_button]:motion-reduce:transition-none fixed right-0 top-0 bottom-0 z-[61] flex w-full max-w-md flex-col border border-line-dark bg-surface-1 text-bone"
          >
            <FrameTicks />
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-line-dark px-5 py-4">
              <h2 className="type-novel text-2xl text-bone">Offline Queue</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sync queue"
                className="flex h-11 w-11 items-center justify-center border border-line-dark transition-colors hover:bg-surface-2"
              >
                <X className="w-5 h-5 text-bone-2" aria-hidden="true" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-line-dark">
              {(['queue', 'conflicts'] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "min-h-11 min-w-0 flex-1 border px-2 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors",
                    activeTab === tab
                      ? "border-ember bg-ember/10 text-ember"
                      : "border-transparent text-bone-2 hover:bg-surface-2 hover:text-bone"
                  )}
                >
                  {tab === 'queue' ? `Queue (${pendingItems.length})` : `Conflicts (${conflicts.length})`}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {activeTab === 'queue' ? (
                <>
                  {lastSyncResult && (lastSyncResult.failed > 0 || lastSyncResult.discarded > 0) && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 border border-danger/40 bg-surface-2 p-3 text-sm text-bone"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        {lastSyncResult.processed > 0 && (
                          <span>{lastSyncResult.processed} synced. </span>
                        )}
                        {lastSyncResult.failed > 0 && (
                          <span>
                            {lastSyncResult.failed} failed — use Retry on failed items below.
                          </span>
                        )}
                        {lastSyncResult.discarded > 0 && (
                          <span>
                            {lastSyncResult.discarded} discarded (conflicts).
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {lastSyncResult && lastSyncResult.processed > 0 && lastSyncResult.failed === 0 && lastSyncResult.discarded === 0 && (
                    <div
                      role="status"
                      className="flex items-center gap-2 border border-line-dark bg-surface-2 p-3 text-sm text-bone"
                    >
                      <RefreshCw className="w-4 h-4 shrink-0" />
                      All {lastSyncResult.processed} submission{lastSyncResult.processed !== 1 ? 's' : ''} synced.
                    </div>
                  )}
                  {pendingItems.length === 0 ? (
                    <div className="border border-dashed border-line-dark bg-surface-2 px-4 py-12 text-center text-sm text-bone-2">
                      No pending submissions
                    </div>
                  ) : (
                  pendingItems.map((item) => (
                    <QueueItem
                      key={item.id}
                      item={item}
                      onDiscard={requestDiscard}
                      onRetry={handleRetry}
                    />
                  ))
                  )}
                </>
              ) : (
                conflicts.length === 0 ? (
                  <div className="border border-dashed border-line-dark bg-surface-2 px-4 py-12 text-center text-sm text-bone-2">
                    No conflicts to review
                  </div>
                ) : (
                  <>
                    {conflicts.map((conflict) => (
                      <ConflictItem
                        key={conflict.id}
                        conflict={conflict}
                        onDelete={handleDeleteConflict}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={handleClearConflicts}
                      className="min-h-11 w-full mt-2 border border-line-dark py-2 text-xs text-bone-2 hover:bg-surface-2 hover:text-bone transition-colors"
                    >
                      Clear all conflicts
                    </button>
                  </>
                )
              )}
            </div>

            {/* Footer: storage + sync */}
            <div className="border-t border-line-dark px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3">
              {/* Storage indicator */}
              <div className="flex items-center gap-3">
                <HardDrive className={cn(
                  "w-4 h-4 shrink-0",
                  storage.isCritical ? "text-danger" : storage.isWarning ? "text-amber" : "text-bone-2"
                )} />
                <div className="min-w-0 flex-1 break-words">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                    <span className={cn(
                      storage.isCritical ? "text-danger" : storage.isWarning ? "text-amber" : "text-bone-2"
                    )}>
                      {storage.isCritical
                        ? `Storage critical: ~${storage.remainingPhotos} photos left`
                        : storage.isWarning
                        ? `Storage low: ~${storage.remainingPhotos} photos left`
                        : `~${storage.remainingPhotos} photos remaining`}
                    </span>
                    {storage.storedPhotoCount > 0 && (
                      <span className="text-bone-2">
                        {storage.storedPhotoCount} stored ({formatBytes(storage.storedPhotoBytes)})
                      </span>
                    )}
                  </div>
                  <div className="mt-2 h-1 bg-surface-3 overflow-hidden">
                    <div
                      className={cn(
                        "h-full transition-[width] duration-150 motion-reduce:transition-none",
                        storage.isCritical ? "bg-danger" : storage.isWarning ? "bg-amber" : "bg-bone-2"
                      )}
                      style={{ width: `${Math.min(storage.usagePercent, 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Sync button */}
              {pendingItems.length > 0 && isOnline && (
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={isSyncing}
                  className="flex min-h-11 w-full items-center justify-center gap-2 border border-ember bg-ember px-4 py-2.5 text-sm font-semibold text-void transition-colors hover:bg-ember/90 disabled:border-dashed disabled:border-line-dark disabled:bg-transparent disabled:text-bone-2"
                >
                  <RefreshCw className={cn("w-4 h-4", isSyncing && "animate-spin motion-reduce:animate-none")} />
                  {isSyncing
                    ? syncProgress
                      ? `Syncing ${syncProgress.current} of ${syncProgress.total}...`
                      : 'Syncing...'
                    : `Sync ${pendingItems.length} submission${pendingItems.length !== 1 ? 's' : ''}`}
                </button>
              )}
            </div>
          </motion.div>

          {/* Discard confirmation dialog (BL-021: avoid data loss without confirmation) */}
          <AnimatePresence>
            {discardConfirmId && (
              <motion.div
                role="alertdialog"
                aria-labelledby="offline-discard-title"
                aria-describedby="offline-discard-desc"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[62] flex items-center justify-center p-4 bg-void/80"
                onClick={(e) => e.target === e.currentTarget && cancelDiscard()}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelDiscard();
                  }
                }}
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="relative w-full max-w-sm border border-line-dark bg-surface-1 p-5 text-bone space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <FrameTicks />
                  <p id="offline-discard-title" className="type-novel text-xl text-bone">
                    Discard submission?
                  </p>
                  <p id="offline-discard-desc" className="text-sm text-bone-2">
                    This will remove the item from the queue and delete any stored photos. This cannot be undone.
                  </p>
                  <div className="flex gap-2 justify-end">
                    <button
                      ref={discardCancelRef}
                      type="button"
                      onClick={cancelDiscard}
                      className="min-h-11 px-3 py-2 text-sm font-medium text-bone-2 hover:bg-surface-2 border border-line-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmDiscard()}
                      className="px-3 py-2 rounded-lg text-sm font-medium bg-red-600 text-bone hover:bg-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1"
                    >
                      Discard
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
