import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Flame, PartyPopper, Users, Gift, ChevronRight, ShoppingBag, Wallet } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { isFieldRole } from '../config/safetyBriefing';
import {
  useMonthlyReward,
  useMonthlyDrawing,
  useUserMonthlyEntries,
  useUserRaffleEntries,
  useTotalMonthlyEntries,
} from '../hooks/safetyRewards';
import MonthlyCalendarGrid from '../components/safety-rewards/MonthlyCalendarGrid';
import WaysToEarn from '../components/safety-rewards/WaysToEarn';
import { useDashboardCardTheme } from '../contexts/dashboardCardTheme';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function SafetyRewardsPage() {
  const { user, role } = useAuth();
  const theme = useDashboardCardTheme();
  const cardClass = theme.cardClass + " relative !rounded-none !border !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none";
  const subtleClass = theme.subtleClass + " !rounded-none !border !border-line-dark !bg-surface-2 !bg-none !shadow-none !backdrop-blur-none";

  const now = useMemo(() => {
    const d = new Date();
    return {
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      date: d,
    };
  }, []);

  const isField = isFieldRole(role);

  const { data: reward, isLoading: rewardLoading } = useMonthlyReward(now.year, now.month);
  const { data: drawing } = useMonthlyDrawing(now.year, now.month);
  const { data: entries, isLoading: entriesLoading } = useUserMonthlyEntries(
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

  // Past winners: previous 3 months
  const pastMonths = useMemo(() => {
    const result: { year: number; month: number }[] = [];
    for (let i = 1; i <= 3; i++) {
      let m = now.month - i;
      let y = now.year;
      if (m < 1) {
        m += 12;
        y -= 1;
      }
      result.push({ year: y, month: m });
    }
    return result;
  }, [now]);

  // Calendar data
  const calendarData = useMemo(() => {
    if (!entries) return { claimed: new Set<number>(), announcements: new Set<number>() };

    const claimed = new Set(
      entries.claimedDays.map((d) => new Date(d + 'T12:00:00').getDate()),
    );
    const announcements = new Set(
      entries.announcementDays.map((d) => new Date(d + 'T12:00:00').getDate()),
    );
    return { claimed, announcements };
  }, [entries]);

  return (
    <DashboardLayout title="Safety Rewards" pageHeading>
      <div className="mx-auto w-full max-w-[1320px] space-y-6 px-5 pb-8 sm:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="relative border border-line-dark bg-surface-1 p-5 text-left sm:p-8"
        >
          <FrameTicks />
          <h1 className="type-novel text-bone text-[clamp(2rem,5vw,4rem)]">Safety <span className="type-editorial-alt">Rewards</span></h1>
          <p className="type-instrument mt-3 text-bone-2">
            {MONTHS[now.month - 1]} {now.year}
          </p>
        </motion.div>

        {/* My Points + Rewards Store links */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <Link
            to="/my-points"
            className={`${cardClass} flex items-center justify-between gap-3 min-h-11 p-4 hover:!border-ember transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-surface-2 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-bone-2" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-semibold text-bone">My Progress</p>
                <p className="text-xs text-bone-2">Wallet, breakdown, and activity</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-bone-2" aria-hidden />
          </Link>
          <Link
            to="/rewards-store"
            className={`${cardClass} flex items-center justify-between gap-3 min-h-11 p-4 hover:!border-ember transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-none bg-surface-1 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-bone-2" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-semibold text-bone">Rewards Store</p>
                <p className="text-xs text-bone-2">Spend points on gear and gift cards</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-bone-2" aria-hidden />
          </Link>
        </motion.div>

        {/* Prize Display Card */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          {rewardLoading ? (
            <div className={`${cardClass} p-5 motion-safe:animate-pulse motion-reduce:animate-none`}>
              <div className="h-40 bg-bone/15 rounded-none mb-4" />
              <div className="h-5 w-48 bg-bone/15 rounded-none mx-auto" />
            </div>
          ) : reward ? (
            <div className={`${cardClass} overflow-hidden`}>
              {reward.grand_prize_image_url ? (
                <div className="w-full h-48 sm:h-56">
                  <img
                    src={reward.grand_prize_image_url}
                    alt={reward.grand_prize_name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full h-40 bg-surface-2 flex items-center justify-center">
                  <Trophy className="w-16 h-16 text-bone-2" />
                </div>
              )}
              <div className="border-t border-line-light bg-paper p-5 text-left [&_p]:text-ink-2 [&_h2]:text-ink">
                <p className="type-instrument mb-2 text-bone-2">
                  Grand Prize
                </p>
                <h2 className="text-lg font-bold text-bone">
                  {reward.grand_prize_name}
                </h2>
                {reward.grand_prize_description && (
                  <p className="mt-2 text-sm text-ink-2">
                    {reward.grand_prize_description}
                  </p>
                )}
              </div>

              {/* Runner-up prizes */}
              {(reward.runner_up_1_name || reward.runner_up_2_name) && (
                <div className="border-t border-line-dark px-4 py-3 flex gap-3">
                  {reward.runner_up_1_name && (
                    <div className="flex-1 text-center">
                      <p className="type-instrument text-bone-2">
                        Runner-up
                      </p>
                      <p className="text-sm text-bone-2 font-medium mt-0.5">
                        {reward.runner_up_1_name}
                      </p>
                    </div>
                  )}
                  {reward.runner_up_2_name && (
                    <div className="flex-1 text-center">
                      <p className="type-instrument text-bone-2">
                        Runner-up
                      </p>
                      <p className="text-sm text-bone-2 font-medium mt-0.5">
                        {reward.runner_up_2_name}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className={`${cardClass} p-8 text-center`}>
              <Gift className="w-10 h-10 text-bone-2 mx-auto mb-3" />
              <p className="text-sm text-bone-2">
                Reward coming soon — check back!
              </p>
            </div>
          )}
        </motion.div>

        {/* Entries Summary (field roles only) */}
        {isField ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={cardClass}
          >
            <FrameTicks />
            {entriesLoading || raffleEntriesLoading ? (
              <div className="p-4 motion-safe:animate-pulse motion-reduce:animate-none">
                <div className="h-12 w-20 bg-bone/15 rounded-none mx-auto mb-2" />
                <div className="h-4 w-40 bg-bone/15 rounded-none mx-auto" />
              </div>
            ) : entries ? (
              <div className="bg-paper p-5 text-ink [&_p]:text-ink-2 [&_span]:text-ink-2 [&_p.type-numeric]:text-ink">
                <div className="text-center mb-3">
                  <p className="type-instrument text-ink-2 mb-2">Your entries this month</p>
                  <p className="type-numeric text-4xl !text-ink">
                    {raffleEntries}
                  </p>
                  <p className="text-xs text-bone-2 mt-1">
                    {entries.baseEntries} daily claim{entries.baseEntries !== 1 ? 's' : ''}
                    {entries.totalBonus > 0 && (
                      <span className="text-bone-2">
                        {' '}+ {entries.totalBonus} streak bonus
                      </span>
                    )}
                  </p>
                </div>

                {/* Streak indicator */}
                {entries.currentStreak > 0 && (
                  <div className="mt-4 border border-line-light bg-paper p-4 [&_span]:text-ink [&_p]:text-ink-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-bone-2" />
                      <span className="text-sm text-bone-2 font-medium">
                        {entries.currentStreak}-day streak
                      </span>
                    </div>
                    {entries.nextMilestone && (
                      <p className="text-xs text-bone-2 mt-1 ml-6">
                        {entries.nextMilestone.daysNeeded} more day{entries.nextMilestone.daysNeeded !== 1 ? 's' : ''} to earn +{entries.nextMilestone.bonusEntries} bonus entries!
                      </p>
                    )}
                  </div>
                )}

                {/* Participant count */}
                {stats && stats.totalParticipants > 0 && (
                  <div className="flex items-center justify-center gap-1.5 mt-3 text-xs text-bone-2">
                    <Users className="w-3 h-3" />
                    {stats.totalParticipants} participant{stats.totalParticipants !== 1 ? 's' : ''} this month
                  </div>
                )}
              </div>
            ) : (
              <div className="border-t border-line-light bg-paper p-5 text-left [&_p]:text-ink-2 [&_h2]:text-ink">
                <p className="text-sm text-bone-2">
                  Claim your daily safety briefing to start earning raffle entries!
                </p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={`${cardClass} p-4 text-center`}
          >
            <Trophy className="w-6 h-6 text-bone-2 mx-auto mb-2" />
            <p className="text-sm text-bone-2">
              Watch the drawing at month end!
            </p>
            {stats && stats.totalParticipants > 0 && (
              <p className="text-xs text-bone-2 mt-1">
                {stats.totalParticipants} participant{stats.totalParticipants !== 1 ? 's' : ''} entered so far
              </p>
            )}
          </motion.div>
        )}

        {/* Ways to Earn — static reference (no live point_rules fetch) */}
        <div className="[&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-bone [&_[class*='text-green']]:!text-bone [&_[class*='border-emerald']]:!border-line-dark [&_[class*='bg-amber']]:!bg-transparent [&_[class*='text-amber']]:!text-bone [&_[class*='bg-orange']]:!bg-transparent [&_[class*='text-orange']]:!text-bone-2 [&_[class*='bg-purple']]:!bg-transparent [&_[class*='text-purple']]:!text-bone-2 [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none"><WaysToEarn /></div>

        {/* Calendar Grid */}
        {isField && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={`${cardClass} p-4`}
          >
            <h3 className="text-sm font-semibold text-bone mb-3">
              {MONTHS[now.month - 1]} Progress
            </h3>
            <div className="[&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_*]:!backdrop-blur-none [&_[class*='bg-emerald']]:!bg-transparent [&_[class*='bg-green']]:!bg-transparent [&_[class*='text-emerald']]:!text-bone [&_[class*='text-green']]:!text-bone [&_[class*='border-emerald']]:!border-line-dark [&_[class*='bg-amber']]:!bg-transparent [&_[class*='text-amber']]:!text-bone [&_[class*='bg-orange']]:!bg-transparent [&_[class*='text-orange']]:!text-bone-2 [&_[class*='bg-purple']]:!bg-transparent [&_[class*='text-purple']]:!text-bone-2 [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none"><MonthlyCalendarGrid
              year={now.year}
              month={now.month}
              claimedDays={calendarData.claimed}
              announcementDays={calendarData.announcements}
              today={now.day}
            /></div>

            {/* Legend */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-5 justify-center">
              <div className="flex items-center gap-1.5 text-[10px] text-bone-2">
                <div className="w-2.5 h-2.5 rounded-full bg-verdant-500" />
                Claimed
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-bone-2">
                <div className="w-2.5 h-2.5 rounded-none border border-danger/40" />
                Missed
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-bone-2">
                <div className="w-2.5 h-2.5 rounded-none bg-surface-2" />
                No briefing
              </div>
            </div>
          </motion.div>
        )}

        {/* Drawing Result */}
        {drawing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={`${cardClass} p-5 text-left border-line-dark`}
          >
            <PartyPopper className="w-8 h-8 text-bone-2 mx-auto mb-2" />
            <p className="type-instrument mb-2 text-bone-2">
              Winner
            </p>
            <p className="text-lg font-bold text-bone">
              {drawing.grand_prize_winner?.full_name ?? 'No winner'}
            </p>
            {reward && (
              <p className="text-sm text-bone-2 mt-0.5">
                won {reward.grand_prize_name}
              </p>
            )}

            {(drawing.runner_up_1_winner || drawing.runner_up_2_winner) && (
              <div className="mt-3 pt-3 border-t border-line-dark space-y-1">
                {drawing.runner_up_1_winner && (
                  <p className="text-xs text-bone-2">
                    Runner-up: <span className="text-bone-2">{drawing.runner_up_1_winner.full_name}</span>
                  </p>
                )}
                {drawing.runner_up_2_winner && (
                  <p className="text-xs text-bone-2">
                    Runner-up: <span className="text-bone-2">{drawing.runner_up_2_winner.full_name}</span>
                  </p>
                )}
              </div>
            )}

            {isField && entries && (
              <p className="text-xs text-bone-2 mt-3">
                You had {entries.totalEntries} of {drawing.total_entries} total entries
              </p>
            )}
          </motion.div>
        )}

        {/* Drawing not yet run message */}
        {!drawing && !rewardLoading && reward && (
          <div className={`${subtleClass} p-3 rounded-none text-center`}>
            <p className="text-xs text-bone-2">
              Drawing at month end — keep claiming daily!
            </p>
          </div>
        )}

        {/* Past Winners */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
        >
          <h3 className="text-sm font-semibold text-bone mb-3">Past Winners</h3>
          <div className="space-y-2">
            {pastMonths.map(({ year, month }) => (
              <PastWinnerCard
                key={`${year}-${month}`}
                year={year}
                month={month}
                cardClass={cardClass}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </DashboardLayout>
  );
}

function PastWinnerCard({
  year,
  month,
  cardClass,
}: {
  year: number;
  month: number;
  cardClass: string;
}) {
  const { data: reward } = useMonthlyReward(year, month);
  const { data: drawing } = useMonthlyDrawing(year, month);

  if (!reward && !drawing) {
    return null;
  }

  return (
    <div className={`${cardClass} p-3 flex items-center gap-3`}>
      {reward?.grand_prize_image_url ? (
        <img
          src={reward.grand_prize_image_url}
          alt={reward?.grand_prize_name ?? ''}
          className="w-10 h-10 rounded-none object-cover border border-line-dark shrink-0"
        />
      ) : (
        <div className="w-10 h-10 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center shrink-0">
          <Trophy className="w-4 h-4 text-bone-2" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs text-bone-2">
          {MONTHS[month - 1]} {year}
        </p>
        <p className="text-sm text-bone font-medium truncate">
          {reward?.grand_prize_name ?? 'Reward'}
        </p>
        {drawing?.grand_prize_winner ? (
          <p className="text-xs text-bone-2 truncate">
            Winner: {drawing.grand_prize_winner.full_name}
          </p>
        ) : (
          <p className="text-xs text-bone-2">No drawing</p>
        )}
      </div>
      {drawing && (
        <div className="text-right shrink-0">
          <p className="text-xs text-bone-2">
            {drawing.total_participants} entered
          </p>
        </div>
      )}
    </div>
  );
}

export default SafetyRewardsPage;
