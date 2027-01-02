interface TestProgressProps {
  current: number;
  total: number;
  answeredCount: number;
}

export function TestProgress({ current, total, answeredCount }: TestProgressProps) {
  const pct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;

  return (
    <div className="flex-1 min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
        <span className="whitespace-nowrap shrink-0">
          Question {current} of {total}
        </span>
        <span className="whitespace-nowrap shrink-0 text-bone">
          {pct}% answered
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-none border border-line-dark bg-surface-2">
        <div
          className="h-full rounded-none bg-bone transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
