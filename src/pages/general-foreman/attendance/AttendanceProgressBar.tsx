interface AttendanceProgressBarProps {
  percentage: number;
  label?: string;
}

export default function AttendanceProgressBar({
  percentage,
  label,
}: AttendanceProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className="h-3 min-w-0 flex-1 overflow-hidden border border-line-dark bg-void"
        role="progressbar"
        aria-label="Attendance progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
      >
        <div
          className="h-full bg-bone motion-safe:transition-[width] motion-safe:duration-[450ms]"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="min-w-[3ch] text-right font-mono text-[11px] font-medium text-bone tabular-nums">
        {label ?? `${Math.round(clamped)}%`}
      </span>
    </div>
  );
}
