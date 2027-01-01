/**
 * Briefing Compliance section – dashboard for daily safety briefing completion.
 * Uses get_briefing_compliance_summary RPC; aggregates for ComplianceRateTrend.
 */

import { useMemo } from "react";
import { subDays, format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useBriefingCompliance } from "../../../hooks/queries/useBriefingCompliance";
import ComplianceRateTrend, {
  type DailyCompliancePoint,
} from "../../../components/admin/briefing-compliance/ComplianceRateTrend";
import TodayStatusBoard from "../../../components/admin/briefing-compliance/TodayStatusBoard";
import RepeatOffenders from "../../../components/admin/briefing-compliance/RepeatOffenders";

function FrameTicks() {
  return <span aria-hidden="true" className="pointer-events-none absolute inset-0 !m-0 text-bone-2">
    <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
    <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
    <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
    <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
  </span>;
}

const TZ = "America/Chicago";

function getTodayDateString(): string {
  return format(toZonedTime(new Date(), TZ), "yyyy-MM-dd");
}

function aggregateByDate(
  rows: { briefing_date: string; completed: boolean; suppressed: boolean }[]
): DailyCompliancePoint[] {
  const byDate: Record<string, { completed: number; total: number }> = {};
  for (const r of rows) {
    if (r.suppressed) continue;
    const d = r.briefing_date.slice(0, 10);
    if (!byDate[d]) byDate[d] = { completed: 0, total: 0 };
    byDate[d].total += 1;
    if (r.completed) byDate[d].completed += 1;
  }
  return Object.entries(byDate).map(([date, { completed, total }]) => ({
    date,
    percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    completed,
    total,
  }));
}

export default function BriefingComplianceSection() {
  const todayStr = getTodayDateString();
  const startDate = format(subDays(new Date(todayStr), 30), "yyyy-MM-dd");
  const { data: rows = [], isLoading, error, refetch } = useBriefingCompliance(
    startDate,
    todayStr,
    true
  );

  const trendData = useMemo(() => aggregateByDate(rows), [rows]);

  return (
    <div className="mx-auto min-w-0 w-full max-w-[1320px] space-y-5 px-5 sm:px-8 text-bone">
      <div className="border-b border-line-dark pb-5">
        <h2 className="type-novel text-[clamp(1.5rem,4vw,2.5rem)] text-bone">Briefing <span className="type-editorial-alt">Compliance</span></h2>
        <p className="mt-2 max-w-[68ch] text-sm text-bone-2">
          Daily safety briefing completion and escalation visibility. Data from the last 30 days.
        </p>
      </div>

      <ComplianceRateTrend
        data={trendData}
        targetPercent={95}
        isLoading={isLoading}
        error={error ?? null}
        refetch={refetch}
      />

      <div className="grid gap-4 sm:grid-cols-1 lg:grid-cols-2">
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 p-4 sm:p-5">
          <FrameTicks />
          <h3 className="mb-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone">Today&apos;s status</h3>
          <TodayStatusBoard
            rows={rows}
            todayStr={todayStr}
            isLoading={isLoading}
            error={error ?? null}
            refetch={refetch}
          />
        </div>
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 p-4 sm:p-5">
          <FrameTicks />
          <h3 className="mb-4 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone">Repeat offenders (30d)</h3>
          <RepeatOffenders
            rows={rows}
            isLoading={isLoading}
            error={error ?? null}
            refetch={refetch}
          />
        </div>
      </div>
    </div>
  );
}
