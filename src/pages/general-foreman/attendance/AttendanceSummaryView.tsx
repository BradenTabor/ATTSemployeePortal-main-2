import { useMemo, useState } from 'react';
import { Calendar, ChevronDown, CheckCircle, XCircle, AlertTriangle, CalendarOff } from 'lucide-react';
import { getTodayDateString } from '../../../lib/complianceHelpers';
import { startOfMonth, endOfMonth } from 'date-fns';
import {
  getWeekStartString,
  addDays,
  subDays,
  parseISO,
  format,
} from '../../../lib/dateUtils';
import { useAttendanceSummary } from '../../../hooks/queries/useAttendanceSummaryQuery';
import AttendanceSummaryTable from './AttendanceSummaryTable';
import AiAttendanceSummary from './AiAttendanceSummary';

const PRESETS = [
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_30', label: 'Last 30 Days' },
] as const;

function getPresetRange(
  preset: (typeof PRESETS)[number]['id'],
  today: string
): { start: string; end: string } {
  const t = parseISO(today);
  switch (preset) {
    case 'this_week': {
      const mon = getWeekStartString(today);
      const fri = format(addDays(parseISO(mon), 4), 'yyyy-MM-dd');
      return { start: mon, end: fri };
    }
    case 'last_week': {
      const lastMon = format(subDays(parseISO(getWeekStartString(today)), 7), 'yyyy-MM-dd');
      const lastFri = format(addDays(parseISO(lastMon), 4), 'yyyy-MM-dd');
      return { start: lastMon, end: lastFri };
    }
    case 'this_month': {
      const start = format(startOfMonth(t), 'yyyy-MM-dd');
      const end = format(endOfMonth(t), 'yyyy-MM-dd');
      return { start, end };
    }
    case 'last_30': {
      const end = today;
      const start = format(subDays(t, 29), 'yyyy-MM-dd');
      return { start, end };
    }
    default:
      return { start: today, end: today };
  }
}

export default function AttendanceSummaryView() {
  const today = useMemo(() => getTodayDateString(), []);
  const defaultRange = useMemo(() => getPresetRange('this_week', today), [today]);

  const [preset, setPreset] = useState<(typeof PRESETS)[number]['id']>('this_week');
  const [customStart, setCustomStart] = useState(defaultRange.start);
  const [customEnd, setCustomEnd] = useState(defaultRange.end);
  const [useCustom, setUseCustom] = useState(false);

  const { start, end } = useMemo(() => {
    if (useCustom) return { start: customStart, end: customEnd };
    return getPresetRange(preset, today);
  }, [useCustom, preset, customStart, customEnd, today]);

  const { data, isLoading } = useAttendanceSummary(start, end);
  const rows = data?.rows ?? [];
  const aggregates = data?.aggregates;

  return (
    <div className="min-w-0 space-y-6 text-bone">
      <div>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setUseCustom(false);
                  setPreset(p.id);
                }}
                className={`min-h-11 px-3 py-2 font-mono text-[11px] uppercase tracking-wide border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none ${
                  !useCustom && preset === p.id
                    ? 'bg-ember/10 border-ember text-ember'
                    : 'bg-surface-1 border-line-dark text-bone-2 hover:text-bone hover:border-bone-2'
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setUseCustom(true)}
              className={`min-h-11 px-3 py-2 font-mono text-[11px] uppercase tracking-wide border transition-colors flex items-center justify-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none ${
                useCustom
                  ? 'bg-ember/10 border-ember text-ember'
                  : 'bg-surface-1 border-line-dark text-bone-2 hover:text-bone hover:border-bone-2'
              }`}
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              Custom
            </button>
          </div>
          {useCustom && (
            <div className="grid min-w-0 grid-cols-1 gap-3 border border-line-light bg-paper p-3 text-ink sm:grid-cols-2 sm:p-4">
              <label className="min-w-0">
                <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">From</span>
                <span className="relative block">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                max={customEnd}
                className="min-h-11 w-full min-w-0 appearance-none rounded-none pl-3 pr-9 py-2.5 text-sm bg-paper border border-line-light text-ink focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember [&::-webkit-calendar-picker-indicator]:opacity-0"
              />
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
                </span>
              </label>
              <label className="min-w-0">
                <span className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">To</span>
                <span className="relative block">
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                min={customStart}
                max={today}
                className="min-h-11 w-full min-w-0 appearance-none rounded-none pl-3 pr-9 py-2.5 text-sm bg-paper border border-line-light text-ink focus:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember [&::-webkit-calendar-picker-indicator]:opacity-0"
              />
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
                </span>
              </label>
            </div>
          )}
          <p className="font-mono text-[11px] tracking-wide text-bone-2">
            {start} – {end}
          </p>
        </div>
      </div>

      {aggregates && (
        <div>
          <div className="grid grid-cols-2 gap-px border border-line-dark bg-line-dark sm:grid-cols-5">
            <div className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 p-3 sm:p-4">
              <div className="w-2 h-2 rounded-full bg-verdant-500" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Overall</span>
              <span className="w-full text-2xl font-semibold text-bone tabular-nums">{aggregates.overallRate}%</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 p-3 sm:p-4">
              <CheckCircle className="w-3.5 h-3.5 text-bone-2" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Present</span>
              <span className="w-full text-2xl font-semibold text-bone tabular-nums">{aggregates.totalPresent}</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 p-3 sm:p-4">
              <XCircle className="w-3.5 h-3.5 text-bone-2" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Absent</span>
              <span className="w-full text-2xl font-semibold text-bone tabular-nums">{aggregates.totalAbsent}</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 p-3 sm:p-4">
              <AlertTriangle className="w-3.5 h-3.5 text-bone-2" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">NCNS</span>
              <span className="w-full text-2xl font-semibold text-bone tabular-nums">{aggregates.totalNcns}</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 bg-surface-1 p-3 sm:p-4">
              <CalendarOff className="w-3.5 h-3.5 text-bone-2" aria-hidden="true" />
              <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">RTO</span>
              <span className="w-full text-2xl font-semibold text-bone tabular-nums">{aggregates.totalRto}</span>
            </div>
          </div>
        </div>
      )}

      <div>
        <div className="relative min-w-0 bg-paper text-ink border border-line-light p-4 sm:p-5">
          <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
            <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
            <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
            <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
            <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
          </span>
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">02 / Attendance ledger</p>
          <h2 className="type-novel text-2xl text-ink mb-5">Attendance by <span className="type-editorial-alt">employee</span></h2>
          <AttendanceSummaryTable rows={rows} isLoading={isLoading} />
        </div>
      </div>

      <div>
        <AiAttendanceSummary startDate={start} endDate={end} />
      </div>
    </div>
  );
}
