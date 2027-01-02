/**
 * EnhancedEmptyStates Component Collection
 * 
 * Actionable empty states that guide users to their next step
 * instead of just showing "nothing here" messages.
 * 
 * UX Philosophy:
 * - Empty states should be helpful, not dead ends
 * - Provide clear next actions
 * - Use friendly, encouraging language
 * - Visual interest to reduce feeling of emptiness
 */

import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Inbox,
  Phone,
  FileText,
  CheckCircle2,
  History,
  Sparkles,
  ArrowRight,
  Trophy,
} from 'lucide-react';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { DashboardFrameTicks } from './DashboardGrid';

// ============================================================================
// EMPTY JOBS STATE (Enhanced)
// ============================================================================

export const EnhancedEmptyJobsState = memo(function EnhancedEmptyJobsState() {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-8 text-center relative min-w-0 border border-line-dark bg-surface-1 px-4 text-bone"
    >
      <DashboardFrameTicks />
      {/* Field icon */}
      <motion.div
        animate={caps.prefersReducedMotion ? undefined : { opacity: [0.7, 1] }}
        transition={{ duration: 0.45 }}
        className="relative mb-4"
      >
        <div className="relative w-16 h-16 rounded-none border border-line-dark flex items-center justify-center shrink-0">
          <Inbox aria-hidden="true" className="w-8 h-8 text-bone" />
        </div>
      </motion.div>
      
      {/* Message */}
      <h4 className="type-novel text-base font-semibold text-bone-2 mb-1">No Active <em className="type-editorial-alt">Jobs</em></h4>
      <p className="text-sm text-bone-2 max-w-xs mb-4">
        Jobs assigned to you will appear here. Check back soon or contact your foreman.
      </p>
      
      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Link
          to="/contact"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-none bg-void border border-line-dark text-bone text-sm font-medium hover:bg-surface-2 transition-colors min-h-11 max-w-full justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <Phone aria-hidden="true" className="w-4 h-4" />
          Contact Foreman
        </Link>
        <Link
          to="/forms"
          className="inline-flex items-center gap-2 px-3 py-2 rounded-none bg-surface-1 border border-line-dark text-bone-2 text-sm font-medium hover:bg-surface-2 transition-colors min-h-11 max-w-full justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <FileText aria-hidden="true" className="w-4 h-4" />
          Submit Forms
        </Link>
      </div>
    </motion.div>
  );
});

// ============================================================================
// ALL FORMS COMPLETE STATE
// ============================================================================

export const AllFormsCompleteState = memo(function AllFormsCompleteState() {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-6 text-center relative min-w-0 border border-line-dark bg-surface-1 px-4 text-bone"
    >
      <DashboardFrameTicks />
      {/* Completion status */}
      <motion.div
        animate={caps.prefersReducedMotion ? undefined : { opacity: [0.7, 1] }}
        transition={{ duration: 0.45 }}
        className="relative mb-3"
      >
        <div className="relative w-14 h-14 rounded-none border border-line-dark flex items-center justify-center shrink-0">
          <CheckCircle2 aria-hidden="true" className="w-7 h-7 text-bone" />
        </div>
        {/* Sparkles */}
        <motion.div
          className="absolute -top-1 -right-1"
          animate={caps.prefersReducedMotion ? undefined : { opacity: [0.7, 1] }}
          transition={{ duration: 0.45 }}
        >
          <Sparkles aria-hidden="true" className="w-4 h-4 text-bone" />
        </motion.div>
      </motion.div>
      
      <h4 className="type-novel text-base font-bold text-bone mb-1">You're All Caught <em className="type-editorial-alt">Up!</em></h4>
      <p className="text-sm text-bone-2 max-w-xs mb-3">
        All compliance forms submitted for today. Great job staying safe!
      </p>
      
      <Link
        to="/forms-history"
        className="inline-flex items-center gap-2 text-sm text-bone hover:bg-surface-2 hover:text-bone transition-colors min-h-11 max-w-full justify-center border border-line-dark px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
      >
        <History aria-hidden="true" className="w-4 h-4" />
        View submission history
        <ArrowRight aria-hidden="true" className="w-3 h-3" />
      </Link>
    </motion.div>
  );
});

