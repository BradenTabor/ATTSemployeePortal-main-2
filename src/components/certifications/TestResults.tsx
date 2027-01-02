import { Link } from "react-router-dom";
import { CheckCircle, XCircle, Clock, Award, ArrowRight, BookOpen, Sparkles } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import type { SubmitTestResult } from "../../types/certifications";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

interface TestResultsProps {
  result: SubmitTestResult;
  certName: string;
}

type ConfettiSeed = { x: number; rotate: number; duration: number };

function ConfettiParticle({
  delay,
  color,
  seed,
}: {
  delay: number;
  color: string;
  seed: ConfettiSeed;
}) {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute h-2 w-2 rounded-none"
      style={{
        backgroundColor: color,
        left: '50%',
        top: '30%',
      }}
      initial={{
        opacity: 1,
        scale: 0,
        x: 0,
        y: 0,
        rotate: 0,
      }}
      animate={{
        opacity: [1, 1, 0],
        scale: [0, 1, 0.5],
        x: seed.x,
        y: [0, -80, 300],
        rotate: seed.rotate,
      }}
      transition={{
        duration: seed.duration,
        delay: delay,
        ease: EASE_OUT_EXPO,
      }}
    />
  );
}

function ProgressRing({
  progress,
  size = 140,
  strokeWidth = 8,
  passed,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  passed: boolean | null;
}) {
  const reduce = useReducedMotion();
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  const gradientId = passed ? 'progressGradientPass' : passed === false ? 'progressGradientFail' : 'progressGradientPending';

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--line-dark)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          id={gradientId}
          stroke={passed === null ? "var(--blueprint)" : passed ? "var(--bone)" : "var(--danger)"}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduce ? offset : circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT_EXPO }}
        />
      </svg>
    </div>
  );
}

function AnimatedCounter({ value, suffix = "", delay = 0.5 }: { value: number; suffix?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      const duration = 1500;
      const startTime = Date.now();

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.round(value * eased * 10) / 10);

        if (progress < 1) {
          requestAnimationFrame(animate);
        }
      };

      requestAnimationFrame(animate);
    }, delay * 1000);

    return () => clearTimeout(timeout);
  }, [value, delay]);

  return <>{(reduce ? value : displayValue).toFixed(1)}{suffix}</>;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const CONFETTI_COLORS = ['#E4EAE1', '#EFEEEA', '#6A6966', '#A6A39D'];

