import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Users,
  X,
} from 'lucide-react';
import { UserAvatar } from '../../components/ui/UserAvatar';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { getTodayDateString } from '../../lib/complianceHelpers';
import {
  formatDate,
  addDays,
  subDays,
  parseISO,
  getWeekStartString,
} from '../../lib/dateUtils';
import {
  useAttendanceForDate,
  useWeeklyAttendanceBatch,
  useMarkAttendance,
  useBulkMarkAttendance,
} from '../../hooks/queries/useAttendanceQuery';
import { useRTOAttendanceSync } from '../../hooks/queries/useRTOAttendanceSync';
import { toast } from '../../lib/toast';
import StatusButton from './attendance/StatusButton';
import WeeklyStatsCard from './attendance/WeeklyStatsCard';
import BulkActionBar from './attendance/BulkActionBar';
import AttendanceSummaryView from './attendance/AttendanceSummaryView';
import type { AttendanceStatus, UserWithAttendance } from './attendance/types';
import { ALL_STATUSES, STATUS_CONFIG } from './attendance/types';

type ViewMode = 'rollcall' | 'summary';

const containerVariants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15 },
  },
};

const itemVariants = {
  hidden: { opacity: 0.84 },
  visible: {
    opacity: 1,
    transition: { duration: 0.15 },
  },
};

type StatusFilter = AttendanceStatus | 'unmarked' | 'all';
type RoleFilter = 'all' | 'employee' | 'foreman';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function SkeletonRow() {
  return (
    <div className="motion-safe:animate-pulse border-b border-line-dark">
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3">
        <div className="w-4 h-4 bg-bone/20 flex-shrink-0" />
        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-bone/20 flex-shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-24 sm:w-32 bg-bone/20" />
          <div className="h-2.5 w-16 bg-bone/15" />
        </div>
        <div className="hidden sm:flex gap-1.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="w-14 h-11 bg-bone/15" />
          ))}
        </div>
      </div>
      <div className="sm:hidden flex gap-1.5 px-3 pb-2.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="flex-1 h-11 bg-bone/15" />
        ))}
      </div>
    </div>
  );
}

