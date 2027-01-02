import { useMemo, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Flame,
  ChevronRight,
  ShoppingBag,
  Sparkles,
  Ticket,
  History,
  PieChart,
  Gift,
  Clock,
  TreePine,
} from 'lucide-react';
import { WalletHero } from '@/components/points/WalletHero';
import {
  BadgeCase,
  RecognitionFeed,
  StandingsPanel,
  TierProgressBar,
  WeeklyStreakPanel,
} from '@/components/gamification';
import DashboardLayout from '@/layouts/DashboardLayout';
import { useDashboardCardTheme } from '@/contexts/dashboardCardTheme';
import { useAuth } from '@/contexts/AuthContext';
import { useTotalPoints } from '@/hooks/useAnnouncementRewards';
import { useUserMonthlyEntries, useUserRaffleEntries, useTotalMonthlyEntries } from '@/hooks/safetyRewards';
import { usePointsBySource, usePointTransactions } from '@/hooks/points';
import { useUserRedemptions } from '@/hooks/redemption';
import { useBadgeProgress, useUserLevel, useWeeklyStreak } from '@/hooks/gamification';
import { REDEMPTION_STATUS_LABELS } from '@/lib/redemptionCopy';
import {
  groupPointsByBreakdown,
  sumPointsBySource,
  formatActivityLine,
} from '@/lib/pointLabels';
import { computeRaffleStanding } from '@/lib/raffleStanding';
import { formatTierLabel } from '@/lib/gamification/tiers';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pageEnter = { duration: 0.15 };
const cardClass = 'relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone';
const subtleClass = 'min-w-0 rounded-none border border-line-dark bg-void';
const skeletonClass = 'rounded-none border border-line-dark bg-bone/15 animate-pulse motion-reduce:animate-none';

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

const Phase2ChallengeSection = lazy(
  () => import('@/components/gamification/Phase2ChallengeSection'),
);
const Phase2SeasonStandingsSection = lazy(
  () => import('@/components/gamification/Phase2SeasonStandingsSection'),
);

