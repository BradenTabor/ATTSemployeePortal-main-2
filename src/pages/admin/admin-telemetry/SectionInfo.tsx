/**
 * SectionInfo — small "(i)" toggle that reveals a plain-language explanation of
 * a telemetry section so non-technical admins understand what they're looking at.
 *
 * Self-contained: renders the trigger button plus an animated popover and a
 * click-away backdrop. The popover anchors to the nearest positioned ancestor
 * (mark the section header `relative`) and spans its full width via
 * `left-0 right-0`, which keeps it on-screen on every viewport without manual
 * positioning math. Closes on the trigger, the backdrop, or Escape.
 */

import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SectionInfoTone = 'emerald' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral';

const NEUTRAL_TONE = {
  button: 'text-bone-2 border-line-dark hover:text-bone hover:bg-surface-3',
  border: 'border-line-dark',
  title: 'text-bone',
};

// Keep callers' semantic tones while giving every help surface the same chrome.
const TONE: Record<SectionInfoTone, typeof NEUTRAL_TONE> = {
  emerald: NEUTRAL_TONE,
  blue: NEUTRAL_TONE,
  amber: NEUTRAL_TONE,
  red: NEUTRAL_TONE,
  purple: NEUTRAL_TONE,
  neutral: NEUTRAL_TONE,
};

export function TelemetryFrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

interface SectionInfoProps {
  /** Heading shown at the top of the popover (also used for the trigger's aria-label). */
  title: string;
  /** Plain-language explanation. */
  children: ReactNode;
  tone?: SectionInfoTone;
  /** Override the trigger's accessible label (defaults to `About <title>`). */
  label?: string;
  className?: string;
}

export function SectionInfo({ title, children, tone = 'neutral', label, className }: SectionInfoProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const t = TONE[tone];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label ?? `About ${title}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={cn(
          'relative shrink-0 inline-flex min-h-11 min-w-11 items-center justify-center rounded-none border transition-colors motion-reduce:transition-none',
          'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
          t.button,
          open && 'border-ember bg-ember/10 text-ember',
          className,
        )}
      >
        <Info className="h-4 w-4" aria-hidden />
      </button>

      <AnimatePresence>
        {open && (
          <Fragment key="section-info">
            {/* Click-away backdrop */}
            <button
              type="button"
              aria-hidden
              tabIndex={-1}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <motion.div
              id={panelId}
              role="region"
              aria-label={title}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className={cn(
                'absolute left-0 right-0 top-full mt-2 z-50 min-w-0 rounded-none border p-4 text-bone [overflow-wrap:anywhere]',
                'bg-surface-2',
                t.border,
              )}
            >
              <TelemetryFrameTicks />
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <p className={cn('pt-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em]', t.title)}>
                  {title}
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-dark text-bone-2 hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ember"
                >
                  <X className="w-3.5 h-3.5" aria-hidden />
                </button>
              </div>
              <div className="space-y-2 text-sm leading-relaxed text-bone-2 [&_b]:font-semibold [&_b]:text-bone">
                {children}
              </div>
            </motion.div>
          </Fragment>
        )}
      </AnimatePresence>
    </>
  );
}

export default SectionInfo;
