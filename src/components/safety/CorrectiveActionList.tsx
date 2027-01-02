/**
 * CorrectiveActionList - Table/list of corrective actions with filtering
 *
 * Self-contained with own data fetching. Props: incidentId? for incident detail or none for dashboard.
 */

import { useState, useMemo } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { useCorrectiveActions } from '../../hooks/queries/useCorrectiveActions';
import { useUsersQuery } from '../../hooks/queries/useUsersQuery';
import type { CorrectiveAction, ActionStatus } from '../../types/correctiveAction';
import CorrectiveActionForm from './CorrectiveActionForm';
import { format, parseISO } from 'date-fns';
import { cn } from '../../lib/utils';
import { useDashboardCardTheme } from '../../contexts/dashboardCardTheme';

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

type StatusFilter = 'all' | 'open' | 'overdue' | 'completed' | 'verified';

const STATUS_LABELS: Record<ActionStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  completed: 'Completed',
  verified: 'Verified',
  overdue: 'Overdue',
};

const STATUS_STYLES: Record<ActionStatus, string> = {
  open: 'bg-paper text-ink border-line-light',
  in_progress: 'bg-paper text-ink border-line-light',
  completed: 'bg-paper text-ink border-line-light',
  verified: 'bg-paper text-ink border-line-light',
  overdue: 'bg-paper text-[#A32228] border-danger/40',
};

interface CorrectiveActionListProps {
  incidentId?: string | null;
  className?: string;
}

export default function CorrectiveActionList({ incidentId, className = '' }: CorrectiveActionListProps) {
  const { cardClass } = useDashboardCardTheme();
  const { data: actions, isLoading } = useCorrectiveActions(incidentId);
  const { data: users } = useUsersQuery();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<CorrectiveAction | null>(null);
  const [showForm, setShowForm] = useState(false);

  const userMap = useMemo(() => {
    const m = new Map<string, string>();
    users?.forEach((u) => m.set(u.user_id, u.full_name ?? u.email ?? u.user_id));
    return m;
  }, [users]);

  const filtered = useMemo(() => {
    const list = actions ?? [];
    if (filter === 'all') return list;
    if (filter === 'open') return list.filter((a) => a.status === 'open' || a.status === 'in_progress');
    if (filter === 'overdue') return list.filter((a) => a.is_overdue);
    if (filter === 'completed') return list.filter((a) => a.status === 'completed');
    if (filter === 'verified') return list.filter((a) => a.status === 'verified');
    return list;
  }, [actions, filter]);

  const handleRowClick = (a: CorrectiveAction) => {
    setSelected(a);
    setShowForm(true);
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setSelected(null);
  };

  const handleSuccess = () => {
    handleCloseForm();
  };

  if (isLoading) {
    return (
      <div className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone flex items-center justify-center py-8', className)}>
        <FrameTicks /><Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-bone-2" aria-hidden /><span className="ml-3 font-mono text-[11px] uppercase tracking-wide text-bone-2">Loading actions</span>
      </div>
    );
  }

  const list = filtered;

  return (
    <div className={cn(cardClass, 'relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none mx-auto max-w-[1320px] space-y-4 px-5 py-5 sm:px-8', className)}>
      <FrameTicks />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'open', 'overdue', 'completed', 'verified'] as StatusFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'min-h-[44px] px-3 py-1.5 rounded-none font-mono text-[11px] uppercase tracking-wide border transition-colors motion-reduce:transition-none',
                filter === f
                  ? 'bg-ember/10 border-ember text-ember'
                  : 'border-line-dark text-bone-2 hover:bg-surface-2'
              )}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setShowForm(true);
          }}
          className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <Plus className="w-4 h-4" />
          Add Action
        </button>
      </div>

      {list.length === 0 ? (
        <div className="border border-dashed border-line-dark py-8 px-4 space-y-2">
          {(actions?.length ?? 0) === 0 ? (
            <>
              <p className="text-sm text-bone-2">No corrective actions yet.</p>
              <p className="text-xs text-bone-2">Create one to track safety improvements.</p>
            </>
          ) : (
            <>
              <p className="text-sm text-bone-2">No actions match this filter.</p>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="min-h-11 text-xs text-bone hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ember rounded-none"
              >
                Show all actions
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="min-w-0 rounded-none border border-line-light bg-paper text-ink">
          <table className="block w-full text-left md:table md:table-fixed">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-line-light bg-paper-2">
                <th className="px-4 py-3 font-mono text-[11px] font-medium text-ink-2 uppercase tracking-wide">Description</th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium text-ink-2 uppercase tracking-wide">Type</th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium text-ink-2 uppercase tracking-wide">Assigned To</th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium text-ink-2 uppercase tracking-wide">Due Date</th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium text-ink-2 uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {list.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => handleRowClick(a)}
                  tabIndex={0}
                  onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleRowClick(a); } }}
                  aria-label={a.description}
                  className="block min-h-11 border-b border-line-light py-3 last:border-b-0 hover:bg-paper-3 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember md:table-row md:py-0"
                >
                  <td data-label="Description" className="flex min-h-11 min-w-0 items-start justify-between gap-4 [overflow-wrap:anywhere] px-4 py-2 text-sm text-ink before:shrink-0 before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] md:table-cell md:py-4 md:before:hidden">{a.description}</td>
                  <td data-label="Type" className="flex min-h-11 min-w-0 items-start justify-between gap-4 [overflow-wrap:anywhere] px-4 py-2 text-sm text-ink before:shrink-0 before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] md:table-cell md:py-4 md:before:hidden">{a.action_type.replace('_', ' ')}</td>
                  <td data-label="Assigned to" className="flex min-h-11 min-w-0 items-start justify-between gap-4 [overflow-wrap:anywhere] px-4 py-2 text-sm text-ink before:shrink-0 before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] md:table-cell md:py-4 md:before:hidden">{a.assigned_to ? userMap.get(a.assigned_to) ?? '—' : '—'}</td>
                  <td data-label="Due date" className="flex min-h-11 min-w-0 items-start justify-between gap-4 [overflow-wrap:anywhere] px-4 py-2 text-sm text-ink before:shrink-0 before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] md:table-cell md:py-4 md:before:hidden">{format(parseISO(a.due_date), 'MMM d, yyyy')}</td>
                  <td data-label="Status" className="flex min-h-11 min-w-0 items-start justify-between gap-4 [overflow-wrap:anywhere] px-4 py-2 text-sm text-ink before:shrink-0 before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] md:table-cell md:py-4 md:before:hidden">
                    <span
                      className={cn(
                        'inline-flex shrink-0 px-2 py-1 rounded-none font-mono text-[11px] font-medium border',
                        STATUS_STYLES[a.is_overdue ? 'overdue' : a.status]
                      )}
                    >
                      {a.is_overdue ? 'Overdue' : STATUS_LABELS[a.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <CorrectiveActionForm
          incidentId={incidentId}
          action={selected ?? undefined}
          onClose={handleCloseForm}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  );
}
