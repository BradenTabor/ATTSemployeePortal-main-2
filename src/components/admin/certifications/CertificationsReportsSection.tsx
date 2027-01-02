/**
 * Certifications Reports — admin-only section with pass rate, time-to-grade, and compliance coverage.
 * All data from client Supabase queries; CSV export via Blob download.
 */

import { useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Download } from "lucide-react";
import { supabase } from "../../../lib/supabaseClient";
import { queryKeys } from "../../../lib/queryKeys";
import { subDays, startOfWeek, format, parseISO } from "date-fns";
import { toZonedTime, formatInTimeZone } from "date-fns-tz";
import {
  useExternalCertificationTypes,
  useWorkerExternalCertifications,
} from "../../../hooks/queries/useExternalCertifications";

const TZ = "America/Chicago";
const NINETY_DAYS_AGO = () => subDays(toZonedTime(new Date(), TZ), 90).toISOString();

// -----------------------------------------------------------------------------
// Pass rate by cert type (last 90 days)
// -----------------------------------------------------------------------------

export interface PassRateRow {
  certification_type_id: string;
  cert_name: string;
  total_attempts: number;
  pass_count: number;
  fail_count: number;
  pass_pct: number;
}

function usePassRateData() {
  const since = useMemo(() => NINETY_DAYS_AGO(), []);
  return useQuery({
    queryKey: queryKeys.certifications.reportsPassRate(since),
    queryFn: async (): Promise<PassRateRow[]> => {
      const [
        { data: attempts, error: attemptsError },
        { data: certTypes, error: typesError },
      ] = await Promise.all([
        supabase
          .from("certification_attempts")
          .select("certification_type_id, passed")
          .gte("submitted_at", since)
          .eq("status", "graded"),
        supabase
          .from("certification_types")
          .select("id, name")
          .eq("is_active", true),
      ]);
      if (attemptsError) throw attemptsError;
      if (typesError) throw typesError;
      const byCert = new Map<
        string,
        { pass: number; fail: number }
      >();
      for (const row of attempts ?? []) {
        const cur = byCert.get(row.certification_type_id) ?? {
          pass: 0,
          fail: 0,
        };
        if (row.passed === true) cur.pass += 1;
        else cur.fail += 1;
        byCert.set(row.certification_type_id, cur);
      }
      const types = certTypes ?? [];
      return Array.from(byCert.entries()).map(([id, counts]) => {
        const total = counts.pass + counts.fail;
        const name =
          types.find((t) => t.id === id)?.name ?? id;
        return {
          certification_type_id: id,
          cert_name: name,
          total_attempts: total,
          pass_count: counts.pass,
          fail_count: counts.fail,
          pass_pct: total ? Math.round((counts.pass / total) * 100) : 0,
        };
      });
    },
  });
}

