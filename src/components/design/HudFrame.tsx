import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface HudFrameProps {
  children: ReactNode;
  header?: ReactNode;
  ticks?: boolean;
  as?: 'div' | 'section' | 'article';
  className?: string;
}

const TICKS = [
  '-left-px -top-px border-l border-t',
  '-right-px -top-px border-r border-t',
  '-bottom-px -left-px border-b border-l',
  '-bottom-px -right-px border-b border-r',
];

/** Hairline frame with optional mono header strip and 8px corner ticks. */
export function HudFrame({ children, header, ticks = true, as = 'div', className }: HudFrameProps) {
  const Tag = as;
  return (
    <Tag
      className={cn(
        'relative border border-[var(--line-dark)] bg-[var(--surface-1)] text-[var(--bone)] transition-colors duration-[var(--dur-base)] hover:border-[var(--bone-3)]',
        className,
      )}
    >
      {ticks
        ? TICKS.map((pos) => (
            <span
              key={pos}
              aria-hidden="true"
              className={cn('pointer-events-none absolute h-2 w-2 border-[var(--verdant)]', pos)}
            />
          ))
        : null}
      {header ? (
        <div className="type-instrument border-b border-[var(--line-dark)] px-4 py-2 text-[var(--bone-3)]">
          {header}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}
