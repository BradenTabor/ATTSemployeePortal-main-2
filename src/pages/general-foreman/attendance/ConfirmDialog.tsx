import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { Z } from "@/lib/zIndex";

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const reduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('button')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
      if (event.key !== 'Tab' || !dialog) return;
      const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus();
    };
  }, [isOpen, onCancel]);

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div key="attendance-confirm" style={{ zIndex: Z.modal }}
          className="fixed inset-0 flex items-center justify-center px-5 py-6 sm:px-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-void/90"
            onClick={onCancel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Dialog */}
          <motion.div
            ref={dialogRef}
            className="relative w-full max-w-sm max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone sm:p-6"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </span>
            <div className="flex items-start gap-3 mb-4">
              <div className="w-10 h-10 border border-line-dark bg-surface-2 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-bone-2" aria-hidden="true" />
              </div>
              <div>
                <h3 id="confirm-title" className="type-novel text-xl leading-tight text-bone">
                  {title}
                </h3>
                <p id="confirm-desc" className="text-sm leading-relaxed text-bone-2 mt-2">
                  {description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-5 border-t border-line-dark pt-5">
              <button
                type="button"
                onClick={onCancel}
                className="min-h-11 px-4 py-2 text-sm font-medium text-bone bg-surface-2 border border-line-dark rounded-none hover:bg-surface-3 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="cta-ember cta-shape-leaf min-h-11 border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
