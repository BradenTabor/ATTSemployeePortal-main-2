/**
 * EnableNotificationsButton — push permission instrument.
 *
 * One Canopy treatment for every role (the `variant` prop is kept for API
 * compatibility). States: iOS-not-installed instructions, iOS-too-old,
 * blocked, subscribed, loading, error, and enable.
 */

import { memo, type ReactNode } from 'react';
import { Bell, BellOff, Loader2, AlertTriangle, Smartphone, Share, Plus } from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';

interface EnableNotificationsButtonProps {
  /** Kept for API compatibility — every role now shares the Canopy treatment */
  variant?: 'default' | 'gold' | 'green' | 'ember' | 'bluewhite' | 'purple' | 'redwhite';
  /** Show compact version */
  compact?: boolean;
  /** Additional className */
  className?: string;
}

const buttonStyle = 'flex min-h-11 w-full min-w-11 items-center justify-center gap-2 rounded-none border px-4 py-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-void disabled:cursor-wait disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-2 font-mono text-[11px] font-medium text-bone-2">
        {n}
      </span>
      <span>{children}</span>
    </li>
  );
}

function EnableNotificationsButtonComponent({ compact = false, className = '' }: EnableNotificationsButtonProps) {
  const { permission, isSubscribed, isSupported, isIOS, isInstalled, iOSVersion, requestPermission, unsubscribe, loading, error } =
    usePushNotifications();

  const errorMessage = error ? (
    <div role="alert" className="flex min-w-0 items-start gap-2 rounded-none border border-danger bg-surface-1 p-3 text-[13px] leading-relaxed text-bone">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{error}</span>
    </div>
  ) : null;

  if (isIOS && !isInstalled) {
    return (
      <div className={`relative min-w-0 rounded-none border border-line-dark bg-surface-1 p-4 ${className}`}>
        <FrameTicks />
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1">
            <Smartphone className="h-5 w-5 text-bone-2" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <p className="type-instrument mb-1.5 text-bone-2">Install required (iOS)</p>
            <p className="mb-3 text-[13px] leading-relaxed text-bone-2">
              To receive push notifications on iPhone/iPad, install this app to your home screen:
            </p>
            <ol className="space-y-1.5 text-[13px] text-bone-2">
              <Step n={1}>
                Tap <Share className="mx-0.5 inline h-3 w-3" aria-hidden /> <strong className="text-bone">Share</strong> in Safari
              </Step>
              <Step n={2}>
                Select <Plus className="mx-0.5 inline h-3 w-3" aria-hidden /> <strong className="text-bone">Add to Home Screen</strong>
              </Step>
              <Step n={3}>Open from home screen</Step>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  if (isIOS && iOSVersion !== null && iOSVersion < 16.4) {
    return (
      <div className={`relative flex min-w-0 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 ${className}`}>
        <FrameTicks />
        <AlertTriangle className="h-5 w-5 flex-shrink-0 text-bone-2" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-medium text-bone">iOS update required</p>
          {!compact && <p className="text-[13px] leading-relaxed text-bone-2">Push notifications require iOS 16.4+. You have {iOSVersion}.</p>}
        </div>
      </div>
    );
  }

  if (!isSupported) return null;

  if (permission === 'denied') {
    return (
      <div className={`relative flex min-w-0 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-bone ${className}`}>
        <FrameTicks />
        <BellOff className="h-5 w-5 flex-shrink-0 text-bone-2" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-medium">Notifications blocked</p>
          {!compact && (
            <p className="text-[13px] leading-relaxed text-bone-2">
              {isIOS ? 'Go to Settings → ATTS Portal → Notifications' : 'Enable in browser settings'}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (permission === 'granted' && isSubscribed) {
    return (
      <div className={`space-y-2 ${className}`}>
        <button
          onClick={unsubscribe}
          disabled={loading}
          aria-busy={loading}
          type="button"
          className={`${buttonStyle} border-line-dark bg-surface-2 text-bone hover:border-ember hover:bg-surface-3`}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
          <span>{loading ? 'Disabling...' : compact ? 'Disable' : 'Disable notifications'}</span>
        </button>
        {errorMessage}
        {!compact && (
          <div className="type-instrument flex items-center justify-center gap-2 text-bone-2">
            {/* Inline colour: hosts that flatten every bg-* utility must not erase the live signal. */}
            <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: 'var(--verdant)' }} />
            Push notifications live
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <button
        onClick={requestPermission}
        disabled={loading}
        aria-busy={loading}
        type="button"
        aria-label={compact ? 'Enable' : 'Enable Notifications'}
        className={`${buttonStyle} border-ember bg-ember text-void hover:bg-paper hover:text-ink`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />}
        <span>{loading ? 'Enabling...' : compact ? 'Enable' : 'Enable notifications'}</span>
      </button>

      {errorMessage}

      {!compact && !error && (
        <p className="text-center text-[13px] text-bone-2">
          {isIOS && isInstalled ? 'Notifications will appear on your lock screen' : 'Get notified about announcements & updates'}
        </p>
      )}
    </div>
  );
}

export const EnableNotificationsButton = memo(EnableNotificationsButtonComponent);
export default EnableNotificationsButton;
