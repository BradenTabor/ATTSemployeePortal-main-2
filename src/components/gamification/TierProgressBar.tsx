import { memo } from 'react';
import { cn } from '@/lib/utils';
import { formatTierLabel } from '@/lib/gamification/tiers';
import type { UserLevel } from '@/lib/gamification/types';

interface TierProgressBarProps {
  level: UserLevel;
  className?: string;
  showLabels?: boolean;
  compact?: boolean;
}

export const TierProgressBar = memo(function TierProgressBar({
  level,
  className,
  showLabels = true,
  compact = false,
}: TierProgressBarProps) {
  const pct = Math.min(Math.max(level.progressPct, 0), 100);
  const atMax = level.nextThreshold == null;

  return (
    <div className={cn('min-w-0 w-full', className)}>
      {showLabels && (
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
          <span className={cn('font-semibold tracking-tight text-bone', compact ? 'text-xs' : 'text-sm')}>
            <span className="text-bone">
              {formatTierLabel(level.tierName, level.subLevelLabel)}
            </span>
          </span>
          <span className="font-mono text-[11px] leading-relaxed tabular-nums text-bone-2">
            {level.lifetimeEarned} earned
            {!atMax && level.nextThreshold != null && (
              <> · {level.nextThreshold - level.lifetimeEarned} to next</>
            )}
          </span>
        </div>
      )}
      <div
        className="relative h-2.5 overflow-hidden border border-line-dark bg-void"
        role="progressbar"
        aria-valuenow={atMax ? 100 : pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Progress toward next sub-level: ${pct}%`}
      >
        <div
          className="absolute inset-y-0 left-0 bg-ember transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${atMax ? 100 : pct}%` }}
        />
      </div>
    </div>
  );
});
