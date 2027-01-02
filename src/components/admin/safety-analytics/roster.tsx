import { memo, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Flame,
  Megaphone,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { Z } from '@/lib/zIndex';
import { ANALYTICS_COPY, type Period, type UnifiedLeaderboardEntry } from '@/lib/analytics';
import { useUserSafetyDetail } from '@/hooks/queries/useSafetyAnalytics';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useModalOverlay } from '@/hooks/useModalOverlay';
import { cn } from '@/lib/utils';
import { analytics, analyticsFocus, fillTone, scoreTone } from './tokens';
import { AnalyticsFrameTicks } from './instruments';

function FormTicks({ entry }: { entry: UnifiedLeaderboardEntry }) {
  const ticks = [
    { key: 'D', count: entry.dvir_count, label: 'DVIR' },
    { key: 'E', count: entry.equipment_count, label: 'Equipment' },
    { key: 'J', count: entry.jsa_count, label: 'JSA' },
  ];
  return (
    <span className="hidden items-center gap-1 sm:inline-flex" aria-label="Forms filed">
      {ticks.map((tick) => (
        <span
          key={tick.key}
          title={`${tick.label}: ${tick.count}`}
          className={cn(
            'inline-flex h-5 min-w-[20px] items-center justify-center rounded-none px-1 font-mono text-[11px]',
            tick.count > 0 ? 'border border-line-light bg-paper-2 text-ink' : 'border border-line-light bg-paper text-ink-2',
          )}
        >
          {tick.key}
        </span>
      ))}
    </span>
  );
}

const LeaderboardRow = memo(function LeaderboardRow({
  entry,
  onClick,
}: {
  entry: UnifiedLeaderboardEntry;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'grid w-full min-h-[52px] grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-none border bg-paper px-3 py-3 text-left transition-colors duration-150 sm:flex sm:gap-3',
        analyticsFocus,
        entry.is_at_risk
          ? 'border-danger/40 bg-paper hover:border-danger/40'
          : entry.rank <= 3
            ? 'border-line-light bg-paper-2 hover:border-line-light'
            : 'border-line-light bg-paper-2 hover:border-line-light hover:bg-paper-2',
      )}
    >
      <span className={cn(analytics.paperValue, 'w-6 text-center text-xs text-ink-2')}>
        {entry.rank}
      </span>
      <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-none border border-line-light bg-paper-2 text-sm font-semibold text-ink sm:flex">
        {entry.full_name.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-ink">{entry.full_name}</span>
          {entry.current_streak >= 3 && (
            <span className="inline-flex items-center gap-0.5 rounded-none border border-line-light bg-paper-2 px-1.5 py-0.5 text-[11px] text-ink-2">
              <Flame className="h-3 w-3" aria-hidden />
              {entry.current_streak}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs text-ink-2">
          Fill {entry.form_fill_rate}% ({entry.forms_completed}/{entry.expected_forms}) · Packet {entry.full_packet_rate}% · {entry.total_points} pts
        </span>
      </span>
      <FormTicks entry={entry} />
      <span className={cn('rounded-none border px-2 py-0.5 text-[11px] font-semibold', scoreTone(entry.safety_score))}>
        {entry.safety_score}
      </span>
      <ChevronRight className="hidden h-4 w-4 text-ink-2 sm:block" aria-hidden />
    </button>
  );
});

export const LeaderboardPanel = memo(function LeaderboardPanel({
  entries,
  isLoading,
  onSelect,
}: {
  entries: UnifiedLeaderboardEntry[];
  isLoading: boolean;
  onSelect: (userId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<'all' | 'field' | 'risk'>('all');
  const [sort, setSort] = useState<'score' | 'fill' | 'packet' | 'name'>('score');
  const debounced = useDebouncedValue(query, 300);

  const filtered = useMemo(() => {
    const next = entries.filter((entry) => {
      if (role === 'field' && !entry.is_field) return false;
      if (role === 'risk' && !entry.is_at_risk) return false;
      if (!debounced) return true;
      const q = debounced.toLowerCase();
      return entry.full_name.toLowerCase().includes(q) || (entry.email?.toLowerCase().includes(q) ?? false);
    });
    return [...next].sort((a, b) => {
      if (sort === 'fill') return b.form_fill_rate - a.form_fill_rate || a.full_name.localeCompare(b.full_name);
      if (sort === 'packet') return b.full_packet_rate - a.full_packet_rate || a.full_name.localeCompare(b.full_name);
      if (sort === 'name') return a.full_name.localeCompare(b.full_name);
      return a.rank - b.rank;
    });
  }, [entries, debounced, role, sort]);

  return (
    <section className={cn(analytics.paper, 'overflow-hidden')} aria-labelledby="crew-board-title">
      <AnalyticsFrameTicks />
      <div className="flex flex-col gap-3 border-b border-line-light px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-ink-2" aria-hidden />
          <h3 id="crew-board-title" className="text-sm font-semibold text-ink">
            {ANALYTICS_COPY.leaderboardTitle}
          </h3>
          <span className="text-xs text-ink-2">({filtered.length})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'field', 'risk'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setRole(key)}
              className={cn(
                'min-h-[44px] rounded-none px-3 text-xs font-medium',
                analyticsFocus,
                role === key
                  ? 'border border-ember bg-ember/10 text-ember'
                  : 'border border-transparent text-ink-2 hover:bg-paper-2',
              )}
            >
              {key === 'all' ? 'Everyone' : key === 'field' ? 'Field only' : 'At risk'}
            </button>
          ))}
          <label className="sr-only" htmlFor="crew-sort">
            Sort crew board
          </label>
          <div className="relative min-w-0">
          <select
            id="crew-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="min-h-[44px] w-full [color-scheme:light] appearance-none rounded-none border border-line-light bg-paper pl-3 pr-9 text-base text-ink sm:text-xs"
          >
            <option value="score">Sort: score</option>
            <option value="fill">Sort: form fill</option>
            <option value="packet">Sort: full packet</option>
            <option value="name">Sort: name</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
      </div>
      <div className="relative border-b border-line-light px-4 py-3">
        <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search crew…"
          className="w-full rounded-none border border-line-light bg-paper [color-scheme:light] py-3 pl-10 pr-3 text-base text-ink-2 placeholder:text-ink-2"
        />
      </div>
      <div className="max-h-[520px] space-y-2 overflow-y-auto p-3 [overflow-wrap:anywhere]">
        {isLoading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse motion-reduce:animate-none rounded-none bg-ink/10" />
          ))
        ) : filtered.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-ink-2">
            {query ? ANALYTICS_COPY.emptyFilter : ANALYTICS_COPY.emptyLeaderboard}
          </p>
        ) : (
          filtered.map((entry) => (
            <LeaderboardRow key={entry.user_id} entry={entry} onClick={() => onSelect(entry.user_id)} />
          ))
        )}
      </div>
    </section>
  );
});

