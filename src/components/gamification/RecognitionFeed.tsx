import { memo, lazy, Suspense } from 'react';
import { Megaphone } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { usePhase2GamificationFlags, useRecognitionFeed } from '@/hooks/gamification';
import { cn } from '@/lib/utils';
import type { RecognitionFeedItem } from '@/lib/gamification/types';
import { getPrestigeLabel } from '@/lib/gamification/tiers';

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

const SeasonFinaleStrip = lazy(() =>
  import('./SeasonFinaleStrip').then((m) => ({ default: m.SeasonFinaleStrip })),
);

function formatFeedLine(item: RecognitionFeedItem): string {
  const name = item.subjectName ?? 'A crew member';
  const payload = item.payload;

  switch (item.eventType) {
    case 'tier_promotion':
      return `${name} reached ${String(payload.tier_name ?? 'a new tier')} ${String(payload.sub_level_label ?? '')}`.trim();
    case 'badge_awarded':
      return `${name} earned ${String(payload.title ?? 'a badge')}`;
    case 'tenure_milestone':
      return `${name} hit tenure milestone — ${String(payload.title ?? '')}`;
    case 'streak_milestone':
      return `${name} hit a weekly streak milestone — Lit badge ${getPrestigeLabel(Number(payload.prestige_tier ?? 1))}`;
    case 'season_podium':
      return `${name} finished on the season podium — ${String(payload.rank ?? '')} place`;
    case 'season_most_improved':
      return `${name} earned Most Improved — +${String(payload.delta ?? 0)} vs baseline`;
    default:
      return `${name} earned recognition`;
  }
}

function isSeasonFinaleEvent(eventType: RecognitionFeedItem['eventType']): boolean {
  return eventType === 'season_podium' || eventType === 'season_most_improved';
}

interface RecognitionFeedProps {
  limit?: number;
  className?: string;
}

export const RecognitionFeed = memo(function RecognitionFeed({
  limit = 20,
  className,
}: RecognitionFeedProps) {
  const { data: items = [], isLoading, isError } = useRecognitionFeed(limit);
  const { data: flags } = usePhase2GamificationFlags();
  const showSeasons = flags?.showSeasons ?? false;

  return (
    <section
      className={cn('min-w-0 space-y-3', className)}
      aria-labelledby="recognition-feed-heading"
      data-testid="recognition-feed"
    >
      <div className="flex items-center gap-2">
        <Megaphone className="h-4 w-4 shrink-0 text-ember" aria-hidden />
        <h3 id="recognition-feed-heading" className="type-novel text-xl font-semibold leading-tight text-bone">
          Recognition <em className="type-editorial-alt font-normal">feed</em>
        </h3>
      </div>
      <p className="text-sm text-bone-2">Curated wins from the crew — majors, milestones, and prestige badges only.</p>

      {isLoading && (
        <ul className="space-y-2" aria-busy="true" aria-label="Loading recognition feed">
          {[1, 2, 3].map((i) => (
            <li key={i} className="relative min-w-0 rounded-none border border-line-dark h-14 animate-pulse bg-bone/15 motion-reduce:animate-none" />
          ))}
        </ul>
      )}

      {isError && (
        <p className="text-sm text-danger" role="alert">
          Could not load the recognition feed.
        </p>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-6 text-center text-sm text-bone-2">
          No recognition events yet — first major tier-ups and milestones land here.
        </div>
      )}

      <ul className="space-y-2">
        {items.map((item) =>
          showSeasons && isSeasonFinaleEvent(item.eventType) ? (
            <li key={item.id}>
              <Suspense fallback={null}>
                <SeasonFinaleStrip item={item} />
              </Suspense>
            </li>
          ) : (
            <li
              key={item.id}
              className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone flex items-start gap-3 p-4"
              data-testid={`recognition-feed-item-${item.id}`}
            >
              <FrameTicks />
              <UserAvatar
                avatarUrl={item.subjectAvatarUrl}
                name={item.subjectName}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-bone-2">{formatFeedLine(item)}</p>
                <time
                  className="font-mono text-[11px] tabular-nums text-bone-2"
                  dateTime={item.createdAt}
                >
                  {new Date(item.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: 'America/Chicago',
                  })}
                </time>
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  );
});
