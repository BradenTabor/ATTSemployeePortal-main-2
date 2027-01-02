/**
 * DuplicateWarningModal Component
 *
 * Modal displayed when a duplicate form submission is detected.
 * Provides options to view existing record, submit anyway, or cancel.
 *
 * @module DuplicateWarningModal
 * @see docs/Telemetry_plan.md for full documentation
 */

import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { AlertTriangle, Eye, FileCheck, X, Clock, User } from "lucide-react";
import { cn } from "../../lib/utils";
import { useModalOverlay } from "../../hooks/useModalOverlay";

// ============================================================================
// TYPES
// ============================================================================

export interface DuplicateWarningModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** Handler when user chooses to submit anyway */
  onSubmitAnyway: () => void;
  /** Handler when user chooses to view existing record */
  onViewExisting: () => void;
  /** Form type for display */
  formType: "dvir" | "equipment";
  /** Entity identifier (truck/equipment number) */
  entityId: string;
  /** Date of the inspection */
  dateFor: string;
  /** Existing record details */
  existingRecord: {
    id: string;
    created_at: string;
    submitted_by?: string;
  };
  /** Whether the submit anyway action is loading */
  isSubmitting?: boolean;
}

// ============================================================================
// ANIMATION VARIANTS
// ============================================================================

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
};

const modalVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15 },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.15 },
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export function DuplicateWarningModal({
  isOpen,
  onClose,
  onSubmitAnyway,
  onViewExisting,
  formType,
  entityId,
  dateFor,
  existingRecord,
  isSubmitting = false,
}: DuplicateWarningModalProps) {
  const formLabel = formType === "dvir" ? "DVIR" : "Equipment Inspection";
  const entityLabel = formType === "dvir" ? "Truck" : "Equipment";

  const formattedDate = new Date(dateFor).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const formattedTime = new Date(existingRecord.created_at).toLocaleTimeString(
    "en-US",
    {
      hour: "2-digit",
      minute: "2-digit",
    }
  );

  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 100 });

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div
        key="duplicate-warning"
        className="fixed inset-0 flex items-center justify-center overflow-y-auto px-5 py-6 sm:px-8"
        style={{ zIndex }}
        initial="hidden"
        animate="visible"
        exit="exit"
        transition={{ duration: 0.15 }}
        aria-hidden
      >
        {/* Backdrop */}
        <motion.div
          variants={overlayVariants}
          className="absolute inset-0 bg-void/80"
          onClick={onClose}
        />

        {/* Modal */}
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="duplicate-warning-modal-title"
          variants={modalVariants}
          onClick={(e) => e.stopPropagation()}
          className={cn(
              "relative max-h-[calc(100dvh-3rem)] w-full max-w-md overflow-y-auto rounded-none",
              "border border-line-dark bg-surface-1 text-bone",
              "shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
            )}
          >
            <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </span>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close duplicate warning"
              className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <X className="w-4 h-4" aria-hidden />
            </button>

            {/* Content */}
            <div className="space-y-5 p-5 sm:p-6">
              {/* Icon & Title */}
              <div className="flex items-start gap-3 pr-11">
                <div className="border border-line-dark bg-surface-2 p-2">
                  <AlertTriangle className="h-5 w-5 text-bone" />
                </div>
                <div>
                  <h2 id="duplicate-warning-modal-title" className="type-novel text-2xl text-bone">
                    Duplicate <span className="italic">Detected</span>
                  </h2>
                  <p className="mt-2 text-sm text-bone-2">
                    A {formLabel} for this {entityLabel.toLowerCase()} already
                    exists
                  </p>
                </div>
              </div>

              {/* Existing Record Details */}
              <div className="space-y-3 rounded-none border border-line-light bg-paper p-4 text-ink">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-light bg-paper-2">
                    <FileCheck className="h-5 w-5 text-ink-2" />
                  </div>
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-ink">
                      {entityLabel} {entityId}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-2">{formattedDate}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-line-light pt-3 font-mono text-[11px] text-ink-2">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Submitted at {formattedTime}</span>
                  </div>
                  {existingRecord.submitted_by && (
                    <div className="flex min-w-0 items-center gap-1.5">
                      <User className="h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 break-words">{existingRecord.submitted_by}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Warning Message */}
              <p className="text-sm leading-relaxed text-bone-2">
                Submitting a duplicate may create confusion in records. Would
                you like to view the existing submission or submit anyway?
              </p>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onViewExisting}
                  aria-label="View existing submission"
                  className={cn(
                    "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-none px-4 py-3",
                    "border border-line-dark bg-surface-1 text-bone",
                    "transition-colors hover:border-bone-2 hover:bg-surface-3 motion-reduce:transition-none",
                    "text-sm font-medium",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                  )}
                >
                  <Eye className="w-4 h-4" aria-hidden />
                  View Existing
                </button>

                <button
                  type="button"
                  onClick={onSubmitAnyway}
                  disabled={isSubmitting}
                  aria-label={isSubmitting ? "Submitting..." : "Submit anyway"}
                  className={cn(
                    "cta-ember cta-shape-leaf flex min-h-11 flex-1 items-center justify-center gap-2 border px-4 py-3",
                    "transition-colors motion-reduce:transition-none",
                    "text-sm font-medium",
                    "disabled:cursor-not-allowed disabled:border-dashed",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                  )}
                >
                  {isSubmitting ? (
                    <>
                      <motion.div
                        className="h-4 w-4 animate-spin border border-current border-t-transparent motion-reduce:animate-none"
                        aria-hidden
                      />
                      Submitting...
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4" aria-hidden />
                      Submit Anyway
                    </>
                  )}
                </button>
              </div>

              {/* Cancel */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Cancel and go back"
                className="min-h-11 w-full rounded-none border border-line-dark py-2 text-sm text-bone-2 transition-colors hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                Cancel and go back
              </button>
            </div>
          </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}

export default DuplicateWarningModal;
