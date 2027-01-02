/**
 * FieldAuditConfirmDialog — portaled alertdialog for the two irreversible-ish
 * moments in the audit flow: discarding a draft (danger) and submitting with
 * open warnings (warning). Escape cancels; the backdrop cancels; focus lands on
 * the cancel button so a stray Enter never confirms.
 */

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Z } from "../../../lib/zIndex";

const TRANSITION = { duration: 0.2 };

interface FieldAuditConfirmDialogProps {
  isOpen: boolean;
  tone: "danger" | "warning";
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  confirmLoading?: boolean;
  testId?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function FieldAuditConfirmDialog({
  isOpen,
  tone,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmLoading = false,
  testId = "field-audit-confirm",
  onConfirm,
  onCancel,
}: FieldAuditConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const transition = prefersReducedMotion ? { duration: 0.15 } : TRANSITION;

  useEffect(() => {
    if (!isOpen) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !confirmLoading) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, confirmLoading, onCancel]);

  if (typeof document === "undefined") return null;

  const Icon = tone === "danger" ? Trash2 : AlertTriangle;
  const iconWrap =
    tone === "danger"
      ? "border-danger/50 text-danger"
      : "border-ember/50 text-ember";

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="field-audit-confirm-overlay"
          className="fixed inset-0 flex items-center justify-center overflow-y-auto px-5 py-6 sm:px-8"
          style={{ zIndex: Z.modalNested }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition}
        >
          <motion.div
            className="absolute inset-0 bg-[rgba(4,6,5,0.72)]"
            onClick={confirmLoading ? undefined : onCancel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition}
            aria-hidden
          />
          <motion.div
            className="relative max-h-[calc(100dvh-3rem)] w-full min-w-0 max-w-md overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:p-6"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={transition}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            data-testid={testId}
          >
            <FrameTicks />
            <div className="flex items-start gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-none border bg-void ${iconWrap}`}
              >
                <Icon className="w-5 h-5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <h3 id={titleId} className="type-novel text-2xl leading-tight text-bone">
                  {title}
                </h3>
                <div id={descId} className="mt-3 text-sm leading-relaxed text-bone-2">
                  {description}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2 border-t border-line-dark pt-4 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancel}
                disabled={confirmLoading}
                data-testid={`${testId}-cancel`}
                className="min-h-11 rounded-none border border-line-dark bg-void px-4 py-3 text-sm font-medium text-bone-2 transition-colors hover:border-bone-3 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={confirmLoading}
                data-testid={`${testId}-confirm`}
                className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transform-none motion-reduce:transition-none"
              >
                {confirmLoading && (
                  <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                )}
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}
