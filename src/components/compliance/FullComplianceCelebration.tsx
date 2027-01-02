/**
 * Full Compliance Celebration Component
 *
 * A premium full-page celebration overlay shown when a user completes
 * ALL THREE daily safety forms (DVIR, Equipment, JSA).
 *
 * Features:
 * - Personalized greeting with user's name
 * - Spectacular confetti animation
 * - Animated progress ring
 * - CANOPY / ORBITAL framed design
 * - Haptic feedback on mobile
 *
 * @module FullComplianceCelebration
 */

import { useEffect, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Shield,
  CheckCircle2,
  Sparkles,
  Trophy,
  Star,
  ArrowRight,
  Truck,
  Wrench,
  ClipboardCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getRoleDashboard } from '../../lib/navigation';
import { Z } from "@/lib/zIndex";

interface FullComplianceCelebrationProps {
  /** Whether to show the celebration */
  isVisible: boolean;
  /** User's display name for personalization */
  userName: string;
  /** Callback when celebration is dismissed */
  onDismiss: () => void;
}

// Paper and bone celebration accents
const CONFETTI_COLORS = ['#EFEEEA', '#E6E4DF', '#E4EAE1', '#6A6966'];

// Pre-generate confetti particles to avoid runtime calculations
function generateConfettiParticles(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    delay: Math.random() * 0.8,
    x: Math.random() * 100,
    color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
    rotation: Math.random() > 0.5 ? 1 : -1,
    duration: 2.5 + Math.random() * 1.5,
    size: 6 + Math.random() * 6,
    shape: (Math.random() > 0.5 ? 'square' : 'circle') as 'square' | 'circle',
  }));
}

// Generate floating sparkle positions
function generateSparkles(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 10 + Math.random() * 80,
    y: 10 + Math.random() * 80,
    delay: Math.random() * 2,
    scale: 0.5 + Math.random() * 0.5,
  }));
}

// Single confetti particle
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
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      className={shape === 'circle' ? 'motion-reduce:hidden opacity-75' : 'motion-reduce:hidden'}
      style={{
        backgroundColor: color,
        position: 'absolute',
        left: `${x}%`,
        top: -20,
        width: size,
        height: size,
      }}
      initial={shouldReduceMotion ? false : { y: 0, opacity: 1, rotate: 0, scale: 1 }}
      animate={shouldReduceMotion ? { opacity: 1 } : {
        y: [0, 800],
        opacity: [1, 1, 0.8, 0],
        rotate: [0, 360 * rotation * 3],
        scale: [1, 0.8, 0.5],
      }}
      transition={shouldReduceMotion ? { duration: 0.15 } : {
        duration,
        delay,
        ease: [0.25, 0.1, 0.25, 1],
      }}
    />
  );
}

// Floating sparkle animation
function FloatingSparkle({ x, y, delay, scale }: { x: number; y: number; delay: number; scale: number }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      className="absolute pointer-events-none motion-reduce:hidden"
      style={{ left: `${x}%`, top: `${y}%` }}
      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0 }}
      animate={shouldReduceMotion ? { opacity: 1 } : {
        opacity: [0, 1, 0],
        scale: [0, scale, 0],
      }}
      transition={shouldReduceMotion ? { duration: 0.15 } : {
        duration: 2,
        delay,
        repeat: Infinity,
        repeatDelay: 1,
      }}
    >
      <Star className="w-4 h-4 text-bone-2" />
    </motion.div>
  );
}

