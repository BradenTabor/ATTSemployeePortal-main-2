import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type EyebrowTone = 'verdant' | 'ember' | 'blueprint' | 'muted' | 'ink';

export interface EyebrowProps {
  children: ReactNode;
  index?: string;
  tone?: EyebrowTone;
  className?: string;
}

const TONE_CLASS: Record<EyebrowTone, string> = {
  verdant: 'text-[var(--verdant)]',
  ember: 'text-[var(--ember)]',
  blueprint: 'text-[var(--blueprint)]',
  muted: 'text-[var(--bone-3)]',
  ink: 'text-[var(--ink)]',
};

/** Numbered mono label, e.g. `01 / FIELD OPERATIONS`. */
export function Eyebrow({ children, index, tone = 'verdant', className }: EyebrowProps) {
  return (
    <span className={cn('type-instrument inline-flex items-center gap-2', TONE_CLASS[tone], className)}>
      {index ? (
        <>
          <span aria-hidden="false">{index}</span>
          <span aria-hidden="true">/</span>
        </>
      ) : null}
      <span>{children}</span>
    </span>
  );
}
