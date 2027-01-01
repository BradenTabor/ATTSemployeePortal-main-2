import { memo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, User } from 'lucide-react';
import { useModalOverlay } from '../hooks/useModalOverlay';

interface Announcement {
  id: string;
  title: string;
  message: string;
  author: string | null;
  date: string;
  created_at: string;
}

interface AnnouncementDetailModalProps {
  announcement: Announcement | null;
  isOpen: boolean;
  onClose: () => void;
  formatDate: (date: string) => string;
}

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';

function AnnouncementDetailModalComponent({
  announcement,
  isOpen,
  onClose,
  formatDate,
}: AnnouncementDetailModalProps) {
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 100 });

  const content = (
    <AnimatePresence>
      {isOpen && announcement && (
        <motion.div
          key="announcement-detail"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 flex items-center justify-center bg-void/[0.72] p-4 sm:p-6"
          style={{ zIndex }}
          onClick={onClose}
        >
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="announcement-detail-modal-title"
            tabIndex={-1}
            initial={false}
            className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl min-w-0 flex-col border border-line-dark bg-surface-2 text-bone"
            onClick={(e) => e.stopPropagation()}
          >
            <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px z-10 h-2 w-2 border-l border-t border-bone" />
            <span aria-hidden="true" className="pointer-events-none absolute -right-px -top-px z-10 h-2 w-2 border-r border-t border-bone" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -left-px z-10 h-2 w-2 border-b border-l border-bone" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px z-10 h-2 w-2 border-b border-r border-bone" />

            <div className="flex max-h-[35dvh] shrink-0 items-start justify-between gap-4 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
              <div className="min-w-0 flex-1">
                <p className="type-instrument text-bone-2">01 / Announcement</p>
                <h2 id="announcement-detail-modal-title" className="mt-3 break-words font-display text-[clamp(1.5rem,4vw,2rem)] font-semibold leading-tight tracking-[-0.03em]">
                  {announcement.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`${focusRing} flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:border-ember hover:bg-ember/10 hover:text-ember motion-reduce:transition-none`}
                aria-label="Close announcement"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            <div className="relative min-h-0 flex-1 overflow-y-auto border-y border-line-light bg-paper px-5 py-6 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ember sm:px-8 sm:py-8" tabIndex={0} aria-label="Announcement message">
              <span aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-2 w-2 border-l border-t border-ink" />
              <span aria-hidden="true" className="pointer-events-none absolute right-0 top-0 h-2 w-2 border-r border-t border-ink" />
              <div className="max-w-[68ch] whitespace-pre-wrap break-words text-base leading-relaxed [overflow-wrap:anywhere]">
                {announcement.message}
              </div>
            </div>

            <div className="shrink-0 space-y-4 px-5 py-5 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-dark bg-void font-display text-lg">
                    {announcement.author ? announcement.author.charAt(0).toUpperCase() : 'A'}
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-1.5 text-sm text-bone-2">
                      <User className="h-3.5 w-3.5" aria-hidden="true" /> Originator
                    </div>
                    <p className="break-words text-sm font-semibold">{announcement.author || 'ATTS Leadership'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-bone-2">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{formatDate(announcement.created_at)}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-4">
                <p className="hidden text-sm text-bone-2 sm:block">Tap outside or press <kbd className="border border-line-dark bg-surface-1 px-1.5 py-1 font-mono text-[11px]">ESC</kbd> to close</p>
                <button
                  type="button"
                  onClick={onClose}
                  className={`${focusRing} min-h-11 w-full border border-ember bg-ember px-5 py-2.5 text-sm font-semibold text-void transition-colors hover:bg-ember/90 disabled:cursor-not-allowed disabled:border-line-dark disabled:bg-surface-3 disabled:text-bone-2 motion-reduce:transition-none sm:ml-auto sm:w-auto`}
                >
                  Close message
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

export const AnnouncementDetailModal = memo(AnnouncementDetailModalComponent);
export default AnnouncementDetailModal;
