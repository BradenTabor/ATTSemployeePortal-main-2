/**
 * OverdueFormAlerts — Non-compliant users from latest compliance run (today).
 */

import { useQuery } from "@tanstack/react-query";
import { toZonedTime } from "date-fns-tz";
import { ClipboardList, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import WidgetHeader from "./WidgetHeader";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const TZ = "America/Chicago";

function getTodayStr(): string {
  return toZonedTime(new Date(), TZ).toISOString().slice(0, 10);
}

const NOTIFICATION_TYPE_LABEL: Record<string, string> = {
  missing_dvir: "DVIR",
  missing_equipment: "Equipment",
  missing_both: "DVIR & Equipment",
};

export default function OverdueFormAlerts() {
  const { cardClass } = useDashboardCardTheme();
  const today = getTodayStr();
  const runQuery = useQuery({
    queryKey: ["compliance_runs_latest", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("compliance_runs")
        .select("id, date_for, status")
        .eq("date_for", today)
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    staleTime: 1000 * 60,
  });

  const notificationsQuery = useQuery({
    queryKey: ["compliance_notifications", today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("compliance_notifications")
        .select("user_id, notification_type")
        .eq("date_for", today);
      if (error) throw new Error(error.message);
      return data as { user_id: string; notification_type: string }[];
    },
    enabled: !!runQuery.data?.id,
    staleTime: 1000 * 60,
  });

  const withNamesQuery = useQuery({
    queryKey: ["compliance_notifications_with_names", today, notificationsQuery.data],
    queryFn: async () => {
      const list = notificationsQuery.data ?? [];
      if (list.length === 0) return [];
      const userIds = [...new Set(list.map((r) => r.user_id))];
      const { data: users, error } = await supabase
        .from("app_users")
        .select("user_id, full_name")
        .in("user_id", userIds);
      if (error) throw new Error(error.message);
      const nameMap = new Map((users ?? []).map((u) => [u.user_id, u.full_name ?? "Unknown"]));
      return list.map((r) => ({
        user_id: r.user_id,
        full_name: nameMap.get(r.user_id) ?? "Unknown",
        missing_form: NOTIFICATION_TYPE_LABEL[r.notification_type] ?? r.notification_type,
      }));
    },
    enabled: (notificationsQuery.data?.length ?? 0) > 0,
    staleTime: 1000 * 60,
  });

  const run = runQuery.data;
  const items = withNamesQuery.data ?? [];
  const hasRun = run != null;

  if (runQuery.isLoading || (hasRun && items.length === 0 && !withNamesQuery.isFetched)) {
    return (
      <div className={`${cardClass} !relative !min-w-0 !rounded-none !border !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none [&_h3]:type-novel [&_h3]:!text-bone [&_h3]:!text-lg p-5 sm:p-6`}>
        <FrameTicks />
      <WidgetHeader title="Overdue form alerts" icon={ClipboardList} />
        <div role="status" aria-label="Loading" className="flex items-center justify-center border border-line-dark bg-bone/10 py-6">
          <Loader2 className="w-6 h-6 motion-safe:animate-spin text-danger" aria-hidden />
        </div>
      </div>
    );
  }

  if (runQuery.error) {
    return (
      <div className={`${cardClass} !relative !min-w-0 !rounded-none !border !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none [&_h3]:type-novel [&_h3]:!text-bone [&_h3]:!text-lg p-5 sm:p-6`}>
        <FrameTicks />
      <WidgetHeader title="Overdue form alerts" icon={ClipboardList} />
        <div role="alert" className="flex items-center gap-2 py-4 text-danger text-sm break-words">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{runQuery.error.message}</span>
        </div>
      </div>
    );
  }

  if (!hasRun) {
    return (
      <div className={`${cardClass} !relative !min-w-0 !rounded-none !border !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none [&_h3]:type-novel [&_h3]:!text-bone [&_h3]:!text-lg p-5 sm:p-6`}>
        <FrameTicks />
      <WidgetHeader title="Overdue form alerts" icon={ClipboardList} />
        <p className="text-sm text-bone-2 py-4">Compliance check hasn&apos;t run yet today.</p>
      </div>
    );
  }

  return (
    <div className={`${cardClass} !relative !min-w-0 !rounded-none !border !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none [&_h3]:type-novel [&_h3]:!text-bone [&_h3]:!text-lg p-5 sm:p-6`}>
      <FrameTicks />
      <WidgetHeader title="Overdue form alerts" icon={ClipboardList} />
      {items.length === 0 ? (
        <p className="border border-line-dark bg-surface-2 p-3 text-sm text-bone">All required forms submitted today.</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto border border-line-light bg-paper text-ink">
          {items.map((r, i) => (
            <li
              key={`${r.user_id}-${r.missing_form}-${i}`}
              className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-line-light px-3 py-3 text-sm last:border-0"
            >
              <ClipboardList className="w-4 h-4 text-ink-2 flex-shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-ink">{r.full_name}</span>
              <span className="w-full border border-line-light px-2 py-1 font-mono text-[11px] text-ink-2 sm:w-auto">— Missing: {r.missing_form}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
