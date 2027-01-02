/**
 * EnhancedRewardsCard — dashboard wrapper around ProgressWidget + hub links.
 * Legacy export kept for ForemanDashboard; tier ladder reads get_user_level (not wallet).
 */

import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { ProgressWidget } from '@/components/gamification/ProgressWidget';
import { DashboardFrameTicks } from './DashboardGrid';
import { cn } from '@/lib/utils';

interface EnhancedRewardsCardProps {
  theme?: 'emerald' | 'blue';
  /** @deprecated Wallet balance no longer drives tier display; kept for API compat. */
  onPointsChange?: (points: number) => void;
}

function EnhancedRewardsCardComponent({
  theme = 'emerald',
}: EnhancedRewardsCardProps) {
  const linkBorder = 'hover:border-bone/40';

  return (
    <div className="min-w-0 space-y-2" data-testid="enhanced-rewards-card">
      <ProgressWidget theme={theme} />

      <Link
        to="/safety-rewards"
        className={cn(
          'relative flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-bone transition-colors duration-150 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none',
          linkBorder,
        )}
      >
        <DashboardFrameTicks />
        <span className="min-w-0 text-sm font-medium">Monthly raffle & prizes</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-bone-2" aria-hidden />
      </Link>
      <Link
        to="/rewards-store"
        className={cn(
          'relative flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-bone transition-colors duration-150 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none',
          linkBorder,
        )}
      >
        <DashboardFrameTicks />
        <span className="min-w-0 text-sm font-medium">Rewards store</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-bone-2" aria-hidden />
      </Link>
    </div>
  );
}

export const EnhancedRewardsCard = memo(EnhancedRewardsCardComponent);
export default EnhancedRewardsCard;
