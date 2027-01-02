/**
 * SafetyPointsLeaderboard Component
 * 
 * Compact leaderboard widget for dashboards showing top safety performers.
 * Uses the unified useSafetyAnalytics hook for consistent data.
 * 
 * Features:
 * - Unified safety score (compliance + announcement engagement)
 * - Period filters (week, month, all-time)
 * - Expandable/collapsible
 * - Theme support (amber, purple)
 * - Compact mode for tighter layouts
 */

import { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Trophy, Medal, Star, ChevronDown, ChevronUp, Flame } from "lucide-react";
import { Link } from "react-router-dom";
import { useSafetyAnalytics, type Period } from "../../hooks/queries/useSafetyAnalytics";
import { cn } from "../../lib/utils";

// ============================================================================
// TYPES
// ============================================================================

export type LeaderboardTheme = 'amber' | 'purple';

interface SafetyPointsLeaderboardProps {
  theme?: LeaderboardTheme;
  compact?: boolean;
  maxEntries?: number;
  showAnalyticsLink?: boolean;
  className?: string;
}

// ============================================================================
// THEME CONFIG
// ============================================================================

const orbitalTheme = {
  container: "border-line-dark bg-surface-1",
  headerIcon: "border-line-dark bg-surface-2",
  headerIconColor: "text-bone-2",
  subtitle: "text-bone-2",
  activeTab: "border-ember bg-ember/10 text-ember",
  inactiveTab: "border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone",
  points: "text-bone",
  border: "border-line-dark",
  statBg: "bg-surface-2",
  linkBg: "border-line-dark bg-surface-2 text-bone-2 hover:bg-surface-3 hover:text-bone",
  roleText: "text-bone-2",
  muted: "text-bone-2",
};