function downloadPassRateCsv(rows: PassRateRow[]) {
  const headers = [
    "Certification",
    "Total attempts",
    "Pass count",
    "Fail count",
    "Pass %",
  ];
  const lines = [
    "\ufeff" + headers.join(","),
    ...rows.map((r) =>
      [
        `"${r.cert_name.replace(/"/g, '""')}"`,
        r.total_attempts,
        r.pass_count,
        r.fail_count,
        r.pass_pct,
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cert-pass-rate-90d-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// -----------------------------------------------------------------------------
// Time-to-grade (median hours + by week)
// -----------------------------------------------------------------------------

export interface TimeToGradeWeekRow {
  weekLabel: string;
  weekStart: string;
  medianHours: number;
  count: number;
}

function useTimeToGradeData() {
  return useQuery({
    queryKey: queryKeys.certifications.reportsTimeToGrade(),
    queryFn: async (): Promise<{
      medianHours: number;
      byWeek: TimeToGradeWeekRow[];
      raw: { submitted_at: string; graded_at: string }[];
    }> => {
      const { data, error } = await supabase
        .from("certification_attempts")
        .select("submitted_at, graded_at")
        .not("submitted_at", "is", null)
        .not("graded_at", "is", null)
        .eq("status", "graded");
      if (error) throw error;
      const raw = (data ?? []) as { submitted_at: string; graded_at: string }[];
      const hours = raw.map((r) => {
        const sub = new Date(r.submitted_at).getTime();
        const grad = new Date(r.graded_at).getTime();
        return (grad - sub) / (1000 * 60 * 60);
      });
      hours.sort((a, b) => a - b);
      const medianHours =
        hours.length === 0
          ? 0
          : hours.length % 2 === 1
            ? hours[Math.floor(hours.length / 2)]!
            : (hours[hours.length / 2 - 1]! + hours[hours.length / 2]!) / 2;

      const weekMap = new Map<
        string,
        number[]
      >();
      for (let i = 0; i < raw.length; i++) {
        const d = toZonedTime(parseISO(raw[i].submitted_at), TZ);
        const weekStart = startOfWeek(d, { weekStartsOn: 0 });
        const key = format(weekStart, "yyyy-MM-dd");
        const h = hours[i]!;
        if (!weekMap.has(key)) weekMap.set(key, []);
        weekMap.get(key)!.push(h);
      }
      const byWeek: TimeToGradeWeekRow[] = Array.from(weekMap.entries())
        .map(([weekStart, arr]) => {
          arr.sort((a, b) => a - b);
          const mid = arr.length >> 1;
          const medianHours =
            arr.length === 0
              ? 0
              : arr.length % 2 === 1
                ? arr[mid]!
                : (arr[mid - 1]! + arr[mid]!) / 2;
          return {
            weekLabel: format(parseISO(weekStart), "MMM d"),
            weekStart,
            medianHours: Math.round(medianHours * 10) / 10,
            count: arr.length,
          };
        })
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart));

      return { medianHours, byWeek, raw };
    },
  });
}

function downloadTimeToGradeCsv(
  medianHours: number,
  byWeek: TimeToGradeWeekRow[]
) {
  const lines = [
    "\ufeffSummary",
    `Median hours to grade,${medianHours}`,
    "",
    "Week start,Week label,Median hours,Count",
    ...byWeek.map((r) =>
      [r.weekStart, `"${r.weekLabel}"`, r.medianHours, r.count].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cert-time-to-grade-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// -----------------------------------------------------------------------------
// Compliance coverage (current passing vs total active workers)
// -----------------------------------------------------------------------------

export interface ComplianceRow {
  certification_type_id: string;
  cert_name: string;
  covered: number;
  total: number;
  pct: number;
}

function useComplianceData() {
  return useQuery({
    queryKey: queryKeys.certifications.reportsCompliance(),
    queryFn: async (): Promise<ComplianceRow[]> => {
      const now = new Date().toISOString();
      const [
        { count: totalCount, error: countError },
        { data: records, error: recError },
        { data: certTypes, error: typesError },
      ] = await Promise.all([
        supabase
          .from("app_users")
          .select("id", { count: "exact", head: true }),
        supabase
          .from("certification_records")
          .select("certification_type_id")
          .eq("status", "active")
          .gt("expires_at", now),
        supabase
          .from("certification_types")
          .select("id, name")
          .eq("is_active", true),
      ]);
      if (countError) throw countError;
      if (recError) throw recError;
      if (typesError) throw typesError;
      const total = totalCount ?? 0;

      const byCert = new Map<string, number>();
      for (const r of records ?? []) {
        byCert.set(
          r.certification_type_id,
          (byCert.get(r.certification_type_id) ?? 0) + 1
        );
      }

      const types = certTypes ?? [];
      return types.map((t) => {
        const covered = byCert.get(t.id) ?? 0;
        return {
          certification_type_id: t.id,
          cert_name: t.name,
          covered,
          total,
          pct: total ? Math.round((covered / total) * 100) : 0,
        };
      });
    },
  });
}

function downloadComplianceCsv(rows: ComplianceRow[]) {
  const headers = ["Certification", "Covered", "Total workers", "Coverage %"];
  const lines = [
    "\ufeff" + headers.join(","),
    ...rows.map((r) =>
      [
        `"${r.cert_name.replace(/"/g, '""')}"`,
        r.covered,
        r.total,
        r.pct,
      ].join(",")
    ),
  ];
  const blob = new Blob([lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cert-compliance-coverage-${format(new Date(), "yyyy-MM-dd")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// -----------------------------------------------------------------------------
// UI
// -----------------------------------------------------------------------------

const panelClass = "relative min-w-0 border border-line-dark bg-surface-1 p-4 text-bone sm:p-6";
const documentClass = "min-w-0 border border-line-light bg-paper p-4 text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";
const exportClass = "inline-flex min-h-11 w-full items-center justify-center gap-2 border border-line-dark bg-transparent px-3 py-2 text-sm font-medium text-bone hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed motion-safe:transition-colors sm:w-auto";
const labelClass = "font-mono text-[11px] uppercase tracking-[0.12em]";
const cellClass = "flex min-w-0 items-center justify-between gap-3 border-b border-line-light py-2 sm:table-cell sm:border-0 sm:px-3 sm:py-3 sm:text-right";

function CornerTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function ReportLoading() {
  return (
    <div role="status" className={`${documentClass} space-y-3`}>
      <p className={labelClass}>Loading…</p>
      <div aria-hidden="true" className="h-3 w-2/3 bg-ink/15" />
      <div aria-hidden="true" className="h-3 w-1/2 bg-ink/10" />
    </div>
  );
}

export default function CertificationsReportsSection() {
  const passRate = usePassRateData();
  const timeToGrade = useTimeToGradeData();
  const compliance = useComplianceData();

  const onExportPassRate = useCallback(() => {
    if (passRate.data?.length) downloadPassRateCsv(passRate.data);
  }, [passRate.data]);

  const onExportTimeToGrade = useCallback(() => {
    if (timeToGrade.data)
      downloadTimeToGradeCsv(
        timeToGrade.data.medianHours,
        timeToGrade.data.byWeek
      );
  }, [timeToGrade.data]);

  const onExportCompliance = useCallback(() => {
    if (compliance.data?.length) downloadComplianceCsv(compliance.data);
  }, [compliance.data]);

  return (
    <div className="min-w-0 space-y-6">
      {/* 1. Pass rate by cert type */}
      <section className={panelClass}>
        <CornerTicks />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold leading-tight tracking-tight text-bone">
            Pass rate by certification (last 90 days)
          </h3>
          <button
            type="button"
            onClick={onExportPassRate}
            disabled={!passRate.data?.length}
            data-testid="reports-export-pass-rate"
            className={exportClass}
          >
            <Download className="h-4 w-4" aria-hidden />
            Export CSV
          </button>
        </div>
        {passRate.isLoading && (
          <ReportLoading />
        )}
        {passRate.error && (
          <p className="border border-danger/50 bg-void p-4 text-sm text-danger" role="alert">
            {passRate.error.message}
          </p>
        )}
        {passRate.data && (
          <div className="min-w-0">
            <table className="block w-full text-sm sm:table">
              <thead className="sr-only sm:not-sr-only sm:table-header-group">
                <tr className="border-b border-line-light bg-paper text-left font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                  <th scope="col" className="px-3 py-3 font-medium">Certification</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">
                    Total attempts
                  </th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Pass</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Fail</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Pass %</th>
                </tr>
              </thead>
              <tbody className="block space-y-3 text-ink sm:table-row-group sm:space-y-0">
                {passRate.data.map((row) => (
                  <tr
                    key={row.certification_type_id}
                    className="block border border-line-light bg-paper p-4 [overflow-wrap:anywhere] sm:table-row sm:border-x-0 sm:border-t-0 sm:p-0"
                  >
                    <td className="block border-b border-line-light pb-3 font-semibold sm:table-cell sm:px-3 sm:py-3">{row.cert_name}</td>
                    <td className={cellClass}>
                      <span aria-hidden="true" className={`${labelClass} text-ink-2 sm:hidden`}>Total attempts</span>
                      <span className="font-mono tabular-nums">{row.total_attempts}</span>
                    </td>
                    <td className={cellClass}>
                      <span aria-hidden="true" className={`${labelClass} text-ink-2 sm:hidden`}>Pass</span>
                      <span className="font-mono tabular-nums">{row.pass_count}</span>
                    </td>
                    <td className={cellClass}>
                      <span aria-hidden="true" className={`${labelClass} text-ink-2 sm:hidden`}>Fail</span>
                      <span className="font-mono tabular-nums">{row.fail_count}</span>
                    </td>
                    <td className={`${cellClass} border-b-0`}>
                      <span aria-hidden="true" className={`${labelClass} text-ink-2 sm:hidden`}>Pass %</span>
                      <span className="font-mono font-medium tabular-nums">{row.pass_pct}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {passRate.data.length === 0 && (
              <p className={`${documentClass} mt-3 py-4 text-sm`}>
                No graded attempts in the last 90 days.
              </p>
            )}
          </div>
        )}
      </section>

      {/* 2. Time-to-grade */}
      <section className={panelClass}>
        <CornerTicks />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold leading-tight tracking-tight text-bone">
            Time to grade
          </h3>
          <button
            type="button"
            onClick={onExportTimeToGrade}
            disabled={!timeToGrade.data}
            data-testid="reports-export-time-to-grade"
            className={exportClass}
          >
            <Download className="h-4 w-4" aria-hidden />
            Export CSV
          </button>
        </div>
        {timeToGrade.isLoading && (
          <ReportLoading />
        )}
        {timeToGrade.error && (
          <p className="border border-danger/50 bg-void p-4 text-sm text-danger" role="alert">
            {timeToGrade.error.message}
          </p>
        )}
        {timeToGrade.data && (
          <>
            <p className="mb-4 break-words text-[clamp(1.5rem,4vw,2.25rem)] font-semibold tracking-tight text-bone tabular-nums">
              Median: {timeToGrade.data.medianHours.toFixed(1)} hours
            </p>
            <div className={`${documentClass} h-64 w-full p-2 sm:p-4`}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={timeToGrade.data.byWeek}
                  margin={{ top: 8, right: 8, left: 0, bottom: 24 }}
                >
                  <XAxis
                    dataKey="weekLabel"
                    tick={{ fill: "#6A6966", fontSize: 11, fontFamily: "var(--font-mono)" }}
                    tickLine={{ stroke: "rgba(39,38,37,0.16)" }}
                  />
                  <YAxis
                    tick={{ fill: "#6A6966", fontSize: 11, fontFamily: "var(--font-mono)" }}
                    tickLine={{ stroke: "rgba(39,38,37,0.16)" }}
                    axisLine={{ stroke: "rgba(39,38,37,0.16)" }}
                    unit=" h"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B100D",
                      border: "1px solid rgba(224,222,215,0.55)",
                      borderRadius: 0,
                      color: "#E4EAE1",
                    }}
                    labelStyle={{ color: "#E4EAE1" }}
                    itemStyle={{ color: "#E4EAE1" }}
                    cursor={{ fill: "rgba(39,38,37,0.06)" }}
                    formatter={(value) => [value != null ? `${value} h` : "0 h", "Median hours"]}
                  />
                  <Bar dataKey="medianHours" radius={0} fill="#00A1FF" isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {timeToGrade.data.byWeek.length === 0 && (
              <p className={`${documentClass} text-sm`}>
                No graded attempts with submission and grade times.
              </p>
            )}
          </>
        )}
      </section>

      {/* 3. Compliance coverage (ATTS certifications) */}
      <section className={panelClass}>
        <CornerTicks />
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold leading-tight tracking-tight text-bone">
            Compliance coverage
          </h3>
          <button
            type="button"
            onClick={onExportCompliance}
            disabled={!compliance.data?.length}
            data-testid="reports-export-compliance"
            className={exportClass}
          >
            <Download className="h-4 w-4" aria-hidden />
            Export CSV
          </button>
        </div>
        <p className="mb-4 max-w-[68ch] text-sm text-bone-2">
          Active workers with a current (non-expired) passing record vs total
          active workers.
        </p>
        {compliance.isLoading && (
          <ReportLoading />
        )}
        {compliance.error && (
          <p className="border border-danger/50 bg-void p-4 text-sm text-danger" role="alert">
            {compliance.error.message}
          </p>
        )}
        {compliance.data && (
          <div className="space-y-4">
            {compliance.data.map((row) => (
              <div key={row.certification_type_id} className={documentClass}>
                <div className="mb-3 flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="min-w-0 break-words font-medium text-ink">{row.cert_name}</span>
                  <span className="font-mono text-[11px] text-ink-2 tabular-nums">
                    {row.covered} / {row.total} ({row.pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden border border-line-light bg-ink/10">
                  <div
                    className="h-full bg-ink"
                    style={{ width: `${Math.min(row.pct, 100)}%` }}
                    role="progressbar"
                    aria-valuenow={row.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${row.cert_name}: ${row.pct}% coverage`}
                  />
                </div>
              </div>
            ))}
            {compliance.data.length === 0 && (
              <p className={`${documentClass} text-sm`}>
                No certification types or workers.
              </p>
            )}
          </div>
        )}
      </section>
      {/* 4. External certification coverage */}
      <ExternalCertCoverageSection />
    </div>
  );
}

function ExternalCertCoverageSection() {
  const { data: extTypes, isLoading: typesLoading, error: typesError } = useExternalCertificationTypes();
  const { data: allExtCerts, isLoading: certsLoading, error: certsError } = useWorkerExternalCertifications();

  const loading = typesLoading || certsLoading;
  const error = typesError || certsError;
  const today = formatInTimeZone(new Date(), TZ, 'yyyy-MM-dd');
  const in7 = (() => { const d = new Date(); d.setDate(d.getDate() + 7); return formatInTimeZone(d, TZ, 'yyyy-MM-dd'); })();

  const stats = useMemo(() => {
    if (!extTypes?.length || !allExtCerts) return [];
    return extTypes
      .filter((t) => t.is_active)
      .map((t) => {
        const certs = allExtCerts.filter(
          (c) => c.external_certification_type_id === t.id
        );
        const active = certs.filter((c) => c.effective_status === 'active').length;
        const expiring = certs.filter(
          (c) =>
            c.effective_status === 'active' &&
            c.expiration_date &&
            c.expiration_date >= today &&
            c.expiration_date <= in7
        ).length;
        return { id: t.id, name: t.name, active, expiring, isRequired: t.is_required };
      });
  }, [extTypes, allExtCerts, today, in7]);

  return (
    <section className={panelClass}>
      <CornerTicks />
      <h3 className="mb-3 text-lg font-semibold leading-tight tracking-tight text-bone">
        External certification coverage
      </h3>
      <p className="mb-4 max-w-[68ch] text-sm text-bone-2">
        Workers with active external certifications per type. Expiring counts reflect certs within 7 days.
      </p>
      {loading && (
        <ReportLoading />
      )}
      {error && (
        <p role="alert" className="border border-danger/50 bg-void p-4 text-sm text-danger">
          {error.message}
        </p>
      )}
      {!loading && !error && stats.length === 0 && (
        <p className={`${documentClass} text-sm`}>
          No external certification types defined yet.
        </p>
      )}
      {!loading && stats.length > 0 && (
        <div className="space-y-3">
          {stats.map((s) => (
            <div key={s.id} className={`${documentClass} flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between`}>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="min-w-0 break-words font-medium text-ink">{s.name}</span>
                {s.isRequired && (
                  <span className="shrink-0 border border-line-light px-2 py-1 font-mono text-[11px] uppercase text-ink-2">
                    Required
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums sm:text-right">
                <span className="inline-flex items-center gap-2 border border-line-light px-2 py-1 text-ink"><span aria-hidden="true" className="h-1.5 w-1.5 bg-verdant-500" />{s.active} active</span>
                {s.expiring > 0 && (
                  <span className="border border-line-light px-2 py-1 text-ink">{s.expiring} expiring</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
