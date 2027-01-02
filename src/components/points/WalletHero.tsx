import { motion } from 'framer-motion';
import { Trophy, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

const pageEnter = { duration: 0.15 };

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

export interface WalletHeroProps {
  balance: number;
  isLoading?: boolean;
  label?: string;
  subtitle: string;
  headingId: string;
  testId: string;
  className?: string;
  /** lg = text-4xl (default). md = text-3xl for denser pages e.g. Rewards Store catalog. */
  size?: 'lg' | 'md';
}

export function WalletHero({
  balance,
  isLoading = false,
  label = 'Your balance',
  subtitle,
  headingId,
  testId,
  className,
  size = 'lg',
}: WalletHeroProps) {
  const isLarge = size === 'lg';

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={pageEnter}
      aria-labelledby={headingId}
      className={cn('relative mx-auto w-full min-w-0 max-w-[1320px] rounded-none border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8', className)}
      data-testid={testId}
    >
      <FrameTicks />
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none bg-surface-2">
          <Wallet className="h-5 w-5 text-bone" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="type-instrument text-bone-2">
            {label}
          </h2>
          {isLoading ? (
            <div className={cn('mt-1 h-10 w-28 rounded-none border border-line-dark bg-bone/15')} />
          ) : (
            <p
              className={cn(
                'type-novel mt-2 flex min-w-0 flex-wrap items-center gap-2 tabular-nums text-bone [overflow-wrap:anywhere]',
                isLarge ? 'text-[clamp(1.75rem,7vw,2.5rem)]' : 'text-[clamp(1.5rem,6vw,2rem)]',
              )}
            >
              <Trophy
                className={cn('text-bone-2', isLarge ? 'h-8 w-8' : 'h-7 w-7')}
                aria-hidden
              />
              {balance}
              <span
                className={cn(
                  'type-editorial-alt text-bone-2',
                  isLarge ? 'text-lg' : 'text-base',
                )}
              >
                pts
              </span>
            </p>
          )}
          <p className="mt-1 text-xs text-bone-2">{subtitle}</p>
        </div>
      </div>
    </motion.section>
  );
}
