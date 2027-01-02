/**
 * WidgetHeader — shared premium header for dashboard widget cards.
 *
 * Standardizes the icon chip + title (+ optional trailing action/value) row so
 * every card on a dashboard reads with the same hierarchy. Neutral instrument
 * chrome leaves signal colors available for status and selection.
 * Keeps the title in an <h3> so existing text-based tests and
 * the accessibility tree are unchanged.
 */

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface WidgetHeaderProps {
  title: string;
  icon?: LucideIcon;
  /** Tailwind text color for the icon. */
  iconClassName?: string;
  /** Tailwind bg/border classes for the icon chip. */
  chipClassName?: string;
  /** Optional right-aligned content (value, badge, button). */
  action?: ReactNode;
  /** Extra classes for the wrapper. */
  className?: string;
}

export default function WidgetHeader({
  title,
  icon: Icon,
  iconClassName = 'text-bone-2',
  chipClassName = 'bg-surface-2 border-line-dark',
  action,
  className = '',
}: WidgetHeaderProps) {
  return (
    <div className={`mb-4 flex min-w-0 flex-wrap items-center gap-2.5 border-b border-line-dark pb-4 ${className}`}>
      {Icon && (
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-none border ${chipClassName}`}
          aria-hidden
        >
          <Icon className={`w-4 h-4 ${iconClassName}`} />
        </div>
      )}
      <h3 className="type-novel min-w-0 flex-1 break-words text-lg leading-tight text-bone">{title}</h3>
      {action != null && <div className="min-w-0 max-w-full [&_a]:min-h-11 [&_button]:min-h-11">{action}</div>}
    </div>
  );
}

/** Shared four-corner instrument frame for dashboard panels. */
export function WidgetFrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}
