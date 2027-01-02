/**
 * DuplicateIncidentWarning - Displays potential duplicate incidents with new/link options
 *
 * Companion to useDuplicateIncidentCheck. Shows matches and lets user choose
 * "This is a new case" (dismiss) or "Link to existing case #[number]" (returns selected case ID).
 */

import { AlertTriangle } from 'lucide-react';
import type { DuplicateMatch } from '../../hooks/queries/useDuplicateIncidentCheck';
import { format, parseISO } from 'date-fns';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface DuplicateIncidentWarningProps {
  matches: DuplicateMatch[];
  onDismiss: () => void;
  onLinkToCase: (caseId: string) => void;
  className?: string;
}

export default function DuplicateIncidentWarning({
  matches,
  onDismiss,
  onLinkToCase,
  className = '',
}: DuplicateIncidentWarningProps) {
  if (!matches || matches.length === 0) return null;

  const primary = matches[0];

  return (
    <div
      className={`relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone border-l-ember p-5 ${className}`}
      role="alert"
    >
      <FrameTicks />
      <div className="flex gap-3">
        <AlertTriangle className="w-5 h-5 text-ember shrink-0 mt-0.5" aria-hidden />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-bone mb-3">
            A similar incident was recorded for this employee on{' '}
            {format(parseISO(primary.incident_date), 'MMM d, yyyy')} (Case #{primary.case_number}).
            Is this a new case or a continuation?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed break-words text-left"
            >
              This is a new case
            </button>
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onLinkToCase(m.id)}
                className="min-h-11 inline-flex items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed break-words text-left"
              >
                Link to existing case #{m.case_number}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