// Animated progress ring
function ProgressRing() {
  const shouldReduceMotion = useReducedMotion();
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
      {/* Background ring */}
      <rect
        x="5"
        y="5"
        width="90"
        height="90"
        fill="none"
        stroke="rgba(224,222,215,0.14)"
        strokeWidth="1"
      />
      {/* Animated progress ring */}
      <motion.rect
        x="5"
        y="5"
        width="90"
        height="90"
        fill="none"
        stroke="#E4EAE1"
        strokeWidth="1"
        strokeLinecap="butt"
        strokeDasharray="360"
        initial={shouldReduceMotion ? false : { strokeDashoffset: 360 }}
        animate={shouldReduceMotion ? { opacity: 1 } : { strokeDashoffset: 0 }}
        transition={shouldReduceMotion ? { duration: 0.15 } : { duration: 1.5, delay: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
      />
      <g id="progressGradient" />
    </svg>
  );
}

// Form completion badge
function FormBadge({
  icon: Icon,
  label,
  delay
}: {
  icon: typeof Truck;
  label: string;
  delay: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.8, y: 10 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0.15 } : { delay, type: 'spring', stiffness: 300, damping: 20 }}
      className="flex items-center gap-2 px-3 py-2 bg-surface-2 border border-line-dark rounded-none"
    >
      <Icon className="w-3.5 h-3.5 text-bone" />
      <span className="font-mono text-[11px] uppercase tracking-wide text-bone">{label}</span>
      <CheckCircle2 className="w-3.5 h-3.5 text-bone" />
    </motion.div>
  );
}

