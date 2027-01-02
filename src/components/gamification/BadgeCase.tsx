import { memo } from 'react';
import { Award, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getPrestigeLabel } from '@/lib/gamification/tiers';
import type { BadgeProgressItem } from '@/lib/gamification/types';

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

interface BadgeCaseProps {
  items: BadgeProgressItem[];
  isLoading?: boolean;
  className?: string;
}

function BadgeCaseSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading badges">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="relative min-w-0 rounded-none border border-line-dark h-28 animate-pulse bg-bone/15 motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export const BadgeCase = memo(function BadgeCase({ items, isLoading, className }: BadgeCaseProps) {
  if (isLoading) return <BadgeCaseSkeleton />;

  if (!items.length) {
    return (
      <div className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', 'rounded-none p-8 text-center', className)}>
        <FrameTicks />
        <Award className="mx-auto mb-3 h-10 w-10 text-bone-2" aria-hidden />
        <p className="type-novel text-xl text-bone">Badges unlock as you <em className="type-editorial-alt font-normal">work</em></p>
        <p className="mt-1 text-xs text-bone-2">Certs, near-misses, and weekly streaks all count.</p>
      </div>
    );
  }

  return (
    <ul className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', className)} data-testid="badge-case">
      {items.map((item) => {
        const maxEarned = item.earnedTiers.length > 0 ? Math.max(...item.earnedTiers) : 0;
        const fullyEarned = maxEarned >= item.prestigeMax;
        const progressPct =
          item.nextThreshold != null && item.nextThreshold > 0
            ? Math.min((item.currentValue / item.nextThreshold) * 100, 100)
            : fullyEarned
              ? 100
              : 0;

        return (
          <li
            key={item.badgeKey}
            className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-4"
            data-testid={`badge-case-${item.badgeKey}`}
          >
            <FrameTicks />
            <div className="mb-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="type-novel text-lg font-semibold text-bone">{item.title}</p>
                <p className="mt-1 line-clamp-2 text-sm text-bone-2">{item.description}</p>
              </div>
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-none',
                  fullyEarned ? 'border border-ember/40 bg-ember/10' : 'border border-line-dark bg-void',
                )}
                aria-hidden
              >
                {fullyEarned ? (
                  <Award className="h-4 w-4 text-ember" />
                ) : (
                  <Lock className="h-4 w-4 text-bone-2" />
                )}
              </div>
            </div>

            {maxEarned > 0 && (
              <p className="mb-2 text-[11px] font-mono font-medium uppercase tracking-[0.12em] text-bone-2">
                Earned · {getPrestigeLabel(maxEarned)}
                {item.prestigeMax > 1 && ` (${maxEarned}/${item.prestigeMax})`}
              </p>
            )}

            {!fullyEarned && item.remainingToNext != null && item.nextPrestigeLabel && (
              <>
                <p className="mb-1.5 text-xs text-bone-2">
                  <span className="font-semibold text-bone-2">{item.remainingToNext}</span>
                  {' '}from {item.nextPrestigeLabel}
                </p>
                <div
                  className="h-1.5 overflow-hidden border border-line-dark bg-void"
                  role="progressbar"
                  aria-valuenow={Math.round(progressPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progress toward ${item.nextPrestigeLabel} ${item.title}`}
                >
                  <div
                    className="h-full bg-ember transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </>
            )}

            {fullyEarned && (
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Max prestige — locked in</p>
            )}
          </li>
        );
      })}
    </ul>
  );
});
