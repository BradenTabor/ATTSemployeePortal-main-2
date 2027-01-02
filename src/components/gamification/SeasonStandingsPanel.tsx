/**
 * SeasonStandingsPanel — Track A season leaderboard (top eligible only).
 * Track B improvement delta appears only on the signed-in user's personal card.
 */

import { memo } from 'react';
import { Crown, TrendingUp } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { useAuth } from '@/contexts/AuthContext';
import {
  useActiveSeason,
  usePhase2GamificationFlags,
  useSeasonStandings,
  useUserSeasonProgress,
} from '@/hooks/gamification';
import { formatSeasonDateRange } from '@/lib/gamification/chicagoWeek';
import { formatTierLabel } from '@/lib/gamification/tiers';
import { cn } from '@/lib/utils';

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

interface SeasonStandingsPanelProps {
  limit?: number;
  className?: string;
}

export const SeasonStandingsPanel = memo(function SeasonStandingsPanel({
  limit = 10,
  className,
}: SeasonStandingsPanelProps) {
  const { user } = useAuth();
  const { data: flags } = usePhase2GamificationFlags();
  const showSeasons = flags?.showSeasons ?? false;

  const { data: season, isLoading: seasonLoading } = useActiveSeason(showSeasons);
  const seasonKey = season?.seasonKey;

  const { data: standings = [], isLoading: standingsLoading, isError } = useSeasonStandings(
    seasonKey,
    showSeasons && !!seasonKey,
    limit,
  );

  const { data: ownProgress } = useUserSeasonProgress(
    user?.id,
    seasonKey,
    showSeasons && !!seasonKey && !!user?.id,
  );

  if (!showSeasons) return null;
  if (seasonLoading) {
    return (
      <div
        className={cn('relative min-w-0 rounded-none border border-line-dark h-32 animate-pulse bg-bone/15 motion-reduce:animate-none', className)}
        aria-busy="true"
        aria-label="Loading season standings"
      />
    );
  }
  if (!season) return null;

  const showImprovement =
    season.mostImprovedEnabled && (ownProgress?.improvementDelta ?? 0) > 0;

  return (
    <section
      className={cn('relative min-w-0 space-y-3 border border-line-dark bg-void p-4 sm:p-5', className)}
      aria-labelledby="season-standings-heading"
      data-testid="season-standings-panel"
    >
      <div className="flex items-center gap-2">
        <Crown className="h-4 w-4 shrink-0 text-ember" aria-hidden />
        <h3 id="season-standings-heading" className="type-novel text-xl font-semibold leading-tight text-bone">
          {season.name}
        </h3>
      </div>
      <p className="font-mono text-[11px] leading-relaxed text-bone-2">
        Season score · {formatSeasonDateRange(season.startAt, season.endAt)}
      </p>

      {user && ownProgress != null && (
        <div
          className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone border-ember/40 bg-ember/10 p-4"
          data-testid="season-standings-own-card"
        >
          <FrameTicks />
          <p className="text-[11px] font-mono font-medium uppercase tracking-[0.12em] text-bone-2">
            Your season
          </p>
          <p className="mt-1 break-words type-numeric text-2xl tabular-nums text-bone">
            {ownProgress.seasonScore}
            <span className="ml-1.5 text-sm font-semibold text-bone-2">pts</span>
          </p>
          {showImprovement && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-bone-2">
              <TrendingUp className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden />
              +{ownProgress.improvementDelta} vs your baseline — personal growth track
            </p>
          )}
        </div>
      )}

      {standingsLoading && (
        <div className="space-y-2" aria-busy="true" aria-label="Loading season standings">
          {[1, 2, 3].map((i) => (
            <div key={i} className="relative min-w-0 rounded-none border border-line-dark h-16 animate-pulse bg-bone/15 motion-reduce:animate-none" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-danger" role="alert">
          Could not load season standings.
        </p>
      )}

      {!standingsLoading && !isError && standings.length === 0 && (
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-6 text-center text-sm text-bone-2">
          Season standings populate as crew members earn points this season.
        </div>
      )}

      <FrameTicks />
      <ol className="space-y-2">
        {standings.map((entry, index) => {
          const isSelf = entry.userId === user?.id;
          return (
            <li key={entry.userId}>
              <article
                className={cn(
                  'grid min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border border-line-dark bg-surface-1 p-3 sm:flex',
                  isSelf && 'border-ember bg-ember/10',
                )}
                data-testid={`season-standing-${index + 1}`}
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center border border-line-dark bg-void font-mono text-[11px] text-bone-2"
                  aria-label={`Rank ${index + 1}`}
                >
                  #{index + 1}
                </div>
                <UserAvatar avatarUrl={entry.avatarUrl} name={entry.fullName} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-bone">
                    {entry.fullName ?? 'Crew member'}
                    {isSelf && (
                      <span className="ml-1.5 font-mono text-[11px] font-medium text-ember">(you)</span>
                    )}
                  </p>
                  <p className="font-mono text-[11px] leading-relaxed text-bone-2">
                    {formatTierLabel(entry.tierName, entry.subLevelLabel)}
                  </p>
                </div>
                <p className="col-start-3 min-w-0 break-words font-mono text-sm font-medium tabular-nums text-bone sm:ml-auto sm:shrink-0">
                  {entry.seasonScore}
                  <span className="ml-0.5 text-[11px] font-medium text-bone-2">pts</span>
                </p>
              </article>
            </li>
          );
        })}
      </ol>
    </section>
  );
});