const themeConfig = {
  amber: orbitalTheme,
  purple: orbitalTheme,
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function RankBadge({ rank, compact }: { rank: number; compact?: boolean }) {
  const size = compact ? "w-6 h-6" : "w-7 h-7";
  const iconSize = compact ? "w-3 h-3" : "w-3.5 h-3.5";
  
  if (rank === 1) {
    return (
      <div className={cn(size, "flex shrink-0 items-center justify-center border border-ember/40 bg-ember/10")}>
        <Trophy aria-hidden="true" className={cn(iconSize, "text-ember")} />
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className={cn(size, "flex shrink-0 items-center justify-center border border-line-dark bg-surface-2")}>
        <Medal aria-hidden="true" className={cn(iconSize, "text-bone")} />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className={cn(size, "flex shrink-0 items-center justify-center border border-line-dark bg-surface-2")}>
        <Medal aria-hidden="true" className={cn(iconSize, "text-bone-2")} />
      </div>
    );
  }
  return (
    <div className={cn(size, "flex shrink-0 items-center justify-center border border-line-dark bg-surface-2")}>
      <span className="font-mono text-[11px] text-bone-2">{rank}</span>
    </div>
  );
}

function formatRole(role: string): string {
  return role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function SafetyPointsLeaderboard({
  theme = 'amber',
  compact = false,
  maxEntries = 5,
  showAnalyticsLink = true,
  className,
}: SafetyPointsLeaderboardProps) {
  const reduce = useReducedMotion();
  const [period, setPeriod] = useState<Period>('week');
  const [expanded, setExpanded] = useState(true);
  
  const { data, isLoading } = useSafetyAnalytics(period, maxEntries);
  const leaderboard = data?.leaderboard || [];
  const stats = data?.stats;
  const t = themeConfig[theme];
  
  const periodLabels: Record<Period, string> = {
    week: '7d', month: '30d', quarter: '90d', all: 'All'
  };
  
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.1 }}
      className={cn(
        "relative min-w-0 rounded-none border text-bone",
        t.container,
        className
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      {/* Compact Header */}
      <div className={cn("px-5 py-4", compact ? "" : "sm:px-6 sm:py-5", "border-b", t.border)}>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className={cn(
              compact ? "w-7 h-7" : "w-8 h-8",
              "flex shrink-0 items-center justify-center overflow-hidden border",
              t.headerIcon
            )}>
              <img loading="lazy" src="/assets/safety-leaderboard.webp" alt="" className="w-full h-full object-contain" />
            </div>
            <div>
              <h3 className={cn(compact ? "text-lg" : "text-xl", "type-novel text-bone")}>Safety <span className="italic">Leaderboard</span></h3>
              <p className={cn("font-mono text-[11px]", t.subtitle)}>Top performers</p>
            </div>
          </div>
          <button
            onClick={() => setExpanded(!expanded)}
            aria-label={expanded ? "Collapse safety leaderboard" : "Expand safety leaderboard"}
            aria-expanded={expanded}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 p-2 transition-colors hover:bg-surface-3 motion-reduce:transition-none"
          >
            {expanded ? <ChevronUp aria-hidden="true" className="w-3.5 h-3.5 text-bone-2" /> : <ChevronDown aria-hidden="true" className="w-3.5 h-3.5 text-bone-2" />}
          </button>
        </div>
        
        {/* Period Pills - Inline */}
        <div className="mt-4 grid grid-cols-4 gap-1">
          {(['week', 'month', 'quarter', 'all'] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className={cn(
                "relative min-h-11 min-w-0 border px-2 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors motion-reduce:transition-none",
                period === p ? t.activeTab : t.inactiveTab
              )}
            >
              {periodLabels[p]}
            </button>
          ))}
        </div>
      </div>
      
      {/* Content */}
      <AnimatePresence mode="wait">
        {expanded && (
          <motion.div
            key="safety-leaderboard-content"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {isLoading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex min-h-11 items-center gap-3 border-b border-line-dark py-2 motion-safe:animate-pulse">
                    <div className="h-8 w-8 bg-bone/20" />
                    <div className="h-3 flex-1 bg-bone/20" />
                    <div className="h-3 w-10 bg-bone/20" />
                  </div>
                ))}
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Star aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-bone-2" />
                <p className={cn("text-sm", t.subtitle)}>No data yet</p>
              </div>
            ) : (
              <>
                {/* Stats Row - Ultra Compact */}
                {stats && (
                  <div className={cn("border-b px-5 py-3", t.statBg, t.border)}>
                    <div className="flex min-w-0 items-center justify-between gap-2 font-mono text-[11px]">
                      <span className={t.roleText}>Pts: <span className={cn("font-bold", t.points)}>{stats.total_combined_points}</span></span>
                      <span className={t.roleText}>Fill: <span className="font-mono font-medium text-bone">{stats.form_fill_rate ?? stats.avg_compliance_rate}%</span></span>
                    </div>
                  </div>
                )}
                
                {/* Leaderboard List - Compact */}
                <div className="space-y-0 px-5">
                  {leaderboard.map((entry, idx) => (
                    <motion.div
                      key={entry.user_id}
                      initial={reduce ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: reduce ? 0 : idx * 0.02, duration: 0.1 }}
                      className={cn(
                        "flex min-h-16 min-w-0 items-center gap-3 border-b py-3 transition-colors motion-reduce:transition-none",
                        entry.rank <= 3
                          ? "border-line-dark bg-surface-1"
                          : "border-line-dark bg-surface-1"
                      )}
                    >
                      <RankBadge rank={entry.rank} compact={compact} />
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-sm font-medium text-bone">{entry.full_name}</span>
                          {entry.rank === 1 && (
                            <span className="border border-line-dark px-1 py-0.5 font-mono text-[11px] text-bone-2">★</span>
                          )}
                          {entry.current_streak >= 3 && (
                            <Flame aria-hidden="true" className="h-3 w-3 shrink-0 text-ember" />
                          )}
                        </div>
                        <span className={cn("font-mono text-[11px]", t.roleText)}>{formatRole(entry.role)} • {entry.compliance_rate}%</span>
                      </div>
                      
                      <div className="text-right">
                        <span className={cn("font-mono text-sm font-medium tabular-nums", t.points)}>{entry.total_points}</span>
                        <span className={cn("ml-1 font-mono text-[11px]", t.muted)}>pts</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
                
                {/* Analytics Link - Compact */}
                {showAnalyticsLink && (
                  <div className={cn("border-t p-5", t.border)}>
                    <Link
                      to="/admin/safety-compliance?section=analytics"
                      className={cn("flex min-h-11 items-center justify-center gap-2 rounded-none border px-3 py-3 text-sm font-medium transition-colors motion-reduce:transition-none", t.linkBg)}
                    >
                      View Analytics →
                    </Link>
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
