import { useModalOverlay } from '@/hooks/useModalOverlay';
import { memo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Check, Gift, X } from 'lucide-react';
import type { AdminRedemptionRow, RedemptionStatus } from '@/types/redemption';
import { REDEMPTION_STATUS_LABELS } from '@/lib/redemptionCopy';
import { Z } from "@/lib/zIndex";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

interface AdminActionNoteDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  note: string;
  onNoteChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLoading: boolean;
}

function AdminActionNoteDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  note,
  onNoteChange,
  onConfirm,
  onCancel,
  confirmLoading,
}: AdminActionNoteDialogProps) {
  const { modalRef } = useModalOverlay({ isOpen, onClose: onCancel });

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div key="admin-redemption-note" style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center overflow-y-auto p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <motion.div className="absolute inset-0 bg-void/80" onClick={onCancel} />
      <motion.div
        className={`relative my-auto max-h-[calc(100dvh-40px)] w-full max-w-sm overflow-y-auto rounded-none border border-line-dark bg-surface-1 p-5 text-bone sm:p-6`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        role="alertdialog"
        aria-modal="true"
        ref={modalRef}
        aria-label={title}
      >
        <FrameTicks />
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-none bg-surface-2 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-bone-2" aria-hidden />
          </div>
          <div>
            <h3 className="type-novel text-xl text-bone">{title}</h3>
            <p className="text-sm text-bone-2 mt-1">{description}</p>
          </div>
        </div>
        <label className="type-instrument mb-2 block text-bone-2" htmlFor="fulfillment-note">
          Optional note
        </label>
        <input
          id="fulfillment-note"
          type="text"
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="e.g. Picked up at office"
          className="mb-5 min-h-11 w-full rounded-none border border-line-light bg-paper px-3 py-2 text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
        />
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={confirmLoading}
            className="min-h-11 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors hover:bg-surface-3 disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmLoading}
            className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            {confirmLoading ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

type ActionType = 'fulfill' | 'deny';

interface AdminRedemptionQueueProps {
  pending: AdminRedemptionRow[];
  history: AdminRedemptionRow[];
  statusFilter: RedemptionStatus | 'all';
  onStatusFilterChange: (filter: RedemptionStatus | 'all') => void;
  onFulfill: (redemptionId: string, note?: string) => void;
  onDeny: (redemptionId: string, note?: string) => void;
  actionLoading: boolean;
  actionError: string | null;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Chicago',
  });
}

const FILTER_OPTIONS: { value: RedemptionStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'fulfilled', label: 'Fulfilled' },
  { value: 'denied', label: 'Denied' },
  { value: 'canceled', label: 'Canceled' },
];

