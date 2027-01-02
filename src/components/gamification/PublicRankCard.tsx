import { memo } from 'react';
import { Medal, Sparkles } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { cn } from '@/lib/utils';
import { formatTierLabel, getPrestigeLabel } from '@/lib/gamification/tiers';
import { TierProgressBar } from './TierProgressBar';
import { WeeklyStreakChip } from './WeeklyStreakChip';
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

interface PublicRankCardProps {
  profile: PublicGamificationProfile | null | undefined;
  isLoading?: boolean;
  rank?: number;
  className?: string;
}

function topBadges(profile: PublicGamificationProfile, limit = 4) {
  return [...profile.badges]
    .sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''))
    .slice(0, limit);
}

export const PublicRankCard = memo(function PublicRankCard({
  profile,
  isLoading,
  rank,
  className,
}: PublicRankCardProps) {
  if (isLoading) {
    return (
      <div className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', 'h-40 animate-pulse bg-bone/15 motion-reduce:animate-none', className)} aria-busy="true" />
    );
  }

  if (!profile?.eligible || !profile.level) {
    return (
      <div className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', 'rounded-none p-4 text-sm text-bone-2', className)} role="status">
        Profile not available for standings.
      </div>
    );
  }

  const badges = topBadges(profile);
  const tenureBadge = profile.badges.find((b) =>
    ['one_ring', 'five_rings', 'old_timber'].includes(b.badgeKey),
  );

  return (
    <article
      className={cn(
        'relative min-w-0 overflow-hidden border border-line-dark bg-surface-1 p-4 text-bone',
        className,
      )}
      data-testid={rank != null ? `rank-card-${rank}` : 'public-rank-card'}
    >
      <FrameTicks />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:flex">
        {rank != null && (
          <div
            className="col-span-2 flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-void font-mono text-[11px] font-medium text-bone-2"
            aria-label={`Rank ${rank}`}
          >
            #{rank}
          </div>
        )}
        <UserAvatar
          avatarUrl={profile.avatarUrl}
          name={profile.fullName}
          size="md"
        />
        <div className="min-w-0 flex-1 break-words">
          <p className="type-novel break-words text-lg font-semibold text-bone">{profile.fullName ?? 'Crew member'}</p>
          <p className="font-mono text-[11px] leading-relaxed text-bone-2">
            {formatTierLabel(profile.level.tierName, profile.level.subLevelLabel)}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <WeeklyStreakChip weeks={profile.weeklyStreak?.currentStreakWeeks ?? 0} />
            {tenureBadge?.title && (
              <span className="inline-flex max-w-full flex-wrap items-center gap-1 border border-line-dark bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-medium text-bone-2">
                <Medal className="h-3 w-3 shrink-0" aria-hidden />
                {tenureBadge.title}
              </span>
            )}
          </div>
        </div>
      </div>

      <TierProgressBar level={profile.level} compact className="mt-3" showLabels={false} />

      {badges.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Top badges">
          {badges.map((b) => (
            <li
              key={`${b.badgeKey}-${b.prestigeTier}`}
              className="inline-flex max-w-full flex-wrap items-center gap-1 border border-line-dark bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-bone-2"
            >
              <Sparkles className="h-3 w-3 shrink-0 text-bone-2" aria-hidden />
              {b.title}
              {(b.prestigeMax ?? 1) > 1 && (
                <span className="text-bone-2">{getPrestigeLabel(b.prestigeTier)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
});
