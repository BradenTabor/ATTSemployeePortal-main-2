import { cn } from '@/lib/utils';

export interface StatBlockProps {
  value: string;
  label: string;
  delta?: string;
  className?: string;
}

/** Large tabular value with mono caption and optional delta. */
export function StatBlock({ value, label, delta, className }: StatBlockProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <span className="font-mono text-4xl font-medium leading-none tabular-nums tracking-tight text-[var(--bone)]">
        {value}
      </span>
      <span className="type-instrument text-[var(--bone-3)]">{label}</span>
      {delta ? (
        <span className="type-instrument text-[var(--verdant)]">{delta}</span>
      ) : null}
    </div>
  );
}
