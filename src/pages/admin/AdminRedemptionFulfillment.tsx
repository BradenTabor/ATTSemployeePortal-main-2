import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Gift, Shield, Sparkles } from 'lucide-react';
import DashboardLayout from '@/layouts/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import {
  useAdminRedemptions,
  useFulfillRedemption,
  useDenyRedemption,
} from '@/hooks/redemption';
import { AdminRedemptionQueue } from '@/components/redemption/AdminRedemptionQueue';
import type { RedemptionStatus } from '@/types/redemption';

export default function AdminRedemptionFulfillment() {
  const { isAdmin } = useAuth();
  const [statusFilter, setStatusFilter] = useState<RedemptionStatus | 'all'>('all');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data: allRedemptions = [], isLoading, error } = useAdminRedemptions('all');
  const fulfillMutation = useFulfillRedemption();
  const denyMutation = useDenyRedemption();

  const pending = useMemo(
    () => allRedemptions.filter((r) => r.status === 'pending'),
    [allRedemptions],
  );

  const history = useMemo(() => {
    const nonPending = allRedemptions.filter((r) => r.status !== 'pending');
    if (statusFilter === 'all') return nonPending;
    return nonPending.filter((r) => r.status === statusFilter);
  }, [allRedemptions, statusFilter]);

  const handleFulfill = useCallback(
    async (redemptionId: string, note?: string) => {
      setActionError(null);
      try {
        await fulfillMutation.mutateAsync({ redemptionId, note });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Fulfillment failed.');
      }
    },
    [fulfillMutation],
  );

  const handleDeny = useCallback(
    async (redemptionId: string, note?: string) => {
      setActionError(null);
      try {
        await denyMutation.mutateAsync({ redemptionId, note });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Deny failed.');
      }
    },
    [denyMutation],
  );

  if (!isAdmin) {
    return (
      <main className="flex min-h-[70dvh] items-center justify-center bg-void px-5 py-16 text-bone">
        <div className="relative w-full max-w-md border border-line-dark bg-surface-2 p-8 text-center" data-testid="admin-access-denied">
          <Shield className="mx-auto mb-4 h-10 w-10 text-danger" aria-hidden />
          <h2 className="type-novel text-2xl text-bone">Access Denied</h2>
          <p className="mt-2 text-sm text-bone-2">You do not have permission to view this page.</p>
        </div>
      </main>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto w-full max-w-[1320px] space-y-6 px-5 pb-[var(--canopy-dock-clearance)] pt-5 text-bone sm:px-8 sm:pt-8">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative border border-line-dark bg-surface-2 p-5 sm:p-7"
        >
          <span aria-hidden="true" className="absolute left-0 top-0 h-2.5 w-2.5 border-l border-t border-bone" />
          <span aria-hidden="true" className="absolute right-0 top-0 h-2.5 w-2.5 border-r border-t border-bone" />
          <span aria-hidden="true" className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-bone" />
          <span aria-hidden="true" className="absolute bottom-0 right-0 h-2.5 w-2.5 border-b border-r border-bone" />
          <div className="mb-3 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border border-line-dark px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-bone-2">
              <Sparkles className="h-3.5 w-3.5 text-ember" aria-hidden />
              Admin
            </span>
          </div>
          <div className="flex items-start gap-3">
            <Gift className="mt-1 h-7 w-7 shrink-0 text-ember" aria-hidden />
            <div>
              <h1 className="type-novel text-[clamp(1.9rem,4.5vw,3.25rem)] leading-[0.95] tracking-[-0.03em] text-bone">
                Redemption <span className="type-editorial-alt">Fulfillment</span>
              </h1>
              <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-bone-2">
                Fulfill or deny employee reward requests. Deny refunds points to the requester.
              </p>
            </div>
          </div>
        </motion.div>

        {error ? (
          <p className="border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
            Unable to load redemption queue. Please try again.
          </p>
        ) : isLoading ? (
          <div className="space-y-3" aria-hidden="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse border border-line-dark bg-surface-2 motion-reduce:animate-none" />
            ))}
          </div>
        ) : (
          <AdminRedemptionQueue
            pending={pending}
            history={history}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            onFulfill={handleFulfill}
            onDeny={handleDeny}
            actionLoading={fulfillMutation.isPending || denyMutation.isPending}
            actionError={actionError}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