// ============================================================================
// NO REWARDS STATE
// ============================================================================

export const NoRewardsState = memo(function NoRewardsState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-4 text-center relative min-w-0 border border-line-dark bg-surface-1 px-4 text-bone"
    >
      <DashboardFrameTicks />
      <div className="relative mb-3">
        <div className="relative w-12 h-12 rounded-none border border-line-dark flex items-center justify-center shrink-0">
          <Trophy aria-hidden="true" className="w-6 h-6 text-bone" />
        </div>
      </div>
      
      <h4 className="type-novel text-sm font-semibold text-bone-2 mb-1">Start Earning <em className="type-editorial-alt">Points</em></h4>
      <p className="text-sm text-bone-2 max-w-[200px] mb-3">
        Read safety announcements to earn reward points!
      </p>
      
      <Link
        to="/announcements"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none bg-void border border-line-dark text-bone text-xs font-medium hover:bg-surface-2 transition-colors min-h-11 max-w-full justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
      >
        <Sparkles aria-hidden="true" className="w-3 h-3" />
        View Announcements
      </Link>
    </motion.div>
  );
});

// ============================================================================
// WEEKEND MODE STATE
// ============================================================================

export const WeekendModeState = memo(function WeekendModeState() {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex items-center gap-4 px-4 py-3 relative min-w-0 border border-line-dark bg-surface-1 text-bone"
    >
      <DashboardFrameTicks />
      <motion.div
        animate={caps.prefersReducedMotion ? undefined : { opacity: [0.7, 1] }}
        transition={{ duration: 0.45 }}
        className="w-12 h-12 rounded-none border border-line-dark flex items-center justify-center shrink-0"
      >
        <Sparkles aria-hidden="true" className="w-6 h-6 text-bone" />
      </motion.div>
      
      <div className="min-w-0">
        <h4 className="type-novel text-sm font-bold text-bone mb-0.5">Weekend <em className="type-editorial-alt">Mode</em> 🎉</h4>
        <p className="text-sm text-bone-2">Enjoy your time off! No compliance forms required today.</p>
      </div>
    </motion.div>
  );
});

// ============================================================================
// EMPTY ANNOUNCEMENTS STATE
// ============================================================================

export const EmptyAnnouncementsState = memo(function EmptyAnnouncementsState() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-8 text-center relative min-w-0 border border-line-dark bg-surface-1 px-4 text-bone"
    >
      <DashboardFrameTicks />
      <div className="relative mb-4">
        <div className="relative w-14 h-14 rounded-none border border-line-dark flex items-center justify-center shrink-0">
          <FileText aria-hidden="true" className="w-7 h-7 text-blueprint" />
        </div>
      </div>
      
      <h4 className="type-novel text-base font-semibold text-bone-2 mb-1">No Announcements <em className="type-editorial-alt">Yet</em></h4>
      <p className="text-sm text-bone-2 max-w-xs">
        Company announcements and safety updates will appear here.
      </p>
    </motion.div>
  );
});

// ============================================================================
// LOADING ERROR STATE
// ============================================================================

interface LoadingErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export const LoadingErrorState = memo(function LoadingErrorState({
  message = 'Something went wrong',
  onRetry,
}: LoadingErrorStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-6 text-center relative min-w-0 border border-line-dark bg-surface-1 px-4 text-bone"
      role="alert"
    >
      <DashboardFrameTicks />
      <div className="w-12 h-12 rounded-none bg-danger/10 border border-danger/40 flex items-center justify-center mb-3 shrink-0">
        <span className="text-2xl">⚠️</span>
      </div>
      
      <h4 className="type-novel text-sm font-semibold text-danger mb-1"><em className="type-editorial-alt">Oops!</em></h4>
      <p className="text-sm text-bone-2 max-w-xs mb-3">{message}</p>
      
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-none bg-void border border-line-dark text-bone text-sm font-medium hover:bg-surface-2 transition-colors min-h-11 max-w-full justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          Try Again
        </button>
      )}
    </motion.div>
  );
});
