import { memo } from 'react';
import { Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WeeklyStreakChipProps {
  weeks: number;
  className?: string;
  size?: 'sm' | 'md';
}

/** Weekly streak — never bare "Streak" in UI copy. */
export const WeeklyStreakChip = memo(function WeeklyStreakChip({
  weeks,
  className,
  size = 'sm',
}: WeeklyStreakChipProps) {
  if (weeks <= 0) return null;

  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const textSize = size === 'sm' ? 'text-[11px]' : 'text-[11px] sm:text-xs';

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-start gap-1.5 border border-line-dark bg-surface-2 px-2 py-1 font-mono font-medium leading-relaxed text-bone-2',
        textSize,
        className,
      )}
      title={`${weeks}-week weekly streak`}
    >
      <Flame className={cn(iconSize, 'mt-px shrink-0 text-ember')} aria-hidden />
      <span>
        {weeks}-week weekly streak
      </span>
    </span>
  );
});
