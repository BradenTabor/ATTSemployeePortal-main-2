/**
 * RiskScoreWidget — Current risk score per site/crew with color coding; click to see drivers.
 */

import { useMemo, useState } from "react";
import { useRiskScoreHistory } from "../../hooks/queries/useRiskCalibration";
import { AlertTriangle, ChevronDown, ChevronUp, Gauge } from "lucide-react";
import type { RiskScoreHistory } from "../../hooks/queries/useRiskCalibration";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import WidgetHeader, { WidgetFrameTicks } from "./WidgetHeader";
import { toZonedTime } from "date-fns-tz";

const TZ = "America/Chicago";
const PANEL = "relative min-w-0 !rounded-none !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none p-5";

function getDateRange(daysBack: number): { start: string; end: string } {
  const now = toZonedTime(new Date(), TZ);
  const end = new Date(now);
  const start = new Date(now);
  start.setDate(start.getDate() - daysBack);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

function riskColor(level: RiskScoreHistory["risk_level"]): string {
  switch (level) {
    case "LOW":
      return "text-bone bg-surface-2 border-line-dark";
    case "MODERATE":
      return "text-bone bg-surface-2 border-line-dark";
    case "ELEVATED":
      return "text-ember bg-ember/10 border-ember/50";
    case "HIGH":
      return "text-danger bg-danger/10 border-danger/50";
    case "CRITICAL":
      return "text-danger bg-danger/10 border-danger";
    default:
      return "text-bone-2 bg-surface-2 border-line-dark";
  }
}

export default function RiskScoreWidget() {
  const { cardClass } = useDashboardCardTheme();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const dateRange = useMemo(() => getDateRange(7), []);
  const { data: history, isLoading, error } = useRiskScoreHistory(dateRange);

  const latestBySite = useMemo(() => {
    if (!history || history.length === 0) return [];
    const bySite = new Map<string, RiskScoreHistory>();
    const sorted = [...history].sort(
      (a, b) => new Date(b.date_for).getTime() - new Date(a.date_for).getTime()
    );
    for (const row of sorted) {
      const key = row.work_site_id ?? row.work_site_name ?? row.id;
      if (!bySite.has(key)) bySite.set(key, row);
    }
    return Array.from(bySite.values());
  }, [history]);

  if (isLoading) {
    return (
      <div className={`${cardClass} ${PANEL}`} role="status" aria-label="Loading risk scores">
        <WidgetFrameTicks />
        <WidgetHeader title="Risk score by site" icon={Gauge} />
        <div className="space-y-2 py-2 motion-safe:animate-pulse" aria-hidden="true">
          <div className="h-11 bg-bone/15" />
          <div className="h-11 bg-bone/20" />
          <div className="h-11 bg-bone/15" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${cardClass} ${PANEL}`}>
        <WidgetFrameTicks />
        <WidgetHeader title="Risk score by site" icon={Gauge} />
        <div role="alert" className="flex items-start gap-2 border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{error.message}</span>
        </div>
      </div>
    );
  }

  if (latestBySite.length === 0) {
    return (
      <div className={`${cardClass} ${PANEL}`}>
        <WidgetFrameTicks />
        <WidgetHeader title="Risk score by site" icon={Gauge} />
        <p className="border border-dashed border-line-dark bg-void p-4 text-sm leading-relaxed text-bone-2">No risk score data for the last 7 days.</p>
      </div>
    );
  }

  return (
    <div className={`${cardClass} ${PANEL}`}>
      <WidgetFrameTicks />
      <WidgetHeader title="Risk score by site" icon={Gauge} />
      <ul className="space-y-2">
        {latestBySite.map((row) => {
          const isExpanded = expandedId === row.id;
          const drivers = row.top_drivers ?? [];
          const recs = row.recommendations ?? [];
          return (
            <li key={row.id} className="min-w-0">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? null : row.id)}
                className={`
                  flex min-h-11 w-full flex-wrap items-center justify-between gap-2 rounded-none border p-3 text-left text-bone transition-colors motion-reduce:transition-none
                  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember
                  ${isExpanded ? "border-ember bg-ember/10" : "border-line-dark bg-void hover:border-bone/40 hover:bg-surface-2"}
                `}
              >
                <span className={`min-w-0 flex-1 basis-28 break-words text-sm font-medium ${isExpanded ? "text-ember" : "text-bone"}`}>
                  {row.work_site_name || row.work_site_id || "Unnamed site"}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-mono text-sm tabular-nums text-bone">{row.total_score}</span>
                  <span className={`inline-flex items-center gap-1.5 border px-1.5 py-1 font-mono text-[11px] ${riskColor(row.risk_level)}`}>
                    {row.risk_level === "LOW" && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />}
                    {row.risk_level}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 flex-shrink-0" aria-hidden />
                  ) : (
                    <ChevronDown className="w-4 h-4 flex-shrink-0" aria-hidden />
                  )}
                </span>
              </button>
              {isExpanded && (drivers.length > 0 || recs.length > 0) && (
                <div className="space-y-3 border-x border-b border-line-light bg-paper p-4 text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
                  {drivers.length > 0 && (
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Drivers: </span>
                      {drivers.join("; ")}
                    </div>
                  )}
                  {recs.length > 0 && (
                    <div>
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Recommendations: </span>
                      {recs.join("; ")}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
