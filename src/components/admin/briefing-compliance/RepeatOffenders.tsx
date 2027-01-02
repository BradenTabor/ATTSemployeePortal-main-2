/**
 * RepeatOffenders – Users with most missed briefings in the last 30 days.
 * Groups by user_id; uses most recent row for name/crew. Top 10 with "Showing top 10 of N" when applicable.
 */

import { useMemo } from "react";
import type { BriefingComplianceRow } from "../../../hooks/queries/useBriefingCompliance";

const TOP_N = 10;

interface RepeatOffendersProps {
  rows: BriefingComplianceRow[];
  isLoading?: boolean;
  error: Error | null;
  refetch: () => void;
}

interface OffenderRow {
  user_id: string;
  full_name: string | null;
  crew_name: string | null;
  missedCount: number;
}

function aggregateRepeatOffenders(rows: BriefingComplianceRow[]): {
  top: OffenderRow[];
  totalUsersWithMisses: number;
} {
  const missed = rows.filter((r) => !r.completed && !r.suppressed);
  const byUser = new Map<
    string,
    { full_name: string | null; crew_name: string | null; count: number; maxDate: string }
  >();
  for (const r of missed) {
    const existing = byUser.get(r.user_id);
    const date = r.briefing_date.slice(0, 10);
    if (!existing) {
      byUser.set(r.user_id, {
        full_name: r.full_name,
        crew_name: r.crew_name,
        count: 1,
        maxDate: date,
      });
    } else {
      existing.count += 1;
      if (date > existing.maxDate) {
        existing.maxDate = date;
        existing.full_name = r.full_name;
        existing.crew_name = r.crew_name;
      }
    }
  }
  const sorted = Array.from(byUser.entries())
    .map(([user_id, v]) => ({
      user_id,
      full_name: v.full_name,
      crew_name: v.crew_name,
      missedCount: v.count,
    }))
    .sort((a, b) => b.missedCount - a.missedCount);
  const totalUsersWithMisses = sorted.length;
  const top = sorted.slice(0, TOP_N);
  return { top, totalUsersWithMisses };
}

export default function RepeatOffenders({
  rows,
  isLoading,
  error,
  refetch,
}: RepeatOffendersProps) {
  const { top, totalUsersWithMisses } = useMemo(
    () => aggregateRepeatOffenders(rows),
    [rows]
  );

  if (isLoading) {
    return (
      <div className="min-h-[200px] w-full animate-pulse motion-reduce:animate-none rounded-none bg-bone/10" aria-hidden />
    );
  }

  if (error) {
    return (
      <>
        <p className="text-sm text-danger" role="alert">
          {error.message}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="min-h-11 mt-2 border border-line-dark text-sm font-medium text-bone-2 hover:text-bone-2 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember rounded-none px-2 py-1"
        >
          Retry
        </button>
      </>
    );
  }

  if (top.length === 0) {
    return (
      <p className="text-sm text-bone-2 py-4">
        No missed briefings in the last 30 days.
      </p>
    );
  }

  const showTopOfN = totalUsersWithMisses > TOP_N;

  return (
    <div data-testid="briefing-repeat-offenders" className="min-w-0 bg-paper p-3 text-ink border border-line-light [overflow-wrap:anywhere]">
      {showTopOfN && (
        <p className="text-xs text-ink-2 mb-2">
          Showing top {TOP_N} of {totalUsersWithMisses}
        </p>
      )}
      <div className="rounded-none border border-line-light overflow-hidden">
        <div className="hidden md:block min-w-0">
          <table className="w-full table-fixed text-sm">
            <thead className="bg-paper-2 text-[11px] uppercase text-ink-2 border-b border-line-light font-mono font-medium tracking-[0.14em]">
              <tr>
                <th className="min-h-11 px-3 py-3 text-left">Name</th>
                <th className="min-h-11 px-3 py-3 text-left">Crew</th>
                <th className="min-h-11 px-3 py-3 text-left">Missed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-light text-ink-2">
              {top.map((row, index) => (
                <tr
                  key={row.user_id}
                  className={
                    index === 0
                      ? "hover:bg-paper-2 bg-paper-2"
                      : "hover:bg-paper-2"
                  }
                >
                  <td className="min-h-11 px-3 py-3 font-medium text-ink">
                    {row.full_name ?? "—"}
                  </td>
                  <td className="min-h-11 px-3 py-3 text-ink-2">{row.crew_name ?? "—"}</td>
                  <td className="min-h-11 px-3 py-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-none font-semibold text-xs bg-paper-2 text-ink-2 border border-line-light">
                      {row.missedCount}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-2 p-2">
          {top.map((row, index) => (
            <div
              key={row.user_id}
              className={`rounded-none border p-3 space-y-1.5 ${
                index === 0
                  ? "border-line-light bg-paper-2"
                  : "border-line-light bg-paper-2"
              }`}
            >
              <p className="font-medium text-ink">{row.full_name ?? "—"}</p>
              <p className="text-xs text-ink-2">Crew: {row.crew_name ?? "—"}</p>
              <p className="text-xs">
                <span className="inline-flex items-center px-2 py-0.5 rounded-none font-semibold bg-paper-2 text-ink-2 border border-line-light">
                  {row.missedCount} missed
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
