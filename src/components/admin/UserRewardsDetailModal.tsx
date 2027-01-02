import { memo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Star, Calendar, Trophy, Clock, FileText, Gift } from 'lucide-react';
import type { GroupedUserReward, UserClaimDetail } from '../../hooks/queries/useAdminRewards';
import { useModalOverlay } from '../../hooks/useModalOverlay';

interface UserRewardsDetailModalProps {
  user: GroupedUserReward | null;
  isOpen: boolean;
  onClose: () => void;
  onAwardPoints?: () => void;
}

// Format date for display
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

// Individual claim row component
const ClaimRow = memo(({ claim, index }: { claim: UserClaimDetail; index: number }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 1, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: reduce ? 0 : index * 0.04, duration: reduce ? 0.1 : 0.25 }}
      className="group relative flex min-w-0 items-start gap-3 border border-line-light bg-paper p-4 text-ink"
    >
      {/* Timeline dot */}
      <div className="relative flex-shrink-0 mt-1">
        <div className="h-2 w-2 rounded-full bg-verdant-500" />
        {/* Connector line (hidden on last item via CSS) */}
        <div className="absolute left-1/2 top-4 h-full w-px -translate-x-1/2 bg-line-light group-last:hidden" />
      </div>

      {/* Claim details */}
      <div className="flex-1 min-w-0">
        <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row">
          <div className="flex-1 min-w-0">
            {/* Announcement title or fallback */}
            <div className="flex items-center gap-2 mb-1">
              <FileText aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-2" />
              <p className="min-w-0 break-words text-sm font-medium text-ink [overflow-wrap:anywhere]">
                {claim.announcement_title || 'Safety Announcement'}
              </p>
            </div>
          
            {/* Timestamp */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] text-ink-2">
              <span className="inline-flex items-center gap-1.5">
                <Calendar aria-hidden="true" className="w-3 h-3" />
                {formatDate(claim.claimed_at)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="w-3 h-3" />
                {formatTime(claim.claimed_at)}
              </span>
            </div>
          </div>

          {/* Points badge */}
          <div className="flex-shrink-0">
            <span className="inline-flex items-center gap-1 border border-line-light bg-paper-2 px-2.5 py-1 font-mono text-[11px] font-medium text-ink">
              <Star aria-hidden="true" className="h-3 w-3 text-ink-2" />
              +{claim.points_awarded}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
});

ClaimRow.displayName = 'ClaimRow';

function UserRewardsDetailModalComponent({ user, isOpen, onClose, onAwardPoints }: UserRewardsDetailModalProps) {
  const reduce = useReducedMotion();
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 100 });

  const content = (
    <AnimatePresence>
      {isOpen && user && (
      <motion.div
        key="user-rewards-detail"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.1 }}
        className="fixed inset-0 flex items-center justify-center bg-void/80 p-5"
        style={{ zIndex }}
        onClick={(e) => e.target === e.currentTarget && onClose()}
        aria-hidden
      >
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-rewards-detail-modal-title"
          initial={reduce ? false : { opacity: 1, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.1 : 0.3, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative flex max-h-[90dvh] w-full min-w-0 max-w-lg flex-col rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        >

            <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </span>
            {/* Header */}
            <div className="relative shrink-0 border-b border-line-dark p-5 pb-4 sm:p-6 sm:pb-4">
              {/* Close button */}
              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 flex min-h-11 min-w-11 items-center justify-center border border-line-dark bg-surface-2 text-bone-2 transition-colors hover:border-bone/40 hover:bg-surface-3 hover:text-bone motion-reduce:transition-none"
                aria-label="Close modal"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>

              {/* User info */}
              <div className="flex min-w-0 items-start gap-3 pr-11">
                {/* Avatar */}
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 font-mono text-xl text-bone">
                  {(user.full_name || user.email || '?').charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <h2 id="user-rewards-detail-modal-title" className="type-novel break-words text-xl text-bone sm:text-2xl">
                    {user.full_name || 'Unknown User'}
                  </h2>
                  <p className="mt-2 break-all text-sm text-bone-2">
                    {user.email || 'No email'}
                  </p>
                </div>
              </div>

              {/* Stats row */}
              <div className="mt-5 grid grid-cols-1 gap-3 xs:grid-cols-2">
                {/* Total points */}
                <div className="flex min-w-0 flex-wrap items-center gap-2 border border-line-dark bg-surface-2 px-3 py-3">
                  <Trophy aria-hidden="true" className="h-4 w-4 text-bone-2" />
                  <span className="type-numeric text-lg text-bone">{user.total_points}</span>
                  <span className="font-mono text-[11px] text-bone-2">points</span>
                </div>

                {/* Claim count */}
                <div className="flex min-w-0 flex-wrap items-center gap-2 border border-line-dark bg-surface-2 px-3 py-3">
                  <Star aria-hidden="true" className="h-4 w-4 text-bone-2" />
                  <span className="font-mono text-[11px] text-bone">
                    {user.claim_count} {user.claim_count === 1 ? 'claim' : 'claims'}
                  </span>
                </div>
              </div>
            </div>

            {/* Claims list */}
            <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
              <h3 className="type-novel mb-4 text-xl text-bone">
                Claim <span className="italic">History</span>
              </h3>

              <div className="space-y-3">
                {user.claims.map((claim, index) => (
                  <ClaimRow key={claim.id} claim={claim} index={index} />
                ))}
              </div>

              {user.claims.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-sm text-bone-2">No claims recorded</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="relative shrink-0 space-y-3 border-t border-line-dark p-5 pt-4">
              {onAwardPoints && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAwardPoints();
                  }}
                  className="cta-ember cta-shape-leaf flex min-h-11 w-full items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold focus-visible:outline-ember motion-reduce:transition-none"
                >
                  <Gift className="w-4 h-4" aria-hidden />
                  Award Points
                </button>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-bone-2">
                <span>
                  First claim: {user.first_claim_at ? formatDate(user.first_claim_at) : '—'}
                </span>
                <span>
                  Latest: {user.last_claim_at ? formatDate(user.last_claim_at) : '—'}
                </span>
              </div>
            </div>
          </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export const UserRewardsDetailModal = memo(UserRewardsDetailModalComponent);
export default UserRewardsDetailModal;


