import { memo } from 'react';
import { Flame, Snowflake } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WeeklyStreakState } from '@/lib/gamification/types';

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

interface WeeklyStreakPanelProps {
  streak: WeeklyStreakState | undefined;
  isLoading?: boolean;
  className?: string;
}

export const WeeklyStreakPanel = memo(function WeeklyStreakPanel({
  streak,
  isLoading,
  className,
}: WeeklyStreakPanelProps) {
  if (isLoading) {
    return (
      <div
        className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', 'h-36 animate-pulse bg-bone/15 motion-reduce:animate-none', className)}
        aria-busy="true"
        aria-label="Loading weekly streak"
      />
    );
  }

  const current = streak?.currentStreakWeeks ?? 0;
  const longest = streak?.longestStreak ?? 0;
  const freezes = streak?.freezesRemaining ?? 0;

  return (
    <section
      className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', 'border border-line-dark p-4 sm:p-5', className)}
      aria-labelledby="weekly-streak-heading"
      data-testid="weekly-streak-panel"
    >
      <FrameTicks />
      <div className="mb-3 flex items-center gap-2">
        <Flame className="h-4 w-4 shrink-0 text-ember" aria-hidden />
        <h3 id="weekly-streak-heading" className="type-novel text-xl font-semibold leading-tight text-bone">
          Weekly <em className="type-editorial-alt font-normal">streak</em>
        </h3>
      </div>

      <p className="break-words type-numeric text-3xl tabular-nums text-bone">
        {current}
        <span className="ml-1.5 text-base font-semibold text-bone-2">weeks</span>
      </p>
      <p className="mt-2 text-sm leading-relaxed text-bone-2">
        Meaningful safety actions each ISO week (Mon–Fri, Central). RTO weeks auto-protect.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
        <div className="min-w-0 border border-line-light bg-paper p-3 text-ink">
          <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-2">Longest run</dt>
          <dd className="mt-2 font-mono text-lg font-medium tabular-nums text-ink">{longest} wks</dd>
        </div>
        <div className="min-w-0 border border-line-light bg-paper p-3 text-ink">
          <dt className="flex flex-wrap items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em] text-ink-2">
            <Snowflake className="h-3 w-3 shrink-0 text-ink-2" aria-hidden />
            Freezes left
          </dt>
          <dd className="mt-2 font-mono text-lg font-medium tabular-nums text-ink">{freezes}</dd>
        </div>
      </dl>

      <p className="mt-3 border-t border-line-dark pt-3 text-[11px] leading-relaxed text-bone-2">
        Lit badge tracks weekly streak milestones. Briefing streak (raffle bonuses) is separate.
      </p>
    </section>
  );
});
