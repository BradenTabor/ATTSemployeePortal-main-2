/**
 * CertExpirationWarnings — Certifications expiring in 0–30, 31–60, and 61–90 days.
 */

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Award, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useDashboardCardTheme } from "../../contexts/dashboardCardTheme";
import { differenceInDays } from "date-fns";
import { toZonedTime } from "date-fns-tz";

const TZ = "America/Chicago";

interface CertRow {
  id: string;
  user_id: string;
  certification_type_id: string;
  expires_at: string;
  certification_type_name?: string;
  full_name?: string;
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

function WidgetHeading() {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line-dark pb-4">
      <div className="flex min-w-0 items-start gap-3">
        <Award className="mt-1 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
        <h3 className="type-novel text-[clamp(1.25rem,3vw,1.5rem)] text-bone">Certification <span className="type-editorial italic">expiration</span></h3>
      </div>
    </div>
  );
}

const PANEL = "relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8 sm:py-6";

export default function CertExpirationWarnings() {
  useDashboardCardTheme();
  const now = useMemo(() => toZonedTime(new Date(), TZ), []);
  const ninetyDaysFromNow = new Date(now);
  ninetyDaysFromNow.setDate(ninetyDaysFromNow.getDate() + 90);

  const { data: rows, isLoading, error } = useQuery({
    queryKey: ["certification_records_expiring_90d"],
    queryFn: async () => {
      const { data: certs, error: certError } = await supabase
        .from("certification_records")
        .select("id, user_id, certification_type_id, expires_at")
        .in("status", ["active", "written_passed"])
        .gte("expires_at", now.toISOString())
        .lte("expires_at", ninetyDaysFromNow.toISOString())
        .order("expires_at", { ascending: true });
      if (certError) throw new Error(certError.message);
      if (!certs?.length) return [];
      const typeIds = [...new Set(certs.map((c) => c.certification_type_id))];
      const userIds = [...new Set(certs.map((c) => c.user_id))];
      const [typesRes, usersRes] = await Promise.all([
        supabase.from("certification_types").select("id, name").in("id", typeIds),
        supabase.from("app_users").select("user_id, full_name").in("user_id", userIds),
      ]);
      const typeMap = new Map((typesRes.data ?? []).map((t) => [t.id, t.name]));
      const userMap = new Map((usersRes.data ?? []).map((u) => [u.user_id, u.full_name ?? "Unknown"]));
      return certs.map((c) => ({
        ...c,
        certification_type_name: typeMap.get(c.certification_type_id) ?? "Cert",
        full_name: userMap.get(c.user_id) ?? "Unknown",
      })) as CertRow[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const bands = useMemo(() => {
    if (!rows?.length) return { red: [], yellow: [], green: [] };
    const red: CertRow[] = [];
    const yellow: CertRow[] = [];
    const green: CertRow[] = [];
    for (const r of rows) {
      const days = differenceInDays(new Date(r.expires_at), now);
      if (days <= 30) red.push(r);
      else if (days <= 60) yellow.push(r);
      else green.push(r);
    }
    return { red, yellow, green };
  }, [rows, now]);

  if (isLoading) {
    return (
      <div className={PANEL}>
        <FrameTicks />
        <WidgetHeading />
        <div role="status" aria-label="Loading certification expiration" className="flex items-center justify-center bg-bone/10 py-6">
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

  const all = [...bands.red, ...bands.yellow, ...bands.green];
  if (all.length === 0) {
    return (
      <div className={PANEL}>
        <FrameTicks />
        <WidgetHeading />
        <p className="border border-dashed border-line-dark py-4 px-3 text-sm text-bone-2">No certifications expiring in the next 90 days.</p>
      </div>
    );
  }

  const bandClass = (r: CertRow) => {
    const days = differenceInDays(new Date(r.expires_at), now);
    if (days <= 30) return "border-l-danger";
    if (days <= 60) return "border-l-ember";
    return "border-l-ink-3";
  };

  return (
    <div className={PANEL}>
      <FrameTicks />
      <WidgetHeading />
      <ul className="max-h-56 space-y-2 overflow-y-auto overscroll-contain">
        {all.map((r) => {
          const days = differenceInDays(new Date(r.expires_at), now);
          return (
            <li
              key={r.id}
              className={`flex min-w-0 items-start gap-3 border border-line-light bg-paper p-3 text-ink ${bandClass(r)}`}
            >
              <Award className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="break-words text-sm text-ink">
                  {r.full_name} — {r.certification_type_name}
                </div>
                <div className="mt-1 font-mono text-[11px] leading-relaxed text-ink-2">
                  Expires {new Date(r.expires_at).toLocaleDateString()} ({days} days)
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
