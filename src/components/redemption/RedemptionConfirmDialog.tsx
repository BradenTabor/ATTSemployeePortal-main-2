import { useModalOverlay } from '@/hooks/useModalOverlay';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { Z } from '@/lib/zIndex';

const dialogTransition = { duration: 0.15 };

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

interface RedemptionConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmDisabled?: boolean;
  confirmLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function RedemptionConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmDisabled = false,
  confirmLoading = false,
  onConfirm,
  onCancel,
}: RedemptionConfirmDialogProps) {
  const { modalRef } = useModalOverlay({ isOpen, onClose: onCancel });

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="redemption-confirm"
          className="fixed inset-0 flex items-center justify-center overflow-y-auto p-5"
          style={{ zIndex: Z.modalNested }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={dialogTransition}
        >
          <motion.div
            className="absolute inset-0 bg-void/80"
            onClick={onCancel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            aria-hidden
          />

          <motion.div
            className={`relative my-auto max-h-[calc(100dvh-40px)] w-full max-w-sm overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone sm:p-6`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={dialogTransition}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="redemption-confirm-title"
            aria-describedby="redemption-confirm-desc"
            ref={modalRef}
          >
            <FrameTicks />
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 rounded-none bg-surface-2 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-bone-2" aria-hidden />
              </div>
              <div>
                <h3 id="redemption-confirm-title" className="type-novel text-xl text-bone">
                  {title}
                </h3>
                <p id="redemption-confirm-desc" className="text-sm text-bone-2 mt-1 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={onCancel}
                disabled={confirmLoading}
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={confirmDisabled || confirmLoading}
                className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {confirmLoading ? 'Processing…' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
