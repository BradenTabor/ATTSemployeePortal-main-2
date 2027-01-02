/**
 * OSHA Inspection Readiness — Checklist from live data; Generate Report PDF.
 */

import { useQuery } from "@tanstack/react-query";
import { useState, useCallback, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, X, AlertTriangle, Loader2, FileDown, ClipboardCheck } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import type { jsPDF as JsPDFType } from "jspdf";
import { toZonedTime } from "date-fns-tz";

const TZ = "America/Chicago";

type Status = "compliant" | "warning" | "non-compliant";

interface ChecklistItem {
  id: string;
  label: string;
  status: Status;
  detail: string;
}

function getTodayStr(): string {
  return toZonedTime(new Date(), TZ).toISOString().slice(0, 10);
}

const itemVariants = {
  hidden: { opacity: 1, y: 8 },
  visible: { opacity: 1, y: 0 },
};

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function InspectionReadiness() {
  const [generating, setGenerating] = useState(false);
  const today = getTodayStr();
  const currentYear = new Date().getFullYear();
  const shouldReduceMotion = useReducedMotion();

  const recordablesQuery = useQuery({
    queryKey: ["safety_incidents_recordable_unlogged"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("safety_incidents")
        .select("id, incident_date, case_number")
        .in("severity", ["recordable", "lost_time", "fatality"])
        .is("case_number", null);
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    staleTime: 1000 * 60,
  });

  const expiredCertsQuery = useQuery({
    queryKey: ["certification_records_expired"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("certification_records")
        .select("id", { count: "exact", head: true })
        .eq("status", "active")
        .lt("expires_at", new Date().toISOString());
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    staleTime: 1000 * 60,
  });

  const retentionQuery = useQuery({
    queryKey: ["data_retention_policies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("data_retention_policies")
        .select("table_name, retention_days, enabled")
        .eq("table_name", "dvir_reports");
      if (error) throw new Error(error.message);
      return (data ?? []) as { table_name: string; retention_days: number; enabled: boolean }[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const equipmentQuery = useQuery({
    queryKey: ["daily_equipment_inspections_latest"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_equipment_inspections")
        .select("inspection_date")
        .order("inspection_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data as { inspection_date: string } | null;
    },
    staleTime: 1000 * 60,
  });

  const items: ChecklistItem[] = useMemo(() => [
    {
      id: "300",
      label: "OSHA 300 Log current (no unlogged recordables)",
      status:
        recordablesQuery.data && recordablesQuery.data.length > 0 ? "non-compliant" : "compliant",
      detail:
        recordablesQuery.data && recordablesQuery.data.length > 0
          ? `${recordablesQuery.data.length} recordable(s) missing case number`
          : "All recordables have case numbers",
    },
    {
      id: "300a",
      label: "300A posted (current year)",
      status: "warning",
      detail: "Verify 300A is posted Feb 1–Apr 30 (manual check)",
    },
    {
      id: "training",
      label: "Training records current (no expired certs)",
      status: (expiredCertsQuery.data ?? 0) > 0 ? "non-compliant" : "compliant",
      detail:
        (expiredCertsQuery.data ?? 0) > 0
          ? `${expiredCertsQuery.data} active cert(s) past expiration`
          : "No expired active certifications",
    },
    {
      id: "dvir",
      label: "DVIRs retained for 3+ months",
      status:
        retentionQuery.data?.[0] && retentionQuery.data[0].retention_days >= 90
          ? "compliant"
          : "warning",
      detail: retentionQuery.data?.[0]
        ? `dvir_reports: ${retentionQuery.data[0].retention_days} days retention`
        : "No retention policy found for dvir_reports",
    },
    {
      id: "electrical",
      label: "Electrical qualifications documented",
      status: "warning",
      detail: "Verify app_users qualifications per site (manual check)",
    },
    {
      id: "equipment",
      label: "Equipment inspections current",
      status:
        equipmentQuery.data?.inspection_date === today
          ? "compliant"
          : equipmentQuery.data
            ? "warning"
            : "non-compliant",
      detail: equipmentQuery.data
        ? `Latest inspection: ${equipmentQuery.data.inspection_date}`
        : "No equipment inspections on record",
    },
  ], [recordablesQuery.data, expiredCertsQuery.data, retentionQuery.data, equipmentQuery.data, today]);

  const summary = useMemo(() => {
    const compliant = items.filter((i) => i.status === "compliant").length;
    const warning = items.filter((i) => i.status === "warning").length;
    const nonCompliant = items.filter((i) => i.status === "non-compliant").length;
    return { compliant, warning, nonCompliant, total: items.length };
  }, [items]);

  const generatePdf = useCallback(async () => {
    setGenerating(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc: JsPDFType = new jsPDF();
      doc.setFontSize(16);
      doc.text("OSHA Inspection Readiness Report", 14, 20);
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
      doc.text(`Year: ${currentYear}`, 14, 34);
      let y = 44;
      items.forEach((item) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        const icon = item.status === "compliant" ? "[OK]" : item.status === "non-compliant" ? "[X]" : "[!]";
        doc.text(`${icon} ${item.label}`, 14, y);
        doc.text(`    ${item.detail}`, 14, y + 6);
        y += 14;
      });
      doc.save(`inspection-readiness-${today}.pdf`);
    } finally {
      setGenerating(false);
    }
  }, [items, currentYear, today]);

  const isLoading =
    recordablesQuery.isLoading ||
    expiredCertsQuery.isLoading ||
    retentionQuery.isLoading ||
    equipmentQuery.isLoading;

  if (isLoading) {
    return (
      <DashboardLayout title="Inspection Readiness">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-20 sm:px-8" aria-busy="true" aria-live="polite">
          <div className="relative space-y-5 border border-line-dark bg-surface-1 p-5 sm:p-6">
            <FrameTicks />
            <div className="flex items-center gap-3 text-bone-2">
              <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />
              <span className="type-instrument">Loading checklist…</span>
            </div>
            <div aria-hidden="true" className="space-y-px bg-line-dark">
              {[0, 1, 2].map((row) => (
                <div key={row} className="space-y-3 bg-surface-2 p-5">
                  <div className="h-4 w-3/4 bg-bone/20" />
                  <div className="h-3 w-1/2 bg-bone/10" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Inspection Readiness">
      <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-20 text-bone sm:px-8">
        <p className="type-novel mb-3 text-[clamp(1.75rem,4vw,2.5rem)]" aria-hidden>
          Live <span className="type-editorial-alt">checklist</span>
        </p>
        <p className="mb-6 max-w-[60ch] text-sm leading-relaxed text-bone-2">
          OSHA inspection preparedness from live data. Verify 300A posting and electrical qualifications manually.
        </p>

        {/* Neutral status ledger; verdant is reserved for the pass dot. */}
        <div
          className="relative mb-6 grid grid-cols-3 border border-line-dark bg-surface-1"
          role="status"
          aria-live="polite"
          aria-label={`Checklist summary: ${summary.compliant} compliant, ${summary.warning} to verify, ${summary.nonCompliant} need attention`}
        >
          <FrameTicks />
          <span className="flex min-w-0 flex-wrap items-center gap-2 border-r border-line-dark p-3 font-mono text-xl tabular-nums text-bone sm:p-5 sm:text-3xl">
            <span className="h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden />
            {summary.compliant}
            <span className="type-instrument w-full text-bone-2">pass</span>
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-2 border-r border-line-dark p-3 font-mono text-xl tabular-nums text-bone sm:p-5 sm:text-3xl">
            <span className="h-2 w-2 shrink-0 rounded-full bg-ember" aria-hidden />
            {summary.warning}
            <span className="type-instrument w-full text-bone-2">verify</span>
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-2 p-3 font-mono text-xl tabular-nums text-bone sm:p-5 sm:text-3xl">
            <span className="h-2 w-2 shrink-0 rounded-full bg-danger" aria-hidden />
            {summary.nonCompliant}
            <span className="type-instrument w-full text-bone-2">action</span>
          </span>
        </div>

        {/* Checklist */}
        <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1">
          <FrameTicks />
          <div className="flex items-center gap-2 border-b border-line-dark px-4 py-4 sm:px-5">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-bone-2" aria-hidden />
            <span className="type-instrument text-bone-2">Checklist</span>
          </div>
          <ul className="divide-y divide-line-light bg-paper text-ink" aria-label="Inspection readiness checklist">
            {items.map((item, index) => (
              <motion.li
                key={item.id}
                variants={shouldReduceMotion ? {} : itemVariants}
                initial={shouldReduceMotion ? false : "hidden"}
                animate="visible"
                transition={{ duration: shouldReduceMotion ? 0.1 : 0.2, delay: shouldReduceMotion ? 0 : Math.min(index * 0.04, 0.24) }}
                className="flex min-w-0 flex-col gap-3 px-4 py-5 sm:flex-row sm:gap-4 sm:px-5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-line-light" aria-hidden>
                  {item.status === "compliant" ? (
                    <span className="relative">
                      <Check className="h-4 w-4 text-ink" strokeWidth={2} />
                      <span className="absolute -right-2 -top-1 h-1.5 w-1.5 rounded-full bg-verdant-500" />
                    </span>
                  ) : item.status === "non-compliant" ? (
                    <X className="h-4 w-4 text-danger" strokeWidth={2} />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-ink-2" strokeWidth={2} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="break-words text-base font-medium leading-snug text-ink">{item.label}</div>
                  <div className="mt-2 break-words font-mono text-[11px] leading-relaxed text-ink-2">{item.detail}</div>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>

        {/* CTA */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line-dark pt-5">
          <button
            type="button"
            onClick={generatePdf}
            disabled={generating}
            className="cta-ember cta-shape-leaf inline-flex min-h-11 w-full items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold transition-colors duration-150 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none sm:w-auto"
            aria-busy={generating}
            aria-live="polite"
          >
            {generating ? (
              <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              <FileDown className="w-5 h-5" aria-hidden />
            )}
            Generate Report (PDF)
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
