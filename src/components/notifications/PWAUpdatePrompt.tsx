/**
 * PWAUpdatePrompt Component
 * 
 * Displays a prompt when a new service worker update is available.
 * Allows users to update the app to the latest version.
 * 
 * Note: "Ready for Offline Use" notification is disabled - only shows update prompts.
 */

import { memo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, X, Download } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface PWAUpdatePromptProps {
  /** Position of the prompt */
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
}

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

function PWAUpdatePromptComponent({ position = 'bottom-right' }: PWAUpdatePromptProps) {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(registration) {
      console.log('[PWA] Service worker registered:', registration);
    },
    onRegisterError(error) {
      console.error('[PWA] Service worker registration error:', error);
    },
  });

  // Auto-dismiss the offline ready notification (we don't want to show it)
  useEffect(() => {
    if (offlineReady) {
      setOfflineReady(false);
    }
  }, [offlineReady, setOfflineReady]);

  const close = () => {
    setNeedRefresh(false);
  };

  const positionClasses = {
    'bottom-right': 'bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] right-5 sm:right-8',
    'bottom-left': 'bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))] left-5 sm:left-8',
    'top-right': 'top-[calc(1.25rem+env(safe-area-inset-top,0px))] right-5 sm:right-8',
    'top-left': 'top-[calc(1.25rem+env(safe-area-inset-top,0px))] left-5 sm:left-8',
  };

  return createPortal(
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          key="pwa-update"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={"fixed " + positionClasses[position] + " z-50 w-[calc(100%-2.5rem)] max-w-sm"}
        >
          <div className="relative border border-line-dark bg-surface-1 p-5 text-bone">
            <FrameTicks />
            <div className="flex items-start gap-3">
              <Download className="mt-1 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="type-instrument text-bone-2">ATTS / App update</p>
                <h3 className="type-novel mt-2 text-2xl">Update <span className="type-editorial-alt">available</span></h3>
                <p className="mt-3 text-sm leading-relaxed text-bone-2">A new version of ATTS Portal is ready.</p>
              </div>
              <button onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none" aria-label="Dismiss update prompt">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line-dark pt-4">
              <motion.button onClick={() => updateServiceWorker(true)} aria-label="Update app now" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none flex-1">
                <RefreshCw className="h-4 w-4" aria-hidden />
                Update Now
              </motion.button>
              <button onClick={close} aria-label="Remind me later" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:text-bone-2 motion-reduce:transition-none">Later</button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export const PWAUpdatePrompt = memo(PWAUpdatePromptComponent);
export default PWAUpdatePrompt;

