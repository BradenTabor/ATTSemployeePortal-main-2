import { memo, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion, MotionConfig } from 'framer-motion';
import { X, Download, Share2, FileText, Table2, FileSpreadsheet, Loader2, AlertTriangle } from 'lucide-react';
import {
  JSA_SECTIONS,
  type JsaSectionKey,
  type JsaExportOptions,
  BATCH_CAP,
  generateIndividualJsaPdf,
  generateBatchJsaPdf,
  exportJsaCsv,
  exportJsaExcel,
  buildJsaFilename,
  downloadBlob,
  shareOrDownload,
} from '../../lib/jsaIndividualExport';
import type { AdminJsaRow } from '../../pages/admin/admin-jsa/types';
import { useAuth } from '../../contexts/AuthContext';
import { logger } from '../../lib/logger';
import { useModalOverlay } from '../../hooks/useModalOverlay';

type ExportFormat = 'pdf' | 'csv' | 'xlsx';

interface JsaExportModalProps {
  records: AdminJsaRow[];
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: ExportFormat; label: string; icon: React.ReactNode }> = [
  { id: 'pdf', label: 'PDF', icon: <FileText className="w-4 h-4" aria-hidden /> },
  { id: 'csv', label: 'CSV', icon: <Table2 className="w-4 h-4" aria-hidden /> },
  { id: 'xlsx', label: 'Excel', icon: <FileSpreadsheet className="w-4 h-4" aria-hidden /> },
];

const modalVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
};

const modalTransition = { duration: 0.15 };