export const AdminRedemptionQueue = memo(function AdminRedemptionQueue({
  pending,
  history,
  statusFilter,
  onStatusFilterChange,
  onFulfill,
  onDeny,
  actionLoading,
  actionError,
}: AdminRedemptionQueueProps) {
  const [actionTarget, setActionTarget] = useState<{
    row: AdminRedemptionRow;
    type: ActionType;
  } | null>(null);
  const [note, setNote] = useState('');

  const handleConfirmAction = () => {
    if (!actionTarget) return;
    if (actionTarget.type === 'fulfill') {
      onFulfill(actionTarget.row.id, note);
    } else {
      onDeny(actionTarget.row.id, note);
    }
    setActionTarget(null);
    setNote('');
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-8 text-bone" data-testid="admin-redemption-queue">
      {/* Pending queue */}
      <section aria-labelledby="pending-queue-heading">
        <h2 id="pending-queue-heading" className="type-novel mb-4 text-2xl text-bone">
          Pending <span className="type-editorial-alt">requests</span>
          {pending.length > 0 && (
            <span className="ml-2 text-sm font-normal text-bone">({pending.length})</span>
          )}
        </h2>

        {pending.length === 0 ? (
          <div className="relative rounded-none border border-dashed border-line-dark bg-surface-1 px-5 py-6 text-center sm:px-8">
            <FrameTicks />
            <p className="text-bone-2 text-sm">No pending redemption requests.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {pending.map((row) => (
              <motion.li
                key={row.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                className="relative rounded-none border border-line-dark bg-surface-1 px-5 py-5 sm:px-8"
                data-testid={`admin-pending-${row.id}`}
              >
                <FrameTicks />
                <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-none bg-surface-2 flex items-center justify-center flex-shrink-0">
                      <Gift className="w-5 h-5 text-bone" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="type-novel break-words text-lg text-bone">{row.item_name}</p>
                      <p className="text-sm text-bone-2 truncate">
                        {row.requester_name || row.requester_email || 'Unknown user'}
                      </p>
                      <p className="mt-2 font-mono text-[11px] leading-relaxed text-bone-2">
                        {row.point_cost} pts · {formatDateTime(row.requested_at)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 lg:shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setNote('');
                        setActionTarget({ row, type: 'fulfill' });
                      }}
                      disabled={actionLoading}
                      className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                      data-testid={`fulfill-${row.id}`}
                    >
                      <Check className="w-3.5 h-3.5 inline mr-1" aria-hidden />
                      Fulfill
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNote('');
                        setActionTarget({ row, type: 'deny' });
                      }}
                      disabled={actionLoading}
                      className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                      data-testid={`deny-${row.id}`}
                    >
                      <X className="w-3.5 h-3.5 inline mr-1" aria-hidden />
                      Deny
                    </button>
                  </div>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      {/* History */}
      <section aria-labelledby="history-queue-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 id="history-queue-heading" className="type-novel text-2xl text-bone">
            Recent <span className="type-editorial-alt">history</span>
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onStatusFilterChange(opt.value)}
                className={`min-h-11 rounded-none border px-3 py-2 font-mono text-[11px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
                  statusFilter === opt.value
                    ? 'border-ember bg-ember/10 text-ember'
                    : 'border-line-dark text-bone-2 hover:text-bone'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {history.length === 0 ? (
          <div className="relative rounded-none border border-dashed border-line-dark bg-surface-1 px-5 py-6 text-center sm:px-8">
            <FrameTicks />
            <p className="text-bone-2 text-sm">No matching redemption history.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {history.map((row) => (
              <li
                key={row.id}
                className="grid min-w-0 grid-cols-1 gap-2 border border-line-light bg-paper px-5 py-4 text-sm text-ink sm:grid-cols-2 sm:px-8"
                data-testid={`admin-history-${row.id}`}
              >
                <span className="text-ink font-medium">{row.item_name}</span>
                <span className="text-ink-2 truncate">
                  {row.requester_name || row.requester_email}
                </span>
                <span className="text-ink">{row.point_cost} pts</span>
                <span className="border border-line-light px-2 py-1 font-mono text-[11px] text-ink-2 justify-self-start">{REDEMPTION_STATUS_LABELS[row.status]}</span>
                <span className="font-mono text-[11px] leading-relaxed text-ink-2 sm:col-span-2">
                  {formatDateTime(row.decided_at ?? row.requested_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {actionError && (
        <p className="text-sm text-danger" role="alert">
          {actionError}
        </p>
      )}

      <AnimatePresence>
        {actionTarget && (
          <AdminActionNoteDialog
            key="admin-redemption-note-dialog"
            isOpen={!!actionTarget}
            title={
              actionTarget.type === 'fulfill'
                ? 'Fulfill redemption?'
                : 'Deny redemption?'
            }
            description={
              actionTarget.type === 'fulfill'
                ? `Mark ${actionTarget.row.item_name} as handed over to ${actionTarget.row.requester_name || 'the requester'}? This is final — points stay deducted.`
                : `Deny ${actionTarget.row.item_name} for ${actionTarget.row.requester_name || 'the requester'}? Their ${actionTarget.row.point_cost} points will be refunded.`
            }
            confirmLabel={actionTarget.type === 'fulfill' ? 'Mark fulfilled' : 'Deny & refund'}
            note={note}
            onNoteChange={setNote}
            onConfirm={handleConfirmAction}
            onCancel={() => {
              setActionTarget(null);
              setNote('');
            }}
            confirmLoading={actionLoading}
          />
        )}
      </AnimatePresence>
    </div>
  );
});
