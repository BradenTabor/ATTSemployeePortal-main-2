/**
 * ContactTemplatePicker Component
 *
 * A compact horizontal picker for saved emergency contact templates.
 * Allows quick-fill of all 4 contact fields from saved templates.
 * Includes ability to save current form contacts as a new template.
 */

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Star,
  Plus,
  Check,
  X,
  Loader2,
  Trash2,
  Settings,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserContactTemplates, type ContactTemplate } from '../../hooks/user';
import { useModalOverlay } from '../../hooks/useModalOverlay';

const FRAME_TICKS = (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
    <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
    <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
    <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
    <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
  </div>
);

// =============================================================================
// TYPES
// =============================================================================

interface ContactTemplatePicker {
  /** Current form contact values */
  currentContacts: {
    oc: string;
    doc: string;
    gf: string;
    safety: string;
  };
  /** Callback when a template is applied */
  onApply: (contacts: {
    oc: string;
    doc: string;
    gf: string;
    safety: string;
  }) => void;
  /** Optional className for styling */
  className?: string;
}

// =============================================================================
// SAVE TEMPLATE MODAL
// =============================================================================

interface SaveTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, makeDefault: boolean) => Promise<void>;
  isSaving: boolean;
}

function SaveTemplateModal({ isOpen, onClose, onSave, isSaving }: SaveTemplateModalProps) {
  const [name, setName] = useState('');
  const [makeDefault, setMakeDefault] = useState(false);
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 101 });

  const handleSave = async () => {
    if (!name.trim()) return;
    await onSave(name.trim(), makeDefault);
    setName('');
    setMakeDefault(false);
  };

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="save-dialog"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/75 p-4 text-ink [--canopy-disabled-text:var(--ink-2)]"
          style={{ zIndex }}
          onClick={onClose}
          aria-hidden
        >
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-template-modal-title"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-none border border-line-light bg-paper p-4 text-ink shadow-2xl sm:p-5"
          >
            {FRAME_TICKS}
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="border border-line-light p-2 rounded-none bg-paper-2">
                  <Users className="w-4 h-4 text-ink-2" />
                </div>
                <h3 id="save-template-modal-title" className="font-semibold text-ink">Save Contact Template</h3>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light bg-paper hover:bg-paper-3 transition-colors motion-reduce:transition-none"
              >
                <X className="w-4 h-4 text-ink-2" />
              </button>
            </div>

            {/* Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5 uppercase font-mono tracking-[0.14em]">
                  Template Name
                </label>
                <input
                  type="text"
                  aria-label="Template Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Morning Crew, Night Shift"
                  className="w-full min-h-11 rounded-none border border-line-light bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-ember"
                  autoFocus
                />
              </div>

              <label className="flex items-center gap-3 p-3 rounded-none border border-line-light bg-paper-2 cursor-pointer hover:bg-paper-3 transition-colors motion-reduce:transition-none">
                <input
                  type="checkbox"
                  checked={makeDefault}
                  onChange={(e) => setMakeDefault(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded-none border-line-light bg-paper accent-ember focus-visible:ring-ember"
                />
                <div>
                  <p className="text-sm font-medium text-ink">Set as default</p>
                  <p className="text-sm text-ink-2">Auto-fill when starting new JSA</p>
                </div>
              </label>
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-5">
              <button
                onClick={onClose}
                className="min-h-11 flex-1 px-4 py-2.5 rounded-none border border-line-light bg-paper-2 text-sm font-medium text-ink hover:bg-paper-3 transition-colors motion-reduce:transition-none"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!name.trim() || isSaving}
                className={cn(
                  "min-h-11 flex-1 px-4 py-2.5 rounded-none text-sm font-semibold transition-colors motion-reduce:transition-none flex items-center justify-center gap-2",
                  name.trim() && !isSaving
                    ? "border border-ember bg-ember text-void hover:bg-ember/90"
                    : "border border-dashed border-line-light bg-paper-2 text-ink-2 cursor-not-allowed"
                )}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Save Template
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function ContactTemplatePicker({
  currentContacts,
  onApply,
  className,
}: ContactTemplatePicker) {
  const {
    templates,
    isLoading,
    saveCurrentAsTemplate,
    recordUsage,
    deleteTemplate,
  } = useUserContactTemplates();

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [showManage, setShowManage] = useState(false);

  // Check if current contacts have values worth saving
  const hasContactsToSave =
    currentContacts.oc.trim() ||
    currentContacts.doc.trim() ||
    currentContacts.gf.trim() ||
    currentContacts.safety.trim();

  const handleApplyTemplate = async (template: ContactTemplate) => {
    onApply({
      oc: template.oc_contact || '',
      doc: template.doc_contact || '',
      gf: template.gf_contact || '',
      safety: template.safety_contact || '',
    });
    setAppliedTemplateId(template.id);
    await recordUsage(template.id);

    // Clear applied indicator after 2 seconds
    setTimeout(() => setAppliedTemplateId(null), 2000);
  };

  const handleSaveTemplate = async (name: string, makeDefault: boolean) => {
    setIsSaving(true);
    try {
      await saveCurrentAsTemplate(
        name,
        {
          oc: currentContacts.oc,
          doc: currentContacts.doc,
          gf: currentContacts.gf,
          safety: currentContacts.safety,
        },
        makeDefault
      );
      setShowSaveModal(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Delete this contact template?')) {
      await deleteTemplate(id);
    }
  };

  // Don't render if loading or no templates and no contacts to save
  if (isLoading) {
    return (
      <div className={cn("mb-4 min-w-0 border border-line-light bg-paper-2 p-3 text-ink [--canopy-disabled-text:var(--ink-2)]", className)}>
        <div className="flex items-center gap-2 text-sm text-ink-2">
          <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
          Loading saved contacts...
        </div>
      </div>
    );
  }

  // Show nothing if no templates exist and no contacts to potentially save
  if (templates.length === 0 && !hasContactsToSave) {
    return null;
  }

  return (
    <div className={cn("mb-4 min-w-0 border border-line-light bg-paper-2 p-3 text-ink [--canopy-disabled-text:var(--ink-2)]", className)}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
        <div className="flex items-center gap-2">
          <Users className="w-3.5 h-3.5 text-ink-2" />
          <p className="text-xs font-medium text-ink-2 uppercase font-mono tracking-[0.14em]">
            Quick Fill Contacts
          </p>
        </div>
        {templates.length > 0 && (
          <button
            onClick={() => setShowManage(!showManage)}
            className="min-h-11 shrink-0 border border-line-light px-2.5 text-xs text-ink-2 hover:bg-paper-3 hover:text-ink transition-colors motion-reduce:transition-none flex items-center gap-1.5"
          >
            <Settings className="w-3 h-3" />
            {showManage ? 'Done' : 'Manage'}
          </button>
        )}
      </div>

      {/* Saved contact choices */}
      <div className="flex gap-2 overflow-x-auto py-1 scrollbar-hide">
        {templates.map((template) => (
          <div key={template.id} className="flex shrink-0 items-stretch">
            <motion.button
              type="button"
              onClick={() => !showManage && handleApplyTemplate(template)}
              className={cn(
                "min-h-11 flex-shrink-0 px-3 py-2.5 rounded-none border text-sm font-medium transition-colors motion-reduce:transition-none touch-manipulation",
                appliedTemplateId === template.id
                  ? "border-ember bg-ember/10 text-ink"
                  : template.is_default
                  ? "border-ember bg-ember/10 text-ink"
                  : "border-line-light bg-paper-2 text-ink hover:bg-paper-3"
              )}
            >
              <span className="flex items-center gap-1.5">
                {template.is_default && <Star className="w-3 h-3 text-ink-2" />}
                {appliedTemplateId === template.id && <Check aria-hidden="true" className="text-ember w-3 h-3" />}
                {template.name}
              </span>

            </motion.button>

            {/* Delete button (visible in manage mode) */}
            {showManage && (
              <motion.button
                initial={false}
                animate={{ opacity: 1 }}
                onClick={(e) => handleDeleteTemplate(template.id, e)}
                type="button"
                aria-label={`Delete ${template.name}`}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-l-0 border-line-light bg-paper text-danger transition-colors motion-reduce:transition-none hover:bg-danger/10"
              >
                <Trash2 className="w-4 h-4 text-danger" />
              </motion.button>
            )}
          </div>
        ))}

        {/* Save Current Button */}
        {hasContactsToSave && (
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="min-h-11 flex-shrink-0 px-3 py-2.5 rounded-none border border-dashed border-line-light text-sm text-ink-2 hover:border-ink hover:text-ink hover:bg-paper-3 transition-colors motion-reduce:transition-none flex items-center gap-1.5"
          >
            <Plus className="w-3 h-3" />
            Save Current
          </button>
        )}
      </div>

      {/* Helper text */}
      {templates.length === 0 && hasContactsToSave && (
        <p className="text-sm leading-relaxed text-ink-2 mt-2">
          Fill in contacts below, then save as a template for quick reuse
        </p>
      )}

      {/* Save Template Modal */}
      <SaveTemplateModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSave={handleSaveTemplate}
        isSaving={isSaving}
      />
    </div>
  );
}

export default ContactTemplatePicker;
