/**
 * DaysSinceIncident — Days since last recordable (recordable/lost_time/fatality) with milestones.
 * Hero KPI for the Safety Officer dashboard: large count-up headline number + milestone ribbon.
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Shield, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import { useCountUp } from "../../motion";
import { DashboardFrameTicks } from "./DashboardGrid";
import { differenceInDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";

const TZ = "America/Chicago";
const RECORDABLE_SEVERITIES = ["recordable", "lost_time", "fatality"];
const MILESTONES = [30, 60, 90, 180, 365];

export default function DaysSinceIncident() {
  useDashboardCardTheme();
  const cardClass = "relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone";
  const { data: lastIncident, isLoading, error } = useQuery({
    queryKey: ["safety_incidents_last_recordable"],
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from("safety_incidents")
        .select("incident_date")
        .in("severity", RECORDABLE_SEVERITIES)
        .order("incident_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (e) throw new Error(e.message);
      return data as { incident_date: string } | null;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { days, label, intensity } = useMemo(() => {
    const today = toZonedTime(new Date(), TZ);
    if (!lastIncident?.incident_date) {
      return { days: null, label: "No recordable incidents on record.", intensity: "text-bone" };
    }
    const incidentDate = new Date(lastIncident.incident_date);
    const days = differenceInDays(today, incidentDate);
    const nextMilestone = MILESTONES.find((m) => m > days);
    const label = nextMilestone ? `${nextMilestone - days} days to ${nextMilestone}-day milestone` : `${days}+ days`;
    let intensity = "text-bone";
    if (days >= 365) intensity = "text-bone";
    else if (days >= 180) intensity = "text-bone";
    else if (days >= 90) intensity = "text-bone";
    else if (days >= 60) intensity = "text-bone";
    else if (days >= 30) intensity = "text-bone";
    else intensity = "text-ember";
    return { days, label, intensity };
  }, [lastIncident]);

  const animatedDays = useCountUp(days, { durationMs: 1100 });

  if (isLoading) {
    return (
      <div className={`${cardClass} p-5 h-full`}>
        <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Days since last <em className="type-editorial-alt">recordable</em></h3>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-bone-2 motion-reduce:animate-none" aria-hidden />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${cardClass} p-5 h-full`}>
        <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Days since last <em className="type-editorial-alt">recordable</em></h3>
        </div>
        <div className="flex items-center gap-2 py-4 text-danger text-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error.message}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardClass} p-5 h-full flex flex-col`}>
      <DashboardFrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-dark pb-4">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden="true" />
          <h3 className="type-novel min-w-0 text-xl text-bone">Days since last <em className="type-editorial-alt">recordable</em></h3>
        </div>
      {days !== null ? (
        <div className="flex flex-col flex-1">
          <div className="flex items-baseline gap-2">
            <span className={`type-numeric text-[clamp(2.5rem,8vw,3.75rem)] ${intensity}`}>
              {animatedDays}
            </span>
            <span className="type-instrument text-bone-2">days</span>
          </div>
          <div className="text-xs text-bone-2 mt-2">{label}</div>
          <div className="flex flex-wrap gap-1.5 mt-auto pt-4">
            {MILESTONES.map((m) => (
              <span
                key={m}
                className={`type-instrument border px-2 py-1 transition-colors motion-reduce:transition-none ${
                  days >= m
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-dashed border-line-dark bg-void text-bone-2"
                }`}
              >
                {m}d
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 flex-1">
          <div className="w-12 h-12 border border-line-dark bg-void flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6 text-bone" aria-hidden />
          </div>
          <p className="text-sm text-bone">{label}</p>
        </div>
      )}
    </div>
  );
}
