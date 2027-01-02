/**
 * PowerSafeTrainingOverlay
 *
 * Full-page overlay displaying Power Safe Training instructions and iLevel LMS link.
 * Accessible: Escape to close, click-outside to close, scroll lock when open.
 * No access restrictions - available to all users on Resources page.
 * Optimized for mobile screens.
 */

import { useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Shield, CheckCircle2, Copy, Check, StickyNote } from 'lucide-react';
import { useModalOverlay } from '../../hooks/useModalOverlay';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface PowerSafeTrainingOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onPinStickyNote?: () => void;
}

const TRAINING_COURSES = [
  'T&D Baseline',
  'Human Performance',
  'Active Shooter Awareness',
  'T&D Annual Specifics',
  'Observe/Spotter',
  'Temporary Traffic Control',
  'Vegetation Specifics',
];

const USERNAME = 'attsinc';
const PASSWORD = 'employeetrain';
const TRAINING_URL = 'https://training.ilevel.org/Applications/AllianceLMS/Login';

// Detect if device is mobile
function useIsMobile() {
  return useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 640 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  }, []);
}

function CopyButton({ text, label, compact = false }: { text: string; label: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [text]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 border border-line-light bg-paper text-ink font-medium hover:bg-paper-3 hover:border-line-light transition-colors duration-150 motion-reduce:transition-none touch-manipulation focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember ${
        compact ? 'px-3 py-2 font-mono text-[11px] min-w-[52px]' : 'px-3 py-2 font-mono text-[11px]'
      }`}
      aria-label={`Copy ${label}`}
    >
      {copied ? (
        <>
          <Check className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          {!compact && <span>Copied!</span>}
        </>
      ) : (
        <>
          <Copy className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          {!compact && <span>Copy</span>}
        </>
      )}
    </button>
  );
}

export function PowerSafeTrainingOverlay({ isOpen, onClose, onPinStickyNote }: PowerSafeTrainingOverlayProps) {
  const isMobile = useIsMobile();
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 100 });

  const handlePinAndOpen = useCallback(() => {
    if (isMobile) {
      // On mobile, just open in new tab (popups don't work well)
      window.open(TRAINING_URL, '_blank');
    } else {
      // On desktop, open popup window
      const width = Math.min(1200, Math.floor(window.screen.width * 0.65));
      const height = Math.min(900, Math.floor(window.screen.height * 0.85));
      const left = window.screen.width - width - 20;
      const top = Math.floor((window.screen.height - height) / 2);
      const features = `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=yes,status=yes,resizable=yes,scrollbars=yes`;
      window.open(TRAINING_URL, 'PowerSafeTraining', features);
    }
    onPinStickyNote?.();
  }, [onPinStickyNote, isMobile]);

  const content = (
    <AnimatePresence>
      {isOpen && <motion.div
        key="power-safe-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 flex items-center justify-center bg-void/80 p-5 text-bone sm:p-8"
        style={{ zIndex }}
        transition={{ duration: 0.15 }}
        onClick={onClose}
        aria-hidden
      >
        {/* Opaque training dialog */}
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="power-safe-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="relative flex max-h-[90dvh] w-full max-w-xl flex-col border border-line-dark bg-surface-1"
          onClick={(e) => e.stopPropagation()}
        >
            <FrameTicks />

            {/* Header - more compact on mobile */}
            <div className="relative flex items-center justify-between px-5 py-5 border-b border-line-dark bg-surface-2 flex-shrink-0">
              <div className="min-w-0 flex-1 pr-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-3 sm:py-1 border border-line-dark font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">
                    <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-bone-2" />
                    TRAINING
                  </span>
                </div>
                <h2
                  id="power-safe-title"
                  className="type-novel text-2xl text-bone sm:text-3xl"
                >
                  Power Safe <span className="type-editorial-alt">Training</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-11 w-11 border border-line-dark text-bone-2 flex items-center justify-center hover:bg-surface-2 hover:text-bone-2 transition-colors duration-150 motion-reduce:transition-none touch-manipulation flex-shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden />
              </button>
            </div>

            {/* Content - Scrollable, compact on mobile */}
            <div className="relative min-h-0 flex-1 overflow-y-auto bg-paper px-5 py-5 text-ink">
              {/* Action buttons */}
              <div className="mb-4 sm:mb-5 space-y-2 sm:space-y-3">
                <a
                  href={TRAINING_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-11 w-full items-center justify-center gap-2 border border-ember bg-ember px-4 py-3 text-sm font-semibold text-void transition-colors hover:bg-ember/90 motion-reduce:transition-none"
                >
                  <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
                  Open Training Portal
                </a>

                {onPinStickyNote && (
                  <button
                    type="button"
                    onClick={handlePinAndOpen}
                    className="flex min-h-11 items-center justify-center gap-2 w-full py-2.5 sm:py-3 px-3 bg-paper-2 border border-line-light text-ink-2 text-sm font-medium hover:bg-paper-2 transition-colors duration-150 motion-reduce:transition-none touch-manipulation"
                  >
                    <StickyNote className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    {isMobile ? 'Open + Show Credentials' : 'Open Portal + Pin Credentials'}
                  </button>
                )}
              </div>

              {/* Credentials box - compact */}
              <div className="mb-4 sm:mb-5 p-3 bg-paper-2 border border-line-light">
                <p className="text-[11px] text-ink-2 uppercase mb-2 font-mono font-medium tracking-[0.12em]">Login Credentials</p>
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-all font-mono text-xs sm:text-sm">
                      <span className="text-ink-2">User:</span>{' '}
                      <span className="text-ink font-semibold">{USERNAME}</span>
                    </span>
                    <CopyButton text={USERNAME} label="username" compact={isMobile} />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 break-all font-mono text-xs sm:text-sm">
                      <span className="text-ink-2">Pass:</span>{' '}
                      <span className="text-ink font-semibold">{PASSWORD}</span>
                    </span>
                    <CopyButton text={PASSWORD} label="password" compact={isMobile} />
                  </div>
                </div>
              </div>

              {/* Instructions - compact numbered list */}
              <div className="space-y-3 sm:space-y-4">
                <h3 className="text-[11px] text-ink-2 uppercase font-mono font-medium tracking-[0.12em]">
                  Steps
                </h3>

                <ol className="space-y-2 sm:space-y-2.5 text-ink-2 text-sm">
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">1</span>
                    <span className="pt-0.5">Click the link above to open iLevel LMS.</span>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">2</span>
                    <span className="pt-0.5">Click <strong className="text-ink-2">Login</strong> (top right).</span>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">3</span>
                    <span className="pt-0.5">Select <strong className="text-ink-2">"Take web-based training"</strong>.</span>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">4</span>
                    <span className="pt-0.5">Enter credentials above, click <strong className="text-ink-2">"Open curriculum"</strong>.</span>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">5</span>
                    <span className="pt-0.5">Enter your social security number.</span>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">6</span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <span className="block mb-2">Complete these courses:</span>
                      <div className="grid grid-cols-1 gap-1.5">
                        {TRAINING_COURSES.map((course, index) => (
                          <div
                            key={course}
                            className="flex items-center gap-1.5 py-3 px-3 bg-paper-2 border border-line-light"
                          >
                            <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-ink-2 flex-shrink-0" />
                            <span className="text-[11px] sm:text-xs text-ink-2">
                              <span className="text-ink-2">{index + 1}.</span> {course}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </li>
                  <li className="flex gap-2 sm:gap-3">
                    <span className="flex-shrink-0 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] font-bold text-ink-2">7</span>
                    <span className="pt-0.5">Exit when all are completed.</span>
                  </li>
                </ol>
              </div>
            </div>

            {/* Footer - minimal on mobile */}
            <div className="relative px-5 py-3 sm:py-4 border-t border-line-dark bg-surface-2 flex-shrink-0">
              <p className="text-[11px] text-bone-2 text-center">
                Tap outside or press ESC to close
              </p>
            </div>
          </motion.div>
        </motion.div>}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

/**
 * PowerSafeStickyNote - Floating credentials panel
 */
interface PowerSafeStickyNoteProps {
  isVisible: boolean;
  onClose: () => void;
}

// Inline copy field with tap-to-copy functionality
function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = value;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [value]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="group flex min-h-11 items-center gap-2 w-full border border-line-light bg-paper p-3 text-ink hover:bg-paper-3 transition-colors duration-150 motion-reduce:transition-none touch-manipulation text-left"
    >
      <div className="flex-1 min-w-0">
        <p className="text-[11px] uppercase text-ink-2 mb-0.5 font-mono font-medium tracking-[0.12em]">{label}</p>
        <p className="font-mono text-sm text-ink font-semibold truncate">{value}</p>
      </div>
      <div className={`flex items-center justify-center w-7 h-7  transition-colors duration-150 motion-reduce:transition-none ${
        copied
          ? 'bg-paper-3 text-ink'
          : 'bg-paper-3 text-ink-2 group-hover:bg-paper-3'
      }`}>
        {copied ? (
          <Check className="w-3.5 h-3.5" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </div>
    </button>
  );
}

export function PowerSafeStickyNote({ isVisible, onClose }: PowerSafeStickyNoteProps) {
  const isMobile = useIsMobile();

  const handleOpenPortal = useCallback(() => {
    if (isMobile) {
      window.open(TRAINING_URL, '_blank');
    } else {
      const width = Math.min(1200, Math.floor(window.screen.width * 0.65));
      const height = Math.min(900, Math.floor(window.screen.height * 0.85));
      const left = window.screen.width - width - 20;
      const top = Math.floor((window.screen.height - height) / 2);
      const features = `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=yes,status=yes,resizable=yes,scrollbars=yes`;
      window.open(TRAINING_URL, 'PowerSafeTraining', features);
    }
  }, [isMobile]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed bottom-safe-20 left-5 right-5 z-40 border border-line-dark bg-surface-1 text-bone sm:bottom-4 sm:left-8 sm:right-auto sm:w-72 overflow-hidden"
        >
          <FrameTicks />

          {/* Header */}
          <div className="relative flex items-center justify-between px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 flex items-center justify-center">
                <Shield className="w-3.5 h-3.5 text-bone-2" />
              </div>
              <span className="type-novel text-lg text-bone">Power Safe</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-11 w-11 text-bone-2 flex items-center justify-center hover:bg-surface-2 hover:text-bone transition-colors duration-150 motion-reduce:transition-none touch-manipulation"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="relative px-3.5 pb-3.5 space-y-2">
            {/* Credentials - tap to copy */}
            <CopyField label="Username" value={USERNAME} />
            <CopyField label="Password" value={PASSWORD} />

            {/* Open portal button */}
            <button
              type="button"
              onClick={handleOpenPortal}
              className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 border border-ember bg-ember px-4 py-2.5 text-sm font-semibold text-void transition-colors hover:bg-ember/90 motion-reduce:transition-none"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Training Portal
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default PowerSafeTrainingOverlay;
