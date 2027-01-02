/**
 * RequiredUpdatePrompt Component
 * 
 * Full-screen mandatory update prompt that cannot be dismissed.
 * Forces users to update the app when a new version is deployed.
 * 
 * Features:
 * - Blocks all interaction until update is clicked
 * - CANOPY / ORBITAL update panel
 * - ATTS logo and branding
 * - Animated entrance with staggered elements
 * - Single "Update Now" button that triggers service worker update
 */

import { memo, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, RefreshCw, Shield, Zap } from 'lucide-react';
import { useAppUpdate } from '../../hooks/useAppUpdate';
import { createPortal } from 'react-dom';
import { APP_VERSION } from '../../lib/appVersion';
import { Z } from "@/lib/zIndex";

interface RequiredUpdatePromptProps {
  /** Whether to require update (can't dismiss) - default true */
  required?: boolean;
  /** Test mode bypasses service worker check for visual verification */
  testMode?: boolean;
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

function RequiredUpdatePromptComponent({ required = true, testMode = false }: RequiredUpdatePromptProps) {
  const updates = useAppUpdate();
  const [testModeVisible, setTestModeVisible] = useState(testMode);
  const [dismissed, setDismissed] = useState(false);
  const needRefresh = updates.available && !dismissed;
  const isUpdating = updates.updating;
  const updateError = updates.error;
  const handleUpdate = useCallback(() => {
    if (testMode) setTestModeVisible(false);
    else updates.applyUpdate();
  }, [testMode, updates]);
  const handleDismiss = useCallback(() => {
    if (!required) {
      setTestModeVisible(false);
      setDismissed(true);
    }
  }, [required]);

  return createPortal(
    <AnimatePresence>
      {(needRefresh || testModeVisible) && (
        <motion.div key="required-update" style={{ zIndex: Z.modal }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          className="fixed inset-0 overflow-y-auto bg-void/90"
          role="dialog" aria-modal="true" aria-label={required ? "Update Required" : "Update Available"} tabIndex={0}
        >
          <div className="mx-auto flex min-h-full w-full max-w-[1320px] items-center justify-center px-5 py-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
            <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
              <FrameTicks />
              <div className="mb-6 flex items-center gap-4 border-b border-line-dark pb-5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center border border-line-dark bg-void">
                  <img src="/icon-192.png" alt="ATTS Logo" className="h-12 w-12 object-contain" />
                </div>
                <p className="type-instrument leading-relaxed text-bone-2">All Terrain Tree Service</p>
              </div>
              <h2 className="type-novel text-[clamp(1.75rem,5vw,2.5rem)]">
                Update <span className="type-editorial-alt">{required ? 'Required' : 'Available'}</span>
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-bone-2">A new version of ATTS Portal is ready</p>
              <div className="type-instrument mt-4 inline-flex items-center gap-2 border border-line-dark px-3 py-2 text-bone-2">
                <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden />
                Version {APP_VERSION}
              </div>
              <div className="my-6 divide-y divide-line-dark border-y border-line-dark">
                <div className="flex items-start gap-3 py-4">
                  <Shield className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
                  <div className="min-w-0"><p className="text-sm font-semibold">Security &amp; Stability</p><p className="mt-1 text-sm text-bone-2">Bug fixes &amp; performance improvements</p></div>
                </div>
                <div className="flex items-start gap-3 py-4">
                  <Zap className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
                  <div className="min-w-0"><p className="text-sm font-semibold">Enhanced Experience</p><p className="mt-1 text-sm text-bone-2">Faster forms, better offline support</p></div>
                </div>
              </div>
              {updateError && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }} role="alert" className="mb-4 break-words border border-danger bg-danger/10 p-3 text-sm text-bone">{updateError}</motion.p>}
              <div className="space-y-3">
                <motion.button onClick={handleUpdate} disabled={isUpdating} aria-label={isUpdating ? "Updating app..." : "Update app now"} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none w-full">
                  {isUpdating ? <><RefreshCw className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />Updating...</> : <><Download className="h-5 w-5" aria-hidden />Update Now</>}
                </motion.button>
                {!required && <button onClick={handleDismiss} aria-label="Remind me later" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:border-dashed disabled:text-bone-2 motion-reduce:transition-none w-full">Remind Me Later</button>}
                {required && <p className="text-sm leading-relaxed text-bone-2">This update is required to continue using the app</p>}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export const RequiredUpdatePrompt = memo(RequiredUpdatePromptComponent);
export default RequiredUpdatePrompt;
