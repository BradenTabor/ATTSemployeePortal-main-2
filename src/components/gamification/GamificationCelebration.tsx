/**
 * GamificationCelebration — tier-ups, badges, First Light welcome.
 * Mirrors RewardPointsCelebration patterns; calm fallback when prefers-reduced-motion.
 */

import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, Sparkles, TreePine, ArrowRight } from 'lucide-react';
import { useGamificationCelebration } from '@/contexts/GamificationCelebrationContext';
import { getDeviceCapabilities } from '@/lib/mobilePerf';
import { Z } from '@/lib/zIndex';
import { getPrestigeLabel } from '@/lib/gamification/tiers';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone/50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const AUTO_DISMISS_MS = 7000;

export function GamificationCelebration() {
  const { state, dismissGamificationCelebration } = useGamificationCelebration();
  const isVisible = state.show;
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reducedMotion = caps.prefersReducedMotion;
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isVisible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissGamificationCelebration();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isVisible, dismissGamificationCelebration]);

  useEffect(() => {
    if (!isVisible) return;
    const body = document.body;
    const prev = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prev;
    };
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    autoDismissRef.current = setTimeout(() => {
      dismissGamificationCelebration();
      autoDismissRef.current = null;
    }, AUTO_DISMISS_MS);
    return () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    };
  }, [isVisible, dismissGamificationCelebration]);

  const Icon =
    state.kind === 'first_light' ? TreePine : state.kind === 'tier_up' ? Sparkles : Award;

  const prestigeNote =
    state.prestigeTier != null
      ? getPrestigeLabel(state.prestigeTier)
      : null;

  const content = (
    <AnimatePresence>
      {isVisible && (
      <motion.div
        key="gamification-celebration"
        style={{ zIndex: Z.modal }}
        className="fixed inset-0 flex items-center justify-center overflow-y-auto px-5 py-6 sm:px-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
        role="alertdialog"
        aria-modal="true"
        aria-label={state.title}
        onKeyDown={(event) => {
          if (event.key === 'Tab') event.preventDefault();
        }}
      >
        <motion.div
          className="fixed inset-0 bg-void/80"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
        />

        <motion.div
          className="relative z-10 my-auto flex w-full max-w-sm flex-col items-start border border-line-dark bg-surface-1 p-6 text-left text-bone sm:p-8"
          initial={reducedMotion ? { opacity: 0 } : { scale: 0.92, y: 16 }}
          animate={reducedMotion ? { opacity: 1 } : { scale: 1, y: 0 }}
          exit={reducedMotion ? { opacity: 0 } : { scale: 0.92, y: 16 }}
          transition={reducedMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 280, damping: 26 }}
        >
          <FrameTicks />
          <div aria-live="assertive" aria-atomic="true" className="sr-only">
            {state.title}. {state.subtitle}
          </div>

          <div
            className="mb-6 flex h-16 w-16 items-center justify-center border border-ember/40 bg-ember/10"
          >
            <Icon className="h-8 w-8 text-ember" aria-hidden />
          </div>

          <h2 className="type-novel mb-2 text-[clamp(1.5rem,6vw,2rem)] font-semibold leading-tight text-bone">{state.title}</h2>
          <p className="mb-2 text-sm leading-relaxed text-bone-2">{state.subtitle}</p>
          {prestigeNote && (
            <p className="mb-6 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">
              {prestigeNote} tier
            </p>
          )}
          {!prestigeNote && <div className="mb-6" />}

          <button
            type="button"
            onClick={dismissGamificationCelebration}
            autoFocus
            className="cta-ember cta-shape-leaf flex min-h-11 w-full items-center justify-between gap-2 border border-ember px-5 py-3 font-semibold transition-colors duration-150 hover:bg-ember/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export default GamificationCelebration;
