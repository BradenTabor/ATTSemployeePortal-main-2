interface WorkerExternalCertsBadgeProps {
  activeCount: number;
  expiringCount: number;
  expiredCount: number;
  onClick: () => void;
}

export function WorkerExternalCertsBadge({
  activeCount,
  expiringCount,
  expiredCount,
  onClick,
}: WorkerExternalCertsBadgeProps) {
  const total = activeCount + expiringCount + expiredCount;

  if (total === 0) {
    return (
      <span
        className="border border-line-light bg-paper px-2 py-1 text-xs text-ink-2"
        data-testid="worker-ext-certs-badge"
      >
        None
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="worker-ext-certs-badge"
      className="inline-flex min-h-11 max-w-full items-center gap-1.5 border border-line-light bg-paper px-2 py-2 text-xs font-medium text-ink transition-colors motion-reduce:transition-none hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
    >
      <span className="inline-flex items-center gap-1 whitespace-normal font-mono tabular-nums text-ink">
        {total} cert{total !== 1 && "s"}
      </span>

      {expiringCount > 0 && (
        <span className="inline-flex min-h-5 min-w-5 items-center justify-center border border-line-light bg-paper-2 px-1 font-mono text-[10px] font-bold text-ink">
          {expiringCount}
        </span>
      )}

      {expiredCount > 0 && (
        <span className="inline-flex min-h-5 min-w-5 items-center justify-center border border-ink bg-ink px-1 font-mono text-[10px] font-bold text-paper">
          {expiredCount}
        </span>
      )}
    </button>
  );
}
