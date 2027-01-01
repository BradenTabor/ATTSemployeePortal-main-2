/**
 * Offline / sync indicator: shows when the app is offline or has queued submissions,
 * with a "Sync now" button when online and queue has items.
 */

import { useOfflineQueueContext } from "../hooks/useOfflineQueueContext";
import { useLayoutEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { cn } from "../lib/utils";

export function OfflineSyncIndicator() {
  const { isOnline, queueLength, syncProgress, processQueueNow } = useOfflineQueueContext();
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [hasInlineBanner, setHasInlineBanner] = useState(false);

  // Inline notices can mount after this global component during navigation.
  useLayoutEffect(() => {
    const updateBannerPresence = () => {
      setHasInlineBanner(document.querySelector('[data-offline-banner]') !== null);
    };
    updateBannerPresence();
    const observer = new MutationObserver(updateBannerPresence);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-offline-banner'],
    });
    return () => observer.disconnect();
  }, []);

  const isSyncing = syncing || syncProgress != null;
  const show = (!isOnline || queueLength > 0) && !hasInlineBanner;
  if (!show) return null;

  const handleSync = async () => {
    if (!isOnline || queueLength === 0 || isSyncing) return;
    setSyncError(null);
    setSyncing(true);
    try {
      await processQueueNow();
    } catch {
      setSyncError('Sync failed. Retry when connected.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-none border border-line-dark bg-void px-3 py-2 text-bone">
        <span className={cn("h-1.5 w-1.5 shrink-0", !isOnline ? "bg-amber" : "bg-ember")} aria-hidden />
        <span className="font-mono text-[11px] font-medium uppercase leading-5 tracking-[0.12em]">
          {!isOnline ? 'OFFLINE' : isSyncing ? `SYNCING ${syncProgress?.current ?? queueLength}` : `QUEUED ${queueLength}`}
        </span>
        {!isOnline && queueLength > 0 && (
          <span className="font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-bone-2">{queueLength} queued</span>
        )}
        {isOnline && (
          <button
            type="button"
            onClick={handleSync}
            disabled={isSyncing}
            className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-none border border-line-dark px-3 text-sm font-medium text-bone-2 transition-colors hover:bg-surface-2 active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface-1 motion-reduce:transition-none"
          >
            <RefreshCw
              className={cn("w-3.5 h-3.5", isSyncing && "motion-safe:animate-spin")}
              aria-hidden
            />
            {isSyncing ? "Syncing…" : syncError ? "Retry" : "Sync now"}
          </button>
        )}
        {syncError && isOnline && <span className="w-full text-center text-sm text-bone-2">{syncError}</span>}
      </div>
    </div>
  );
}