export default function MyPointsPage() {
  const { user } = useAuth();
  useDashboardCardTheme();

  const now = useMemo(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }, []);

  const { data: balance = 0, isLoading: balanceLoading } = useTotalPoints();
  const { data: level, isLoading: levelLoading } = useUserLevel(user?.id);
  const { data: weeklyStreak, isLoading: weeklyStreakLoading } = useWeeklyStreak(user?.id);
  const { data: badgeProgress = [], isLoading: badgeProgressLoading } = useBadgeProgress(user?.id);
  const { data: bySource = [], isLoading: breakdownLoading } = usePointsBySource();
  const { data: transactions = [], isLoading: activityLoading } = usePointTransactions();
  const { data: redemptions = [], isLoading: redemptionsLoading } = useUserRedemptions();

  const pendingRedemptions = useMemo(
    () => redemptions.filter((r) => r.status === 'pending'),
    [redemptions],
  );
  const { data: entries } = useUserMonthlyEntries(
    user?.id,
    now.year,
    now.month,
  );
  const { data: raffleEntries = 0, isLoading: raffleEntriesLoading } = useUserRaffleEntries(
    user?.id,
    now.year,
    now.month,
  );
  const { data: stats } = useTotalMonthlyEntries(now.year, now.month);

  const breakdown = useMemo(() => groupPointsByBreakdown(bySource), [bySource]);
  const breakdownSum = useMemo(() => sumPointsBySource(bySource), [bySource]);
  const breakdownMismatch = !breakdownLoading && breakdownSum !== balance;

  const raffleStanding = useMemo(
    () =>
      computeRaffleStanding({
        userEntries: raffleEntries,
        totalPoolEntries: stats?.totalClaims ?? 0,
        totalParticipants: stats?.totalParticipants ?? 0,
      }),
    [raffleEntries, stats?.totalClaims, stats?.totalParticipants],
  );

  return (
    <DashboardLayout title="My Progress" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-8 pb-8" data-testid="my-progress-page">
        <motion.header
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
        >
          <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">01 / Safety ledger</p>
          <h1 className="type-novel text-[clamp(2.25rem,5vw,4rem)] leading-[0.95] tracking-tight text-bone">My <span className="type-editorial italic">Progress</span></h1>
          <p className="text-sm text-bone-2 mt-1">
            Wallet, tier ladder, badges, and crew recognition — one hub.
          </p>
        </motion.header>

        {/* Wallet anchor */}
        <div className="space-y-4">
          <WalletHero
            balance={balance}
            isLoading={balanceLoading}
            headingId="wallet-heading"
            testId="my-points-balance"
            subtitle="Spendable points from your safety ledger."
          />

          {(redemptionsLoading || pendingRedemptions.length > 0) && (
            <motion.section
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              transition={pageEnter}
              aria-labelledby="pending-redemptions-heading"
              className={cardClass}
              data-testid="my-points-pending-redemptions"
            >
              <FrameTicks />
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Clock className="w-4 h-4 text-bone" aria-hidden />
                  <h2 id="pending-redemptions-heading" className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">
                    Pending redemptions
                  </h2>
                </div>
                {redemptionsLoading ? (
                  <div className="space-y-2" aria-busy="true" aria-label="Loading pending redemptions">
                    {[1, 2].map((i) => (
                      <div key={i} className={`h-14 ${skeletonClass}`} />
                    ))}
                  </div>
                ) : (
                  <ul className="space-y-2" data-testid="my-points-pending-list">
                    {pendingRedemptions.map((row) => (
                      <li
                        key={row.id}
                        className={`${subtleClass} p-3 flex items-start gap-3`}
                        data-testid={`pending-redemption-${row.id}`}
                      >
                        <div className="w-9 h-9 rounded-none border border-line-dark bg-surface-2 flex items-center justify-center shrink-0">
                          <Gift className="w-4 h-4 text-bone" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium text-bone break-words">{row.item_name}</p>
                            <span className="font-mono text-[11px] px-2 py-1 rounded-none border border-line-dark bg-surface-2 text-bone">
                              {REDEMPTION_STATUS_LABELS[row.status]}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] leading-relaxed text-bone-2 mt-1 tabular-nums">
                            {row.point_cost} pts · Requested{' '}
                            {new Date(row.requested_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              timeZone: 'America/Chicago',
                            })}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.section>
          )}
        </div>

        {/* Progression — lifetime tier ladder */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          aria-labelledby="progression-heading"
          className={cardClass}
          data-testid="my-progress-progression"
        >
          <FrameTicks />
          <div className="p-5 sm:p-6">
            <div className="mb-3 flex items-center gap-2">
              <TreePine className="h-4 w-4 text-bone-2" aria-hidden />
              <h2 id="progression-heading" className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">
                Tier progression
              </h2>
            </div>
            {levelLoading || !level ? (
              <div className={`h-20 ${skeletonClass}`} aria-busy="true" />
            ) : (
              <>
                <p className="type-novel text-2xl font-semibold text-bone">
                  {formatTierLabel(level.tierName, level.subLevelLabel)}
                </p>
                <p className="mt-0.5 text-xs text-bone-2">
                  {level.lifetimeEarned} lifetime earned · ladder runs on points you keep, not wallet spend
                </p>
                <TierProgressBar level={level} className="mt-3" />
              </>
            )}
          </div>
        </motion.section>

        {/* Badge case + weekly streak */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          className="space-y-4"
          aria-labelledby="badges-heading"
        >
          <div>
            <h2 id="badges-heading" className="type-novel text-2xl text-bone">
              Badge case
            </h2>
            <p className="text-xs text-bone-2 mt-0.5">Progress toward the next prestige tier</p>
          </div>
          <BadgeCase items={badgeProgress} isLoading={badgeProgressLoading} />
          <WeeklyStreakPanel streak={weeklyStreak} isLoading={weeklyStreakLoading} />
          <Suspense fallback={null}>
            <Phase2ChallengeSection />
          </Suspense>
        </motion.section>

        {/* Recognition + standings */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          className={`${cardClass} p-5 sm:p-6 space-y-6`}
        >
          <FrameTicks />
          <RecognitionFeed limit={15} />
          <Suspense fallback={null}>
            <Phase2SeasonStandingsSection />
          </Suspense>
          <StandingsPanel limit={10} />
        </motion.section>

        {/* Monthly rewards — raffle + briefing streak grouped */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          aria-labelledby="monthly-heading"
          className="space-y-3"
        >
          <div>
            <h2 id="monthly-heading" className="type-novel text-2xl text-bone">
              This month
            </h2>
            <p className="text-xs text-bone-2 mt-0.5">Raffle entries and briefing streak</p>
          </div>
          <div
            className={`grid gap-4 ${
              entries && entries.currentStreak > 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <section
              aria-labelledby="raffle-heading"
              className={cardClass}
              data-testid="my-points-raffle"
            >
              <FrameTicks />
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Ticket className="w-4 h-4 text-bone" aria-hidden />
                  <h3 id="raffle-heading" className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">
                    {MONTHS[now.month - 1]} raffle
                  </h3>
                </div>
                {raffleEntriesLoading ? (
                  <div
                    className={`h-16 ${skeletonClass}`}
                    aria-busy="true"
                    aria-label="Loading raffle entries"
                  />
                ) : (
                  <>
                    <p className="type-numeric text-[clamp(2rem,4vw,3.5rem)] leading-tight text-bone tabular-nums">
                      {raffleEntries}
                    </p>
                    <p className="text-xs text-bone-2 mt-1">{raffleStanding.entriesLabel}</p>
                    {entries && entries.totalBonus > 0 && (
                      <p className="text-xs text-bone-2 mt-1">
                        {entries.baseEntries} daily claim{entries.baseEntries !== 1 ? 's' : ''}
                        {' '}+ {entries.totalBonus} streak bonus
                      </p>
                    )}
                    {raffleStanding.oddsLabel && (
                      <p className="text-xs text-bone-2 mt-2">{raffleStanding.oddsLabel}</p>
                    )}
                    {raffleStanding.participantsLabel && (
                      <p className="text-xs text-bone-2 mt-1">{raffleStanding.participantsLabel}</p>
                    )}
                  </>
                )}
              </div>
            </section>

            {entries && entries.currentStreak > 0 && (
              <section className={cardClass} data-testid="my-points-briefing-streak">
                <FrameTicks />
                <div className="p-5 sm:p-6 h-full flex flex-col justify-center">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-bone" aria-hidden />
                    <span className="text-sm text-bone-2 font-medium">
                      {entries.currentStreak}-day briefing streak
                    </span>
                  </div>
                  {entries.nextMilestone && (
                    <p className="text-xs text-bone-2 mt-1 ml-6">
                      {entries.nextMilestone.daysNeeded} more day
                      {entries.nextMilestone.daysNeeded !== 1 ? 's' : ''} for +{entries.nextMilestone.bonusEntries} bonus entries
                    </p>
                  )}
                </div>
              </section>
            )}
          </div>
        </motion.section>

        {/* Ledger — breakdown + activity grouped */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          aria-labelledby="ledger-heading"
          className="space-y-4"
        >
          <div>
            <h2 id="ledger-heading" className="type-novel text-2xl text-bone">
              Your ledger
            </h2>
            <p className="text-xs text-bone-2 mt-0.5">How you earned and recent activity</p>
          </div>

          <section
            aria-labelledby="breakdown-heading"
            className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink"
            data-testid="my-points-breakdown"
          >
            <FrameTicks />
            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-3">
                <PieChart className="w-4 h-4 text-ink" aria-hidden />
                <h3 id="breakdown-heading" className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                  How you earned
                </h3>
              </div>
              {breakdownLoading ? (
                <div className="space-y-2" aria-busy="true" aria-label="Loading breakdown">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className={`h-10 rounded-none border border-line-light bg-ink/10 animate-pulse motion-reduce:animate-none`} />
                  ))}
                </div>
              ) : breakdown.length === 0 ? (
                <div className={`min-w-0 border-b border-line-light p-8 text-center`}>
                  <PieChart className="w-10 h-10 text-ink-2 mx-auto mb-3" aria-hidden />
                  <p className="text-ink-2 text-sm font-medium">No earnings yet</p>
                  <p className="text-ink-2 text-xs mt-1 leading-relaxed">
                    Complete safety briefings and daily forms to start earning points.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2" data-testid="my-points-breakdown-list">
                  {breakdown.map((bucket) => (
                    <li
                      key={bucket.key}
                      className={`min-w-0 border-b border-line-light flex items-center justify-between gap-3 p-3`}
                    >
                      <span className="text-sm text-ink-2">{bucket.label}</span>
                      <span
                        className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink"
                      >
                        {bucket.total >= 0 ? '+' : ''}
                        {bucket.total} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {breakdownMismatch && (
                <p className="mt-3 border-l border-ink-2 pl-3 text-xs text-ink-2" role="status" data-testid="breakdown-reconcile-warning">
                  Breakdown total ({breakdownSum}) differs from wallet ({balance}). Contact support if this persists.
                </p>
              )}
            </div>
          </section>

          <section
            aria-labelledby="activity-heading"
            className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink"
            data-testid="my-points-activity"
          >
            <FrameTicks />
            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-ink-2" aria-hidden />
                <h3 id="activity-heading" className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink">
                  Recent activity
                </h3>
              </div>
              {activityLoading ? (
                <div className="space-y-2" aria-busy="true" aria-label="Loading activity">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className={`h-12 rounded-none border border-line-light bg-ink/10 animate-pulse motion-reduce:animate-none`} />
                  ))}
                </div>
              ) : transactions.length === 0 ? (
                <div className={`min-w-0 border-b border-line-light p-8 text-center`}>
                  <History className="w-10 h-10 text-ink-2 mx-auto mb-3" aria-hidden />
                  <p className="text-ink-2 text-sm font-medium">No point activity yet</p>
                  <p className="text-ink-2 text-xs mt-1 leading-relaxed">
                    Transactions from briefings, forms, and redemptions will show up here.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2" data-testid="my-points-activity-list">
                  {transactions.map((tx) => (
                    <li
                      key={tx.id}
                      className={`min-w-0 border-b border-line-light p-3 flex flex-col sm:flex-row items-start justify-between gap-2 sm:gap-3`}
                      data-testid={`activity-row-${tx.id}`}
                    >
                      <p className="text-sm text-ink-2">
                        {formatActivityLine(tx, { itemName: tx.item_name })}
                      </p>
                      <time
                        className="font-mono text-[11px] text-ink-2 shrink-0 tabular-nums"
                        dateTime={tx.created_at}
                      >
                        {new Date(tx.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          timeZone: 'America/Chicago',
                        })}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </motion.section>

        {/* Hub links */}
        <motion.section
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          transition={pageEnter}
          className="space-y-3"
          aria-labelledby="hub-heading"
          data-testid="my-points-hub-links"
        >
          <h2 id="hub-heading" className="type-novel text-2xl text-bone">
            Go further
          </h2>
          <Link
            to="/rewards-store"
            className={`${cardClass} flex items-center justify-between gap-3 p-4 hover:border-ember hover:bg-ember/10 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember min-h-11`}
          >
            <FrameTicks />
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-10 h-10 rounded-none border border-line-dark bg-surface-2 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-bone" aria-hidden />
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">Rewards Store</p>
                <p className="text-xs text-bone-2">Spend points on gear and gift cards</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 text-bone-2" aria-hidden />
          </Link>
          <Link
            to="/safety-rewards#ways-to-earn-heading"
            className={`${cardClass} flex items-center justify-between gap-3 p-4 hover:border-ember hover:bg-ember/10 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember min-h-11`}
          >
            <FrameTicks />
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-10 h-10 rounded-none border border-line-dark bg-surface-2 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-bone" aria-hidden />
              </div>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">Ways to Earn</p>
                <p className="text-xs text-bone-2">See all the ways to grow your balance</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0 text-bone-2" aria-hidden />
          </Link>
        </motion.section>
      </div>
    </DashboardLayout>
  );
}