function JsaExportModalInner({ records, onClose }: JsaExportModalProps) {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 100 });
  const isBatch = records.length > 1;
  const isOverCap = records.length > BATCH_CAP;
  const canShare = typeof navigator.share === 'function';

  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('pdf');
  const [enabledSections, setEnabledSections] = useState<Set<JsaSectionKey>>(
    () => new Set(JSA_SECTIONS.map(s => s.key)),
  );
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const record = records[0];
  const exportedBy = user?.email || '';

  const toggleSection = useCallback((key: JsaSectionKey) => {
    setEnabledSections(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setEnabledSections(prev => {
      if (prev.size === JSA_SECTIONS.length) return new Set<JsaSectionKey>();
      return new Set(JSA_SECTIONS.map(s => s.key));
    });
  }, []);

  const options: JsaExportOptions = useMemo(
    () => ({ sections: enabledSections }),
    [enabledSections],
  );

  const handleExport = useCallback(async (share: boolean) => {
    if (isOverCap || exporting) return;
    setExporting(true);
    setError(null);

    try {
      if (selectedFormat === 'csv') {
        exportJsaCsv(records, exportedBy);
      } else if (selectedFormat === 'xlsx') {
        await exportJsaExcel(records, exportedBy);
      } else {
        const blob = isBatch
          ? await generateBatchJsaPdf(records, options, exportedBy)
          : await generateIndividualJsaPdf(record, options, exportedBy);

        const filename = buildJsaFilename('pdf', isBatch ? undefined : record, isBatch ? records.length : undefined);

        if (share) {
          await shareOrDownload(blob, filename, 'application/pdf', `JSA Report — ${record.work_location || 'Export'}`);
        } else {
          downloadBlob(blob, filename);
        }
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed. Please try again.';
      logger.error('[JsaExportModal] Export failed', err);
      setError(msg);
    } finally {
      setExporting(false);
    }
  }, [isOverCap, exporting, selectedFormat, records, exportedBy, isBatch, options, record, onClose]);

  // Preview info
  const locationPreview = isBatch
    ? records.slice(0, 3).map(r => r.work_location || 'Unknown').join(', ') + (records.length > 3 ? ` +${records.length - 3} more` : '')
    : record.work_location || 'Unknown Location';

  return createPortal(
    <MotionConfig reducedMotion="user">
    <AnimatePresence>
      {/* Backdrop */}
      <motion.div
        key="jsa-export-backdrop"
        style={{ zIndex }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={modalTransition}
        onClick={onClose}
        className="fixed inset-0 bg-void/80 z-50"
      />

      {/* Modal */}
      <motion.div
        key="jsa-export-modal"
        ref={modalRef}
        style={{ zIndex }}
        variants={modalVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        transition={modalTransition}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Export JSA"
        className="fixed z-50 inset-x-5 top-[5dvh] mx-auto w-auto max-w-md border border-line-dark bg-surface-1 text-bone sm:top-[10dvh]"
      >
        <span aria-hidden className="pointer-events-none absolute inset-0 z-10 text-bone/60">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </span>
        <div className="max-h-[85dvh] overflow-y-auto overscroll-contain sm:max-h-[80dvh]">
          <div className="p-5 space-y-4 [&_button]:focus-visible:outline [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-ember">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="type-novel mb-3 text-3xl leading-none text-bone">Field <em className="type-editorial-alt font-normal">archive.</em></h2>
                <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">
                  {isBatch ? `Export ${records.length} JSAs` : 'Export JSA'}
                </p>
                <p className="text-base font-bold tracking-tight text-bone mt-0.5 truncate">
                  {locationPreview}
                </p>
                {!isBatch && (
                  <p className="text-xs text-bone-2 mt-0.5">
                    {record.job_date || '—'} &middot; {record.user_name || 'Unknown'}
                  </p>
                )}
              </div>
              <motion.button
                type="button"
                onClick={onClose}
                whileTap={reduceMotion ? undefined : { opacity: 0.85 }}
                className="min-h-11 min-w-11 border border-line-dark bg-surface-2 p-2 text-bone-2 hover:text-bone hover:bg-surface-2 transition flex-shrink-0"
                aria-label="Close export modal"
              >
                <X className="w-4 h-4" aria-hidden />
              </motion.button>
            </div>

            {/* Batch cap warning */}
            {isOverCap && (
              <div className="flex items-start gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2.5 text-xs text-bone-2">
                <AlertTriangle className="w-4 h-4 text-bone-2 flex-shrink-0 mt-0.5" />
                <span>Select up to {BATCH_CAP} records for a single export. For larger exports, use the Admin bulk export.</span>
              </div>
            )}

            {/* Format selector */}
            <div className="space-y-1.5">
              <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Format</p>
              <div className="flex gap-1.5 rounded-none bg-surface-2 border border-line-dark p-1">
                {FORMAT_OPTIONS.map(opt => {
                  const isActive = selectedFormat === opt.id;
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedFormat(opt.id)}
                      whileTap={reduceMotion ? undefined : { opacity: 0.85 }}
                      className={`relative min-h-11 min-w-0 flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-none text-xs font-semibold transition-colors ${
                        isActive
                          ? 'text-ember'
                          : 'text-bone-2 hover:text-bone'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="format-indicator"
                          className="absolute inset-0 rounded-none border border-ember bg-ember/10"
                          transition={{ duration: reduceMotion ? 0 : 0.15 }}
                        />
                      )}
                      <span className="relative flex items-center gap-1.5">
                        {opt.icon}
                        {opt.label}
                      </span>
                      {opt.id === 'pdf' && !isBatch && (
                        <span className="sr-only">
                          Recommended
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Section toggles (PDF only) */}
            <AnimatePresence mode="wait">
              {selectedFormat === 'pdf' && (
                <motion.div
                  key="sections"
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={reduceMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={modalTransition}
                  className="overflow-hidden"
                >
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">Sections</p>
                      <button
                        type="button"
                        onClick={toggleAll}
                        className="min-h-11 px-2 font-mono text-[11px] text-bone-2 hover:text-ember focus-visible:outline-2 focus-visible:outline-ember"
                      >
                        {enabledSections.size === JSA_SECTIONS.length ? 'Deselect all' : 'Select all'}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {JSA_SECTIONS.map((sec, i) => {
                        const isOn = enabledSections.has(sec.key);
                        return (
                          <motion.button
                            key={sec.key}
                            type="button"
                            onClick={() => toggleSection(sec.key)}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.15, delay: reduceMotion ? 0 : i * 0.02 }}
                            whileTap={reduceMotion ? undefined : { opacity: 0.85 }}
                            className={`min-h-11 min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-none text-xs font-medium transition-colors motion-reduce:transition-none text-left ${
                              isOn
                                ? 'bg-ember/10 border border-ember text-ember'
                                : 'bg-surface-2 border border-line-dark text-bone-2'
                            }`}
                          >
                            <div className={`w-3.5 h-3.5 rounded-none flex items-center justify-center flex-shrink-0 transition-colors ${
                              isOn ? 'border border-ember text-ember' : 'border border-line-dark'
                            }`}>
                              {isOn && (
                                <svg className="w-2.5 h-2.5 text-ember" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                            <span className="break-words leading-snug">{sec.label}</span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Error */}
            {error && (
              <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-2 border-t border-line-dark pt-4">
              {canShare && selectedFormat === 'pdf' && (
                <motion.button
                  type="button"
                  onClick={() => handleExport(true)}
                  disabled={exporting || isOverCap || (selectedFormat === 'pdf' && enabledSections.size === 0)}
                  whileTap={reduceMotion ? undefined : { opacity: 0.85 }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-none border border-ember bg-ember text-void hover:bg-ember/90 text-sm font-semibold transition-colors motion-reduce:transition-none disabled:border disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : <Share2 className="w-4 h-4" aria-hidden />}
                  Share
                </motion.button>
              )}

              <motion.button
                type="button"
                onClick={() => handleExport(false)}
                disabled={exporting || isOverCap || (selectedFormat === 'pdf' && enabledSections.size === 0)}
                whileTap={reduceMotion ? undefined : { opacity: 0.85 }}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-none text-sm font-semibold transition-colors motion-reduce:transition-none disabled:border disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] ${
                  canShare && selectedFormat === 'pdf'
                    ? 'flex-1 border border-line-dark bg-surface-2 text-bone hover:border-ember'
                    : 'flex-1 border border-ember bg-ember text-void hover:bg-ember/90'
                }`}
              >
                {exporting ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : <Download className="w-4 h-4" aria-hidden />}
                Download
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
    </MotionConfig>,
    document.body,
  );
}

const JsaExportModal = memo(JsaExportModalInner);
export default JsaExportModal;
