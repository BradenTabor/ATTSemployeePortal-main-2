import { memo } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Lock } from 'lucide-react';
import { cn } from '../../lib/utils';
import { calculateJobProgress, formatProgressLabel } from '../../lib/jobProgressUtils';
import { useCanViewJobProgress } from '../../hooks/useCanViewJobProgress';
import type { JobProgressResult } from '../../types/jobs';

interface JobProgressBarProps {
  startDate: string;
  endDate: string;
  className?: string;
  showLabel?: boolean;
  showExceededBadge?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const getProgressGradient = (result: JobProgressResult): string => {
  switch (result.status) {
    case 'not_started':
      return 'bg-current opacity-40';
    case 'in_progress':
      return 'bg-current';
    case 'completed':
      return 'bg-current';
    case 'exceeded':
      return 'bg-danger';
  }
};

const getBarBackground = (result: JobProgressResult): string => {
  return result.status === 'exceeded' ? 'bg-danger/10' : 'bg-current/10';
};

function JobProgressBarComponent({
  startDate,
  endDate,
  className,
  showLabel = true,
  showExceededBadge = true,
  size = 'md',
}: JobProgressBarProps) {
  const { canViewProgress } = useCanViewJobProgress();
  const progress = calculateJobProgress(startDate, endDate);

  const barHeight = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4',
  }[size];

  const fontSize = {
    sm: 'text-[11px]',
    md: 'text-[11px]',
    lg: 'text-sm',
  }[size];

  // Show placeholder for restricted roles
  if (!canViewProgress) {
    return (
      <div className={cn('w-full', className)}>
        <div className={cn(
          'flex flex-wrap items-center gap-2 py-3 px-3',
          'border border-current/20',
          fontSize
        )}>
          <Lock className="w-3 h-3 shrink-0 opacity-70" />
          <span className="font-medium opacity-80">
            Progress visible to management only
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {showLabel && (
        <div className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono tabular-nums', fontSize)}>
          <span className={cn(
            'font-medium',
            progress.status === 'exceeded' ? 'text-danger' : 'text-current'
          )}>
            {progress.percentage}%
          </span>
          <span className={cn(
            progress.status === 'exceeded' ? 'text-danger' : 'opacity-75'
          )}>
            {formatProgressLabel(progress)}
          </span>
        </div>
      )}

      <div className={cn(
        'relative w-full overflow-hidden border border-current/20',
        barHeight,
        getBarBackground(progress)
      )}>
        <motion.div
          initial={false}
          style={{ width: `${progress.percentage}%` }}
          className={cn(
            'absolute inset-y-0 left-0',
            getProgressGradient(progress)
          )}
        />
      </div>

      {showExceededBadge && progress.status === 'exceeded' && (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className="flex items-center gap-1.5 mt-2"
        >
          <span className="inline-flex items-start gap-2 border border-danger/50 px-2.5 py-2 text-danger text-xs font-medium">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            Job Timeline Exceeded — {progress.daysExceeded} day{progress.daysExceeded !== 1 ? 's' : ''} over
          </span>
        </motion.div>
      )}
    </div>
  );
}

export const JobProgressBar = memo(JobProgressBarComponent);