export function TestResults({ result, certName }: TestResultsProps) {
  const reduce = useReducedMotion();
  const isPendingReview = result.pending_review_count > 0;
  const passed = result.passed;
  const [showConfetti, setShowConfetti] = useState(false);
  const [confettiSeeds, setConfettiSeeds] = useState<ConfettiSeed[]>([]);

  useEffect(() => {
    if (!passed) return;
    const id = requestAnimationFrame(() => {
      setConfettiSeeds(
        Array.from({ length: 30 }, () => ({
          x: Math.random() * 300 - 150,
          rotate: Math.random() * 720 - 360,
          duration: 2 + Math.random() * 2,
        }))
      );
      setShowConfetti(true);
    });
    const timer = setTimeout(() => setShowConfetti(false), 4000);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(timer);
    };
  }, [passed]);

  const containerVariants = {
    hidden: { opacity: 1, y: reduce ? 0 : 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reduce ? 0.15 : 0.45,
        ease: EASE_OUT_EXPO,
        staggerChildren: reduce ? 0 : 0.07,
        delayChildren: 0,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 1, y: reduce ? 0 : 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: reduce ? 0.15 : 0.45, ease: EASE_OUT_EXPO },
    },
  };

  const iconVariants = {
    hidden: { opacity: 1 },
    visible: { opacity: 1, transition: { duration: 0.15 } },
  };

  const autoGradedTotal = result.total_questions - result.pending_review_count;
  const autoGradedPercent = autoGradedTotal > 0
    ? (result.correct_answers / autoGradedTotal) * 100
    : 0;

  // ─── Pending review ───────────────────────────────────────────────
  if (isPendingReview) {
    return (
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="relative mx-auto w-full max-w-xl overflow-hidden rounded-none border border-line-dark bg-surface-1 px-5 py-6 text-left text-bone sm:p-8"
      >
        <FrameTicks />

        <motion.div variants={itemVariants} className="relative flex justify-center">
          <div className="relative mb-6" style={{ width: 140, height: 140 }}>
            <ProgressRing progress={autoGradedPercent} passed={null} />
            <motion.div
              className="absolute inset-0 flex items-center justify-center"
              variants={iconVariants}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-none border border-line-dark bg-void">
                <Clock className="w-8 h-8 text-blueprint" strokeWidth={1.5} />
              </div>
            </motion.div>
          </div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <motion.div
            className="mb-4 inline-flex items-center gap-2 rounded-none border border-line-dark px-3 py-2"
          >
            <Clock className="w-3.5 h-3.5 text-blueprint" strokeWidth={1.5} />
            <span className="type-instrument text-bone">Pending Review</span>
          </motion.div>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-1 mb-6">
          <h2 className="type-novel text-2xl text-bone">
            Test <span className="type-editorial-alt">Submitted</span>
          </h2>
          <p className="break-words text-sm leading-relaxed text-bone-2">{certName}</p>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="mb-4 rounded-none border border-line-dark bg-void px-4 py-4"
        >
          <p className="text-sm leading-relaxed text-bone-2">
            Your test has been submitted successfully. <br />
            <span className="font-semibold text-bone">
              {result.pending_review_count} written response{result.pending_review_count > 1 ? "s" : ""}
            </span>{" "}
            {result.pending_review_count === 1 ? "needs" : "need"} to be reviewed by an administrator.
          </p>
        </motion.div>

        <motion.div
          variants={itemVariants}
          className="mb-6 rounded-none border border-line-light bg-paper px-4 py-4 text-ink"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="type-instrument text-ink-2">Auto-Graded Questions</span>
            <span className="font-mono text-sm tabular-nums text-ink">
              {result.correct_answers}/{autoGradedTotal}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-none bg-ink/10">
            <motion.div
              className="h-full rounded-none bg-ink"
              initial={{ width: reduce ? `${autoGradedPercent}%` : 0 }}
              animate={{ width: `${autoGradedPercent}%` }}
              transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT_EXPO }}
            />
          </div>
          <p className="mt-3 text-sm text-ink-2">
            + {result.pending_review_count} question{result.pending_review_count > 1 ? "s" : ""} awaiting manual review
          </p>
        </motion.div>

        <motion.p
          variants={itemVariants}
          className="mb-6 flex items-start gap-2 text-sm leading-relaxed text-bone-2"
        >
          <Sparkles className="w-4 h-4" strokeWidth={1.5} />
          You'll be notified when grading is complete
        </motion.p>

        <motion.div variants={itemVariants}>
          <Link
            to="/resources"
            className={`cta-ember cta-shape-leaf group inline-flex min-h-[48px] w-full items-center justify-center gap-2 border px-6 py-3 text-sm font-semibold sm:w-auto ${FOCUS_RING}`}
          >
            Back to Resources
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          </Link>
        </motion.div>
      </motion.div>
    );
  }

  // ─── Passed or Failed ─────────────────────────────────────────────
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative mx-auto w-full max-w-xl overflow-hidden rounded-none border border-line-dark bg-surface-1 px-5 py-6 text-left text-bone sm:p-8"
    >
      {/* Confetti explosion for passing */}
      <AnimatePresence>
        {!reduce && showConfetti && passed && confettiSeeds.length > 0 && (
          <div key="confetti" aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {confettiSeeds.map((seed, i) => (
              <ConfettiParticle
                key={i}
                delay={i * 0.05}
                color={CONFETTI_COLORS[i % CONFETTI_COLORS.length]}
                seed={seed}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      <FrameTicks />

      <motion.div variants={itemVariants} className="relative flex justify-center">
        <div className="relative mb-6" style={{ width: 140, height: 140 }}>
          <ProgressRing progress={result.score_percentage} passed={passed} />
          <motion.div
            className="absolute inset-0 flex flex-col items-center justify-center"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: EASE_OUT_EXPO }}
          >
            <span className="font-mono text-3xl tabular-nums text-bone">
              <AnimatedCounter value={result.score_percentage} suffix="%" delay={0.8} />
            </span>
            <span className="type-instrument mt-1 text-bone-2">Score</span>
          </motion.div>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        {passed ? (
          <motion.div
            className="mb-4 inline-flex items-center gap-2 rounded-none border border-line-dark px-3 py-2"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
            <CheckCircle className="w-5 h-5 text-bone" strokeWidth={1.5} />
            <span className="type-instrument text-bone">Passed</span>
          </motion.div>
        ) : (
          <motion.div
            className="mb-4 inline-flex items-center gap-2 rounded-none border border-danger/50 px-3 py-2"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            <XCircle className="w-5 h-5 text-danger" strokeWidth={1.5} />
            <span className="type-instrument text-danger">Not Passed</span>
          </motion.div>
        )}
      </motion.div>

      <motion.div variants={itemVariants} className="space-y-1 mb-6">
        <h2 className="type-novel flex flex-wrap items-center gap-2 text-2xl text-bone">
          {passed && <Award className="w-7 h-7 text-bone-2" strokeWidth={1.5} />}
          {passed ? <span className="type-editorial-alt">Congratulations!</span> : <>Keep <span className="type-editorial-alt">Going!</span></>}
        </h2>
        <p className="break-words text-sm leading-relaxed text-bone-2">{certName}</p>
      </motion.div>

      <motion.div
        variants={itemVariants}
        className="mb-6 rounded-none border border-line-light bg-paper px-4 py-4 text-ink"
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="text-left">
            <p className="font-mono text-2xl tabular-nums text-ink">{result.correct_answers}</p>
            <p className="type-instrument mt-2 text-ink-2">Correct</p>
          </div>
          <div className="text-left">
            <p className="font-mono text-2xl tabular-nums text-ink">{result.total_questions}</p>
            <p className="type-instrument mt-2 text-ink-2">Total</p>
          </div>
        </div>
      </motion.div>

      {!passed && (
        <motion.div
          variants={itemVariants}
          className="mb-6 rounded-none border border-line-dark bg-void px-4 py-3"
        >
          <p className="flex items-start gap-2 text-sm leading-relaxed text-bone-2">
            <Clock className="w-4 h-4" strokeWidth={1.5} />
            You can retake this test after 24 hours
          </p>
        </motion.div>
      )}

      {passed && (
        <motion.div
          variants={itemVariants}
          className="mb-6 rounded-none border border-line-dark bg-void px-4 py-3"
        >
          <p className="flex items-start gap-2 text-sm leading-relaxed text-bone-2">
            <Award className="w-4 h-4" strokeWidth={1.5} />
            Your certification has been recorded!
          </p>
        </motion.div>
      )}

      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          to="/resources"
          className={`cta-ember cta-shape-leaf group inline-flex min-h-[48px] w-full items-center justify-center gap-2 border px-6 py-3 text-sm font-semibold sm:w-auto ${FOCUS_RING}`}
        >
          Back to Resources
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        </Link>
        {!passed && (
          <Link
            to="/resources"
            className={`group inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-6 py-3 text-sm font-medium text-bone transition-colors hover:border-bone-3 hover:bg-surface-2 motion-reduce:transition-none sm:w-auto ${FOCUS_RING}`}
          >
            <BookOpen className="w-4 h-4" strokeWidth={1.5} />
            Study Guides
          </Link>
        )}
      </motion.div>
    </motion.div>
  );
}
