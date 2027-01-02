/**
 * PushNotificationPrompt Component
 * 
 * A premium modal overlay that prompts unsubscribed users to enable push notifications.
 * 
 * Features:
 * - 3-second delay before showing (prevents jarring popup after login)
 * - Session-based tracking (won't re-show on dashboard navigation)
 * - 7-day cooldown after "Maybe Later" click
 * - Success celebration animation after enable
 * - Framer Motion animations
 * - Dev bypass with ?test-push-prompt=1
 */

import { memo, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, X, Check } from 'lucide-react';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useAuth } from '@/contexts/AuthContext';
import { Z } from "@/lib/zIndex";

// Storage keys
const DISMISSED_KEY = 'atts_push_notification_dismissed';
const SESSION_KEY = 'atts_push_prompt_shown_this_session';
const COOLDOWN_DAYS = 7;

/**
 * Check if the prompt was dismissed within the cooldown period
 */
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

function isDismissedRecently(): boolean {
  try {
    const dismissedAt = localStorage.getItem(DISMISSED_KEY);
    if (!dismissedAt) return false;

    const dismissedDate = new Date(dismissedAt);
    const daysSinceDismissal = 
      (Date.now() - dismissedDate.getTime()) / (1000 * 60 * 60 * 24);

    return daysSinceDismissal < COOLDOWN_DAYS;
  } catch {
    return false;
  }
}

/**
 * Check if prompt was already shown this session
 */
function hasShownThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Mark the prompt as shown this session
 */
function markShownThisSession(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
}

/**
 * Store dismissal timestamp
 */
function setDismissed(): void {
  try {
    localStorage.setItem(DISMISSED_KEY, new Date().toISOString());
  } catch {
    // Ignore storage errors
  }
}

function PushNotificationPromptComponent() {
  const { user } = useAuth();
  const {
    permission,
    isSubscribed,
    isSupported,
    requestPermission,
    loading,
  } = usePushNotifications();

  const [showPrompt, setShowPrompt] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Debug: Log mount in dev mode
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[PushPrompt] Component mounted, checking conditions...');
    }
  }, []);

  // Check if we should show the prompt
  const shouldShow = useCallback(() => {
    // Dev mode bypass
    if (import.meta.env.DEV) {
      const params = new URLSearchParams(window.location.search);
      if (params.get('test-push-prompt') === '1') {
        console.log('[PushPrompt] Dev bypass - showing prompt');
        return true;
      }
    }

    // Don't show if:
    // - Not logged in
    // - Not supported
    // - Already subscribed
    // - Permission denied (can't ask again)
    // - Dismissed recently (within 7 days)
    // - Already shown this session
    
    // Debug logging in dev mode
    if (import.meta.env.DEV) {
      console.log('[PushPrompt] Checking conditions:', {
        hasUser: !!user,
        isSupported,
        isSubscribed,
        permission,
        dismissedRecently: isDismissedRecently(),
        shownThisSession: hasShownThisSession(),
      });
    }

    if (!user) {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: no user');
      return false;
    }
    if (!isSupported) {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: not supported');
      return false;
    }
    if (isSubscribed) {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: already subscribed');
      return false;
    }
    if (permission === 'denied') {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: permission denied');
      return false;
    }
    if (isDismissedRecently()) {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: dismissed recently (7-day cooldown)');
      return false;
    }
    if (hasShownThisSession()) {
      if (import.meta.env.DEV) console.log('[PushPrompt] Not showing: already shown this session');
      return false;
    }

    if (import.meta.env.DEV) console.log('[PushPrompt] ✅ All conditions met - will show in 3 seconds');
    return true;
  }, [user, isSupported, isSubscribed, permission]);

  // Show prompt after 3-second delay
  useEffect(() => {
    if (!shouldShow()) return;

    const timer = setTimeout(() => {
      markShownThisSession();
      setShowPrompt(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, [shouldShow]);

  // Handle enable notifications
  const handleEnable = useCallback(async () => {
    const success = await requestPermission();
    
    if (success) {
      setShowSuccess(true);
      // Hide after showing success for 1.5 seconds
      setTimeout(() => {
        setShowPrompt(false);
      }, 1500);
    }
  }, [requestPermission]);

  // Handle dismiss (Maybe Later or click outside)
  const handleDismiss = useCallback(() => {
    setDismissed();
    setShowPrompt(false);
  }, []);

  // Handle backdrop click
  const handleBackdropClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      handleDismiss();
    }
  }, [handleDismiss]);

  return createPortal(
    <AnimatePresence>
      {showPrompt && (
        <motion.div key="push-notification" style={{ zIndex: Z.modal }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          className="fixed inset-0 overflow-y-auto bg-void/90"
          onClick={handleBackdropClick} role="dialog" aria-modal="true" aria-label="Enable Push Notifications" tabIndex={0}
        >
          <div className="pointer-events-none mx-auto flex min-h-full w-full max-w-[1320px] items-center justify-center px-5 py-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
              className="pointer-events-auto relative w-full max-w-sm border border-line-dark bg-surface-1 p-5 text-bone sm:p-6" onClick={(e) => e.stopPropagation()}>
              <FrameTicks />
              <button onClick={handleDismiss} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none absolute right-4 top-4 z-10" aria-label="Dismiss"><X className="h-5 w-5" aria-hidden /></button>
              <div className="pr-14">
                <p className="type-instrument text-bone-2">ATTS / Notifications</p>
                <div className="my-5 flex h-14 w-14 items-center justify-center border border-line-dark bg-void">
                  {showSuccess ? <Check className="h-7 w-7 text-bone" aria-hidden /> : <Bell className="h-7 w-7 text-bone-2" aria-hidden />}
                </div>
              </div>
              {showSuccess ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} className="pb-2" role="status">
                  <h3 className="type-novel text-3xl">All <span className="type-editorial-alt">Set!</span></h3>
                  <p className="mt-4 text-sm leading-relaxed text-bone-2"><span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-verdant-500" />You'll receive notifications for important updates</p>
                </motion.div>
              ) : (
                <>
                  <h3 className="type-novel text-3xl">Stay <span className="type-editorial-alt">Updated</span></h3>
                  <p className="mt-4 text-sm leading-relaxed text-bone-2">Get notified about job assignments, announcements, and important updates — even when you're away.</p>
                  <div className="mt-6 flex flex-col gap-3 border-t border-line-dark pt-5">
                    <motion.button onClick={handleEnable} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none w-full">
                      {loading ? <><span className="type-instrument" aria-hidden>…</span><span>Enabling...</span></> : <><Bell className="h-5 w-5" aria-hidden /><span>Enable Notifications</span></>}
                    </motion.button>
                    <button onClick={handleDismiss} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:text-bone-2 motion-reduce:transition-none w-full">Maybe Later</button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export const PushNotificationPrompt = memo(PushNotificationPromptComponent);
export default PushNotificationPrompt;

