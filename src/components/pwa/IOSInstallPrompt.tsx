/**
 * IOSInstallPrompt Component
 * 
 * A slide-up prompt for iOS Safari users with step-by-step installation instructions.
 * iOS Safari does NOT support the standard `beforeinstallprompt` event, so we must
 * provide manual installation guidance.
 * 
 * CRITICAL iOS REQUIREMENT:
 * Push notifications ONLY work when the PWA is installed to the home screen.
 * Safari browser tabs do NOT support Web Push.
 * 
 * Features:
 * - Detects iOS device and standalone mode
 * - Shows after user engagement (scroll) or 10-second fallback
 * - Persists "dismissed" state in localStorage
 * - CANOPY / ORBITAL installation instructions
 */

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Share, Plus, Smartphone, ArrowUp } from 'lucide-react';

const DISMISSED_KEY = 'atts_ios_install_prompt_dismissed';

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

export function IOSInstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);

  // Detect iOS device
  const isIOS = typeof window !== 'undefined' && 
    /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());

  // Check if running as installed PWA (standalone mode)
  const isInstalled = typeof window !== 'undefined' && (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );

  // Check if already dismissed
  const isDismissed = typeof localStorage !== 'undefined' && 
    localStorage.getItem(DISMISSED_KEY) === 'true';

  useEffect(() => {
    // Only show if: iOS + not installed + not dismissed
    if (!isIOS || isInstalled || isDismissed) return;

    let hasScrolled = false;
    let promptShown = false;

    const showPromptNow = () => {
      if (!promptShown) {
        promptShown = true;
        setShowPrompt(true);
      }
    };

    // Show after user scrolls (engagement signal)
    const handleScroll = () => {
      if (!hasScrolled && window.scrollY > 200) {
        hasScrolled = true;
        setTimeout(showPromptNow, 2000);
        // Remove listener once triggered to prevent multiple calls
        window.removeEventListener('scroll', handleScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    // Fallback: Show after 10 seconds if no scroll
    const fallbackTimer = setTimeout(() => {
      if (!hasScrolled) {
        showPromptNow();
      }
    }, 10000);

    // Cleanup: Remove listener and clear timer
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearTimeout(fallbackTimer);
    };
  }, [isIOS, isInstalled, isDismissed]);

  const handleDismiss = useCallback(() => {
    try {
      localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    setShowPrompt(false);
  }, []);

  return createPortal(
    <AnimatePresence>
      {showPrompt && (
        <motion.div key="ios-install" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          className="fixed inset-x-0 bottom-0 z-[100] max-h-dvh-safe overflow-y-auto bg-void/90 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
          <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8">
            <div className="relative mx-auto w-full max-w-md border border-line-dark bg-surface-1 p-5 text-bone sm:p-6">
              <FrameTicks />
              <button onClick={handleDismiss} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none absolute right-4 top-4" aria-label="Dismiss install prompt"><X className="h-5 w-5" aria-hidden /></button>
              <div className="mb-5 pr-14">
                <p className="type-instrument text-bone-2">ATTS / iOS installation</p>
                <Smartphone className="my-4 h-7 w-7 text-bone-2" aria-hidden />
                <h3 className="type-novel text-[clamp(1.5rem,5vw,2rem)]">Install ATTS <span className="type-editorial-alt">Portal</span></h3>
              </div>
              <p className="mb-5 text-sm leading-relaxed text-bone-2">Get notifications and quick access</p>
              <div className="border border-line-light bg-paper p-4 text-ink">
                <p className="mb-4 text-sm font-semibold">To enable push notifications on iOS:</p>
                <ol className="space-y-4 text-sm leading-relaxed">
                  <li className="flex items-start gap-3"><span className="type-instrument flex h-6 w-6 shrink-0 items-center justify-center border border-line-light">1</span><span className="min-w-0">Tap the <span className="inline-flex items-center gap-1 font-semibold"><Share className="h-4 w-4" aria-hidden />Share</span> button in Safari</span></li>
                  <li className="flex items-start gap-3"><span className="type-instrument flex h-6 w-6 shrink-0 items-center justify-center border border-line-light">2</span><span className="min-w-0">Scroll down and tap <span className="inline-flex items-center gap-1 font-semibold"><Plus className="h-4 w-4" aria-hidden />Add to Home Screen</span></span></li>
                  <li className="flex items-start gap-3"><span className="type-instrument flex h-6 w-6 shrink-0 items-center justify-center border border-line-light">3</span><span>Tap <strong>"Add"</strong> in the top right corner</span></li>
                  <li className="flex items-start gap-3"><span className="type-instrument flex h-6 w-6 shrink-0 items-center justify-center border border-line-light">4</span><span>Open the app from your home screen and enable notifications</span></li>
                </ol>
              </div>
              <p className="my-4 flex items-start gap-2 text-sm leading-relaxed text-bone-2"><ArrowUp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>Share button is at the bottom of Safari</span></p>
              <div className="flex flex-wrap gap-3 border-t border-line-dark pt-4">
                <button onClick={handleDismiss} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:text-bone-2 motion-reduce:transition-none flex-1">Maybe Later</button>
                <button onClick={handleDismiss} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none flex-1">Got It!</button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default IOSInstallPrompt;



