/**
 * CrewSiteOverview — Today's JSA and DVIR status by crew/site (grouped by work_location).
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Users, Loader2, AlertTriangle, ClipboardCheck, Truck } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { fetchDvirMetrics } from "../../lib/dvirMetrics";
import { toZonedTime } from "date-fns-tz";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import { DashboardFrameTicks } from "./DashboardGrid";

const TZ = "America/Chicago";

function getTodayStr(): string {
  return toZonedTime(new Date(), TZ).toISOString().slice(0, 10);
}

export default function CrewSiteOverview() {
  useDashboardCardTheme();
  const cardClass = "relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone";
  const today = getTodayStr();
  const jsaQuery = useQuery({
    queryKey: ["daily_jsa_by_site", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_jsa")
        .select("id, work_location, user_id")
        .eq("job_date", today);
      if (error) throw new Error(error.message);
      return data as { id: string; work_location: string | null; user_id: string }[];
    },
    staleTime: 1000 * 60,
  });

  const dvirMetricsQuery = useQuery({
    queryKey: ["dvir_metrics_today"],
    queryFn: () => fetchDvirMetrics(),
    staleTime: 1000 * 60,
  });

  const rows = useMemo(() => {
    const list = jsaQuery.data ?? [];
    const bySite = new Map<string, { jsaCount: number }>();
    for (const r of list) {
      const site = r.work_location?.trim() || "Unspecified site";
      const cur = bySite.get(site) ?? { jsaCount: 0 };
      cur.jsaCount += 1;
      bySite.set(site, cur);
    }
    return Array.from(bySite.entries()).map(([site, data]) => ({ site, ...data }));
  }, [jsaQuery.data]);

  const metrics = dvirMetricsQuery.data;
  const isLoading = jsaQuery.isLoading || dvirMetricsQuery.isLoading;
  const error = jsaQuery.error ?? dvirMetricsQuery.error;

  if (isLoading) {
    return (
      <div className={`${cardClass} p-4`}>
        <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Crew / site <em className="type-editorial-alt">overview</em></h3>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-bone-2 motion-reduce:animate-none" aria-hidden />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${cardClass} p-4`}>
        <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Crew / site <em className="type-editorial-alt">overview</em></h3>
        </div>
        <div className="flex items-center gap-2 break-words py-4 text-danger text-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error instanceof Error ? error.message : "Failed to load"}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardClass} p-4`}>
      <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Crew / site <em className="type-editorial-alt">overview</em></h3>
        </div>
      <div className="border border-line-light bg-paper text-ink">
        <table className="block w-full text-left text-sm sm:table sm:table-fixed">
          <thead className="sr-only sm:not-sr-only">
            <tr className="border-b border-line-light text-ink-2">
              <th className="type-instrument break-words px-2 py-3">Crew / Site</th>
              <th className="type-instrument break-words px-2 py-3">JSA today</th>
              <th className="type-instrument break-words px-2 py-3">DVIR today</th>
              <th className="type-instrument break-words px-2 py-3">Open defects</th>
            </tr>
          </thead>
          <tbody className="block sm:table-row-group">
            {rows.length === 0 ? (
              <tr className="block sm:table-row">
                <td colSpan={4} className="px-3 py-6 text-center text-ink-2">
                  No JSA submissions today by site. DVIR summary below.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.site} className="grid grid-cols-2 border-b border-line-light sm:table-row sm:align-top">
                  <td data-label="Crew / Site" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3 text-ink [&>svg]:mb-1">
                    <Users className="w-4 h-4 text-ink-2" aria-hidden />
                    {r.site}
                  </td>
                  <td data-label="JSA today" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3">
                    <span className="inline-flex flex-wrap items-center gap-1 text-ink">
                      <ClipboardCheck className="w-4 h-4" aria-hidden />
                      {r.jsaCount} submitted
                    </span>
                  </td>
                  <td data-label="DVIR today" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3 text-ink-2">—</td>
                  <td data-label="Open defects" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden py-2 text-ink-2">—</td>
                </tr>
              ))
            )}
            <tr className="grid grid-cols-2 border-t border-line-light bg-paper-2 sm:table-row">
              <td data-label="Crew / Site" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3 text-ink-2 font-medium">All</td>
              <td data-label="JSA today" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3 text-ink-2">
                {rows.reduce((a, r) => a + r.jsaCount, 0)} submitted
              </td>
              <td data-label="DVIR today" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3">
                <span className="inline-flex flex-wrap items-center gap-1 text-ink-2">
                  <Truck className="w-4 h-4" aria-hidden />
                  {metrics?.todaysReports ?? 0} submitted
                </span>
              </td>
              <td data-label="Open defects" className="block before:mb-1 before:block before:font-mono before:text-[11px] before:uppercase before:text-ink-2 before:content-[attr(data-label)] sm:table-cell sm:before:hidden break-words px-2 py-3">
                <span className={metrics?.totalOpen ? "text-danger" : "text-ink-2"}>
                  {metrics?.totalOpen ?? 0} open
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
