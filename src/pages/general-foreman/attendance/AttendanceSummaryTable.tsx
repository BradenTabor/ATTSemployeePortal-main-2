import { useMemo, useState } from 'react';
import { ChevronUp, ChevronDown, Search, X, User } from 'lucide-react';
import { UserAvatar } from '../../../components/ui/UserAvatar';
import { cn } from '../../../lib/utils';
import type { AttendanceSummaryRow } from './types';

type SortKey = keyof Pick<
  AttendanceSummaryRow,
  'full_name' | 'role' | 'days_present' | 'days_absent' | 'days_ncns' | 'days_rto' | 'attendance_rate'
>;
type SortDir = 'asc' | 'desc';

interface SortHeaderProps {
  label: string;
  keyName: SortKey;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  className?: string;
}

function SortHeader({ label, keyName, sortKey, sortDir, onSort, className }: SortHeaderProps) {
  return (
    <button
      type="button"
      onClick={() => onSort(keyName)}
      className={cn(
        'flex min-h-11 items-center gap-1 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-ink-2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember',
        className
      )}
    >
      {label}
      {sortKey === keyName ? (
        sortDir === 'asc' ? (
          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        )
      ) : null}
    </button>
  );
}

function rateColorClass(rate: number): string {
  if (rate >= 90) return 'text-ink';
  if (rate >= 70) return 'text-ink-2';
  return 'text-[#A4262C]';
}

interface AttendanceSummaryTableProps {
  rows: AttendanceSummaryRow[];
  isLoading?: boolean;
}

export default function AttendanceSummaryTable({ rows, isLoading }: AttendanceSummaryTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('attendance_rate');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const filteredAndSorted = useMemo(() => {
    let list = rows;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          (r.full_name ?? '').toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q)
      );
    }
    if (roleFilter !== 'all') {
      list = list.filter((r) => r.role === roleFilter);
    }
    list = [...list].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      const numA = Number(aVal);
      const numB = Number(bVal);
      const cmp =
        typeof aVal === 'string' && typeof bVal === 'string'
          ? aVal.localeCompare(bVal)
          : (Number.isNaN(numA) ? 0 : numA) - (Number.isNaN(numB) ? 0 : numB);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [rows, searchQuery, roleFilter, sortKey, sortDir]);

  const roleOptions = useMemo(() => {
    const set = new Set(rows.map((r) => r.role));
    return ['all', ...Array.from(set).sort()];
  }, [rows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'full_name' || key === 'role' ? 'asc' : 'desc');
    }
  };

  if (isLoading) {
    return (
      <div className="motion-safe:animate-pulse space-y-2 p-4" role="status" aria-label="Loading attendance summary">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 border border-line-light bg-ink/10" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <User className="w-10 h-10 text-ink-2 mb-3" aria-hidden="true" />
        <p className="text-sm font-medium text-ink">No attendance data in this range</p>
        <p className="mt-1 text-sm text-ink-2">Select a different date range or check back later.</p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4 text-ink">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-11 w-full rounded-none pl-9 pr-12 py-2.5 text-sm bg-paper border border-line-light text-ink placeholder:text-ink-2 focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            aria-label="Search attendance summary"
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
        <div className="relative min-w-0 sm:w-48">
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="min-h-11 w-full appearance-none rounded-none pl-3 pr-9 py-2.5 text-sm bg-paper border border-line-light text-ink focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
          aria-label="Filter summary by role"
        >
          <option value="all">All Roles</option>
          {roleOptions.filter((r) => r !== 'all').map((r) => (
            <option key={r} value={r}>
              {r === 'general_foreman' ? 'Gen. Foreman' : r === 'safety_officer' ? 'Safety Officer' : r}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
        </div>
      </div>

      {/* Desktop table */}
      <div className="hidden lg:block overflow-x-auto border border-line-light bg-paper">
        <table className="w-full">
          <thead className="bg-paper-2 border-b border-line-light">
            <tr className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.12em]">
              <th className="px-4 py-3 text-left">
                <SortHeader label="Employee" keyName="full_name" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-left">
                <SortHeader label="Role" keyName="role" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="Present" keyName="days_present" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="Absent" keyName="days_absent" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="NCNS" keyName="days_ncns" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="RTO" keyName="days_rto" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
              <th className="px-4 py-3 text-right">
                <SortHeader label="Rate %" keyName="attendance_rate" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} />
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSorted.map((row) => (
              <tr
                key={row.user_id}
                className="border-b border-line-light last:border-b-0 hover:bg-paper-3 transition-colors motion-reduce:transition-none"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <UserAvatar
                      avatarUrl={row.avatar_url}
                      name={row.full_name}
                      email={row.email}
                      size="sm"
                    />
                    <div>
                      <p className="text-sm font-medium text-ink truncate max-w-[140px]">
                        {row.full_name ?? row.email}
                      </p>
                      <p className="text-[11px] text-ink-2 truncate max-w-[140px]">
                        {row.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-ink-2">
                  {row.role === 'general_foreman' ? 'Gen. Foreman' : row.role === 'safety_officer' ? 'Safety Officer' : row.role}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-ink tabular-nums">
                  {row.days_present}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-ink tabular-nums">
                  {row.days_absent}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-ink tabular-nums">
                  {row.days_ncns}
                </td>
                <td className="px-4 py-3 text-right font-mono text-sm text-ink tabular-nums">
                  {row.days_rto}
                </td>
                <td className="px-4 py-3 text-right">
                  <span className={cn('font-mono text-sm font-semibold tabular-nums', rateColorClass(row.attendance_rate))}>
                    {row.attendance_rate}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="lg:hidden space-y-2">
        {filteredAndSorted.map((row) => (
          <div
            key={row.user_id}
            className="min-w-0 border border-line-light bg-paper p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  avatarUrl={row.avatar_url}
                  name={row.full_name}
                  email={row.email}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">
                    {row.full_name ?? row.email}
                  </p>
                  <p className="text-[11px] text-ink-2 truncate">{row.email}</p>
                </div>
              </div>
              <span className={cn('font-mono text-sm font-bold tabular-nums flex-shrink-0', rateColorClass(row.attendance_rate))}>
                {row.attendance_rate}%
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 border-t border-line-light pt-3 text-center">
              <div>
                <p className="font-mono text-[11px] text-ink-2 uppercase">In</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">{row.days_present}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] text-ink-2 uppercase">Out</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">{row.days_absent}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] text-ink-2 uppercase">NCNS</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">{row.days_ncns}</p>
              </div>
              <div>
                <p className="font-mono text-[11px] text-ink-2 uppercase">RTO</p>
                <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">{row.days_rto}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredAndSorted.length === 0 && (searchQuery || roleFilter !== 'all') && (
        <p className="border border-dashed border-line-light text-center text-sm text-ink-2 p-4" role="status">No employees match your filters.</p>
      )}
    </div>
  );
}
