import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ChevronRight } from 'lucide-react';
import { WalletHero } from '@/components/points/WalletHero';
import DashboardLayout from '@/layouts/DashboardLayout';
import { Z } from '@/lib/zIndex';
import { useTotalPoints } from '@/hooks/useAnnouncementRewards';
import {
  useRewardCatalog,
  useUserRedemptions,
  useRedeemReward,
  useCancelRedemption,
} from '@/hooks/redemption';
import {
  RewardCatalogGrid,
  RedemptionHowItWorks,
  RedemptionHistoryList,
  RedeemConfirmModal,
} from '@/components/redemption';
import type { RewardCatalogItem } from '@/types/redemption';

export default function RewardsStorePage() {
  const { data: balance = 0, isLoading: balanceLoading } = useTotalPoints();
  const { data: catalog = [], isLoading: catalogLoading, error: catalogError } = useRewardCatalog();
  const { data: redemptions = [], isLoading: historyLoading } = useUserRedemptions();

  const redeemMutation = useRedeemReward();
  const cancelMutation = useCancelRedemption();

  const [selectedItem, setSelectedItem] = useState<RewardCatalogItem | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const requestIdRef = useRef<string | null>(null);

  const openRedeemModal = useCallback((item: RewardCatalogItem) => {
    requestIdRef.current = crypto.randomUUID();
    setRedeemError(null);
    setSelectedItem(item);
    setShowSuccess(false);
  }, []);

  const closeRedeemModal = useCallback(() => {
    if (redeemMutation.isPending) return;
    setSelectedItem(null);
    setRedeemError(null);
    requestIdRef.current = null;
  }, [redeemMutation.isPending]);

  const handleConfirmRedeem = useCallback(async () => {
    if (!selectedItem || !requestIdRef.current) return;

    setRedeemError(null);
    try {
      await redeemMutation.mutateAsync({
        itemId: selectedItem.id,
        requestId: requestIdRef.current,
      });
      setShowSuccess(true);
      setTimeout(() => {
        setSelectedItem(null);
        setShowSuccess(false);
        requestIdRef.current = null;
      }, 2000);
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : 'Redemption failed. Please try again.');
    }
  }, [selectedItem, redeemMutation]);

  const handleCancelRedemption = useCallback(
    async (redemptionId: string) => {
      try {
        await cancelMutation.mutateAsync(redemptionId);
      } catch {
        // Error surfaced via cancelMutation.error
      }
    },
    [cancelMutation],
  );

  const isLoading = balanceLoading || catalogLoading;

  const successMessage = useMemo(() => {
    if (!showSuccess || !selectedItem) return null;
    return `Request submitted for ${selectedItem.name}! Check your history below for status.`;
  }, [showSuccess, selectedItem]);

  const pageEnter = { duration: 0.15 };

  return (
    <DashboardLayout title="Rewards Store" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-8 pb-8">
        <motion.header
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
        >
          <nav
            className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-4"
            aria-label="Rewards navigation"
          >
            <Link
              to="/my-points"
              className="tap-44 relative inline-flex items-center gap-1.5 font-mono text-[11px] text-bone-2 hover:text-ember transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember rounded-none motion-reduce:transition-none"
            >
              View My Progress
              <ChevronRight className="w-3.5 h-3.5" aria-hidden />
            </Link>
            <Link
              to="/safety-rewards"
              className="tap-44 relative inline-flex items-center gap-1.5 font-mono text-[11px] text-bone-2 hover:text-bone transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember rounded-none motion-reduce:transition-none"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
              Back to Safety Rewards
            </Link>
          </nav>
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">02 / Rewards catalog</p>
          <h1 className="type-novel text-[clamp(2.25rem,5vw,4rem)] leading-[0.95] tracking-tight text-bone">Rewards <span className="type-editorial italic">Store</span></h1>
          <p className="text-sm text-bone-2 mt-1">
            Spend your earned points on ATTS gear and gift cards.
          </p>
        </motion.header>

        <WalletHero
          balance={balance}
          isLoading={balanceLoading}
          headingId="store-balance-heading"
          testId="rewards-store-balance"
          subtitle="Available to redeem in the catalog below."
          size="md"
        />

        <RedemptionHowItWorks />

        {/* Catalog */}
        <section aria-labelledby="catalog-heading" className="space-y-3">
          <h2 id="catalog-heading" className="type-novel text-2xl text-bone">
            Available rewards
          </h2>
          {catalogError ? (
            <div
              className="relative rounded-none border border-danger/40 bg-surface-1 p-5"
              role="alert"
            >
              <FrameTicks />
              <p className="text-sm text-danger">
                Unable to load catalog. Please try again later.
              </p>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" aria-busy="true" aria-label="Loading catalog">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-56 rounded-none border border-line-dark bg-bone/15 animate-pulse motion-reduce:animate-none" />
              ))}
            </div>
          ) : (
            <RewardCatalogGrid
              items={catalog}
              balance={balance}
              onRedeem={openRedeemModal}
            />
          )}
        </section>

        {/* History */}
        <section aria-labelledby="history-heading" className="space-y-3">
          <div>
            <h2 id="history-heading" className="type-novel text-2xl text-bone">
              Your redemption history
            </h2>
            <p className="text-xs text-bone-2 mt-1">
              Check here for the status of your requests.
            </p>
          </div>
          {historyLoading ? (
            <div className="h-32 rounded-none border border-line-dark bg-bone/15 animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading history" />
          ) : (
            <RedemptionHistoryList
              redemptions={redemptions}
              onCancel={handleCancelRedemption}
              cancelLoading={cancelMutation.isPending}
              cancelError={
                cancelMutation.error instanceof Error ? cancelMutation.error.message : null
              }
            />
          )}
        </section>
      </div>

      <RedeemConfirmModal
        isOpen={!!selectedItem && !showSuccess}
        item={selectedItem}
        balance={balance}
        isSubmitting={redeemMutation.isPending}
        error={redeemError}
        onConfirm={handleConfirmRedeem}
        onCancel={closeRedeemModal}
      />

      {showSuccess && successMessage && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          style={{ zIndex: Z.toast }}
          className="fixed bottom-[calc(var(--canopy-dock-clearance)+16px)] left-5 right-5 flex items-start gap-3 rounded-none border border-line-dark bg-surface-1 p-5 text-bone sm:left-auto sm:right-8 sm:max-w-sm"
          role="status"
          data-testid="redeem-success-toast"
        >
          <FrameTicks />
          <CheckCircle2 className="w-5 h-5 text-bone flex-shrink-0 mt-0.5" aria-hidden />
          <p className="text-sm text-bone">{successMessage}</p>
        </motion.div>
      )}
    </DashboardLayout>
  );
}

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