export const AtRiskPanel = memo(function AtRiskPanel({
  entries,
  onSelect,
}: {
  entries: UnifiedLeaderboardEntry[];
  onSelect: (userId: string) => void;
}) {
  return (
    <section className={cn(analytics.paper, 'p-5')} aria-labelledby="at-risk-title">
      <AnalyticsFrameTicks />
      <div className="mb-3 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-[#A8222B]" aria-hidden />
        <h3 id="at-risk-title" className="text-sm font-semibold text-ink">
          {ANALYTICS_COPY.atRiskTitle}
        </h3>
      </div>
      <p className={cn(analytics.paperHint, 'mb-4')}>{ANALYTICS_COPY.atRiskHint}</p>
      {entries.length === 0 ? (
        <p className="text-sm text-ink-2">{ANALYTICS_COPY.emptyAtRisk}</p>
      ) : (
        <ul className="space-y-2">
          {entries.map((entry) => (
            <li key={entry.user_id}>
              <button
                type="button"
                onClick={() => onSelect(entry.user_id)}
                className={cn(
                  'flex w-full min-h-[44px] items-center justify-between rounded-none border border-danger/40 bg-paper px-3 py-2 text-left',
                  analyticsFocus,
                )}
              >
                <span>
                  <span className="block text-sm font-medium text-ink-2">{entry.full_name}</span>
                  <span className={cn('text-xs', fillTone(entry.form_fill_rate))}>
                    {entry.form_fill_rate}% fill · {entry.full_compliance_days === 0 ? 'no full packet' : `${entry.full_packet_rate}% packet`}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-[#A8222B]" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
});

export const UserCaseDrawer = memo(function UserCaseDrawer({
  userId,
  isOpen,
  onClose,
  period,
}: {
  userId: string | null;
  isOpen: boolean;
  onClose: () => void;
  period: Period;
}) {
  const { data, isLoading } = useUserSafetyDetail(userId || '', period);
  const { modalRef } = useModalOverlay({ isOpen, onClose, zIndex: Z.modal });
  const reduce = useReducedMotion();

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div
        initial={reduce ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0.1 : 0.15 }}
        className="fixed inset-0 flex items-end justify-center bg-void/[0.72] p-4 sm:items-center"
        style={{ zIndex: Z.modal }}
        onClick={onClose}
      >
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-case-title"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0.1 : 0.45 }}
          onClick={(e) => e.stopPropagation()}
          className={cn(analytics.paper, 'max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-none p-0')}
        >
          <AnalyticsFrameTicks />
          {isLoading || !data ? (
            <div className="min-h-40 bg-ink/5 p-8 text-center text-sm text-ink-2">Loading case file…</div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-line-dark bg-void px-5 py-4 [&_h2]:text-bone [&_p]:text-bone-2 [&_button]:text-bone">
                <div className="flex h-12 w-12 items-center justify-center rounded-none bg-paper text-lg font-semibold text-ink-950">
                  {data.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 id="user-case-title" className="truncate text-lg font-semibold text-ink-2">
                    {data.full_name}
                  </h2>
                  <p className="text-xs capitalize text-ink-2">{data.role.replace('_', ' ')}</p>
                </div>
                <span className={cn('rounded-none border px-2 py-0.5 text-xs font-semibold', scoreTone(data.safety_score))}>
                  {data.safety_score}
                </span>
                <button type="button" onClick={onClose} className={cn('min-h-11 min-w-11 rounded-none p-2 hover:bg-surface-3', analyticsFocus)} aria-label="Close">
                  <X className="h-4 w-4 text-bone" />
                </button>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-2 xs:grid-cols-3">
                  <div className={cn(analytics.paper, 'p-3 text-center')}>
                    <ClipboardCheck className="mx-auto mb-1 h-4 w-4 text-ink-2" aria-hidden />
                    <p className={cn(analytics.paperValue, 'text-lg')}>{data.compliance_points}</p>
                    <p className={analytics.paperLabel}>Forms</p>
                  </div>
                  <div className={cn(analytics.paper, 'p-3 text-center')}>
                    <Megaphone className="mx-auto mb-1 h-4 w-4 text-ink-2" aria-hidden />
                    <p className={cn(analytics.paperValue, 'text-lg')}>{data.announcement_points}</p>
                    <p className={analytics.paperLabel}>Announce</p>
                  </div>
                  <div className={cn(analytics.paper, 'p-3 text-center')}>
                    <Trophy className="mx-auto mb-1 h-4 w-4 text-ink-2" aria-hidden />
                    <p className={cn(analytics.paperValue, 'text-lg')}>{data.total_points}</p>
                    <p className={analytics.paperLabel}>
                      Ledger
                      {data.total_points - data.compliance_points - data.announcement_points !== 0
                        ? ` · ${data.total_points - data.compliance_points - data.announcement_points} other`
                        : ''}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-none border border-line-light bg-paper-2 p-4">
                  <div>
                    <p className={cn(analytics.paperValue, 'text-3xl', fillTone(data.form_fill_rate))}>{data.form_fill_rate}%</p>
                    <p className={analytics.paperLabel}>Form fill · {data.expected_forms} owed</p>
                  </div>
                  <div>
                    <p className={cn(analytics.paperValue, 'text-3xl')}>{data.full_packet_rate}%</p>
                    <p className={analytics.paperLabel}>
                      Full packet · {data.full_compliance_days}/{data.compliance_days} days with forms
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 xs:grid-cols-3">
                  {data.forms_breakdown.map((row) => (
                    <div key={row.form_type} className={cn(analytics.paper, 'p-3 text-center')}>
                      <p className={cn(analytics.paperValue, 'text-lg', fillTone(row.percentage))}>{row.submissions}</p>
                      <p className={analytics.paperLabel}>{row.form_type.toUpperCase()}</p>
                      <p className="text-[11px] text-ink-2">{row.percentage}% of owed days</p>
                    </div>
                  ))}
                </div>
                {data.current_streak > 0 && (
                  <div className="flex items-center gap-3 rounded-none border border-line-light bg-paper-2 p-3">
                    <Flame className="h-5 w-5 text-ink-2" aria-hidden />
                    <div>
                      <p className="text-sm font-semibold text-ink">{data.current_streak} weekday streak</p>
                      <p className="text-xs text-ink-2">Longest: {data.longest_streak} weekdays</p>
                    </div>
                  </div>
                )}
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-ink-2">Recent activity</h3>
                  <div className="max-h-48 space-y-2 overflow-y-auto">
                    {data.activity_timeline.length === 0 ? (
                      <p className="text-sm text-ink-2">No form or claim activity in this window.</p>
                    ) : (
                      data.activity_timeline.map((activity, idx) => (
                        <div key={`${activity.date}-${idx}`} className="flex items-center gap-2 border-b border-line-light py-2 last:border-0">
                          {activity.type === 'compliance' ? (
                            <ClipboardCheck className="h-4 w-4 text-ink-2" aria-hidden />
                          ) : (
                            <Megaphone className="h-4 w-4 text-ink-2" aria-hidden />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-ink-2">{activity.details}</p>
                            <p className="text-xs text-ink-2">{activity.date}</p>
                          </div>
                          <span className={cn(analytics.paperValue, 'text-xs text-ink-2')}>+{activity.points}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
});
