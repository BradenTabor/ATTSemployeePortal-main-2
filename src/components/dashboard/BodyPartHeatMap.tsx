/**
 * BodyPartHeatMap — Top 10 body parts affected by incidents (horizontal bar chart).
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Loader2, AlertTriangle, PersonStanding } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";

interface IncidentRow {
  body_parts_affected: string[] | null;
  severity: string;
}

const SEVERITY_WEIGHT: Record<string, number> = {
  fatality: 5,
  lost_time: 4,
  recordable: 3,
  first_aid: 2,
  near_miss: 1,
};

function severityColor(severity: string): string {
  switch (severity) {
    case "fatality":
      return "bg-danger";
    case "lost_time":
      return "bg-danger/70";
    case "recordable":
      return "bg-blueprint";
    case "first_aid":
      return "bg-blueprint/65";
    case "near_miss":
      return "bg-blueprint/35";
    default:
      return "bg-ink-3";
  }
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function WidgetHeading({ top10 = false }: { top10?: boolean }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line-dark pb-4">
      <div className="flex min-w-0 items-start gap-3">
        <PersonStanding className="mt-1 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
        <h3 className="type-novel text-[clamp(1.25rem,3vw,1.5rem)] text-bone">Body parts <span className="type-editorial italic">affected</span></h3>
      </div>
      {top10 && <span className="type-instrument text-bone-2">Top 10</span>}
    </div>
  );
}

const PANEL = "relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8 sm:py-6";

export default function BodyPartHeatMap() {
  useDashboardCardTheme();
  const { data: incidents, isLoading, error } = useQuery({
    queryKey: ["safety_incidents_body_parts"],
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from("safety_incidents")
        .select("body_parts_affected, severity")
        .not("body_parts_affected", "is", null);
      if (e) throw new Error(e.message);
      return (data ?? []) as IncidentRow[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const top10 = useMemo(() => {
    if (!incidents?.length) return [];
    const countByPart = new Map<string, { count: number; bySeverity: Record<string, number> }>();
    for (const row of incidents) {
      const parts = Array.isArray(row.body_parts_affected)
        ? row.body_parts_affected.filter(Boolean).map((p) => String(p).trim())
        : [];
      if (parts.length === 0) continue;
      const sev = row.severity ?? "unknown";
      for (const part of parts) {
        const key = part || "Unspecified";
        if (!countByPart.has(key)) countByPart.set(key, { count: 0, bySeverity: {} });
        const entry = countByPart.get(key)!;
        entry.count += 1;
        entry.bySeverity[sev] = (entry.bySeverity[sev] ?? 0) + 1;
      }
    }
    return Array.from(countByPart.entries())
      .map(([part, data]) => ({ part, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [incidents]);

  if (isLoading) {
    return (
      <div className={PANEL}>
        <FrameTicks />
        <WidgetHeading />
        <div role="status" aria-label="Loading body parts affected" className="flex items-center justify-center bg-bone/10 py-8">
          <Loader2 className="w-6 h-6 animate-spin text-bone-2 motion-reduce:animate-none" aria-hidden />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={PANEL}>
        <FrameTicks />
        <WidgetHeading />
        <div role="alert" className="flex min-w-0 items-center gap-2 border-l-2 border-danger py-4 pl-3 text-sm text-bone">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-danger" aria-hidden />
          <span className="min-w-0 break-words">{error.message}</span>
        </div>
      </div>
    );
  }

  if (top10.length === 0) {
    return (
      <div className={PANEL}>
        <FrameTicks />
        <WidgetHeading />
        <p className="border border-dashed border-line-dark py-4 px-3 text-sm text-bone-2">No body part data in incident records.</p>
      </div>
    );
  }

  return (
    <div className={PANEL}>
      <FrameTicks />
      <WidgetHeading top10 />
      <div className="divide-y divide-line-light border border-line-light bg-paper px-3 text-ink">
        {top10.map(({ part, count, bySeverity }) => (
          <div key={part} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[6rem_minmax(0,1fr)_2rem]">
            <span className="min-w-0 break-words text-sm text-ink" title={part}>
              {part}
            </span>
            <div className="col-span-2 row-start-2 flex h-6 min-w-0 overflow-hidden bg-paper-3 sm:col-span-1 sm:col-start-2 sm:row-start-1">
              {Object.entries(bySeverity)
                .sort(([, a], [, b]) => (SEVERITY_WEIGHT[b] ?? 0) - (SEVERITY_WEIGHT[a] ?? 0))
                .map(([sev]) => (
                  <div
                    key={sev}
                    className={`h-full ${severityColor(sev)}`}
                    style={{
                      width: `${((bySeverity[sev] ?? 0) / count) * 100}%`,
                      minWidth: 2,
                    }}
                    title={`${sev}: ${bySeverity[sev]}`}
                  />
                ))}
            </div>
            <span className="col-start-2 row-start-1 font-mono text-[11px] tabular-nums text-right text-ink-2 sm:col-start-3">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
