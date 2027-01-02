import { useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { format } from 'date-fns';
import { CheckCircle, XCircle, AlertTriangle, Calendar, Minus } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { getWeekdayDates } from '../../../lib/dateUtils';
import type { AttendanceRecord, AttendanceStatus, WeeklyStats } from './types';
import { STATUS_CONFIG } from './types';

const STATUS_ICON_MAP: Record<AttendanceStatus, typeof CheckCircle> = {
  present: CheckCircle,
  absent: XCircle,
  ncns: AlertTriangle,
  rto: Calendar,
};

interface WeeklyStatsCardProps {
  isOpen: boolean;
  userId: string;
  weekRecords: AttendanceRecord[];
  dateForWeek: string;
}

export default function WeeklyStatsCard({
  isOpen,
  userId,
  weekRecords,
  dateForWeek,
}: WeeklyStatsCardProps) {
  const reduceMotion = useReducedMotion();
  const weekdays = useMemo(() => getWeekdayDates(dateForWeek), [dateForWeek]);

  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of weekRecords) {
      if (r.user_id === userId) {
        map.set(r.date, r);
      }
    }
    return map;
  }, [weekRecords, userId]);

  const stats: WeeklyStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let ncns = 0;
    let rto = 0;
    let total = 0;

    const today = new Date();
    for (const day of weekdays) {
      if (day > today) continue;
      total++;
      const key = format(day, 'yyyy-MM-dd');
      const record = recordsByDate.get(key);
      if (record) {
        switch (record.status) {
          case 'present': present++; break;
          case 'absent': absent++; break;
          case 'ncns': ncns++; break;
          case 'rto': rto++; break;
        }
      }
    }

    return {
      present,
      absent,
      ncns,
      rto,
      total,
      percentage: total > 0 ? (present / total) * 100 : 0,
    };
  }, [weekdays, recordsByDate]);

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key={`weekly-${userId}`}
          initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
          className="overflow-hidden"
        >
          <div className="relative border border-line-light bg-paper px-3 py-4 text-ink space-y-4 sm:px-4">
            <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </span>
            {/* Day-by-day grid */}
            <div className="grid grid-cols-5 gap-1 sm:gap-2">
              {weekdays.map((day) => {
                const key = format(day, 'yyyy-MM-dd');
                const record = recordsByDate.get(key);
                const isFuture = day > new Date();
                const StatusIcon = record
                  ? STATUS_ICON_MAP[record.status as AttendanceStatus]
                  : Minus;
                const statusCfg = record
                  ? STATUS_CONFIG[record.status as AttendanceStatus]
                  : null;

                return (
                  <div
                    key={key}
                    aria-label={`${format(day, 'EEEE, MMMM d')}: ${isFuture ? 'Upcoming' : statusCfg?.label ?? 'Not recorded'}`}
                    className={cn(
                      'min-w-0 flex flex-col items-center gap-1.5 rounded-none px-1 py-2.5 border',
                      isFuture
                        ? 'border-dashed border-line-light text-ink-2'
                        : record
                          ? 'border-line-light bg-paper-2 text-ink'
                          : 'border-dashed border-line-light text-ink-2'
                    )}
                  >
                    <span className="text-[11px] text-ink-2 uppercase font-mono font-medium tracking-[0.08em]">
                      {format(day, 'EEE')}
                    </span>
                    <StatusIcon
                      aria-hidden="true"
                      className={cn(
                        'w-5 h-5',
                        record ? 'text-ink' : 'text-ink-2'
                      )}
                    />
                    <span className="font-mono text-[11px] text-ink-2 tabular-nums">
                      {format(day, 'M/d')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Progress bar */}
            <div className="space-y-1.5">
              <p className="text-[11px] text-ink-2 uppercase font-mono font-medium tracking-[0.12em]">
                Weekly Attendance
              </p>
              {stats.total > 0 ? (
                <div className="space-y-2">
                  <div role="progressbar" aria-label="Weekly attendance" aria-valuenow={stats.percentage} aria-valuemin={0} aria-valuemax={100} className="h-2 border border-line-light bg-paper-3">
                    <div className="h-full bg-ink" style={{ width: `${stats.percentage}%` }} />
                  </div>
                  <p className="font-mono text-[11px] tabular-nums text-ink">{stats.percentage.toFixed(0)}% present</p>
                </div>
              ) : (
                <div className="min-h-11 border border-dashed border-line-light flex items-center justify-center">
                  <span className="text-[11px] text-ink-2">No records this week</span>
                </div>
              )}
            </div>

            {/* Stat counters */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([
                { key: 'present' as const, label: 'Present', value: stats.present },
                { key: 'absent' as const, label: 'Absent', value: stats.absent },
                { key: 'ncns' as const, label: 'NCNS', value: stats.ncns },
                { key: 'rto' as const, label: 'RTO', value: stats.rto },
              ]).map((stat) => (
                <div
                  key={stat.key}
                  className="flex flex-col items-center gap-1 rounded-none bg-paper-2 border border-line-light p-2"
                >
                  <div aria-hidden="true" className={cn('w-2 h-2 rounded-full', stat.key === 'present' ? 'bg-verdant-500' : stat.key === 'absent' || stat.key === 'ncns' ? 'bg-danger' : 'bg-ink-2')} />
                  <span className="type-novel text-xl text-ink tabular-nums">
                    {stat.value}
                  </span>
                  <span className="text-[11px] text-ink-2 uppercase font-mono font-medium tracking-[0.08em]">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
