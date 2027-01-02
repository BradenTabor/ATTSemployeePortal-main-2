import { useMemo } from 'react';
import { Check, X, Trophy } from 'lucide-react';

export interface MonthlyCalendarGridProps {
  year: number;
  /** 1-indexed month (1 = January) */
  month: number;
  /** Day-of-month numbers the user claimed */
  claimedDays: Set<number>;
  /** Day-of-month numbers that had announcements */
  announcementDays: Set<number>;
  /** Day-of-month if viewing the current month, null otherwise */
  today: number | null;
}

type DayState = 'claimed' | 'missed' | 'no-announcement' | 'today' | 'future' | 'empty';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function MonthlyCalendarGrid({
  year,
  month,
  claimedDays,
  announcementDays,
  today,
}: MonthlyCalendarGridProps) {
  const { leadingBlanks, totalDays } = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1).getDay();
    const total = new Date(year, month, 0).getDate();
    return { leadingBlanks: firstDay, totalDays: total };
  }, [year, month]);

  const cells = useMemo(() => {
    const result: { day: number; state: DayState }[] = [];

    for (let i = 0; i < leadingBlanks; i++) {
      result.push({ day: 0, state: 'empty' });
    }

    for (let d = 1; d <= totalDays; d++) {
      if (today !== null && d === today) {
        result.push({ day: d, state: 'today' });
      } else if (today !== null && d > today) {
        result.push({ day: d, state: 'future' });
      } else if (today === null) {
        // Viewing a past month entirely, or future month
        const now = new Date();
        if (now < new Date(year, month - 1, d + 1)) {
          result.push({ day: d, state: 'future' });
        } else if (claimedDays.has(d)) {
          result.push({ day: d, state: 'claimed' });
        } else if (announcementDays.has(d)) {
          result.push({ day: d, state: 'missed' });
        } else {
          result.push({ day: d, state: 'no-announcement' });
        }
      } else if (claimedDays.has(d)) {
        result.push({ day: d, state: 'claimed' });
      } else if (announcementDays.has(d)) {
        result.push({ day: d, state: 'missed' });
      } else {
        result.push({ day: d, state: 'no-announcement' });
      }
    }

    return result;
  }, [leadingBlanks, totalDays, today, claimedDays, announcementDays, year, month]);

  // Compute streak segments for visual highlighting
  const streakRanges = useMemo(() => {
    const ranges: { start: number; end: number }[] = [];
    let streakStart: number | null = null;

    for (let d = 1; d <= totalDays; d++) {
      if (claimedDays.has(d)) {
        if (streakStart === null) streakStart = d;
      } else {
        if (streakStart !== null && d - streakStart >= 2) {
          ranges.push({ start: streakStart, end: d - 1 });
        }
        streakStart = null;
      }
    }
    if (streakStart !== null && totalDays - streakStart + 1 >= 2) {
      ranges.push({ start: streakStart, end: totalDays });
    }
    return ranges;
  }, [claimedDays, totalDays]);

  const isInStreak = useMemo(() => {
    const set = new Set<number>();
    for (const range of streakRanges) {
      for (let d = range.start; d <= range.end; d++) {
        set.add(d);
      }
    }
    return set;
  }, [streakRanges]);

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-light bg-paper p-2 text-ink sm:p-5">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
      </span>
      {/* Day name headers */}
      <div className="mb-2 grid grid-cols-7 gap-1 border-b border-line-light">
        {DAY_NAMES.map((name) => (
          <div
            key={name}
            className="py-2 text-center font-mono text-[11px] text-ink-2"
          >
            {name}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-x-1 gap-y-2">
        {cells.map((cell, i) => {
          if (cell.state === 'empty') {
            return <div key={`blank-${i}`} />;
          }

          const inStreak = isInStreak.has(cell.day);

          return (
            <div
              key={cell.day}
              className="flex flex-col items-center justify-center"
            >
              <DayCell
                day={cell.day}
                state={cell.state}
                inStreak={inStreak}
              />
            </div>
          );
        })}

        {/* Trophy cell after last day */}
        <div className="flex items-center justify-center">
          <div className="flex h-14 w-full min-w-0 items-center justify-center border border-line-light bg-paper">
            <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2" />
          </div>
        </div>
      </div>
    </div>
  );
}

function DayCell({
  day,
  state,
  inStreak,
}: {
  day: number;
  state: DayState;
  inStreak: boolean;
}) {
  const base = 'relative flex h-14 w-full min-w-0 flex-col items-center justify-center gap-1 rounded-none border border-line-light font-mono text-[11px]';

  switch (state) {
    case 'claimed':
      return (
        <div
          className={`${base} ${
            inStreak
              ? 'bg-paper border-ink/50'
              : 'bg-paper border-line-light'
          } text-ink`}
        >
          <span aria-hidden="true" className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-verdant-500" />
          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="text-[11px] leading-none text-ink-2">
            {day}
          </span>
        </div>
      );

    case 'missed':
      return (
        <div
          className={`${base} border-danger/40 text-danger`}
        >
          <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="text-[11px] leading-none text-ink-2">
            {day}
          </span>
        </div>
      );

    case 'no-announcement':
      return (
        <div className={`${base}`}>
          <div className="h-px w-2 bg-ink-2" />
          <span className="text-[11px] leading-none text-ink-2">
            {day}
          </span>
        </div>
      );

    case 'today':
      return (
        <div
          className={base + " border-ember bg-[color-mix(in_srgb,var(--ember)_10%,var(--surface-1))] font-semibold text-ember"}
          aria-current="date"
        >
          {day}
        </div>
      );

    case 'future':
      return (
        <div className={`${base} border-dashed text-ink-2`}>
          <div className="h-px w-2 bg-ink-3" />
          <span className="text-[11px] leading-none text-ink-2">
            {day}
          </span>
        </div>
      );

    default:
      return null;
  }
}
