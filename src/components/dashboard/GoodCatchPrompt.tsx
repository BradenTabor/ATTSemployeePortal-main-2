/**
 * Phase 3 item 13: Close-call / good-catch prompt on dashboard.
 * "Did you spot anything yesterday worth <span className="type-editorial-alt">sharing?</span>" with one-tap link to near-miss form.
 * Field roles only; dismissible for the day (localStorage).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { MessageCirclePlus, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isFieldRole } from '../../config/safetyBriefing';
import { getTodayDateString } from '../../lib/complianceHelpers';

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

const DISMISS_KEY_PREFIX = 'good_catch_dismissed_';

function isDismissedToday(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY_PREFIX + getTodayDateString()) === '1';
  } catch {
    return false;
  }
}

export function GoodCatchPrompt() {
  const { role } = useAuth();
  const reduceMotion = useReducedMotion();
  const [dismissed, setDismissed] = useState(isDismissedToday);

  const handleDismiss = () => {
    const today = getTodayDateString();
    try {
      localStorage.setItem(DISMISS_KEY_PREFIX + today, '1');
    } catch {
      /* ignore */
    }
    setDismissed(true);
  };

  if (!isFieldRole(role)) return null;

  const show = !dismissed;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="good-catch-prompt"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.2 }}
          className="mb-3 sm:mb-4"
        >
          <div className="relative rounded-none border border-line-dark bg-surface-1 p-5 sm:p-6 flex items-start gap-3">
            <FrameTicks />
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none bg-surface-2 border border-line-dark">
              <MessageCirclePlus className="h-4 w-4 text-bone-2" aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <p className="type-novel text-lg text-bone">
                Did you spot anything yesterday worth <span className="type-editorial-alt">sharing?</span>
              </p>
              <p className="text-xs text-bone-2 mt-0.5">
                Near-misses and good catches help us all stay safer.
              </p>
              <Link
                to="/dashboard/forms/near-miss"
                className="mt-2 min-h-11 inline-flex items-center gap-1.5 text-sm font-medium text-ember hover:text-bone focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D] rounded-none"
              >
                Yes — tell us
              </Link>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Dismiss for today"
              className="shrink-0 min-h-11 min-w-11 p-1.5 rounded-none text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B100D]"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
