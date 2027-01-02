import { memo, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Gift, XCircle } from 'lucide-react';
import type { RedemptionWithItem } from '@/types/redemption';
import {
  REDEMPTION_STATUS_LABELS,
  REDEMPTION_STATUS_MEANINGS,
} from '@/lib/redemptionCopy';
import { RedemptionConfirmDialog } from './RedemptionConfirmDialog';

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

interface RedemptionHistoryListProps {
  redemptions: RedemptionWithItem[];
  onCancel: (redemptionId: string) => void;
  cancelLoading: boolean;
  cancelError: string | null;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Chicago',
  });
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'text-bone border-line-dark bg-surface-2',
  approved: 'text-bone border-line-dark bg-surface-2',
  fulfilled: 'text-bone border-line-dark bg-surface-2',
  denied: 'text-danger border-danger/40 bg-danger/10',
  canceled: 'text-bone-2 border-dashed border-line-dark bg-void',
};

export const RedemptionHistoryList = memo(function RedemptionHistoryList({
  redemptions,
  onCancel,
  cancelLoading,
  cancelError,
}: RedemptionHistoryListProps) {
  const [cancelTarget, setCancelTarget] = useState<RedemptionWithItem | null>(null);

  if (redemptions.length === 0) {
    return (
      <div className={`relative rounded-none border border-line-dark bg-surface-1 text-bone border-dashed px-5 py-8 text-center sm:px-8`}>
        <FrameTicks />
        <Clock className="w-10 h-10 text-bone-3 mx-auto mb-3" aria-hidden />
        <p className="text-bone-2 text-sm font-medium">No redemption requests yet.</p>
        <p className="text-bone-2 text-xs mt-1 leading-relaxed">
          Your requests and their status will appear here.
        </p>
      </div>
    );
  }

  const rowEnter = { duration: 0.15 };

  return (
    <>
      <ul className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3" data-testid="redemption-history-list">
        {redemptions.map((row) => (
          <motion.li
            key={row.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={rowEnter}
            className={`relative rounded-none border border-line-dark bg-surface-1 text-bone px-5 py-5 sm:px-8`}
            data-testid={`redemption-row-${row.id}`}
          >
            <FrameTicks />
            <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
              <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0">
                <Gift className="w-5 h-5 text-bone" aria-hidden />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="type-novel break-words text-lg text-bone">{row.item_name}</p>
                  <span
                    className={`font-mono text-[11px] px-2 py-1 rounded-none border ${STATUS_COLORS[row.status] ?? STATUS_COLORS.canceled}`}
                    data-testid={`redemption-status-${row.id}`}
                  >
                    {REDEMPTION_STATUS_LABELS[row.status]}
                  </span>
                </div>
                <p className="text-xs text-bone-2 mt-1 leading-relaxed" data-testid={`redemption-meaning-${row.id}`}>
                  {REDEMPTION_STATUS_MEANINGS[row.status]}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] leading-relaxed text-bone-2">
                  <span>{row.point_cost} pts</span>
                  <span>Requested {formatDate(row.requested_at)}</span>
                  {row.decided_at && (
                    <span>Updated {formatDate(row.decided_at)}</span>
                  )}
                </div>
              </div>
              {row.status === 'pending' && (
                <button
                  type="button"
                  onClick={() => setCancelTarget(row)}
                  disabled={cancelLoading}
                  className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                  data-testid={`cancel-redemption-${row.id}`}
                >
                  <XCircle className="w-3.5 h-3.5 inline mr-1" aria-hidden />
                  Cancel
                </button>
              )}
            </div>
          </motion.li>
        ))}
      </ul>

      {cancelError && (
        <div className="mt-3 rounded-none border border-danger/40 bg-danger/10 p-3" role="alert">
          <p className="text-sm text-bone">{cancelError}</p>
        </div>
      )}

      <RedemptionConfirmDialog
        isOpen={!!cancelTarget}
        title="Cancel redemption?"
        description={`Cancel your request for ${cancelTarget?.item_name}? Your ${cancelTarget?.point_cost} points will be refunded.`}
        confirmLabel="Cancel request"
        onConfirm={() => {
          if (cancelTarget) {
            onCancel(cancelTarget.id);
            setCancelTarget(null);
          }
        }}
        onCancel={() => setCancelTarget(null)}
        confirmLoading={cancelLoading}
      />
    </>
  );
});