export default function EmployeeAttendance() {
  const { role } = useAuth();

  const [viewMode, setViewMode] = useState<ViewMode>('rollcall');
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set());
  const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());

  useRTOAttendanceSync(getTodayDateString());

  const weekStart = useMemo(
    () => getWeekStartString(selectedDate),
    [selectedDate]
  );

  const {
    data: usersWithAttendance,
    isLoading,
    isError,
  } = useAttendanceForDate(selectedDate);

  const { data: weeklyMap } = useWeeklyAttendanceBatch(weekStart);

  const markAttendance = useMarkAttendance();
  const bulkMark = useBulkMarkAttendance();

  const filteredUsers = useMemo(() => {
    if (!usersWithAttendance) return [];
    return usersWithAttendance.filter((u) => {
      if (
        searchQuery &&
        !(u.full_name ?? u.email)
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'unmarked' && u.status !== null) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'unmarked' &&
        u.status !== statusFilter
      ) {
        return false;
      }
      return true;
    });
  }, [usersWithAttendance, searchQuery, roleFilter, statusFilter]);

  const handlePrevDay = () =>
    setSelectedDate(
      subDays(parseISO(selectedDate), 1).toISOString().split('T')[0]
    );
  const handleNextDay = () => {
    const today = getTodayDateString();
    const next = addDays(parseISO(selectedDate), 1)
      .toISOString()
      .split('T')[0];
    if (next <= today) setSelectedDate(next);
  };

  const handleMarkStatus = useCallback(
    (userId: string, status: AttendanceStatus) => {
      markAttendance.mutate({ userId, date: selectedDate, status });
    },
    [markAttendance, selectedDate]
  );

  const handleToggleSelect = (userId: string) => {
    setSelectedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedUsers.size === filteredUsers.length) {
      setSelectedUsers(new Set());
    } else {
      setSelectedUsers(new Set(filteredUsers.map((u) => u.user_id)));
    }
  };

  const handleToggleExpand = (userId: string) => {
    setExpandedUsers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleBulkApply = useCallback(
    (status: AttendanceStatus) => {
      const userIds = Array.from(selectedUsers);

      bulkMark.mutate(
        { userIds, date: selectedDate, status },
        {
          onSuccess: () => {
            const label = STATUS_CONFIG[status].label;
            toast.success(
              `Marked ${userIds.length} employee${userIds.length > 1 ? 's' : ''} as ${label}`,
            );
            setSelectedUsers(new Set());
          },
        }
      );
    },
    [selectedUsers, selectedDate, bulkMark]
  );

  const handleClearFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setStatusFilter('all');
  };

  const isToday = selectedDate === getTodayDateString();
  const allSelected =
    filteredUsers.length > 0 && selectedUsers.size === filteredUsers.length;

  if (role !== 'general_foreman' && role !== 'admin') {
    return (
      <DashboardLayout title="Access Denied" pageHeading>
        <div className="mx-auto flex min-h-[60vh] w-full max-w-[1320px] items-center justify-center px-5 sm:px-8">
          <div className="relative w-full border border-line-dark bg-surface-1 p-6 text-center">
            <FrameTicks />
            <div className="w-16 h-16 border border-line-dark flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-bone-2" aria-hidden="true" />
            </div>
            <p className="text-bone-2">
              You don&apos;t have permission to view this page.
            </p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Employee Attendance" pageHeading>
      <div className="w-full min-w-0 max-w-[1320px] mx-auto px-5 sm:px-8 pb-24 pt-4 sm:pt-8 text-bone">
        <div>
          <header className="mb-6">
            <div className="relative border border-line-dark bg-surface-1 p-4 sm:p-6">
              <FrameTicks />
              <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
                <div className="min-w-0">
                  <p className="type-instrument mb-3 text-bone-2">01 / Crew operations</p>
                  <div>
                    <h1 className="type-novel text-bone text-[clamp(1.875rem,5vw,3.5rem)]">
                      Employee <span className="type-editorial-alt">Attendance</span>
                    </h1>
                    <p className="text-sm text-bone-2 mt-3">
                      {viewMode === 'rollcall'
                        ? 'Track daily roll-call for crew members'
                        : 'View attendance summary and AI insights'}
                    </p>
                  </div>
                </div>

                <div className="flex min-w-0 flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center xl:justify-end">
                  {/* View mode toggle */}
                  <div className="flex border border-line-dark bg-void">
                    <button
                      type="button"
                      onClick={() => setViewMode('rollcall')}
                      className={cn(
                        'min-h-11 flex-1 border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none',
                        viewMode === 'rollcall'
                          ? 'bg-ember/10 text-ember border-ember'
                          : 'border-transparent text-bone-2 hover:bg-surface-2 hover:text-bone'
                      )}
                    >
                      Roll Call
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('summary')}
                      className={cn(
                        'min-h-11 flex-1 border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none',
                        viewMode === 'summary'
                          ? 'bg-ember/10 text-ember border-ember'
                          : 'border-transparent text-bone-2 hover:bg-surface-2 hover:text-bone'
                      )}
                    >
                      Summary
                    </button>
                  </div>

                  {/* Date navigator (roll call only) */}
                  {viewMode === 'rollcall' && (
                    <div className="flex items-center justify-between gap-2 bg-surface-2 border border-line-dark p-1">
                      <button
                        type="button"
                        onClick={handlePrevDay}
                        className="flex min-h-11 min-w-11 items-center justify-center border border-transparent text-bone-2 hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                        aria-label="Previous day"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-[11px] uppercase tracking-wide text-bone min-w-0 text-center">
                        {isToday ? 'Today' : formatDate(selectedDate, 'EEE, MMM d')}
                      </span>
                      <button
                        type="button"
                        onClick={handleNextDay}
                        disabled={isToday}
                        className={cn(
                          'flex min-h-11 min-w-11 items-center justify-center border text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none',
                          isToday
                            ? 'border-dashed border-line-dark text-bone-3 cursor-not-allowed'
                            : 'border-transparent hover:bg-surface-3 hover:text-bone'
                        )}
                        aria-label="Next day"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>
        </div>

        {viewMode === 'summary' ? (
          <AttendanceSummaryView />
        ) : (
          <>
        {/* Filters */}
        <div>
          <div className="space-y-3 mb-4 border border-line-light bg-paper p-3 text-ink sm:p-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" aria-hidden="true" />
              <input
                type="text"
                placeholder="Search by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-11 w-full rounded-none pl-9 pr-12 py-2.5 text-sm bg-paper border border-line-light text-ink placeholder:text-ink-2 focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label="Search employees"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-0 top-0 flex min-h-11 min-w-11 items-center justify-center text-ink-2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Role + Status filters side by side */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative min-w-0">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
                className="min-h-11 w-full min-w-0 appearance-none rounded-none pl-3 pr-9 py-2.5 text-sm bg-paper border border-line-light text-ink focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember cursor-pointer"
                aria-label="Filter by role"
              >
                <option value="all">All Roles</option>
                <option value="employee">Employee</option>
                <option value="foreman">Foreman</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
              </div>

              <div className="relative min-w-0">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="min-h-11 w-full min-w-0 appearance-none rounded-none pl-3 pr-9 py-2.5 text-sm bg-paper border border-line-light text-ink focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember cursor-pointer"
                aria-label="Filter by status"
              >
                <option value="all">All Statuses</option>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="ncns">NCNS</option>
                <option value="rto">RTO</option>
                <option value="unmarked">Unmarked</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>

        {/* Summary strip */}
        {usersWithAttendance && !isLoading && (
          <div>
            <div className="grid grid-cols-2 gap-px border border-line-dark bg-line-dark mb-4 sm:grid-cols-5">
              {[
                {
                  label: 'Total',
                  count: usersWithAttendance.length,
                  dot: 'bg-bone-2',
                },
                ...ALL_STATUSES.map((s) => ({
                  label: STATUS_CONFIG[s].shortLabel,
                  count: usersWithAttendance.filter((u) => u.status === s)
                    .length,
                  dot: STATUS_CONFIG[s].dotClass,
                })),
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 px-3 py-3"
                >
                  <div aria-hidden="true" className={cn('w-1.5 h-1.5 rounded-full', item.dot)} />
                  <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">{item.label}</span>
                  <span className="text-lg font-semibold text-bone ml-auto tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Employee list */}
        <div>
          <div className="relative min-w-0 bg-surface-1 border border-line-dark">
            <FrameTicks />
            {/* Select all header */}
            {!isLoading && filteredUsers.length > 0 && (
              <div className="flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-line-dark bg-surface-2">
                <label className="flex min-h-[44px] items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={handleSelectAll}
                    className="w-4 h-4 rounded-none border-line-dark bg-void accent-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember cursor-pointer"
                  />
                  <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2 select-none">
                    {allSelected
                      ? 'Deselect all'
                      : `Select all (${filteredUsers.length})`}
                  </span>
                </label>

                <div className="hidden lg:flex items-center ml-auto gap-2 text-[11px] text-bone-2 uppercase font-mono font-medium tracking-[0.12em]">
                  <span className="w-[72px] text-center">Present</span>
                  <span className="w-[72px] text-center">Absent</span>
                  <span className="w-[72px] text-center">NCNS</span>
                  <span className="w-[72px] text-center">RTO</span>
                  <span className="w-8" />
                </div>
              </div>
            )}

            {/* Loading */}
            {isLoading && (
              <div role="status" aria-label="Loading attendance">
                {Array.from({ length: 8 }).map((_, i) => (
                  <SkeletonRow key={i} />
                ))}
              </div>
            )}

            {/* Error */}
            {isError && (
              <div className="flex flex-col items-center justify-center py-16 px-4 text-center" role="alert">
                <div className="w-14 h-14 border border-danger/50 bg-danger/10 flex items-center justify-center mb-3">
                  <X className="w-7 h-7 text-danger" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-bone mb-1">
                  Failed to load attendance
                </p>
                <p className="text-sm text-bone-2">
                  Please try refreshing the page.
                </p>
              </div>
            )}

            {/* Empty: no users */}
            {!isLoading && !isError && usersWithAttendance?.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 px-4">
                <div className="w-14 h-14 border border-line-dark flex items-center justify-center mb-3">
                  <Users className="w-7 h-7 text-bone-2" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-bone mb-1">
                  No active employees found
                </p>
                <p className="text-sm text-bone-2 text-center">
                  Check that user accounts are set up in the admin panel.
                </p>
              </div>
            )}

            {/* Empty: no filter matches */}
            {!isLoading &&
              !isError &&
              usersWithAttendance &&
              usersWithAttendance.length > 0 &&
              filteredUsers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 px-4">
                  <div className="w-14 h-14 border border-line-dark flex items-center justify-center mb-3">
                    <Search className="w-7 h-7 text-bone-2" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-bone mb-1">
                    No employees match your filters
                  </p>
                  <p className="text-sm text-bone-2 mb-3 text-center">
                    Try adjusting your search or filter criteria.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="min-h-11 border border-line-dark bg-surface-2 px-4 text-sm text-bone hover:border-bone-2 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  >
                    Clear filters
                  </button>
                </div>
              )}

            {/* User rows */}
            {!isLoading && !isError && filteredUsers.length > 0 && (
              <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {filteredUsers.map((user) => (
                  <EmployeeRow
                    key={user.user_id}
                    user={user}
                    isSelected={selectedUsers.has(user.user_id)}
                    isExpanded={expandedUsers.has(user.user_id)}
                    onToggleSelect={() => handleToggleSelect(user.user_id)}
                    onToggleExpand={() => handleToggleExpand(user.user_id)}
                    onMarkStatus={(status) =>
                      handleMarkStatus(user.user_id, status)
                    }
                    weekRecords={
                      weeklyMap?.get(user.user_id) ?? []
                    }
                    dateForWeek={selectedDate}
                  />
                ))}
              </motion.div>
            )}
          </div>
        </div>
          </>
        )}
      </div>

      {viewMode === 'rollcall' && (
        <BulkActionBar
          selectedCount={selectedUsers.size}
          onApplyStatus={handleBulkApply}
          onClearSelection={() => setSelectedUsers(new Set())}
        />
      )}
    </DashboardLayout>
  );
}

// ---------------------------------------------------------------------------
// EmployeeRow sub-component
// ---------------------------------------------------------------------------
interface EmployeeRowProps {
  user: UserWithAttendance;
  isSelected: boolean;
  isExpanded: boolean;
  onToggleSelect: () => void;
  onToggleExpand: () => void;
  onMarkStatus: (status: AttendanceStatus) => void;
  weekRecords: import('./attendance/types').AttendanceRecord[];
  dateForWeek: string;
}

function EmployeeRow({
  user,
  isSelected,
  isExpanded,
  onToggleSelect,
  onToggleExpand,
  onMarkStatus,
  weekRecords,
  dateForWeek,
}: EmployeeRowProps) {
  const roleBadge = user.role === 'foreman' ? 'Foreman' : user.role === 'general_foreman' ? 'Gen. Foreman' : user.role === 'mechanic' ? 'Mechanic' : user.role === 'safety_officer' ? 'Safety Officer' : 'Employee';

  return (
    <motion.div
      variants={itemVariants}
      className={cn(
        'border-b border-line-dark border-l border-l-transparent transition-colors motion-reduce:transition-none',
        isSelected && 'border-l-ember bg-ember/10'
      )}
    >
      {/* Top row: checkbox, avatar, name, status pill, chevron */}
      <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3">
        <label className="tap-44 relative flex shrink-0 items-center justify-center" aria-label={`Select ${user.full_name ?? 'employee'}`}>
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelect}
            className="w-4 h-4 rounded-none border-line-dark bg-void accent-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember cursor-pointer flex-shrink-0"
          />
        </label>

        <UserAvatar
          avatarUrl={user.avatar_url}
          name={user.full_name}
          email={user.email}
          size="sm"
          className="flex-shrink-0 sm:hidden"
        />
        <UserAvatar
          avatarUrl={user.avatar_url}
          name={user.full_name}
          email={user.email}
          size="md"
          className="flex-shrink-0 hidden sm:block"
        />

        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-medium truncate', isSelected ? 'text-ember' : 'text-bone')}>
            {user.full_name ?? user.email}
          </p>
          <p className="font-mono text-[11px] text-bone-2">{roleBadge}</p>
        </div>

        {user.status && (
          <div
            className="sm:hidden px-1.5 py-1 font-mono text-[11px] text-bone border border-line-dark bg-surface-2 flex-shrink-0"
          >
            {STATUS_CONFIG[user.status].shortLabel}
          </div>
        )}

        {/* Desktop status buttons */}
        <div className="hidden sm:flex items-center gap-1.5">
          {ALL_STATUSES.map((s) => (
            <StatusButton
              key={s}
              status={s}
              isActive={user.status === s}
              onClick={() => onMarkStatus(s)}
              compact
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          className="flex min-h-11 min-w-11 items-center justify-center hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember flex-shrink-0"
          aria-label={isExpanded ? 'Collapse weekly stats' : 'Expand weekly stats'}
          aria-expanded={isExpanded}
        >
          <ChevronDown
            className={cn(
              'w-4 h-4 text-bone-2 transition-transform duration-150 motion-reduce:transition-none',
              isExpanded && 'rotate-180'
            )}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Mobile status buttons -- equal-width grid, always fits */}
      <div className="sm:hidden px-3 pb-2.5 -mt-0.5">
        <div className="flex gap-1.5">
          {ALL_STATUSES.map((s) => (
            <StatusButton
              key={s}
              status={s}
              isActive={user.status === s}
              onClick={() => onMarkStatus(s)}
              mobile
            />
          ))}
        </div>
      </div>

      <WeeklyStatsCard
        isOpen={isExpanded}
        userId={user.user_id}
        weekRecords={weekRecords}
        dateForWeek={dateForWeek}
      />
    </motion.div>
  );
}
