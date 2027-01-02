/**
 * SectionLabel — Canopy eyebrow heading for dashboard zones.
 *
 * Mono, uppercase, tracked instrument label with a hairline leader that runs to
 * the trailing action slot. Optional count chip. The `tone` prop keeps the
 * legacy role names but resolves them to Canopy tokens.
 */

import type { ReactNode } from 'react';

export type SectionLabelTone =
  | 'rose'
  | 'gold'
  | 'emerald'
  | 'blue'
  | 'purple'
  | 'neutral';

const TONE_TEXT: Record<SectionLabelTone, string> = {
  rose: 'text-bone-2',
  gold: 'text-bone-2',
  emerald: 'text-bone-2',
  blue: 'text-bone-2',
  purple: 'text-bone-2',
  neutral: 'text-bone-2',
};

interface SectionLabelProps {
  children: ReactNode;
  /** Optional small count chip rendered after the label. */
  count?: number;
  /** Optional trailing content (right-aligned). */
  action?: ReactNode;
  className?: string;
  /** Accent tone for the label text. Defaults to rose (Safety Officer). */
  tone?: SectionLabelTone;
}

export default function SectionLabel({
  children,
  count,
  action,
  className = '',
  tone = 'rose',
}: SectionLabelProps) {
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-3 ${className}`}>
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 bg-bone-2" />
      <p className={`min-w-0 break-words font-mono text-[11px] uppercase tracking-[0.12em] ${TONE_TEXT[tone]}`}>
        {children}
      </p>
      {count != null && (
        <span className="rounded-none border border-line-dark bg-surface-2 px-2 py-1 font-mono text-[11px] tabular-nums text-bone-2">
          {count}
        </span>
      )}
      <span aria-hidden className="h-px min-w-3 flex-1 bg-line-dark" />
      {action != null && <div className="min-w-0 max-w-full [&_a]:min-h-11 [&_button]:min-h-11">{action}</div>}
    </div>
  );
}
