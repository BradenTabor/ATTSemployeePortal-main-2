/**
 * RewardPointsCard Component
 * 
 * Displays the user's earned reward points from Safety AI announcement engagement.
 * Gamification element that encourages employees to read safety announcements.
 * 
 * UX Philosophy:
 * - Celebration of achievement - makes users feel good about engagement
 * - Clear progress visualization - users see their contribution
 * - Non-intrusive - informational, not demanding action
 * - Quick link to announcements for further engagement
 */

import { memo, useMemo, useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Trophy,
  Star,
  Sparkles,
  ChevronRight,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { WidgetFrameTicks } from './WidgetHeader';

// ============================================================================
// TYPES
// ============================================================================

interface RewardData {
  totalPoints: number;
  claimsCount: number;
  loading: boolean;
  error: string | null;
}

interface RewardPointsCardProps {
  /** Theme variant for different dashboard contexts */
  theme?: 'emerald' | 'blue';
  /** Compact mode shows minimal info */
  compact?: boolean;
}

// ============================================================================
// THEME CONFIG
// ============================================================================

const rewardTheme = {
  border: 'border-line-dark',
  bg: '#0B100D',
};
const themeConfig = { emerald: rewardTheme, blue: rewardTheme };

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getEngagementLevel(points: number): { level: string; nextLevel: number; progress: number } {
  if (points >= 50) return { level: 'Safety Champion', nextLevel: 100, progress: (points - 50) / 50 };
  if (points >= 25) return { level: 'Safety Pro', nextLevel: 50, progress: (points - 25) / 25 };
  if (points >= 10) return { level: 'Safety Aware', nextLevel: 25, progress: (points - 10) / 15 };
  if (points >= 5) return { level: 'Getting Started', nextLevel: 10, progress: (points - 5) / 5 };
  return { level: 'Newcomer', nextLevel: 5, progress: points / 5 };
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function RewardPointsCardComponent({ theme = 'emerald', compact = false }: RewardPointsCardProps) {
  const { user } = useAuth();
  const themeStyles = themeConfig[theme];
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  const [rewards, setRewards] = useState<RewardData>({
    totalPoints: 0,
    claimsCount: 0,
    loading: true,
    error: null,
  });

  // Fetch reward points
  const fetchRewards = useCallback(async () => {
    if (!user?.id) return;
    
    try {
      // Displayed total = ledger balance (single source of truth). Claim count
      // stays sourced from announcement_rewards (it counts announcement claims).
      const [balanceResult, claimsResult] = await Promise.all([
        supabase.rpc('get_user_point_balance', { target_user_id: user.id }),
        supabase
          .from('announcement_rewards')
          .select('points_awarded')
          .eq('user_id', user.id),
      ]);

      if (balanceResult.error) throw balanceResult.error;
      if (claimsResult.error) throw claimsResult.error;

      const totalPoints = (balanceResult.data as number) ?? 0;
      const claimsCount = claimsResult.data?.length ?? 0;

      setRewards({
        totalPoints,
        claimsCount,
        loading: false,
        error: null,
      });
    } catch {
      setRewards(prev => ({
        ...prev,
        loading: false,
        error: 'Failed to load rewards',
      }));
    }
  }, [user?.id]);

  useEffect(() => {
    fetchRewards();
  }, [fetchRewards]);

  const engagement = useMemo(() => getEngagementLevel(rewards.totalPoints), [rewards.totalPoints]);

  // Loading state
  if (rewards.loading) {
    return (
      <div
        role="status"
        aria-label="Loading reward points"
        className={`relative min-w-0 rounded-none border ${themeStyles.border} p-5 motion-safe:animate-pulse`}
        style={{ background: themeStyles.bg }}
      >
        <WidgetFrameTicks />
        <div className="flex items-center gap-3" aria-hidden="true">
          <div className="h-12 w-12 bg-bone/15" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-5 w-16 bg-bone/20" />
            <div className="h-3 w-24 bg-bone/15" />
          </div>
        </div>
      </div>
    );
  }

  if (rewards.error) {
    return (
      <div role="alert" className="relative min-w-0 border border-danger/40 bg-surface-1 p-5 text-bone">
        <WidgetFrameTicks />
        <h3 className="type-novel text-xl">Reward <span className="type-editorial-alt">points</span></h3>
        <p className="mt-3 flex items-start gap-2 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {rewards.error}
        </p>
      </div>
    );
  }

  // Compact mode - just show points
  if (compact) {
    return (
      <motion.div
        initial={caps.prefersReducedMotion ? false : { opacity: 1, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: caps.prefersReducedMotion ? 0.15 : 0.45 }}
        whileHover={caps.prefersReducedMotion ? undefined : { y: -2 }}
      >
        <Link
          to="/announcements"
          className={`group relative flex min-h-11 min-w-0 items-center gap-3 rounded-none border ${themeStyles.border} px-5 py-4 text-bone transition-colors hover:border-ember focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none`}
          style={{ background: themeStyles.bg }}
        >
          <WidgetFrameTicks />
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
            <Trophy className="h-5 w-5 text-bone-2" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="font-mono text-xl tabular-nums text-bone">{rewards.totalPoints}</span>
              <span className="type-instrument text-bone-2">pts</span>
            </div>
            <p className="mt-1 break-words text-xs text-bone-2">{engagement.level}</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-bone-2 group-hover:text-ember" aria-hidden="true" />
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={caps.prefersReducedMotion ? false : { opacity: 1, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: caps.prefersReducedMotion ? 0.15 : 0.45 }}
      className={`relative min-w-0 rounded-none border ${themeStyles.border}`}
      style={{ background: themeStyles.bg }}
    >
      <WidgetFrameTicks />
      <div className="p-5">
        <div className="mb-5 flex items-center gap-3 border-b border-line-dark pb-4">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
            <Trophy className="h-5 w-5 text-bone-2" aria-hidden="true" />
            {rewards.totalPoints >= 10 && (
              <Star className="absolute -right-1 -top-1 h-3 w-3 bg-surface-1 text-bone" aria-hidden="true" />
            )}
          </div>
          <h3 className="type-novel text-xl text-bone">Reward <span className="type-editorial-alt">points</span></h3>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span key={rewards.totalPoints} className="font-mono text-[clamp(2rem,5vw,2.75rem)] leading-none tabular-nums text-bone">
            {rewards.totalPoints}
          </span>
          <span className="type-instrument text-bone-2">points</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="border border-line-dark bg-surface-2 px-2 py-1 font-mono text-[11px] text-bone">{engagement.level}</span>
          {engagement.nextLevel > rewards.totalPoints && (
            <span className="text-xs text-bone-2">· {engagement.nextLevel - rewards.totalPoints} to next level</span>
          )}
        </div>
        {rewards.totalPoints < 100 && (
          <div className="mt-4 h-1.5 overflow-hidden bg-bone/15">
            <motion.div
              className="h-full bg-blueprint"
              initial={false}
              animate={{ width: `${Math.min(engagement.progress * 100, 100)}%` }}
              transition={{ duration: caps.prefersReducedMotion ? 0 : 0.45, ease: 'easeOut' }}
            />
          </div>
        )}
        <div className="mt-3 flex items-center gap-1.5 text-xs text-bone-2">
          <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{rewards.claimsCount} announcements read</span>
        </div>
        <motion.div
          className="mt-5"
          whileHover={caps.prefersReducedMotion ? undefined : { y: -1 }}
          whileTap={caps.prefersReducedMotion ? undefined : { opacity: 0.85 }}
        >
          <Link
            to="/announcements"
            className="group flex min-h-11 items-center justify-between gap-3 rounded-none border border-line-dark bg-surface-2 px-3 py-3 text-bone transition-colors hover:border-ember hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-bone-2" aria-hidden="true" />
              <span className="text-xs leading-relaxed">Earn more by reading announcements</span>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-bone-2 group-hover:text-ember" aria-hidden="true" />
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
}

export const RewardPointsCard = memo(RewardPointsCardComponent);
export default RewardPointsCard;
