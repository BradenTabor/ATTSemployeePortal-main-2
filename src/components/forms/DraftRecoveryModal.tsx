/**
 * Draft Recovery Modal Component
 * 
 * A premium modal that appears when a user has an unsaved draft.
 * Allows them to restore or discard the draft.
 * 
 * @module DraftRecoveryModal
 */

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { Clock, Trash2, RotateCcw } from 'lucide-react';
import type { DraftData } from '../../hooks/useFormPersistence';
import { useModalOverlay } from '../../hooks/useModalOverlay';

interface DraftRecoveryModalProps<T> {
  /** Whether the modal is visible */
  isOpen: boolean;
  /** The draft data */
  draft: DraftData<T> | null;
  /** Form type for display */
  formType: 'jsa' | 'dvir' | 'equipment' | 'near_miss' | 'tree_felling_jsa' | 'field_audit';
  /** Callback when user chooses to restore */
  onRestore: () => void;
  /** Callback when user chooses to discard */
  onDiscard: () => void;
}

const FORM_LABELS = {
  jsa: 'Job Safety Analysis',
  dvir: 'Vehicle Inspection',
  equipment: 'Equipment Inspection',
  near_miss: 'Near-Miss Report',
  tree_felling_jsa: 'Tree Felling JSA',
  field_audit: 'Field Safety Audit',
};

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? 's' : ''} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function DraftRecoveryModal<T>({
  isOpen,
  draft,
  formType,
  onRestore,
  onDiscard,
}: DraftRecoveryModalProps<T>) {
  const savedAt = draft?.savedAt ? new Date(draft.savedAt) : null;
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose: onDiscard, zIndex: 100 });
  const reduceMotion = useReducedMotion();

  const content = (
    <AnimatePresence>
      {isOpen && draft && (
        <motion.div key="draft-recovery" className="fixed inset-0 flex items-center justify-center p-4"
          style={{ zIndex }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <motion.div aria-hidden="true" className="absolute inset-0 bg-void/[0.72]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={onDiscard} />
          <motion.div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="draft-recovery-modal-title"
            className="relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.25 }} onClick={(e) => e.stopPropagation()}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </div>
            <div className="p-5 sm:p-6">
              <p className="type-instrument mb-5 text-bone-2">01 / Saved progress</p>
              <div aria-hidden="true" className="mb-5 flex h-14 w-14 items-center justify-center border border-ember text-ember">
                <RotateCcw className="h-6 w-6" />
              </div>
              <h3 id="draft-recovery-modal-title" className="mb-2 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">
                Resume Draft?
              </h3>
              <p className="mb-5 text-sm leading-relaxed text-bone-2">You have an unsaved {FORM_LABELS[formType]} draft.</p>
              <div className="mb-6 border border-line-dark bg-surface-2 p-3">
                <div className="flex items-center gap-2 text-sm text-bone-2">
                  <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>Last saved: {savedAt ? formatTimeAgo(savedAt) : 'Unknown'}</span>
                </div>
                <div className="mt-2 flex items-center gap-2 text-sm text-bone-2">
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 bg-ember" />
                  <span>Step {draft.currentStep} of 6 • {draft.completedSteps.length} steps completed</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={onDiscard} aria-label="Discard draft and start fresh"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-transparent px-3 py-2.5 text-sm font-medium text-bone-2 transition-colors hover:border-bone-2 hover:bg-surface-2 hover:text-bone">
                  <Trash2 className="h-4 w-4 shrink-0" aria-hidden />Start Fresh
                </button>
                <button onClick={onRestore} aria-label="Restore draft"
                  className="flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-3 py-2.5 text-sm font-semibold text-void transition-colors hover:bg-ember/90">
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden />Restore
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export default DraftRecoveryModal;
