/**
 * CorrectiveActionForm - Modal form for creating/editing corrective actions (CAPA)
 * Rendered via createPortal to document.body so the overlay is above the layout scroll container.
 */

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, ChevronDown } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCreateCorrectiveAction, useUpdateCorrectiveActionStatus, useVerifyCorrectiveAction } from '../../hooks/queries/useCorrectiveActions';
import { useUsersQuery } from '../../hooks/queries/useUsersQuery';
import type { CorrectiveAction, ActionType, ActionStatus } from '../../types/correctiveAction';
import { toast } from '../../lib/toast';
import { cn } from '../../lib/utils';
import { Z } from "@/lib/zIndex";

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

const ACTION_TYPES: ActionType[] = ['immediate', 'short_term', 'long_term', 'systemic'];
interface CorrectiveActionFormProps {
  incidentId?: string | null;
  action?: CorrectiveAction | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function CorrectiveActionForm({ incidentId, action, onClose, onSuccess }: CorrectiveActionFormProps) {
  const { user } = useAuth();
  const { data: users } = useUsersQuery();
  const create = useCreateCorrectiveAction();
  const updateStatus = useUpdateCorrectiveActionStatus();
  const verify = useVerifyCorrectiveAction();

  const [description, setDescription] = useState(action?.description ?? '');
  const [actionType, setActionType] = useState<ActionType>(action?.action_type ?? 'short_term');
  const [assignedTo, setAssignedTo] = useState<string>(action?.assigned_to ?? '');
  const [dueDate, setDueDate] = useState(action?.due_date ?? '');
  const [completionNotes, setCompletionNotes] = useState(action?.completion_notes ?? '');
  const [verificationNotes, setVerificationNotes] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const [prevActionId, setPrevActionId] = useState(action?.id);
  if (action?.id !== prevActionId) {
    setPrevActionId(action?.id);
    setDescription(action?.description ?? '');
    setActionType(action?.action_type ?? 'short_term');
    setAssignedTo(action?.assigned_to ?? '');
    setDueDate(action?.due_date ?? '');
    setCompletionNotes(action?.completion_notes ?? '');
  }

  const isEditing = !!action;
  const pending = create.isPending || updateStatus.isPending || verify.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!description.trim() || !dueDate) {
      toast.error('Description and due date are required');
      return;
    }

    try {
      if (isEditing) {
        await updateStatus.mutateAsync({
          id: action.id,
          status: 'completed',
          completion_notes: completionNotes || null,
        });
        toast.success('Action updated');
      } else {
        await create.mutateAsync({
          incident_id: incidentId ?? null,
          description: description.trim(),
          action_type: actionType,
          assigned_to: assignedTo || null,
          assigned_by: user.id,
          due_date: dueDate,
          completion_notes: completionNotes || null,
        });
        toast.success('Corrective action created');
      }
      onSuccess?.();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to save');
    }
  };

  const handleStatusChange = async (status: ActionStatus) => {
    if (!action) return;
    try {
      await updateStatus.mutateAsync({
        id: action.id,
        status,
        completion_notes: status === 'completed' ? completionNotes || null : undefined,
      });
      toast.success('Status updated');
      onSuccess?.();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to update');
    }
  };

  const handleVerify = async () => {
    if (!action || !user?.id) return;
    try {
      await verify.mutateAsync({
        id: action.id,
        verified_by: user.id,
        verification_notes: verificationNotes || null,
      });
      toast.success('Action verified');
      onSuccess?.();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to verify');
    }
  };

  const content = (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-void/90"
      role="dialog"
      aria-modal="true"
      aria-labelledby="capa-form-title"
    >
      <div
        className={cn(
          'relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone w-full max-w-md p-4 max-h-[90dvh] overflow-y-auto'
        )}
      >
        <FrameTicks />
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 id="capa-form-title" className="type-novel text-2xl text-bone">
            {isEditing ? 'Edit Corrective' : 'New Corrective'} <span className="type-editorial-alt">Action</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 p-2 rounded-none hover:bg-surface-3 text-bone-2 hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 bg-paper p-4 text-ink [color-scheme:light] [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]">
          <div>
            <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Description *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              rows={3}
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base min-h-[80px] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              disabled={isEditing && action.status === 'verified'}
            />
          </div>

          <div>
            <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Action Type</label>
            <div className="relative">
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as ActionType)}
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base appearance-none pr-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              disabled={isEditing && action.status === 'verified'}
            >
              {ACTION_TYPES.map((t) => (
                <option key={t} value={t} className="bg-paper text-ink">
                  {t.replace('_', ' ')}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-ink-2" />
            </div>
          </div>

          <div>
            <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Assign To</label>
            <div className="relative">
            <select
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base appearance-none pr-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              disabled={isEditing && action.status === 'verified'}
            >
              <option value="" className="bg-paper text-ink">— Unassigned —</option>
              {users?.map((u) => (
                <option key={u.user_id} value={u.user_id} className="bg-paper text-ink">
                  {u.full_name ?? u.email}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-ink-2" />
            </div>
          </div>

          <div>
            <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Due Date *</label>
            <div className="relative">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              disabled={isEditing && action.status === 'verified'}
            />
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-ink-2" />
            </div>
          </div>

          {isEditing && (action.status === 'completed' || action.status === 'in_progress') && (
            <div>
              <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Completion Notes</label>
              <textarea
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                rows={2}
                className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              />
            </div>
          )}

          {isEditing && action.status === 'completed' && !action.verified_at && (
            <div>
              <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Verification Notes</label>
              <textarea
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                rows={2}
                placeholder="Optional notes for verification"
                className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper text-ink px-3 py-2 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              />
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {!isEditing && (
              <button
                type="submit"
                disabled={pending}
                className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {pending && <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />}
                Create
              </button>
            )}
            {isEditing && action.status === 'open' && (
              <button
                type="button"
                onClick={() => handleStatusChange('in_progress')}
                disabled={pending}
                className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                Start
              </button>
            )}
            {isEditing && action.status === 'in_progress' && (
              <button
                type="button"
                onClick={() => handleStatusChange('completed')}
                disabled={pending}
                className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                Mark Completed
              </button>
            )}
            {isEditing && action.status === 'completed' && !action.verified_at && (
              <button
                type="button"
                onClick={handleVerify}
                disabled={pending}
                className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                Verify
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-none border border-line-light px-4 py-2 text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            >
              {isEditing && (action.status === 'verified' || action.status === 'overdue') ? 'Close' : 'Cancel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}
