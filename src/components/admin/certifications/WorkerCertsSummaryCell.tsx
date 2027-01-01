import { WorkerExternalCertsBadge } from "./WorkerExternalCertsBadge";

interface WorkerCertsSummaryCellProps {
  /** Number of internal (platform) certs with status active (or compliant). */
  internalActiveCount: number;
  /** Total internal cert types (for "2/5" display). Omit to show only "N active". */
  internalTotal?: number;
  externalActiveCount: number;
  externalExpiringCount: number;
  externalExpiredCount: number;
  onExpandClick: () => void;
}

export function WorkerCertsSummaryCell({
  internalActiveCount,
  internalTotal,
  externalActiveCount,
  externalExpiringCount,
  externalExpiredCount,
  onExpandClick,
}: WorkerCertsSummaryCellProps) {
  const hasInternal = internalTotal !== undefined ? internalTotal > 0 : internalActiveCount > 0;
  const internalLabel =
    internalTotal !== undefined
      ? `${internalActiveCount}/${internalTotal}`
      : `${internalActiveCount} active`;

  return (
    <div
      className="relative flex min-w-0 flex-col items-start gap-2 justify-center border border-line-light bg-paper p-2 text-ink"
      data-testid="worker-certs-summary-cell"
    >
      {hasInternal && (
        <button
          type="button"
          onClick={onExpandClick}
          className="inline-flex min-h-11 max-w-full items-center gap-1 whitespace-nowrap border border-line-light bg-paper px-2 py-2 text-left text-xs text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
        >
          <span className="font-mono tabular-nums text-ink">{internalLabel}</span>
          <span className="text-ink-2 ml-1">internal</span>
        </button>
      )}
      {!hasInternal && (
        <span className="text-xs text-ink-2">No internal certs</span>
      )}
      <WorkerExternalCertsBadge
        activeCount={externalActiveCount}
        expiringCount={externalExpiringCount}
        expiredCount={externalExpiredCount}
        onClick={onExpandClick}
      />
    </div>
  );
}
