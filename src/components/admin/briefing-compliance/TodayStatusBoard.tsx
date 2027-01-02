/**
 * TodayStatusBoard – Table of field employees' briefing and reward status for today.
 * Derives from get_briefing_compliance_summary; filter by date-only comparison.
 */

import { useMemo } from "react";
import type { BriefingComplianceRow } from "../../../hooks/queries/useBriefingCompliance";

interface TodayStatusBoardProps {
  rows: BriefingComplianceRow[];
  todayStr: string;
  isLoading?: boolean;
  error: Error | null;
  refetch: () => void;
}

function BriefingStatus({ row }: { row: BriefingComplianceRow }) {
  if (row.suppressed) {
    const label = row.suppression_reason === "company_off" ? "Off" : "Absent";
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-none border border-line-light font-mono text-[11px] font-medium bg-paper-2 text-ink">
        {label}
      </span>
    );
  }
  if (row.completed) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-none font-mono text-[11px] font-medium bg-paper-2 text-ink border border-line-light">
        <span aria-hidden="true" className="mr-1.5 h-1.5 w-1.5 bg-verdant-500" />
        Completed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-none font-mono text-[11px] font-medium bg-paper-2 text-ink border border-line-light">
      Not completed
    </span>
  );
}

export default function TodayStatusBoard({
  rows,
  todayStr,
  isLoading,
  error,
  refetch,
}: TodayStatusBoardProps) {
  const todayRows = useMemo(
    () => rows.filter((r) => r.briefing_date.slice(0, 10) === todayStr),
    [rows, todayStr]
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

  if (todayRows.length === 0) {
    return (
      <p className="text-sm text-bone-2 py-4">No briefing for today.</p>
    );
  }

  return (
    <div data-testid="briefing-today-status" className="min-w-0 bg-paper p-3 text-ink border border-line-light [overflow-wrap:anywhere]">
      <p className="text-xs text-ink-2 mb-2">
        {todayRows.length} user{todayRows.length === 1 ? "" : "s"} today
      </p>
      <div className="max-h-[320px] overflow-y-auto rounded-none border border-line-light">
        <div className="hidden md:block min-w-0">
          <table className="w-full table-fixed text-sm">
            <thead className="sticky top-0 bg-paper-2 text-[11px] uppercase text-ink-2 border-b border-line-light font-mono font-medium tracking-[0.14em]">
              <tr>
                <th className="min-h-11 px-3 py-3 text-left">Employee</th>
                <th className="min-h-11 px-3 py-3 text-left">Crew</th>
                <th className="min-h-11 px-3 py-3 text-left">Briefing</th>
                <th className="min-h-11 px-3 py-3 text-left">Reward</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-light text-ink-2">
              {todayRows.map((row) => (
                <tr key={row.user_id} className="bg-paper hover:bg-paper-2">
                  <td className="min-h-11 px-3 py-3 font-medium text-ink">
                    {row.full_name ?? "—"}
                  </td>
                  <td className="min-h-11 px-3 py-3 text-ink-2">{row.crew_name ?? "—"}</td>
                  <td className="min-h-11 px-3 py-3">
                    <BriefingStatus row={row} />
                  </td>
                  <td className="min-h-11 px-3 py-3 text-ink-2">
                    {row.reward_claimed ? "Claimed" : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-2 p-2">
          {todayRows.map((row) => (
            <div
              key={row.user_id}
              className="rounded-none border border-line-light bg-paper p-3 space-y-1.5"
            >
              <p className="font-medium text-ink">{row.full_name ?? "—"}</p>
              <p className="text-xs text-ink-2">Crew: {row.crew_name ?? "—"}</p>
              <div className="flex items-center justify-between gap-2">
                <BriefingStatus row={row} />
                <span className="text-xs text-ink-2">
                  {row.reward_claimed ? "Claimed" : "—"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
