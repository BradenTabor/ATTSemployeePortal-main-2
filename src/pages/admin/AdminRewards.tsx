import { useState, useMemo, memo, useCallback } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Trophy,
  Search,
  Shield,
  Star,
  Users,
  TrendingUp,
  Gift,
  ChevronRight,
  ScrollText,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import {
  useAdminRewardsGrouped,
  useAdminRewardsStats,
  type GroupedUserReward,
} from "../../hooks/queries/useAdminRewards";
import { UserRewardsDetailModal } from "../../components/admin/UserRewardsDetailModal";
import { AwardPointsModal } from "../../components/admin/manual-awards/AwardPointsModal";
import { useManualAwardsModal } from "../../hooks/useManualAwardsModal";

const PANEL = "relative rounded-none border border-bone/25 bg-surface-1";
const PRIMARY = "cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";
const SECONDARY = "cta-ink cta-shape-tab inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-4 py-2.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px !m-0 ${paper ? 'text-ink' : 'text-bone'}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface UserRewardCardProps {
  user: GroupedUserReward;
  index: number;
  onClick: () => void;
}

const UserRewardCard = memo(({ user, index, onClick }: UserRewardCardProps) => (
  <motion.button
    type="button"
    initial={false}
    onClick={onClick}
    className="group relative w-full min-w-0 rounded-none border border-line-light bg-paper p-5 text-left text-ink transition-colors duration-150 hover:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
  >
    <FrameTicks paper />
    <div className="mb-4 flex items-center justify-between gap-3 border-b border-line-light pb-3">
      <span className="type-instrument text-ink-2">{String(index + 1).padStart(2, '0')} / Rewards</span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink" aria-hidden />
    </div>
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-3 font-display text-xl font-semibold">
        {(user.full_name || user.email || "?").charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold">{user.full_name || "Unknown User"}</p>
        <p className="truncate text-sm text-ink-2">{user.email || "No email"}</p>
      </div>
    </div>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
      <p className="text-sm text-ink-2">{user.claim_count} {user.claim_count === 1 ? "claim" : "claims"}</p>
      <div className="flex min-w-0 items-center gap-2">
        <Trophy className="h-4 w-4 shrink-0 text-ink" aria-hidden />
        <span className="font-numeric text-xl tabular-nums [overflow-wrap:anywhere]">{user.total_points}</span>
      </div>
    </div>
  </motion.button>
));
UserRewardCard.displayName = "UserRewardCard";

const MobileUserCard = memo(({ user, index, onClick }: UserRewardCardProps) => (
  <motion.button
    type="button"
    initial={false}
    onClick={onClick}
    className="group relative w-full min-w-0 rounded-none border border-line-light bg-paper p-4 text-left text-ink transition-colors duration-150 hover:bg-paper-2 active:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
  >
    <FrameTicks paper />
    <div className="mb-3 flex min-w-0 items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-3 text-lg font-semibold">
        {(user.full_name || user.email || "?").charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold">{user.full_name || "Unknown User"}</p>
        <p className="truncate text-sm text-ink-2">{user.email || "No email"}</p>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-light pt-3">
      <span className="text-sm text-ink-2">{user.claim_count} {user.claim_count === 1 ? "claim" : "claims"}</span>
      <span className="flex min-w-0 items-center gap-2 font-numeric text-lg tabular-nums [overflow-wrap:anywhere]">
        <Star className="h-4 w-4 shrink-0" aria-hidden />{user.total_points}
      </span>
    </div>
    <div className="mt-3 flex items-center justify-between gap-2">
      <span className="type-instrument text-ink-2">{String(index + 1).padStart(2, '0')} / Rewards</span>
      <span className="inline-flex min-h-6 items-center gap-1 text-sm">View <ChevronRight className="h-4 w-4" aria-hidden /></span>
    </div>
  </motion.button>
));
MobileUserCard.displayName = "MobileUserCard";

const LoadingSkeleton = () => (
  <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-2">
    {Array.from({ length: 6 }).map((_, index) => (
      <div key={index} className="relative h-40 border border-line-dark bg-surface-2 motion-safe:animate-pulse">
        <FrameTicks />
        <div className="m-4 h-3 w-24 bg-surface-3" />
        <div className="mx-4 mt-6 h-5 w-1/2 bg-surface-3" />
      </div>
    ))}
  </div>
);

interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subtext?: string;
}

const StatCard = ({ icon, label, value, subtext }: StatCardProps) => (
  <motion.div initial={false} className={`${PANEL} flex min-w-0 items-center gap-4 p-3 sm:block sm:p-5`}>
    <FrameTicks />
    <div aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone [&>svg]:h-5 [&>svg]:w-5 sm:mb-4">{icon}</div>
    <div className="min-w-0 flex-1">
      <p className="type-instrument text-bone-2">{label}</p>
      <p className="mt-1 font-numeric text-[clamp(1.5rem,4vw,2.25rem)] leading-tight text-bone tabular-nums [overflow-wrap:anywhere]">{value}</p>
      {subtext && <p className="mt-1 hidden text-sm leading-5 text-bone-2 sm:block">{subtext}</p>}
    </div>
  </motion.div>
);

function AdminRewards() {
  const { role: currentUserRole } = useAuth();
  const {
    canAward,
    isOpen: awardModalOpen,
    initialRecipient,
    openAwardModal,
    closeAwardModal,
  } = useManualAwardsModal();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Modal state
  const [selectedUser, setSelectedUser] = useState<GroupedUserReward | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // Fetch grouped rewards data
  const {
    data: rewardsData,
    isLoading: loading,
    isError,
  } = useAdminRewardsGrouped({
    page: currentPage,
    pageSize,
    searchQuery: debouncedSearchQuery || undefined,
  });

  // Fetch aggregate stats
  const { data: stats } = useAdminRewardsStats();

  const users = rewardsData?.users || [];
  const totalUsers = rewardsData?.totalUsers || 0;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));

  // Reset to page 1 when search changes
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setCurrentPage(1);
  };

  // Modal handlers
  const openModal = useCallback((user: GroupedUserReward) => {
    setSelectedUser(user);
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    // Delay clearing selectedUser to allow exit animation
    setTimeout(() => setSelectedUser(null), 200);
  }, []);

  const handleAwardFromUser = useCallback(
    (user: GroupedUserReward) => {
      openAwardModal({
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email ?? '',
        role: '',
      });
    },
    [openAwardModal]
  );

  if (currentUserRole !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void p-5 text-bone">
        <div className={`${PANEL} w-full max-w-md p-8 text-center`}>
          <FrameTicks />
          <Shield className="mx-auto mb-4 h-12 w-12 text-danger" />
          <h2 className="font-display text-2xl font-semibold">Access Denied</h2>
          <p className="mt-2 text-sm text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout title="Safety Rewards" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 text-bone sm:px-8 sm:pt-8 lg:px-12">
        <header className={`${PANEL} mb-4 p-5 sm:mb-6 sm:p-8 ${enableAnimations ? 'anim-ink-in' : ''}`}>
          <FrameTicks />
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <span className="type-instrument text-bone-2">Admin • Rewards</span>
            <span className="type-instrument inline-flex items-center gap-2 text-bone-2"><Users className="h-3.5 w-3.5" aria-hidden />{debouncedSearchQuery ? "Filtered" : "All Users"}</span>
          </div>
          <h1 className="max-w-3xl font-novel text-[clamp(2rem,4.8vw,4rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-balance-safe">
            Safety Rewards <span className="font-editorial italic font-normal">Dashboard</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-bone-2 sm:text-base">Track reward claims from Safety AI announcements</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {canAward && (
              <button type="button" onClick={() => openAwardModal()} className={PRIMARY}>
                <Gift className="h-4 w-4" aria-hidden />Award Points
              </button>
            )}
            <Link to="/admin/manual-awards" className={SECONDARY}>
              <ScrollText className="h-4 w-4" aria-hidden />Grants &amp; Audit
            </Link>
          </div>
        </header>

        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-4">
            <StatCard icon={<Gift />} label="Claims" value={stats?.totalClaims ?? 0} subtext="All-time rewards claimed" />
            <StatCard icon={<TrendingUp />} label="Points" value={stats?.totalPoints ?? 0} subtext="Points awarded to users" />
            <StatCard icon={<Users />} label="Users" value={stats?.uniqueUsers ?? 0} subtext="Users who claimed rewards" />
          </div>

          <div className={`${PANEL} p-3 sm:p-5`}>
            <FrameTicks />
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden />
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="min-h-11 w-full min-w-0 rounded-none border border-bone/30 bg-void py-3 pl-10 pr-3 text-sm text-bone placeholder:text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              />
            </div>
            {searchQuery && (
              <div className="mt-3 flex min-w-0 items-center justify-between gap-2 border-t border-line-dark pt-3 text-sm text-bone-2">
                <span className="min-w-0 truncate">Search: {searchQuery}</span>
                <button type="button" onClick={clearSearch} className={SECONDARY}>✕</button>
              </div>
            )}
          </div>

          <div className={`${PANEL} min-w-0`}>
            <FrameTicks />
            {loading ? (
              <LoadingSkeleton />
            ) : isError ? (
              <div className="space-y-3 px-5 py-12 text-center sm:py-16">
                <Shield className="mx-auto h-10 w-10 text-danger" />
                <h3 className="font-display text-xl font-semibold text-bone">Error Loading Rewards</h3>
                <p className="mx-auto max-w-sm text-sm leading-6 text-bone-2">Failed to load rewards data. Please try again later.</p>
              </div>
            ) : users.length === 0 ? (
              <div className="space-y-3 px-5 py-12 text-center sm:py-16">
                <Trophy className="mx-auto h-10 w-10 text-bone-2" />
                <h3 className="font-display text-xl font-semibold text-bone">No Users Found</h3>
                <p className="mx-auto max-w-sm text-sm leading-6 text-bone-2">
                  {searchQuery ? "No users match your search. Try a different name or email." : "No reward claims have been recorded yet."}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden p-5 md:block">
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {users.map((user, index) => <UserRewardCard key={user.user_id} user={user} index={index} onClick={() => openModal(user)} />)}
                  </div>
                </div>
                <div className="space-y-3 p-3 md:hidden">
                  {users.map((user, index) => <MobileUserCard key={user.user_id} user={user} index={index} onClick={() => openModal(user)} />)}
                </div>
                {totalUsers > pageSize && (
                  <div className="border-t border-line-dark bg-surface-2 px-4 py-4 sm:px-5">
                    <div className="flex flex-col items-center justify-between gap-3 text-sm text-bone-2 sm:flex-row">
                      <div>
                        <span className="text-bone">{(currentPage - 1) * pageSize + 1}</span>{" "}–<span className="text-bone"> {Math.min(currentPage * pageSize, totalUsers)}</span>{" "}of<span className="text-bone"> {totalUsers}</span> users
                      </div>
                      <div className="flex items-center gap-3">
                        <button disabled={currentPage === 1 || loading} onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))} className={SECONDARY}>
                          <span className="hidden xs:inline">←</span> Prev
                        </button>
                        <span className="tabular-nums">{currentPage} / {totalPages}</span>
                        <button disabled={currentPage >= totalPages || loading} onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))} className={SECONDARY}>
                          Next <span className="hidden xs:inline">→</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      <UserRewardsDetailModal
        user={selectedUser}
        isOpen={isModalOpen}
        onClose={closeModal}
        onAwardPoints={
          canAward && selectedUser
            ? () => handleAwardFromUser(selectedUser)
            : undefined
        }
      />
      <AwardPointsModal
        isOpen={awardModalOpen}
        onClose={closeAwardModal}
        initialRecipient={initialRecipient}
      />
    </DashboardLayout>
  );
}

export default memo(AdminRewards);
