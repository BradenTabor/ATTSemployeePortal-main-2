import { memo } from 'react';
import { Trophy } from 'lucide-react';
import { useGamificationStandings } from '@/hooks/gamification';
import { cn } from '@/lib/utils';
import { PublicRankCard } from './PublicRankCard';
import type { PublicGamificationProfile } from '@/lib/gamification/types';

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

interface StandingsPanelProps {
  limit?: number;
  className?: string;
}

function standingsToProfile(entry: {
  userId: string;
  fullName: string | null;
  avatarUrl: string | null;
  lifetimeEarned: number;
  tierKey: string;
  tierName: string;
  tierOrder: number;
  subLevel: number;
  subLevelLabel: string;
  currentStreakWeeks: number;
  longestStreak: number;
}): PublicGamificationProfile {
  return {
    userId: entry.userId,
    eligible: true,
    fullName: entry.fullName,
    avatarUrl: entry.avatarUrl,
    hireDate: null,
    level: {
      tierKey: entry.tierKey,
      tierName: entry.tierName,
      tierOrder: entry.tierOrder,
      subLevel: entry.subLevel,
      subLevelLabel: entry.subLevelLabel,
      lifetimeEarned: entry.lifetimeEarned,
      currentThreshold: 0,
      nextThreshold: null,
      progressPct: 100,
    },
    weeklyStreak: {
      currentStreakWeeks: entry.currentStreakWeeks,
      longestStreak: entry.longestStreak,
      freezesRemaining: 0,
      lastActiveWeek: null,
    },
    badges: [],
  };
}

/** Top standings only — no bottom-ranking screen. */
export const StandingsPanel = memo(function StandingsPanel({
  limit = 10,
  className,
}: StandingsPanelProps) {
  const { data: standings = [], isLoading, isError } = useGamificationStandings(limit);

  return (
    <section
      className={cn('relative min-w-0 space-y-3 border border-line-dark bg-void p-4 sm:p-5', className)}
      aria-labelledby="standings-heading"
      data-testid="gamification-standings"
    >
      <div className="flex items-center gap-2">
        <Trophy className="h-4 w-4 shrink-0 text-ember" aria-hidden />
        <h3 id="standings-heading" className="type-novel text-xl font-semibold leading-tight text-bone">
          Top crew <em className="type-editorial-alt font-normal">standings</em>
        </h3>
      </div>
      <p className="font-mono text-[11px] leading-relaxed text-bone-2">Lifetime earned · eligible field roles only</p>

      {isLoading && (
        <div className="space-y-2" aria-busy="true" aria-label="Loading standings">
          {[1, 2, 3].map((i) => (
            <div key={i} className="relative min-w-0 rounded-none border border-line-dark h-24 animate-pulse bg-bone/15 motion-reduce:animate-none" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-danger" role="alert">
          Could not load standings.
        </p>
      )}

      {!isLoading && !isError && standings.length === 0 && (
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-6 text-center text-sm text-bone-2">
          Standings populate as crew members earn points.
        </div>
      )}

      <FrameTicks />
      <ol className="space-y-2">
        {standings.map((entry, index) => (
          <li key={entry.userId}>
            <PublicRankCard
              profile={standingsToProfile(entry)}
              rank={index + 1}
            />
          </li>
        ))}
      </ol>
    </section>
  );
});
