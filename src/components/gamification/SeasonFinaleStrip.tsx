/**
 * SeasonFinaleStrip — rich rendering for season finale recognition events.
 * Most Improved surfaces here only — never on a ranked list.
 */

import { memo } from 'react';
import { Crown, Medal, TrendingUp } from 'lucide-react';
import { UserAvatar } from '@/components/ui/UserAvatar';
import type { RecognitionFeedItem } from '@/lib/gamification/types';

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

interface SeasonFinaleStripProps {
  item: RecognitionFeedItem;
}

function podiumLabel(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `#${rank}`;
}

export const SeasonFinaleStrip = memo(function SeasonFinaleStrip({
  item,
}: SeasonFinaleStripProps) {
  const name = item.subjectName ?? 'A crew member';
  const payload = item.payload;
  const isPodium = item.eventType === 'season_podium';
  const isMostImproved = item.eventType === 'season_most_improved';

  const headline = isPodium
    ? `${name} finished ${podiumLabel(Number(payload.rank ?? 0))} this season`
    : `${name} earned Most Improved`;

  const detail = isPodium
    ? `${Number(payload.season_score ?? 0)} season pts`
    : `+${Number(payload.delta ?? 0)} vs baseline · ${Number(payload.current_score ?? 0)} season pts`;

  return (
    <article
      className="relative min-w-0 overflow-hidden border border-line-dark bg-surface-1 p-4 text-bone"
      data-testid={`season-finale-${item.id}`}
    >
      <FrameTicks />
      <div className="flex flex-wrap items-start gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-dark bg-void"
        >
          {isPodium ? (
            <Crown className="h-4 w-4 text-ember" aria-hidden />
          ) : (
            <TrendingUp className="h-4 w-4 text-bone-2" aria-hidden />
          )}
        </div>
        <UserAvatar avatarUrl={item.subjectAvatarUrl} name={item.subjectName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex items-start gap-1.5 text-sm font-semibold leading-relaxed text-bone">
            {isMostImproved && <Medal className="mt-1 h-3.5 w-3.5 shrink-0 text-bone-2" aria-hidden />}
            {headline}
          </p>
          <p className="mt-0.5 text-xs text-bone-2">{detail}</p>
          <time
            className="mt-2 block font-mono text-[11px] tabular-nums text-bone-2"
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
      </div>
    </article>
  );
});
