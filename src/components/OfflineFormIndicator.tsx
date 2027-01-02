/**
 * Offline Form Indicator
 *
 * Small inline indicator for form pages that communicates whether the form
 * can be submitted offline. Shows below the form title or in the form header.
 *
 * Usage:
 *   <OfflineFormIndicator offlineCapable={true} />
 */

import { useNetworkStore } from '../lib/networkStatus';
import { useOfflineCapability } from '../lib/offlineCapability';
import { cn } from '../lib/utils';

interface OfflineFormIndicatorProps {
  /** Whether this specific form supports offline submission. */
  offlineCapable?: boolean;
  /** Optional class name. */
  className?: string;
}

export function OfflineFormIndicator({
  offlineCapable = true,
  className,
}: OfflineFormIndicatorProps) {
  const isOnline = useNetworkStore((s) => s.isOnline);
  const { offlineCapable: deviceCapable } = useOfflineCapability();

  // Only show when offline
  if (isOnline) return null;

  const canSubmitOffline = offlineCapable && deviceCapable;

  return (
    <div
      data-offline-banner="form"
      className={cn(
        "flex items-start gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-3 text-[13px] font-medium leading-relaxed text-bone-2 sm:text-sm",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 shrink-0 bg-ember" aria-hidden />
          <span className="font-mono text-[11px] font-medium uppercase leading-5 tracking-[0.12em] text-ember">OFFLINE</span>
        </div>
        <p className="mt-1">
          {canSubmitOffline
            ? "You're offline. This form can be submitted to your device's queue and will sync when you're back online."
            : !deviceCapable
              ? 'Offline mode unavailable in this browser. Please connect to submit.'
              : 'This form requires an internet connection to submit.'}
        </p>
      </div>
    </div>
  );
}