export function FullComplianceCelebration({
  isVisible,
  userName,
  onDismiss,
}: FullComplianceCelebrationProps) {
  const shouldReduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const { role } = useAuth();
  const [showConfetti, setShowConfetti] = useState(false);

  // Generate particles on mount
  const confettiParticles = useMemo(() => generateConfettiParticles(80), []);
  const sparkles = useMemo(() => generateSparkles(12), []);

  // Extract first name for more personal greeting
  const firstName = useMemo(() => {
    if (!userName) return 'Champion';
    const parts = userName.trim().split(' ');
    return parts[0] || 'Champion';
  }, [userName]);

  // Trigger confetti when visible
  useEffect(() => {
    if (isVisible) {
      // Use requestAnimationFrame to defer state update and avoid synchronous setState warning
      const rafId = requestAnimationFrame(() => {
        setShowConfetti(true);
      });

      // Haptic feedback
      if (typeof window !== 'undefined' && window.navigator?.vibrate) {
        window.navigator.vibrate([15, 10, 25, 10, 50]); // Celebration pattern
      }

      // Stop confetti after 4 seconds
      const timer = setTimeout(() => setShowConfetti(false), 4000);
      return () => {
        cancelAnimationFrame(rafId);
        clearTimeout(timer);
      };
    }
  }, [isVisible]);

  const handleContinue = useCallback(() => {
    onDismiss();
    navigate(getRoleDashboard(role));
  }, [onDismiss, navigate, role]);

  const content = (
    <AnimatePresence>
      {isVisible && (
        <motion.div key="full-compliance-celebration" style={{ zIndex: Z.modal }}
          className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void px-5 py-8 sm:px-8 [&_*]:motion-reduce:!transform-none"
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={shouldReduceMotion ? { duration: 0.15 } : { duration: 0.3 }}
        >
          {/* Opaque orbital backdrop */}
          <motion.div
            className="absolute inset-0"
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            style={{ background: '#040605' }}
          />

          {/* Confetti layer */}
          {showConfetti && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {confettiParticles.map((particle) => (
                <ConfettiParticle
                  key={particle.id}
                  delay={particle.delay}
                  x={particle.x}
                  color={particle.color}
                  rotation={particle.rotation}
                  duration={particle.duration}
                  size={particle.size}
                  shape={particle.shape}
                />
              ))}
            </div>
          )}

          {/* Floating sparkles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {sparkles.map((sparkle) => (
              <FloatingSparkle
                key={sparkle.id}
                x={sparkle.x}
                y={sparkle.y}
                delay={sparkle.delay}
                scale={sparkle.scale}
              />
            ))}
          </div>

          {/* Main content */}
          <motion.div
            className="relative z-10 my-auto flex w-full max-w-md flex-col items-center border border-line-dark bg-surface-1 px-5 py-8 text-center sm:px-8"
            initial={shouldReduceMotion ? false : { scale: 0.8, y: 30 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0.8, y: 30 }}
            transition={shouldReduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 25, delay: 0.1 }}
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
            </span>
            {/* Trophy and completion frame */}
            <motion.div
              className="relative w-32 h-32 mb-6"
              initial={shouldReduceMotion ? false : { scale: 0, rotate: -180 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, rotate: 0 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 200, damping: 20, delay: 0.2 }}
            >
              {/* Progress ring */}
              <ProgressRing />

              {/* Inset frame */}
              <motion.div
                className="absolute inset-4 border border-line-dark"
                animate={shouldReduceMotion ? { opacity: 1 } : {
                  opacity: 1,
                }}
                transition={shouldReduceMotion ? { duration: 0.15 } : { duration: 0.15 }}
              />

              {/* Icon container */}
              <div className="absolute inset-6 bg-surface-2 border border-line-dark flex items-center justify-center">
                <motion.div
                  initial={shouldReduceMotion ? false : { scale: 0 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1 }}
                  transition={shouldReduceMotion ? { duration: 0.15 } : { type: 'spring', stiffness: 400, damping: 15, delay: 0.5 }}
                >
                  <Trophy className="w-10 h-10 text-bone" strokeWidth={2} />
                </motion.div>
              </div>

              {/* Sparkle accents */}
              <motion.div
                className="absolute -top-1 -right-1"
                initial={shouldReduceMotion ? false : { scale: 0, rotate: -45 }}
                animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, rotate: 0 }}
                transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 0.8, type: 'spring' }}
              >
                <Sparkles className="w-6 h-6 text-bone-2" />
              </motion.div>
            </motion.div>

            {/* Heading */}
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 15 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 0.4 }}
              className="mb-2"
            >
              <h2 className="type-novel text-[clamp(1.75rem,7vw,2.5rem)] text-bone">
                100% <span className="type-editorial-alt">Compliant!</span>
              </h2>
            </motion.div>

            {/* Personalized greeting */}
            <motion.p
              className="text-lg text-bone font-semibold mb-3"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 0.5 }}
            >
              Outstanding work, {firstName}! 🎉
            </motion.p>

            {/* Message */}
            <motion.p
              className="text-bone-2 mb-6 text-sm leading-relaxed max-w-xs"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 0.6 }}
            >
              You've completed all three daily safety forms. Your commitment to safety helps keep everyone protected.
            </motion.p>

            {/* Form badges */}
            <motion.div
              className="flex flex-wrap justify-center gap-2 mb-6"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 0.7 }}
            >
              <FormBadge icon={Truck} label="DVIR" delay={0.8} />
              <FormBadge icon={Wrench} label="Equipment" delay={0.9} />
              <FormBadge icon={ClipboardCheck} label="JSA" delay={1.0} />
            </motion.div>

            {/* Shield badge */}
            <motion.div
              className="flex items-center gap-2.5 px-4 py-3 bg-surface-2 border border-line-dark rounded-none mb-6"
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 1.1, type: 'spring' }}
            >
              <Shield className="w-5 h-5 text-bone" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone">Safety Champion</span>
              <Star className="w-4 h-4 text-bone-2" />
            </motion.div>

            {/* Thank you message */}
            <motion.p
              className="text-xs text-bone-2 mb-6 max-w-xs"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 1.2 }}
            >
              Thank you for prioritizing safety. Your diligence makes a real difference.
            </motion.p>

            {/* Continue button */}
            <motion.button
              onClick={handleContinue}
              className="cta-ember cta-shape-leaf flex min-h-11 items-center justify-center gap-2 border px-5 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 15 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0.15 } : { delay: 1.3 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            >
              Return to Dashboard
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Render via portal to ensure it's above everything
  return createPortal(content, document.body);
}

export default FullComplianceCelebration;
