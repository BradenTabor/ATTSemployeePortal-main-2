/**
 * ChallengeCard — active weekly/campaign challenge strip.
 * Returns null when Phase 2 challenges are off or no active challenge.
 */

import { memo } from 'react';
import { CheckCircle2, Crosshair, Zap } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  useActiveChallenge,
  usePhase2GamificationFlags,
} from '@/hooks/gamification';
import { formatChicagoWeekLabel } from '@/lib/gamification/chicagoWeek';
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

export interface ChallengeCardProps {
  compact?: boolean;
  className?: string;
}

function ChallengeCardSkeleton({ compact }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        'relative min-w-0 animate-pulse border border-line-dark bg-bone/15 motion-reduce:animate-none',
        compact ? 'h-14' : 'h-24',
      )}
      aria-busy="true"
      aria-label="Loading challenge"
    />
  );
}

export const ChallengeCard = memo(function ChallengeCard({
  compact = false,
  className,
}: ChallengeCardProps) {
  const { user } = useAuth();
  const { data: flags } = usePhase2GamificationFlags();
  const showChallenges = flags?.showChallenges ?? false;

  const { data: challenge, isLoading, isError } = useActiveChallenge(
    user?.id,
    showChallenges,
  );

  if (!showChallenges) return null;
  if (isLoading) return <ChallengeCardSkeleton compact={compact} />;
  if (isError || !challenge) return null;

  const weekLabel = formatChicagoWeekLabel();
  const hasMultiplier = challenge.multiplier > 1;

  return (
    <article
      className={cn(
        'relative min-w-0 overflow-hidden border border-line-dark bg-surface-1 text-bone',
        compact ? 'px-3 py-2.5' : 'p-4',
        className,
      )}
      data-testid="challenge-card"
      aria-labelledby="challenge-card-heading"
    >
      <FrameTicks />
      <div className="flex items-start gap-2.5">
        <div
          className={cn(
            'flex shrink-0 items-center justify-center border border-line-dark bg-void',
            compact ? 'h-8 w-8' : 'h-10 w-10',
          )}
        >
          <Crosshair
            className={cn('text-ember', compact ? 'h-4 w-4' : 'h-5 w-5')}
            aria-hidden
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              id="challenge-card-heading"
              className={cn('type-novel font-semibold text-bone', compact ? 'text-sm' : 'text-xl')}
            >
              {challenge.title}
            </h3>
            {hasMultiplier && (
              <span className="inline-flex max-w-full items-center gap-1 border border-line-dark bg-void px-2 py-1 font-mono text-[11px] text-bone-2">
                <Zap className="h-3 w-3" aria-hidden />
                {challenge.multiplier}x
              </span>
            )}
            {challenge.completedThisWindow && (
              <span className="inline-flex max-w-full items-center gap-1 border border-line-dark bg-void px-2 py-1 font-mono text-[11px] text-bone-2">
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                Done
              </span>
            )}
          </div>

          {!compact && challenge.description && (
            <p className="mt-2 text-sm leading-relaxed text-bone-2">{challenge.description}</p>
          )}

          <p className={cn('font-mono text-[11px] leading-relaxed text-bone-2', compact ? 'mt-1' : 'mt-3')}>
            <span className="text-bone-2">{weekLabel}</span>
            {' · '}
            {challenge.rewardPoints} pts
            {challenge.campaignKey ? ' · campaign boost' : ' · weekly challenge'}
          </p>
        </div>
      </div>
    </article>
  );
});
