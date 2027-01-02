/**
 * ProgressWidget — compact dashboard gamification card.
 * Tier + sub-level bar, weekly streak, next milestone. Reads get_user_level (lifetime earned).
 */

import { memo, useMemo, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Target, TreePine } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useUserLevel, useWeeklyStreak } from '@/hooks/gamification';
import { getDeviceCapabilities } from '@/lib/mobilePerf';
import { EASE_CANOPY } from '@/motion/presets';
import { cn } from '@/lib/utils';
import { formatTierLabel } from '@/lib/gamification/tiers';
import { TierProgressBar } from './TierProgressBar';
import { WeeklyStreakChip } from './WeeklyStreakChip';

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

const Phase2DashboardChallengeStrip = lazy(
  () => import('./Phase2DashboardChallengeStrip'),
);

export interface ProgressWidgetProps {
  /** Retained for API compatibility — the widget renders in Canopy tones. */
  theme?: 'emerald' | 'blue';
  className?: string;
}

function ProgressWidgetSkeleton() {
  return (
    <div
      className="min-w-0 animate-pulse border border-line-dark bg-surface-2 p-5 motion-reduce:animate-none"
      aria-busy="true"
      aria-label="Loading progress"
    >
      <div className="flex gap-3">
        <div className="h-12 w-12 bg-bone/15" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-32 bg-bone/20" />
          <div className="h-2.5 w-full bg-bone/15" />
        </div>
      </div>
    </div>
  );
}

function ProgressWidgetComponent({ className }: ProgressWidgetProps) {
  const { user } = useAuth();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reducedMotion = caps.prefersReducedMotion;

  const { data: level, isLoading, isError } = useUserLevel(user?.id);
  const { data: streak } = useWeeklyStreak(user?.id);

  if (isLoading) return <ProgressWidgetSkeleton />;
  if (isError || !level) {
    return (
      <div
        className={cn('border border-danger/40 bg-surface-1 p-5 text-sm text-danger', className)}
        role="alert"
      >
        Could not load your progress. Try again shortly.
      </div>
    );
  }

  const nextThing =
    level.nextThreshold != null
      ? `${level.nextThreshold - level.lifetimeEarned} pts to next sub-level`
      : 'Top of the ladder — hold the line';

  return (
    <motion.section
      initial={reducedMotion ? undefined : { opacity: 0, y: 12 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.45, ease: EASE_CANOPY }}
      className={cn('relative min-w-0 border border-line-dark bg-surface-1 p-5 text-bone', className)}
      data-testid="progress-widget"
      aria-labelledby="progress-widget-heading"
    >
      <FrameTicks />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Growth</span>
        <WeeklyStreakChip weeks={streak?.currentStreakWeeks ?? 0} />
      </div>

      <div className="relative flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-void text-ember">
          <TreePine className="h-5 w-5" strokeWidth={2.2} aria-hidden />
        </div>

        <div className="min-w-0 flex-1">
          <h2 id="progress-widget-heading" className="type-novel text-xl leading-tight text-bone sm:text-2xl">
            {formatTierLabel(level.tierName, level.subLevelLabel)}
          </h2>

          <TierProgressBar level={level} compact showLabels={false} className="mb-2 mt-3" />

          <div className="flex items-start gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
            <Target className="mt-px h-3 w-3 shrink-0 text-bone-2" aria-hidden />
            <span>{nextThing}</span>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <Phase2DashboardChallengeStrip />
      </Suspense>

      <Link
        to="/my-points"
        className="group mt-4 flex min-h-11 items-center justify-between gap-2 border border-line-dark bg-surface-2 px-3.5 py-3 text-bone transition-colors duration-150 hover:border-ember hover:bg-ember/10 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        data-testid="progress-widget-my-progress-link"
      >
        <span className="font-mono text-[11px] uppercase tracking-[0.12em]">My progress</span>
        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden />
      </Link>
    </motion.section>
  );
}

export const ProgressWidget = memo(ProgressWidgetComponent);
export default ProgressWidget;
