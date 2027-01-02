/**
 * Feature Preview Components
 * 
 * Stylized mockup previews of app features for the What's New onboarding.
 * These render inside square instrument frames to show users what to expect.
 */

import { memo } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Settings,
  Sparkles,
  Bell,
  Camera,
  CreditCard,
  AlertTriangle,
  Users,
  MapPin,
  PenTool,
  Sliders,
  Zap,
  Shield,
  Truck,
  Lock,
  Trophy,
  Star,
  Flame,
  Award,
  Crown,
  Pin,
  Briefcase,
  FileText,
  Megaphone,
  ChevronRight,
} from 'lucide-react';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// Shared animation variants
const containerVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0,
      delayChildren: 0,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1, transition: { duration: 0.15 } },
};

// ============================================================================
// PROFILE PREVIEW
// ============================================================================

export const ProfilePreview = memo(function ProfilePreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-paper p-3 text-ink"
    >
      <FrameTicks />
      {/* Header with avatar */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-none border border-line-light flex items-center justify-center bg-paper-2">
            <User className="w-5 h-5 text-ink-2" />
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-none bg-paper-2 border border-line-light flex items-center justify-center">
            <Camera className="w-2 h-2 text-ink" />
          </div>
        </div>
        <div>
          <div className="h-3 w-16 bg-ink/20 rounded-none mb-1" />
          <span className="px-1.5 py-0.5 rounded-none bg-paper-2 border border-line-light font-mono text-[11px] font-bold text-ink-2">
            EMPLOYEE
          </span>
        </div>
      </motion.div>

      {/* License card */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2 mb-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          <CreditCard className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-medium text-ink">Driver's License</span>
          <span className="ml-auto border border-line-light px-1 py-0.5 rounded-none bg-paper-2 font-mono text-[11px] font-bold text-ink-2">
            VALID
          </span>
        </div>
        <div className="h-2 w-20 bg-ink/20 rounded-none mb-0.5" />
        <div className="font-mono text-[11px] text-ink-2">Expires: Dec 15, 2026</div>
      </motion.div>

      {/* Expiring alert */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2 mb-2"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <AlertTriangle className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-medium text-ink">Medical Card</span>
          <span className="ml-auto border border-line-light px-1 py-0.5 rounded-none bg-paper-2 font-mono text-[11px] font-bold text-ink-2">
            28 DAYS
          </span>
        </div>
      </motion.div>

      {/* Notification toggle */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2"
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Bell className="w-3 h-3 text-ink-2" />
            <span className="font-mono text-[11px] font-medium text-ink">Push Notifications</span>
          </div>
          <div className="w-7 h-4 shrink-0 rounded-none border border-ember bg-ember/10 relative">
            <div className="absolute right-0.5 top-0.5 w-2 h-2 rounded-none bg-ink" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// SETTINGS PREVIEW
// ============================================================================

export const SettingsPreview = memo(function SettingsPreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-paper p-3 text-ink"
    >
      <FrameTicks />
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-none border border-line-light flex items-center justify-center bg-paper-2">
          <Settings className="w-4 h-4 text-ink-2" />
        </div>
        <span className="type-novel text-lg text-ink">Settings</span>
      </motion.div>

      {/* Contact Templates */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2 mb-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
          <Users className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-semibold text-ink">Contact Templates</span>
          <span className="ml-auto border border-line-light px-1 py-0.5 rounded-none bg-paper-2 font-mono text-[11px] font-bold text-ink-2">
            2
          </span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 p-1.5 rounded-none bg-paper-2">
            <div className="w-1 h-1 rounded-none bg-paper-2" />
            <div className="h-1.5 w-14 bg-ink/20 rounded-none" />
          </div>
          <div className="flex items-center gap-1.5 p-1.5 rounded-none bg-paper-2">
            <div className="w-1 h-1 rounded-none bg-ink/20" />
            <div className="h-1.5 w-16 bg-ink/20 rounded-none" />
          </div>
        </div>
      </motion.div>

      {/* Saved Locations */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2 mb-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          <MapPin className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-semibold text-ink">Saved Locations</span>
          <span className="ml-auto border border-line-light px-1 py-0.5 rounded-none bg-paper-2 font-mono text-[11px] font-bold text-ink-2">
            3
          </span>
        </div>
        <div className="h-1.5 w-full bg-paper-2 rounded-none mb-0.5" />
        <div className="h-1 w-3/4 bg-paper-2 rounded-none" />
      </motion.div>

      {/* Signature */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2 mb-2"
      >
        <div className="flex flex-wrap items-center gap-1.5 mb-1">
          <PenTool className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-semibold text-ink">Digital Signature</span>
        </div>
        <div className="h-6 rounded-none bg-paper-2 border border-dashed border-line-light flex items-center justify-center">
          <div className="h-4 w-14 rounded-none bg-paper-2" />
        </div>
      </motion.div>

      {/* Preferences */}
      <motion.div
        variants={itemVariants}
        className="rounded-none border border-line-light bg-paper-2 p-2"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Sliders className="w-3 h-3 text-ink-2" />
          <span className="font-mono text-[11px] font-semibold text-ink">Preferences</span>
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// SMART DEFAULTS PREVIEW
// ============================================================================

export const SmartDefaultsPreview = memo(function SmartDefaultsPreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-paper p-3 text-ink"
    >
      <FrameTicks />
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-none border border-line-light flex items-center justify-center bg-paper-2">
          <Sparkles className="w-4 h-4 text-ink-2" />
        </div>
        <div>
          <span className="font-mono text-[11px] font-bold text-ink block">Smart Suggestions</span>
          <span className="font-mono text-[11px] text-ink-2">AI-powered</span>
        </div>
      </motion.div>

      {/* Suggestion cards */}
      <motion.div variants={itemVariants} className="space-y-1.5 mb-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-line-light p-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Truck className="w-3 h-3 text-ink-2" />
            <div>
              <div className="font-mono text-[11px] text-ink-2">Truck Number</div>
              <div className="font-mono text-[11px] font-medium text-ink">T-2847</div>
            </div>
          </div>
          <motion.div
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="border border-ember bg-ember/10 px-1.5 py-0.5 font-mono text-[11px] text-ember"
          >
            APPLY
          </motion.div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-line-light p-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Zap className="w-3 h-3 text-ink-2" />
            <div>
              <div className="font-mono text-[11px] text-ink-2">Chipper Number</div>
              <div className="font-mono text-[11px] font-medium text-ink">C-1592</div>
            </div>
          </div>
          <div className="border border-ember bg-ember/10 px-1.5 py-0.5 font-mono text-[11px] text-ember">
            APPLY
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-line-light p-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <MapPin className="w-3 h-3 text-ink-2" />
            <div>
              <div className="font-mono text-[11px] text-ink-2">Work Location</div>
              <div className="font-mono text-[11px] font-medium text-ink">Downtown Site</div>
            </div>
          </div>
          <div className="border border-ember bg-ember/10 px-1.5 py-0.5 font-mono text-[11px] text-ember">
            APPLY
          </div>
        </div>
      </motion.div>

      {/* Apply all button */}
      <motion.div
        variants={itemVariants}
        className="p-2 rounded-none border border-ember bg-ember text-void"
      >
        <div className="flex items-center justify-center gap-1.5">
          <Sparkles className="w-3 h-3 text-void" />
          <span className="font-mono text-[11px] font-semibold text-void">Apply All Suggestions</span>
        </div>
      </motion.div>

      {/* Privacy note */}
      <motion.div variants={itemVariants} className="mt-2 flex items-center justify-center gap-1">
        <Lock className="w-2 h-2 text-ink-2" />
        <span className="font-mono text-[11px] text-ink-2">Contacts never sent to AI</span>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// NOTIFICATIONS PREVIEW
// ============================================================================

export const NotificationsPreview = memo(function NotificationsPreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-void p-3 text-bone"
    >
      <FrameTicks />
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-none border border-line-dark flex items-center justify-center bg-surface-2">
          <Bell className="w-4 h-4 text-bone-2" />
        </div>
        <span className="type-novel text-lg text-bone">Notifications</span>
      </motion.div>

      {/* Notification items */}
      <motion.div variants={itemVariants} className="space-y-1.5">
        {/* Safety announcement */}
        <div className="p-2 rounded-none border border-danger/40 bg-danger/10">
          <div className="flex items-start gap-1.5">
            <div className="w-5 h-5 rounded-none bg-danger/10 flex items-center justify-center flex-shrink-0">
              <Shield className="w-3 h-3 text-danger" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 mb-0.5">
                <span className="font-mono text-[11px] font-bold text-danger">SAFETY ALERT</span>
                <span className="font-mono text-[11px] text-bone-2">5:00 AM</span>
              </div>
              <div className="h-1.5 w-full bg-bone/20 rounded-none mb-0.5" />
              <div className="h-1 w-3/4 bg-surface-2 rounded-none" />
            </div>
          </div>
        </div>

        {/* Regular notification */}
        <div className="p-2 rounded-none border border-line-dark bg-surface-2">
          <div className="flex items-start gap-1.5">
            <div className="w-5 h-5 rounded-none bg-surface-2 flex items-center justify-center flex-shrink-0">
              <Bell className="w-3 h-3 text-bone-2" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 mb-0.5">
                <span className="font-mono text-[11px] font-bold text-bone-2">ANNOUNCEMENT</span>
                <span className="font-mono text-[11px] text-bone-2">Yesterday</span>
              </div>
              <div className="h-1.5 w-full bg-bone/20 rounded-none mb-0.5" />
              <div className="h-1 w-1/2 bg-surface-2 rounded-none" />
            </div>
          </div>
        </div>

        {/* Job update */}
        <div className="p-2 rounded-none border border-line-dark bg-surface-2">
          <div className="flex items-start gap-1.5">
            <div className="w-5 h-5 rounded-none bg-surface-2 flex items-center justify-center flex-shrink-0">
              <Zap className="w-3 h-3 text-bone-2" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 mb-0.5">
                <span className="font-mono text-[11px] font-bold text-bone-2">JOB UPDATE</span>
                <span className="font-mono text-[11px] text-bone-2">2 days ago</span>
              </div>
              <div className="h-1.5 w-3/4 bg-bone/20 rounded-none" />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Enable prompt */}
      <motion.div
        variants={itemVariants}
        className="mt-2 p-2 rounded-none border border-line-dark bg-surface-2"
      >
        <div className="flex items-center justify-center gap-1.5">
          <Bell className="w-3 h-3 text-bone" />
          <span className="font-mono text-[11px] font-medium text-bone-2">Enable in Profile</span>
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// REWARDS & GAMIFICATION PREVIEW
// ============================================================================

export const RewardsPreview = memo(function RewardsPreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-void p-3 text-bone"
    >
      <FrameTicks />
      {/* Header with avatar and XP */}
      <motion.div variants={itemVariants} className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="w-9 h-9 rounded-none border border-line-dark flex items-center justify-center bg-surface-2">
              <User className="w-5 h-5 text-bone-2" />
            </div>
            <motion.div
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-none border border-line-dark flex items-center justify-center bg-surface-2"
            >
              <Crown className="w-2 h-2 text-bone" />
            </motion.div>
          </div>
          <div>
            <div className="font-mono text-[11px] font-bold text-bone flex items-center gap-1">
              Safety Aware
              <Flame className="w-2.5 h-2.5 text-bone-2" />
            </div>
            <div className="font-mono text-[11px] text-bone-2">7 this week</div>
          </div>
        </div>
        <div className="flex items-center gap-1 px-2 py-1 rounded-none border border-line-dark bg-surface-2">
          <Star className="w-3 h-3 text-bone-2" />
          <span className="font-mono text-[11px] font-black text-bone-2">11</span>
          <span className="font-mono text-[11px] text-bone-2">XP</span>
        </div>
      </motion.div>

      {/* Progress bar */}
      <motion.div variants={itemVariants} className="mb-2">
        <div className="flex items-center justify-between mb-0.5">
          <span className="font-mono text-[11px] text-bone-2">Safety Aware</span>
          <span className="font-mono text-[11px] text-bone-2">Safety Pro</span>
        </div>
        <div className="h-2 rounded-none bg-surface-2 border border-line-dark overflow-hidden relative">
          <motion.div
            initial={false}
            animate={{ width: '44%' }}
            transition={{ duration: 0 }}
            className="h-full rounded-none bg-surface-2"
          />
          <Trophy className="absolute right-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 text-bone-2" />
        </div>
        <div className="font-mono text-[11px] text-center text-bone-2 mt-0.5">14 XP to Safety Pro</div>
      </motion.div>

      {/* Collect points button */}
      <motion.div
        variants={itemVariants}
        className="p-2 rounded-none border border-line-dark mb-2 bg-surface-2"
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-bone-2" />
            <span className="font-mono text-[11px] font-bold text-bone">Collect Points</span>
          </div>
          <div className="px-1.5 py-0.5 rounded-none bg-surface-2 font-mono text-[11px] font-bold text-bone-2">
            +1 XP
          </div>
        </div>
      </motion.div>

      {/* Leaderboard preview */}
      <motion.div variants={itemVariants} className="rounded-none border border-line-dark bg-surface-2 p-2">
        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
          <Award className="w-3 h-3 text-bone-2" />
          <span className="font-mono text-[11px] font-semibold text-bone">Leaderboard</span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 p-1 rounded-none bg-surface-2">
            <span className="font-mono text-[11px] font-bold text-bone-2">1</span>
            <div className="w-3 h-3 rounded-none bg-surface-2" />
            <div className="h-1.5 flex-1 bg-bone/20 rounded-none" />
            <Crown className="w-2 h-2 text-bone-2" />
          </div>
          <div className="flex items-center gap-1.5 p-1 rounded-none bg-surface-2">
            <span className="font-mono text-[11px] text-bone-2">2</span>
            <div className="w-3 h-3 rounded-none bg-bone/20" />
            <div className="h-1.5 flex-1 bg-surface-2 rounded-none" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// QUICK ACCESS PREVIEW
// ============================================================================

export const QuickAccessPreview = memo(function QuickAccessPreview() {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="relative w-full min-w-0 bg-void p-3 text-bone"
    >
      <FrameTicks />
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 mb-2">
        <div className="w-7 h-7 rounded-none border border-line-dark flex items-center justify-center bg-surface-2">
          <Star className="w-4 h-4 text-bone-2" />
        </div>
        <div>
          <span className="font-mono text-[11px] font-bold text-bone block">Quick Access</span>
          <span className="font-mono text-[11px] text-bone-2">Your pinned shortcuts</span>
        </div>
        <div className="ml-auto border border-line-dark px-1.5 py-0.5 rounded-none bg-surface-2 border border-line-dark font-mono text-[11px] font-bold text-bone-2">
          3/4
        </div>
      </motion.div>

      {/* Pinned items grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 gap-2 mb-2">
        <div className="p-1.5 rounded-none border border-line-dark bg-surface-2 flex items-center gap-1">
          <Briefcase className="w-3 h-3 text-bone-2" />
          <span className="font-mono text-[11px] font-medium text-bone">My Jobs</span>
          <ChevronRight className="w-2 h-2 text-bone-2 ml-auto" />
        </div>
        <div className="p-1.5 rounded-none border border-line-dark bg-surface-2 flex items-center gap-1">
          <FileText className="w-3 h-3 text-bone-2" />
          <span className="font-mono text-[11px] font-medium text-bone">Forms</span>
          <ChevronRight className="w-2 h-2 text-bone-2 ml-auto" />
        </div>
        <div className="p-1.5 rounded-none border border-line-dark bg-surface-2 flex items-center gap-1">
          <Megaphone className="w-3 h-3 text-bone-2" />
          <span className="font-mono text-[11px] font-medium text-bone">News</span>
          <ChevronRight className="w-2 h-2 text-bone-2 ml-auto" />
        </div>
        <div className="p-1.5 rounded-none border border-dashed border-line-dark bg-surface-2 flex items-center justify-center gap-1">
          <Pin className="w-2.5 h-2.5 text-bone-2" />
          <span className="font-mono text-[11px] text-bone-2">Add more</span>
        </div>
      </motion.div>

      {/* Long-press hint */}
      <motion.div
        variants={itemVariants}
        className="p-2 rounded-none border border-line-dark bg-surface-2"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Pin className="w-3 h-3 text-bone-2" />
          <div>
            <span className="font-mono text-[11px] font-semibold text-bone-2 block">Long-press to pin</span>
            <span className="font-mono text-[11px] text-bone-2">Or right-click on desktop</span>
          </div>
        </div>
      </motion.div>

      {/* All Tools section preview */}
      <motion.div variants={itemVariants} className="mt-2 rounded-none border border-line-dark bg-surface-2 p-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <div className="w-4 h-4 rounded-none bg-surface-2 flex items-center justify-center">
              <Settings className="w-2.5 h-2.5 text-bone-2" />
            </div>
            <span className="font-mono text-[11px] font-semibold text-bone">All Tools</span>
          </div>
          <ChevronRight className="w-3 h-3 text-bone-2" />
        </div>
      </motion.div>
    </motion.div>
  );
});

// ============================================================================
// PREVIEW SELECTOR
// ============================================================================

export type FeaturePreviewType = 'profile' | 'settings' | 'smart-defaults' | 'notifications' | 'rewards' | 'quick-access';

interface FeaturePreviewProps {
  type: FeaturePreviewType;
}

export const FeaturePreview = memo(function FeaturePreview({ type }: FeaturePreviewProps) {
  switch (type) {
    case 'profile':
      return <ProfilePreview />;
    case 'settings':
      return <SettingsPreview />;
    case 'smart-defaults':
      return <SmartDefaultsPreview />;
    case 'notifications':
      return <NotificationsPreview />;
    case 'rewards':
      return <RewardsPreview />;
    case 'quick-access':
      return <QuickAccessPreview />;
    default:
      return <ProfilePreview />;
  }
});

export default FeaturePreview;
