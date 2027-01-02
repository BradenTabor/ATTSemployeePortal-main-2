/**
 * RewardPointsCelebration
 *
 * Full-screen animated overlay shown when the user claims announcement/briefing
 * reward points. Replaces the corner toast with a premium celebration.
 *
 * - Portal to document.body, scroll lock
 * - Confetti capped at 20–30 particles; will-change: transform; prefers-reduced-motion
 * - role="alertdialog" + aria-live for screen readers
 * - Dismiss: Continue button, Escape; backdrop does not dismiss
 * - Auto-dismiss after 6s
 */

import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift, Sparkles, ArrowRight } from 'lucide-react';
import { useRewardCelebration } from '../../contexts/RewardCelebrationContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { Z } from "@/lib/zIndex";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

const CONFETTI_COLORS = ['#E4EAE1', '#EFEEEA', '#A6A39D'];

const PARTICLE_COUNT = 25;
const AUTO_DISMISS_MS = 6000;

function generateParticles(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    delay: Math.random() * 0.5,
    x: Math.random() * 100,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    rotation: Math.random() > 0.5 ? 1 : -1,
    duration: 2.2 + Math.random() * 1,
    size: 5 + Math.random() * 5,
    shape: (Math.random() > 0.5 ? 'square' : 'circle') as 'square' | 'circle',
  }));
}

function ConfettiParticle({
  delay,
  x,
  color,
  rotation,
  duration,
  size,
  shape,
}: {
  delay: number;
  x: number;
  color: string;
  rotation: number;
  duration: number;
  size: number;
  shape: 'square' | 'circle';
}) {
  return (
    <motion.div
      className="rounded-none"
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: -16,
        width: shape === 'circle' ? size / 2 : size,
        height: size,
        backgroundColor: color,
        willChange: 'transform',
      }}
      initial={{ y: 0, opacity: 1, rotate: 0, scale: 1 }}
      animate={{
        y: [0, 700],
        opacity: [1, 1, 0.8, 0],
        rotate: [0, 360 * rotation * 2],
        scale: [1, 0.8, 0.5],
      }}
      transition={{
        duration,
        delay,
        ease: [0.25, 0.1, 0.25, 1],
      }}
    />
  );
}

export function RewardPointsCelebration() {
  const { state, dismissRewardCelebration } = useRewardCelebration();
  const isVisible = state.show;
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const showConfetti = !caps.prefersReducedMotion && !caps.isLowEnd;
  const particles = useMemo(
    () => (showConfetti ? generateParticles(PARTICLE_COUNT) : []),
    [showConfetti]
  );
  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isVisible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismissRewardCelebration();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isVisible, dismissRewardCelebration]);

  useEffect(() => {
    if (!isVisible) return;
    const body = document.body;
    const scrollEl = document.querySelector('[data-scroll-container]') as HTMLElement | null;
    const prevBody = body.style.overflow;
    const prevScroll = scrollEl?.style.overflow ?? '';
    body.style.overflow = 'hidden';
    if (scrollEl) scrollEl.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      if (scrollEl) scrollEl.style.overflow = prevScroll;
    };
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
    autoDismissRef.current = setTimeout(() => {
      dismissRewardCelebration();
      autoDismissRef.current = null;
    }, AUTO_DISMISS_MS);
    return () => {
      if (autoDismissRef.current) {
        clearTimeout(autoDismissRef.current);
        autoDismissRef.current = null;
      }
    };
  }, [isVisible, dismissRewardCelebration]);

  useEffect(() => {
    if (isVisible && typeof window !== 'undefined' && window.navigator?.vibrate) {
      window.navigator.vibrate([15, 10, 25]);
    }
  }, [isVisible]);

  const points = state.points;
  const headline =
    points === 1 ? '+1 Point collected!' : `+${points} Points collected!`;

  const content = (
    <AnimatePresence>
      {isVisible && (
        <motion.div key="reward-celebration" style={{ zIndex: Z.modal }}
          className="fixed inset-0 flex items-center justify-center overflow-y-auto p-5 text-bone"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          role="alertdialog"
          aria-modal="true"
          aria-label="Reward claimed"
          onKeyDown={(event) => {
            if (event.key === 'Tab') {
              event.preventDefault();
              event.currentTarget.querySelector('button')?.focus();
            }
          }}
        >
          {/* Backdrop — no onClick; dismiss only via Continue or Escape */}
          <motion.div
            className="absolute inset-0 bg-void/80"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {showConfetti && particles.length > 0 && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {particles.map((p) => (
                <ConfettiParticle
                  key={p.id}
                  delay={p.delay}
                  x={p.x}
                  color={p.color}
                  rotation={p.rotation}
                  duration={p.duration}
                  size={p.size}
                  shape={p.shape}
                />
              ))}
            </div>
          )}

          <motion.div
            className="relative z-10 my-auto flex max-h-[calc(100dvh-40px)] w-full max-w-sm flex-col items-start overflow-y-auto border border-line-dark bg-surface-1 px-5 py-8 text-left sm:px-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <FrameTicks />
            {/* Live region for screen readers — announces reward immediately */}
            <div aria-live="assertive" aria-atomic="true" className="sr-only">
              {headline}
            </div>

            <motion.div
              className="relative mb-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              <div className="relative flex h-16 w-16 items-center justify-center border border-line-dark bg-void">
                <Gift className="w-8 h-8 text-bone" strokeWidth={2} aria-hidden />
                <Sparkles className="absolute -top-0.5 -right-0.5 w-5 h-5 text-bone" aria-hidden />
              </div>
            </motion.div>

            <motion.h2
              className="type-novel mb-2 text-[clamp(1.75rem,7vw,2.25rem)] text-bone"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              {headline}
            </motion.h2>

            <motion.p
              className="type-editorial-alt mb-8 text-lg text-bone-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              Safety reward added to your total.
            </motion.p>

            <motion.button
              autoFocus
              onClick={dismissRewardCelebration}
              className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              Continue
              <ArrowRight className="w-4 h-4" aria-hidden />
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export default RewardPointsCelebration;
