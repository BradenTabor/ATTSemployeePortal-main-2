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
        className="group fixed bottom-[calc(12px+env(safe-area-inset-bottom,0px))] right-[max(12px,env(safe-area-inset-right,0px))] flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-void text-ember transition-colors duration-150 hover:border-ember hover:bg-surface-2 active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none lg:bottom-[calc(8px+env(safe-area-inset-bottom,0px))]"
        style={{ zIndex: Math.max(Z.nav, 41) }}
        aria-label="Award points to a teammate"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone-2" />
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
