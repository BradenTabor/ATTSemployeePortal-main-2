/**
 * Offline Form Indicator
 *
 * Small inline indicator for form pages that communicates whether the form
 * can be submitted offline. Shows below the form title or in the form header.
 *
 * Usage:
 *   <OfflineFormIndicator offlineCapable={true} />
 */

import { WifiOff, Wifi, AlertCircle } from 'lucide-react';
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
        canSubmitOffline
          ? "border-l-amber"
          : "border-l-danger",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {canSubmitOffline ? (
        <>
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden />
          <span>You're offline. This form can be submitted to your device's queue and will sync when you're back online.</span>
        </>
      ) : !deviceCapable ? (
        <>
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          <span>Offline mode unavailable in this browser. Please connect to submit.</span>
        </>
      ) : (
        <>
          <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
          <span>This form requires an internet connection to submit.</span>
        </>
      )}
    </div>
  );
}
