import { useModalOverlay } from '@/hooks/useModalOverlay';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Gift, Trophy } from 'lucide-react';
import { Z } from '@/lib/zIndex';
import type { RewardCatalogItem } from '@/types/redemption';

const modalTransition = { duration: 0.15 };

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

interface RedeemConfirmModalProps {
  isOpen: boolean;
  item: RewardCatalogItem | null;
  balance: number;
  isSubmitting: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RedeemConfirmModal({
  isOpen,
  item,
  balance,
  isSubmitting,
  error,
  onConfirm,
  onCancel,
}: RedeemConfirmModalProps) {
  const { modalRef } = useModalOverlay({ isOpen: isOpen && !!item, onClose: () => { if (!isSubmitting) onCancel(); } });

  if (typeof document === 'undefined') return null;

  const resultingBalance = balance - (item?.point_cost ?? 0);

  return createPortal(
    <AnimatePresence>
      {isOpen && item && (
        <motion.div
          key="redeem-modal"
          className="fixed inset-0 flex items-center justify-center overflow-y-auto p-5"
          style={{ zIndex: Z.modal }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={modalTransition}
        >
          <motion.div
            className="absolute inset-0 bg-void/80"
            onClick={!isSubmitting ? onCancel : undefined}
            aria-hidden
          />

          <motion.div
            className={`relative my-auto max-h-[calc(100dvh-40px)] w-full max-w-md overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone sm:p-6`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={modalTransition}
            role="dialog"
            aria-modal="true"
            aria-labelledby="redeem-modal-title"
            aria-describedby="redeem-modal-description"
            data-testid="redeem-confirm-modal"
            ref={modalRef}
          >
            <FrameTicks />
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Rewards / Request review</p>
            <div className="flex items-start gap-3 mb-4">
              <div className="h-12 w-12 shrink-0 rounded-none bg-surface-2 flex items-center justify-center">
                {item.image_url ? (
                  <img src={item.image_url} alt="" className="w-full h-full object-cover rounded-none" />
                ) : (
                  <Gift className="w-6 h-6 text-bone" aria-hidden />
                )}
              </div>
              <div className="min-w-0 break-words">
                <h2 id="redeem-modal-title" className="type-novel text-2xl text-bone">
                  Confirm <span className="type-editorial italic">redemption</span>
                </h2>
                <p className="text-sm text-bone-2">{item.name}</p>
              </div>
            </div>

            <div className={`mb-5 space-y-3 border border-line-light bg-paper p-4 text-ink`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Cost</span>
                <span className="break-all font-mono font-semibold text-ink tabular-nums">{item.point_cost} pts</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Current balance</span>
                <span className="flex min-w-0 items-center gap-1 break-all font-mono text-ink tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-ink-2" aria-hidden />
                  {balance} pts
                </span>
              </div>
              <div className="border-t border-line-light pt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Balance after</span>
                <span className="break-all font-mono font-semibold text-ink tabular-nums">{resultingBalance} pts</span>
              </div>
            </div>

            <p id="redeem-modal-description" className="text-sm text-bone-2 mb-5 leading-relaxed">
              Points are held immediately. An admin will fulfill your request or refund you if denied.
            </p>

            {error && (
              <div className="mb-4 rounded-none border border-danger/40 bg-danger/10 p-3" role="alert">
                <p className="break-words text-sm text-danger" data-testid="redeem-error">
                  {error}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:justify-end">
              <button
                type="button"
                onClick={onCancel}
                disabled={isSubmitting}
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                Back
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isSubmitting}
                className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                data-testid="redeem-confirm-button"
              >
                {isSubmitting ? 'Redeeming…' : 'Confirm redemption'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
