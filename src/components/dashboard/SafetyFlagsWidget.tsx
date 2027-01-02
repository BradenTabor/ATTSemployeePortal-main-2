/**
 * SafetyFlagsWidget — Open flags count for SO dashboard; optionally list.
 */

import { useQuery } from "@tanstack/react-query";
import { Flag, AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import WidgetHeader, { WidgetFrameTicks } from "./WidgetHeader";

const FLAG_ICON_CLASS = "text-bone-2";
const FLAG_CHIP_CLASS = "bg-surface-2 border-line-dark";
const PANEL = "relative min-w-0 !rounded-none !border-line-dark !bg-surface-1 !bg-none !shadow-none !backdrop-blur-none p-5";

export default function SafetyFlagsWidget() {
  const { cardClass } = useDashboardCardTheme();
  const { data: openFlags, isLoading, error } = useQuery({
    queryKey: ["safety_flags_open"],
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from("safety_flags")
        .select("id, form_type, form_id, reason, created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(20);
      if (e) throw new Error(e.message);
      return data ?? [];
    },
    staleTime: 1000 * 60,
  });

  if (isLoading) {
    return (
      <div className={`${cardClass} ${PANEL}`} role="status" aria-label="Loading safety flags">
        <WidgetFrameTicks />
        <WidgetHeader title="Flagged for review" icon={Flag} iconClassName={FLAG_ICON_CLASS} chipClassName={FLAG_CHIP_CLASS} />
        <div className="space-y-2 py-2 motion-safe:animate-pulse" aria-hidden="true">
          <div className="h-8 w-16 bg-bone/20" />
          <div className="h-6 bg-bone/15" />
          <div className="h-6 bg-bone/15" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${cardClass} ${PANEL}`}>
        <WidgetFrameTicks />
        <WidgetHeader title="Flagged for review" icon={Flag} iconClassName={FLAG_ICON_CLASS} chipClassName={FLAG_CHIP_CLASS} />
        <div role="alert" className="flex items-start gap-2 border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{error.message}</span>
        </div>
      </div>
    );
  }

  const count = openFlags?.length ?? 0;

  return (
    <div className={`${cardClass} ${PANEL}`}>
      <WidgetFrameTicks />
      <WidgetHeader title="Flagged for review" icon={Flag} iconClassName={FLAG_ICON_CLASS} chipClassName={FLAG_CHIP_CLASS} />
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-[clamp(2rem,5vw,2.75rem)] leading-none tabular-nums text-bone">{count}</span>
        <span className="type-instrument text-bone-2">open flag{count !== 1 ? "s" : ""}</span>
      </div>
      {count === 0 && <p className="mt-4 border border-dashed border-line-dark bg-void p-4 text-sm text-bone-2">No open flags to review.</p>}
      {count > 0 && (
        <ul className="mt-4 max-h-48 overflow-y-auto border border-line-light bg-paper">
          {openFlags!.slice(0, 5).map((f) => (
            <li key={f.id} className="border-b border-line-light px-3 py-3 text-sm leading-relaxed text-ink last:border-0 [overflow-wrap:anywhere]">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">{f.form_type}</span>
              {" — "}
              {f.reason?.slice(0, 50) || "No reason"}
              {f.reason && f.reason.length > 50 ? "…" : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
