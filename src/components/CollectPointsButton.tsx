import { memo } from 'react';
import { createPortal } from 'react-dom';
import { Gift, Check, Loader2, Clock } from 'lucide-react';
import { useAnnouncementReward, isRewardEligible } from '../hooks/useAnnouncementRewards';
import { cn } from '../lib/utils';

interface CollectPointsButtonProps {
  announcementId: string;
  author: string | null | undefined;
  className?: string;
  /** Compact mode for smaller displays */
  compact?: boolean;
  /** Only the latest signal announcement is claimable; when false, button is hidden (Option A) */
  isClaimable?: boolean;
}

/** Square reward control sharing the return dock's safe-area baseline. */
function CollectPointsButtonComponent({
  announcementId,
  author,
  className,
  compact = false,
  isClaimable = true,
}: CollectPointsButtonProps) {
  const {
    hasClaimed,
    isCheckingClaim,
    isClaiming,
    claimReward,
    isWithinClaimWindow,
    claimWindowMessage,
    timeUntilClaimOpens,
  } = useAnnouncementReward(announcementId);

  if (!isRewardEligible(author) || !isClaimable) return null;

  const handleClaim = () => {
    if (!hasClaimed && !isClaiming && isWithinClaimWindow) {
      claimReward();
    }
  };

  const countdownText =
    timeUntilClaimOpens &&
    (timeUntilClaimOpens.hours > 0
      ? `${timeUntilClaimOpens.hours}h ${timeUntilClaimOpens.minutes}m`
      : `${timeUntilClaimOpens.minutes}m`);
  const closedMessage = [
    claimWindowMessage,
    countdownText ? `Claim opens in ${countdownText}` : null,
  ].filter(Boolean).join(' · ');
  const label = isCheckingClaim
    ? 'Loading...'
    : hasClaimed
      ? 'Claimed'
      : !isWithinClaimWindow
        ? closedMessage || 'Collect Points — outside claim window'
        : isClaiming
          ? 'Claiming...'
          : 'Collect Points';
  const disabled = isCheckingClaim || hasClaimed || !isWithinClaimWindow || isClaiming;
  const iconClass = cn('h-5 w-5', compact && 'h-4 w-4');

  return createPortal(
    <div
      className={cn(
        // The award shortcut owns the rightmost 44px slot; leave an 8px gap
        // only while it is mounted (including after permission changes).
        'fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] right-[max(12px,env(safe-area-inset-right,0px))] z-[41] lg:bottom-[calc(8px+env(safe-area-inset-bottom,0px))] [body:has([data-canopy-award-shortcut])_&]:right-[calc(max(12px,env(safe-area-inset-right,0px))+52px)]',
        className,
      )}
    >
      <button
        type="button"
        onClick={handleClaim}
        disabled={disabled}
        aria-label={label}
        aria-busy={isCheckingClaim || isClaiming}
        title={label}
        className={cn(
          'relative flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-void text-ember',
          'transition-colors duration-150 ease-canopy enabled:hover:border-ember enabled:hover:bg-surface-2 enabled:active:bg-surface-3 motion-reduce:transition-none',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-default',
          hasClaimed && 'text-bone-2',
          !hasClaimed && disabled && 'text-bone-2',
        )}
      >
        <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone-2" />
        {isCheckingClaim || isClaiming ? (
          <Loader2 aria-hidden="true" className={cn(iconClass, 'motion-safe:animate-spin')} />
        ) : hasClaimed ? (
          <Check aria-hidden="true" className={iconClass} />
        ) : !isWithinClaimWindow ? (
          <Clock aria-hidden="true" className={iconClass} />
        ) : (
          <Gift aria-hidden="true" className={iconClass} />
        )}
      </button>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {label}{!disabled ? ' · +1 point' : ''}
      </span>
    </div>,
    document.body,
  );
}

export const CollectPointsButton = memo(CollectPointsButtonComponent);
export default CollectPointsButton;
