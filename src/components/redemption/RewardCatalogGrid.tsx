import { memo } from 'react';
import { motion } from 'framer-motion';
import { Gift, Package } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RewardCatalogItem } from '@/types/redemption';
import {
  getStockLabel,
  isCatalogItemInStock,
} from '@/lib/redemptionCopy';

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

interface RewardCatalogGridProps {
  items: RewardCatalogItem[];
  balance: number;
  onRedeem: (item: RewardCatalogItem) => void;
}

function formatPointsNeeded(balance: number, cost: number): string {
  const needed = cost - balance;
  return `${needed} more point${needed === 1 ? '' : 's'} needed`;
}

export const RewardCatalogGrid = memo(function RewardCatalogGrid({
  items,
  balance,
  onRedeem,
}: RewardCatalogGridProps) {
  if (items.length === 0) {
    return (
      <div className={`relative rounded-none border border-line-dark bg-surface-1 text-bone border-dashed border-line-dark px-5 py-8 text-center sm:px-8`}>
        <FrameTicks />
        <Package className="w-10 h-10 text-bone-3 mx-auto mb-3" aria-hidden />
        <p className="text-bone-2 text-sm font-medium">No rewards available right now.</p>
        <p className="text-bone-2 text-xs mt-1">Check back soon for new gear and gift cards.</p>
      </div>
    );
  }

  const itemEnter = { duration: 0.15 };

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-[1320px] grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map((item) => {
        const inStock = isCatalogItemInStock(item.stock_qty);
        const canAfford = balance >= item.point_cost;
        const redeemable = inStock && canAfford;

        return (
          <motion.article
            key={item.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={itemEnter}
            className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone overflow-hidden flex flex-col')}
            data-testid={`catalog-item-${item.id}`}
          >
            {item.image_url ? (
              <div className="relative h-36 bg-void border-b border-line-dark">
                <img
                  src={item.image_url}
                  alt=""
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-2 right-2 font-mono text-[11px] px-2 py-1 rounded-none ${
                    inStock
                      ? 'bg-surface-1 text-bone border border-line-dark'
                      : 'bg-surface-1 text-bone-2 border border-dashed border-line-dark'
                  }`}
                >
                  {getStockLabel(item.stock_qty)}
                </span>
              </div>
            ) : (
              <div
                className={cn(
                  'relative flex h-36 items-center justify-center border-b border-line-dark bg-void',
                )}
              >
                <Gift className="w-12 h-12 text-bone/40" aria-hidden />
                <span
                  className={`absolute top-2 right-2 font-mono text-[11px] px-2 py-1 rounded-none ${
                    inStock
                      ? 'bg-surface-1 text-bone border border-line-dark'
                      : 'bg-surface-1 text-bone-2 border border-dashed border-line-dark'
                  }`}
                >
                  {getStockLabel(item.stock_qty)}
                </span>
              </div>
            )}

            <div className="flex flex-1 flex-col px-5 py-5 sm:px-8">
              <h3 className="type-novel text-xl text-bone">{item.name}</h3>
              {item.description && (
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-bone-2">{item.description}</p>
              )}
              <div className="mt-auto flex flex-col items-stretch justify-between gap-3 pt-5 lg:flex-row lg:items-center">
                <span className="font-mono text-lg font-semibold tabular-nums text-bone">{item.point_cost} pts</span>
                <button
                  type="button"
                  onClick={() => onRedeem(item)}
                  disabled={!redeemable}
                  className="cta-ember cta-shape-leaf inline-flex min-h-11 min-w-0 items-center justify-center gap-1 border px-4 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-[#FF5A1F] disabled:cursor-not-allowed disabled:!rounded-none disabled:!border-dashed disabled:!border-line-dark disabled:!bg-surface-2 disabled:!text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                  aria-disabled={!redeemable}
                >
                  {!inStock
                    ? 'Out of stock'
                    : !canAfford
                      ? formatPointsNeeded(balance, item.point_cost)
                      : 'Redeem'}
                </button>
              </div>
            </div>
            <FrameTicks />
          </motion.article>
        );
      })}
    </div>
  );
});
