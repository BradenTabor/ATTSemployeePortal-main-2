/**
 * Global manual-awards entry: renders AwardPointsModal when the user can_award_points.
 * Mounted in App so granted non-admins (who cannot reach /admin/rewards) still get access.
 */
import { Gift } from 'lucide-react';
import { AwardPointsModal } from '../admin/manual-awards/AwardPointsModal';
import { useManualAwardsModal } from '../../hooks/useManualAwardsModal';
import { Z } from '../../lib/zIndex';

/** Dock entry for granted non-admins (and admins outside /admin/rewards). */
export function ManualAwardsGlobalEntry() {
  const { canAward, isOpen, initialRecipient, openAwardModal, closeAwardModal } =
    useManualAwardsModal();

  if (!canAward) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => openAwardModal()}
        data-canopy-award-shortcut
        className="bg-surface-1 text-bone border-line-dark hover:bg-surface-2 hover:border-bone/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember !fixed bottom-[var(--canopy-dock-inset)] right-[max(12px,env(safe-area-inset-right,0px))] flex h-11 w-11 items-center justify-center rounded-none border transition-colors duration-150 active:brightness-95 motion-reduce:transition-none"
        style={{ zIndex: Math.max(Z.nav, 41) }}
        aria-label="Award points to a teammate"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <Gift className="h-5 w-5 shrink-0" aria-hidden />
        <span aria-hidden className="sr-only">Award</span>
      </button>
      <AwardPointsModal
        isOpen={isOpen}
        onClose={closeAwardModal}
        initialRecipient={initialRecipient}
      />
    </>
  );
}
