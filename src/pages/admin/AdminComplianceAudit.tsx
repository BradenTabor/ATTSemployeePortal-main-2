/**
 * Admin Compliance Audit — read-only viewer for safety_audit_log, osha_compliance_mapping,
 * Compliance Summary by Day report export, and Weekly Safety Audit Report runs.
 */

import { useState, useCallback, Fragment, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Database,
  BookOpen,
  FileDown,
  FileText,
  Calendar,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Package,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { cn } from "../../lib/utils";
import { useAuth } from "../../contexts/AuthContext";
import AdminSegmentedControl, { type SegmentTab } from "../../components/admin/AdminSegmentedControl";
import {
  DataExporter,
  generateFilename,
  formatDateForExport,
  formatValue,
  type ExportMetadata,
  type ExportColumn,
} from "../../lib/exportUtils";
import { logReportExported } from "../../lib/safetyAuditLog";
import ComplianceDataExportPanel from "../../components/admin/ComplianceDataExportPanel";
import {
  useComplianceSummaryByDay,
  useIncidentLogOsha300301,
  type ComplianceSummaryRow,
  type IncidentLogRow,
} from "../../hooks/queries/useComplianceAuditReports";

const PAGE_SIZE = 50;

const DOCUMENT_PANEL = "relative min-w-0 rounded-none border border-line-dark bg-paper text-ink overflow-hidden";
const PANEL_HEADER = "flex flex-wrap items-center justify-between gap-3 border-b border-line-dark bg-surface-1 p-4 text-bone sm:px-5";
const SECONDARY_BUTTON = "cta-ink rounded-none anim-lift inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:bg-transparent disabled:cursor-not-allowed motion-reduce:transition-none";
const PRIMARY_BUTTON = "cta-ember rounded-none inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:bg-transparent disabled:cursor-not-allowed motion-reduce:transition-none";
const EXPORT_BUTTON = "cta-paper rounded-none anim-lift inline-flex min-h-11 flex-1 items-center justify-center gap-2 border px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:bg-transparent disabled:cursor-not-allowed sm:flex-initial motion-reduce:transition-none";
const DATE_FIELD = "min-h-11 w-full min-w-0 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone [color-scheme:dark] focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current text-bone" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current text-bone" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

/** Static placeholders follow the mobile cards and desktop record columns. */
function AuditLoading({ columns = 6 }: { columns?: number }) {
  return (
    <div role="status" aria-label="Loading compliance records" className="bg-paper text-ink">
      <span className="sr-only">Loading compliance records</span>
      <div aria-hidden="true" className="divide-y divide-line-light md:hidden">
        {[0, 1, 2].map((row) => (
          <div key={row} className="space-y-3 p-4">
            {Array.from({ length: columns }, (_, column) => (
              <div key={column} className="grid grid-cols-[5rem_1fr] gap-4">
                <span className="h-3 bg-ink/10" /><span className="h-3 w-3/4 bg-ink/10" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="hidden divide-y divide-line-light md:block">
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="grid gap-5 p-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }, (_, column) => (
              <span key={column} className={cn("h-4", row === 0 ? "bg-ink/15" : "bg-ink/10")} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

interface SafetyAuditLogRow {
  id: string;
  event_type: string;
  table_name: string;
  record_id: string | null;
  user_id: string | null;
  role: string | null;
  occurred_at: string;
  payload_snapshot: Record<string, unknown> | null;
  created_at: string;
}

/** Audit log row with resolved actor display (name/email) for UI */
interface SafetyAuditLogRowWithActor extends SafetyAuditLogRow {
  actor_name: string | null;
  actor_email: string | null;
}

interface OshaMappingRow {
  id: string;
  osha_regulation: string;
  requirement_description: string;
  data_source: string;
  validation_rule: string | null;
  created_at: string | null;
}

function useSafetyAuditLog(page: number) {
  return useQuery({
    queryKey: ["safety_audit_log", page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, error, count } = await supabase
        .from("safety_audit_log")
        .select("*", { count: "exact" })
        .order("occurred_at", { ascending: false })
        .range(from, to);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as SafetyAuditLogRow[];
      const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))] as string[];
      const userMap: Record<string, { full_name: string | null; email: string | null }> = {};
      if (userIds.length > 0) {
        const { data: users } = await supabase
          .from("app_users")
          .select("user_id, full_name, email")
          .in("user_id", userIds);
        for (const u of users ?? []) {
          userMap[u.user_id] = {
            full_name: u.full_name ?? null,
            email: u.email ?? null,
          };
        }
      }
      const rowsWithActor: SafetyAuditLogRowWithActor[] = rows.map((r) => {
        const info = r.user_id ? userMap[r.user_id] : undefined;
        return {
          ...r,
          actor_name: info?.full_name ?? null,
          actor_email: info?.email ?? null,
        };
      });
      return { rows: rowsWithActor, total: count ?? 0 };
    },
    staleTime: 1000 * 60,
  });
}

function useOshaComplianceMapping() {
  return useQuery({
    queryKey: ["osha_compliance_mapping"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("osha_compliance_mapping")
        .select("*")
        .order("osha_regulation");
      if (error) throw new Error(error.message);
      return data as OshaMappingRow[];
    },
    staleTime: 1000 * 60 * 5,
  });
}

function formatEventType(eventType: string): string {
  return eventType.replace(/_/g, " ");
}

function formatAuditActor(row: SafetyAuditLogRowWithActor): string {
  if (row.actor_name) return row.actor_name;
  if (row.actor_email) return row.actor_email;
  return "—";
}

function getDefaultDateRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 89);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

const COMPLIANCE_SUMMARY_COLUMNS: ExportColumn<ComplianceSummaryRow>[] = [
  { header: "Date", key: "date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "DVIR Count", key: "dvir_count", format: (v) => String(v ?? 0), width: 12 },
  { header: "DVIR Users", key: "dvir_users", format: (v) => String(v ?? 0), width: 12 },
  { header: "Equip Count", key: "equipment_count", format: (v) => String(v ?? 0), width: 12 },
  { header: "Equip Users", key: "equipment_users", format: (v) => String(v ?? 0), width: 12 },
  { header: "JSA Count", key: "jsa_count", format: (v) => String(v ?? 0), width: 12 },
  { header: "JSA Users", key: "jsa_users", format: (v) => String(v ?? 0), width: 12 },
];

interface WeeklySafetyReportRow {
  id: string;
  week_start_date: string;
  week_end_date: string;
  generated_at: string;
  email_sent: boolean;
  email_sent_at: string | null;
  sheets_updated: boolean;
  sheets_updated_at: string | null;
  error: string | null;
  report_data: Record<string, unknown> | null;
}

function useWeeklySafetyReports(enabled: boolean) {
  return useQuery({
    queryKey: ["weekly_safety_reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weekly_safety_reports")
        .select("id, week_start_date, week_end_date, generated_at, email_sent, email_sent_at, sheets_updated, sheets_updated_at, error, report_data")
        .order("week_start_date", { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return (data ?? []) as WeeklySafetyReportRow[];
    },
    enabled,
    staleTime: 1000 * 60,
  });
}

const INCIDENT_LOG_COLUMNS: ExportColumn<IncidentLogRow>[] = [
  { header: "Case #", key: "case_number", format: (v) => formatValue(v), width: 12 },
  { header: "Incident Date", key: "incident_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Incident Time", key: "incident_time", format: (v) => formatValue(v), width: 12 },
  { header: "Employee", key: "employee_name", format: (v) => formatValue(v), width: 18 },
  { header: "Job Title", key: "employee_job_title", format: (v) => formatValue(v), width: 16 },
  { header: "Where", key: "work_site_name", format: (v) => formatValue(v), width: 20 },
  { header: "Description", key: "description", format: (v) => formatValue(v), width: 32 },
  { header: "What Doing Before", key: "what_doing_before", format: (v) => formatValue(v), width: 24 },
  { header: "Object/Substance", key: "object_substance_harmed", format: (v) => formatValue(v), width: 18 },
  { header: "Body Parts", key: "body_parts_affected", format: (v) => formatValue(v), width: 14 },
  { header: "Injury Type", key: "injury_illness_type", format: (v) => formatValue(v), width: 16 },
  { header: "Severity", key: "severity", format: (v) => formatValue(v), width: 10 },
  { header: "Days Away", key: "days_away_from_work", format: (v) => (v != null ? String(v) : "—"), width: 12 },
  { header: "Days Restricted", key: "days_restricted_duty", format: (v) => (v != null ? String(v) : "—"), width: 14 },
  { header: "ER", key: "emergency_room_treatment", format: (v) => formatValue(v), width: 8 },
  { header: "Hospitalized", key: "hospitalized_overnight", format: (v) => formatValue(v), width: 12 },
  { header: "Physician", key: "physician_name", format: (v) => formatValue(v), width: 18 },
  { header: "Treatment Facility", key: "treatment_facility", format: (v) => formatValue(v), width: 20 },
  { header: "Time Began Work", key: "time_began_work", format: (v) => formatValue(v), width: 14 },
  { header: "Hire Date", key: "employee_hire_date", format: (v) => formatDateForExport(v as string), width: 12 },
  { header: "OSHA Reportable", key: "osha_reportable", format: (v) => formatValue(v), width: 12 },
  { header: "OSHA Reported", key: "osha_reported", format: (v) => formatValue(v), width: 12 },
  { header: "OSHA Report Date", key: "osha_report_date", format: (v) => formatValue(v), width: 14 },
  { header: "Job", key: "job_name", format: (v) => formatValue(v), width: 14 },
  { header: "Crew", key: "crew_name", format: (v) => formatValue(v), width: 14 },
  { header: "Supervisor", key: "supervisor_name", format: (v) => formatValue(v), width: 16 },
  { header: "Corrective Actions", key: "corrective_actions_taken", format: (v) => formatValue(v), width: 28 },
  { header: "Corrective At", key: "corrective_actions_at", format: (v) => formatValue(v), width: 16 },
  { header: "Reported At", key: "reported_at", format: (v) => formatDateForExport(v as string, true), width: 20 },
];

export type ComplianceAuditTabId = "audit" | "mapping" | "reports" | "weekly" | "export";

export interface ComplianceAuditContentProps {
  tab: ComplianceAuditTabId;
  setTab: (tab: ComplianceAuditTabId) => void;
  /** The hub owns the editorial page heading when embedded. */
  embedded?: boolean;
  /** When provided, used instead of AdminSegmentedControl. */
  renderTabs?: (tab: ComplianceAuditTabId, setTab: (t: ComplianceAuditTabId) => void) => React.ReactNode;
}

export function ComplianceAuditContent({ tab, setTab, renderTabs, embedded = false }: ComplianceAuditContentProps) {
  const { user, role } = useAuth();
  const defaultRange = getDefaultDateRange();
  const [auditPage, setAuditPage] = useState(1);
  const [reportDateFrom, setReportDateFrom] = useState(defaultRange.from);
  const [reportDateTo, setReportDateTo] = useState(defaultRange.to);
  const [incidentDateFrom, setIncidentDateFrom] = useState(defaultRange.from);
  const [incidentDateTo, setIncidentDateTo] = useState(defaultRange.to);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingIncident, setIsExportingIncident] = useState(false);
  const [expandedWeeklyId, setExpandedWeeklyId] = useState<string | null>(null);

  const auditQuery = useSafetyAuditLog(auditPage);
  const weeklyReportsQuery = useWeeklySafetyReports(tab === "weekly");
  const mappingQuery = useOshaComplianceMapping();

  const reportsEnabled = tab === "reports";
  const summaryQuery = useComplianceSummaryByDay(
    reportDateFrom,
    reportDateTo,
    reportsEnabled
  );
  const incidentLogQuery = useIncidentLogOsha300301(
    incidentDateFrom,
    incidentDateTo,
    reportsEnabled
  );

  const handleExportComplianceSummary = useCallback(
    async (format: "csv" | "pdf") => {
      if (!summaryQuery.data || summaryQuery.data.length === 0) return;
      setIsExporting(true);
      try {
        const exporter = new DataExporter<ComplianceSummaryRow>();
        const metadata: ExportMetadata = {
          reportType: "Compliance Summary by Day",
          generatedAt: new Date(),
          exportedBy: user?.email ?? "Admin",
          filters: {
            "Date From": reportDateFrom,
            "Date To": reportDateTo,
          },
          totalRecords: summaryQuery.data.length,
        };
        const dateContext = `${reportDateFrom}_to_${reportDateTo}`;
        const filename = generateFilename("Compliance_Summary_By_Day", dateContext);
        if (format === "csv") {
          exporter.exportCSV({
            data: summaryQuery.data,
            columns: COMPLIANCE_SUMMARY_COLUMNS,
            filename,
            metadata,
          });
        } else {
          await exporter.exportPDF({
            data: summaryQuery.data,
            columns: COMPLIANCE_SUMMARY_COLUMNS,
            filename: filename.replace(".csv", ".pdf"),
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: `${reportDateFrom} to ${reportDateTo}`,
            orientation: "landscape",
          });
        }
        await logReportExported(
          {
            reportType: "Compliance Summary by Day",
            dateFrom: reportDateFrom,
            dateTo: reportDateTo,
            format,
            totalRecords: summaryQuery.data.length,
          },
          { userId: user?.id, role: role ?? undefined }
        );
      } finally {
        setIsExporting(false);
      }
    },
    [summaryQuery.data, reportDateFrom, reportDateTo, user?.id, user?.email, role]
  );

  const handleExportIncidentLog = useCallback(
    async (format: "csv" | "pdf") => {
      if (!incidentLogQuery.data || incidentLogQuery.data.length === 0) return;
      setIsExportingIncident(true);
      try {
        const exporter = new DataExporter<IncidentLogRow>();
        const metadata: ExportMetadata = {
          reportType: "Incident Log (OSHA 300/301)",
          generatedAt: new Date(),
          exportedBy: user?.email ?? "Admin",
          filters: {
            "Date From": incidentDateFrom,
            "Date To": incidentDateTo,
          },
          totalRecords: incidentLogQuery.data.length,
        };
        const dateContext = `${incidentDateFrom}_to_${incidentDateTo}`;
        const filename = generateFilename("Incident_Log_OSHA_300_301", dateContext);
        if (format === "csv") {
          exporter.exportCSV({
            data: incidentLogQuery.data,
            columns: INCIDENT_LOG_COLUMNS,
            filename,
            metadata,
          });
        } else {
          await exporter.exportPDF({
            data: incidentLogQuery.data,
            columns: INCIDENT_LOG_COLUMNS,
            filename: filename.replace(".csv", ".pdf"),
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: `Incident Log ${incidentDateFrom} to ${incidentDateTo}`,
            orientation: "landscape",
          });
        }
        await logReportExported(
          {
            reportType: "Incident Log (OSHA 300/301)",
            dateFrom: incidentDateFrom,
            dateTo: incidentDateTo,
            format,
            totalRecords: incidentLogQuery.data.length,
          },
          { userId: user?.id, role: role ?? undefined }
        );
      } finally {
        setIsExportingIncident(false);
      }
    },
    [
      incidentLogQuery.data,
      incidentDateFrom,
      incidentDateTo,
      user?.id,
      user?.email,
      role,
    ]
  );

  const totalPages = auditQuery.data
    ? Math.max(1, Math.ceil(auditQuery.data.total / PAGE_SIZE))
    : 1;

  const tabs: SegmentTab[] = useMemo(
    () => [
      { id: "audit", label: "Audit Log", shortLabel: "Audit", icon: <Database className="w-4 h-4" /> },
      { id: "mapping", label: "OSHA Mapping", shortLabel: "OSHA", icon: <BookOpen className="w-4 h-4" /> },
      { id: "reports", label: "Reports", shortLabel: "Reports", icon: <FileText className="w-4 h-4" /> },
      { id: "weekly", label: "Weekly Reports", shortLabel: "Weekly", icon: <Calendar className="w-4 h-4" /> },
      { id: "export", label: "Data Export", shortLabel: "Export", icon: <Package className="w-4 h-4" /> },
    ],
    []
  );

  return (
    <div className="anim-stagger mx-auto w-full min-w-0 max-w-[1320px] space-y-4 text-bone sm:space-y-6">
      {!embedded && <header className="relative flex min-w-0 items-start gap-3 border border-line-dark bg-surface-1 p-4 text-bone sm:gap-5 sm:p-6">
        <FrameTicks />
        <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
          <Shield className="h-6 w-6 text-bone-2" aria-hidden />
        </div>
        <div className="min-w-0 space-y-2">
          <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Compliance <span className="type-editorial-alt">Audit</span></h1>
          <p className="max-w-prose text-sm leading-relaxed text-bone-2">
            Safety audit log and OSHA regulation mapping (read-only)
          </p>
        </div>
      </header>}

      {embedded && <p className="text-sm text-bone-2">Safety audit log and OSHA regulation mapping (read-only)</p>}
      {/* Both tab renderers share the square ember selection treatment. */}
      {renderTabs ? (
        renderTabs(tab, setTab)
      ) : (
        <AdminSegmentedControl
          tabs={tabs}
          activeTab={tab}
          onChange={(tabId) => setTab(tabId as ComplianceAuditTabId)}
        />
      )}

          <AnimatePresence mode="wait">
            {tab === "audit" && (
              <motion.div
                key="audit"
                id="panel-audit"
                role="tabpanel"
                aria-labelledby="tab-audit"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={DOCUMENT_PANEL}
              >
                <FrameTicks />
                <div className={PANEL_HEADER}>
                  <span className="text-sm text-bone-2">
                    Safety audit log (submissions and report exports)
                  </span>
                  <button
                    type="button"
                    onClick={() => auditQuery.refetch()}
                    disabled={auditQuery.isFetching}
                    aria-label="Refresh audit log"
                    className={SECONDARY_BUTTON}
                  >
                    <RefreshCw
                      className={cn("w-4 h-4", auditQuery.isFetching && "animate-spin")}
                    />
                    Refresh
                  </button>
                </div>
                {auditQuery.isLoading && (
                  <AuditLoading />
                )}
                {auditQuery.error && (
                  <div role="alert" className="border-t border-line-dark bg-surface-1 p-4 text-sm text-danger sm:p-6">
                    {auditQuery.error.message}
                  </div>
                )}
                {auditQuery.data && auditQuery.data.rows.length === 0 && (
                  <div className="border-b border-line-light p-6 text-sm leading-relaxed text-ink-2 sm:p-8">
                    No audit entries yet.
                  </div>
                )}
                {auditQuery.data && auditQuery.data.rows.length > 0 && (
                  <>
                    {/* Mobile: card layout; Desktop: scrollable table */}
                    <div className="divide-y divide-line-light bg-paper md:hidden">
                      {auditQuery.data.rows.map((row) => (
                        <div
                          key={row.id}
                          className="min-w-0 space-y-3 border-b border-line-light p-4 last:border-b-0 [overflow-wrap:anywhere]"
                        >
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">When</span>
                            <span className="text-ink">
                              {new Date(row.occurred_at).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">User</span>
                            <span className="text-ink" title={row.actor_email ?? undefined}>
                              {formatAuditActor(row)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">Event</span>
                            <span className="border border-line-light px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-ink">
                              {formatEventType(row.event_type)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">Table</span>
                            <span className="text-ink-2 break-all">{row.table_name}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">Record ID</span>
                            <span className="text-ink-2 font-mono break-all">
                              {row.record_id ?? "—"}
                            </span>
                          </div>
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument shrink-0">Payload</span>
                            {row.payload_snapshot ? (
                              <pre className="text-xs text-ink-2 break-words whitespace-pre-wrap overflow-hidden max-h-24 overflow-y-auto rounded-none border border-line-light bg-paper-2 px-2 py-1.5">
                                {JSON.stringify(row.payload_snapshot)}
                              </pre>
                            ) : (
                              <span className="text-ink-2">—</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block w-full min-w-0 overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[560px]">
                        <thead className="bg-paper-2">
                          <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">When</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">User</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Event</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Table</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Record ID</th>
                            <th className="p-2 sm:p-3 font-medium">Payload</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditQuery.data.rows.map((row) => (
                            <tr
                              key={row.id}
                              className="border-b border-line-light hover:bg-paper-2"
                            >
                              <td className="p-2 sm:p-3 text-ink whitespace-nowrap">
                                {new Date(row.occurred_at).toLocaleString()}
                              </td>
                              <td className="p-2 sm:p-3 text-ink max-w-[140px] truncate" title={row.actor_email ?? undefined}>
                                {formatAuditActor(row)}
                              </td>
                              <td className="p-2 sm:p-3 text-ink font-medium whitespace-nowrap">
                                {formatEventType(row.event_type)}
                              </td>
                              <td className="p-2 sm:p-3 text-ink-2 whitespace-nowrap">{row.table_name}</td>
                              <td className="p-2 sm:p-3 text-ink-2 font-mono text-xs max-w-[120px] truncate" title={row.record_id ?? undefined}>
                                {row.record_id ? `${String(row.record_id).slice(0, 8)}…` : "—"}
                              </td>
                              <td className="p-2 sm:p-3 max-w-[180px]">
                                {row.payload_snapshot ? (
                                  <pre className="text-xs text-ink-2 truncate" title={JSON.stringify(row.payload_snapshot)}>
                                    {JSON.stringify(row.payload_snapshot).slice(0, 60)}…
                                  </pre>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-dark bg-surface-1 p-3 text-bone sm:px-5">
                      <span className="type-instrument order-2 text-bone-2 sm:order-1">
                        Page <span className="type-numeric">{auditPage}</span> of <span className="type-numeric">{totalPages}</span> (<span className="type-numeric">{auditQuery.data.total}</span> total)
                      </span>
                      <div className="flex gap-2 order-1 sm:order-2">
                        <button
                          type="button"
                          onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                          disabled={auditPage <= 1}
                          aria-label="Previous page"
                          className={SECONDARY_BUTTON}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setAuditPage((p) => Math.min(totalPages, p + 1))}
                          disabled={auditPage >= totalPages}
                          aria-label="Next page"
                          className={SECONDARY_BUTTON}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {tab === "mapping" && (
              <motion.div
                key="mapping"
                id="panel-mapping"
                role="tabpanel"
                aria-labelledby="tab-mapping"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={DOCUMENT_PANEL}
              >
                <FrameTicks />
                <div className={PANEL_HEADER}>
                  <span className="text-sm text-bone-2">
                    OSHA regulation → data source mapping
                  </span>
                  <button
                    type="button"
                    onClick={() => mappingQuery.refetch()}
                    disabled={mappingQuery.isFetching}
                    aria-label="Refresh OSHA mapping"
                    className={SECONDARY_BUTTON}
                  >
                    <RefreshCw
                      className={cn(
                        "w-4 h-4",
                        mappingQuery.isFetching && "animate-spin"
                      )}
                    />
                    Refresh
                  </button>
                </div>
                {mappingQuery.isLoading && (
                  <AuditLoading columns={4} />
                )}
                {mappingQuery.error && (
                  <div role="alert" className="border-t border-line-dark bg-surface-1 p-4 text-sm text-danger sm:p-6">
                    {mappingQuery.error.message}
                  </div>
                )}
                {mappingQuery.data && mappingQuery.data.length === 0 && (
                  <div className="border-b border-line-light p-6 text-sm leading-relaxed text-ink-2 sm:p-8">
                    No OSHA mapping entries. Run migration seed.
                  </div>
                )}
                {mappingQuery.data && mappingQuery.data.length > 0 && (
                  <>
                    <div className="divide-y divide-line-light bg-paper md:hidden">
                      {mappingQuery.data.map((row) => (
                        <div
                          key={row.id}
                          className="min-w-0 space-y-3 border-b border-line-light p-4 last:border-b-0 [overflow-wrap:anywhere]"
                        >
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Regulation</span>
                            <span className="text-ink font-medium font-mono">{row.osha_regulation}</span>
                          </div>
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Requirement</span>
                            <span className="text-ink break-words">{row.requirement_description}</span>
                          </div>
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Data Source</span>
                            <span className="text-ink-2 break-words">{row.data_source}</span>
                          </div>
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Validation</span>
                            <span className="text-ink-2 break-words">{row.validation_rule ?? "—"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block w-full min-w-0 overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[520px]">
                        <thead className="bg-paper-2">
                          <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Regulation</th>
                            <th className="p-2 sm:p-3 font-medium">Requirement</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Data Source</th>
                            <th className="p-2 sm:p-3 font-medium">Validation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mappingQuery.data.map((row) => (
                            <tr
                              key={row.id}
                              className="border-b border-line-light hover:bg-paper-2"
                            >
                              <td className="p-2 sm:p-3 text-ink font-medium font-mono whitespace-nowrap">
                                {row.osha_regulation}
                              </td>
                              <td className="p-2 sm:p-3 text-ink">{row.requirement_description}</td>
                              <td className="p-2 sm:p-3 text-ink-2 text-xs whitespace-nowrap">{row.data_source}</td>
                              <td className="p-2 sm:p-3 text-ink-2 text-xs">
                                {row.validation_rule ?? "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {tab === "reports" && (
              <motion.div
                key="reports"
                id="panel-reports"
                role="tabpanel"
                aria-labelledby="tab-reports"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={DOCUMENT_PANEL}
              >
                <FrameTicks />
                {/* Compliance Summary Section */}
                <div className="space-y-4 border-b border-line-dark bg-surface-1 p-4 text-bone sm:p-5">
                  <p className="text-sm text-bone-2">
                    Compliance Summary by Day — daily DVIR, Equipment, and JSA submission counts (max 366 days).
                  </p>
                  {/* Stacked on mobile: date inputs + Load in one row, Export buttons in next row */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                    <div className="grid min-w-0 grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <label className="type-instrument mb-2 block text-bone-2">From</label>
                        <input
                          type="date"
                          value={reportDateFrom}
                          onChange={(e) => setReportDateFrom(e.target.value)}
                          className={DATE_FIELD}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <label className="type-instrument mb-2 block text-bone-2">To</label>
                        <input
                          type="date"
                          value={reportDateTo}
                          onChange={(e) => setReportDateTo(e.target.value)}
                          className={DATE_FIELD}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => summaryQuery.refetch()}
                        disabled={summaryQuery.isFetching}
                        aria-label="Load compliance summary data"
                        className={PRIMARY_BUTTON}
                      >
                        <RefreshCw
                          className={cn("w-4 h-4", summaryQuery.isFetching && "animate-spin")}
                        />
                        Load
                      </button>
                    </div>
                    {summaryQuery.data && summaryQuery.data.length > 0 && (
                      <div className="flex gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => handleExportComplianceSummary("csv")}
                          disabled={isExporting}
                          aria-label="Export compliance summary as CSV"
                          className={EXPORT_BUTTON}
                        >
                          <FileDown className="w-4 h-4" />
                          <span className="hidden xs:inline">Export</span> CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportComplianceSummary("pdf")}
                          disabled={isExporting}
                          aria-label="Export compliance summary as PDF"
                          className={EXPORT_BUTTON}
                        >
                          <FileDown className="w-4 h-4" />
                          <span className="hidden xs:inline">Export</span> PDF
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {summaryQuery.isLoading && (
                  <AuditLoading columns={7} />
                )}
                {summaryQuery.error && (
                  <div role="alert" className="border-t border-line-dark bg-surface-1 p-4 text-sm text-danger sm:p-6">
                    {summaryQuery.error.message}
                  </div>
                )}
                {summaryQuery.data && summaryQuery.data.length === 0 && !summaryQuery.isLoading && (
                  <div className="border-b border-line-light p-6 text-sm leading-relaxed text-ink-2 sm:p-8">
                    No data for this date range. Adjust dates and Load.
                  </div>
                )}
                {summaryQuery.data && summaryQuery.data.length > 0 && (
                  <>
                    <div className="md:hidden max-h-[40vh] overflow-y-auto divide-y divide-line-light">
                      {summaryQuery.data.map((row) => (
                        <div
                          key={row.date}
                          className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1 text-xs sm:text-sm py-2.5"
                        >
                          <span className="text-ink-2 col-span-2 sm:col-span-4">{row.date}</span>
                          <span className="text-ink-2">DVIR</span>
                          <span className="type-numeric text-ink">{row.dvir_count}</span>
                          <span className="text-ink-2">DVIR Users</span>
                          <span className="type-numeric text-ink">{row.dvir_users}</span>
                          <span className="text-ink-2">Equip</span>
                          <span className="type-numeric text-ink">{row.equipment_count}</span>
                          <span className="text-ink-2">Equip Users</span>
                          <span className="type-numeric text-ink">{row.equipment_users}</span>
                          <span className="text-ink-2">JSA</span>
                          <span className="type-numeric text-ink">{row.jsa_count}</span>
                          <span className="text-ink-2">JSA Users</span>
                          <span className="type-numeric text-ink">{row.jsa_users}</span>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block w-full min-w-0 overflow-x-auto max-h-[35vh] sm:max-h-[40vh] overflow-y-auto">
                      <table className="w-full text-left text-sm min-w-[480px]">
                        <thead className="sticky top-0 bg-paper-2 z-10">
                          <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Date</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">DVIR</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">DVIR Users</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Equipment</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Equip Users</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">JSA</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">JSA Users</th>
                          </tr>
                        </thead>
                        <tbody>
                          {summaryQuery.data.map((row) => (
                            <tr
                              key={row.date}
                              className="border-b border-line-light hover:bg-paper-2"
                            >
                              <td className="p-2 sm:p-3 text-ink whitespace-nowrap">{row.date}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.dvir_count}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.dvir_users}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.equipment_count}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.equipment_users}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.jsa_count}</td>
                              <td className="p-2 sm:p-3 type-numeric text-ink">{row.jsa_users}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* Incident Log (OSHA 300/301) */}
                <div className="space-y-4 border-y border-line-dark bg-surface-1 p-4 text-bone sm:p-5">
                  <p className="text-sm text-bone-2">
                    Incident Log (OSHA 300/301) — injuries/illnesses with job, crew, and supervisor traceability (max 366 days).
                  </p>
                  {/* Stacked on mobile: date inputs + Load in one row, Export buttons in next row */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
                    <div className="grid min-w-0 grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap sm:gap-3">
                      <div className="min-w-0 flex-1">
                        <label className="type-instrument mb-2 block text-bone-2">From</label>
                        <input
                          type="date"
                          value={incidentDateFrom}
                          onChange={(e) => setIncidentDateFrom(e.target.value)}
                          className={DATE_FIELD}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <label className="type-instrument mb-2 block text-bone-2">To</label>
                        <input
                          type="date"
                          value={incidentDateTo}
                          onChange={(e) => setIncidentDateTo(e.target.value)}
                          className={DATE_FIELD}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => incidentLogQuery.refetch()}
                        disabled={incidentLogQuery.isFetching}
                        aria-label="Load incident log data"
                        className={PRIMARY_BUTTON}
                      >
                        <RefreshCw
                          className={cn("w-4 h-4", incidentLogQuery.isFetching && "animate-spin")}
                        />
                        Load
                      </button>
                    </div>
                    {incidentLogQuery.data && incidentLogQuery.data.length > 0 && (
                      <div className="flex gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => handleExportIncidentLog("csv")}
                          disabled={isExportingIncident}
                          aria-label="Export incident log as CSV"
                          className={EXPORT_BUTTON}
                        >
                          <FileDown className="w-4 h-4" />
                          <span className="hidden xs:inline">Export</span> CSV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportIncidentLog("pdf")}
                          disabled={isExportingIncident}
                          aria-label="Export incident log as PDF"
                          className={EXPORT_BUTTON}
                        >
                          <FileDown className="w-4 h-4" />
                          <span className="hidden xs:inline">Export</span> PDF
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {incidentLogQuery.isLoading && (
                  <AuditLoading columns={8} />
                )}
                {incidentLogQuery.error && (
                  <div role="alert" className="border-t border-line-dark bg-surface-1 p-4 text-sm text-danger">
                    {incidentLogQuery.error.message}
                  </div>
                )}
                {incidentLogQuery.data && incidentLogQuery.data.length === 0 && !incidentLogQuery.isLoading && (
                  <div className="p-3 sm:p-4 text-center text-ink-2 text-sm">
                    No incidents for this date range. Adjust dates and Load.
                  </div>
                )}
                {incidentLogQuery.data && incidentLogQuery.data.length > 0 && (
                  <>
                    <div className="md:hidden max-h-[40vh] overflow-y-auto divide-y divide-line-light border-t border-line-light">
                      {incidentLogQuery.data.map((row, idx) => (
                        <div
                          key={`${row.case_number ?? row.incident_date}-${idx}`}
                          className="p-3 space-y-2 py-2.5"
                        >
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Case #</span>
                            <span className="text-ink font-mono">{row.case_number ?? "—"}</span>
                            <span className="type-instrument text-ink-2">Date</span>
                            <span className="text-ink">{row.incident_date}</span>
                          </div>
                          <div className="flex flex-col gap-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Employee</span>
                            <span className="text-ink-2 break-words">{row.employee_name ?? "—"}</span>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Severity</span>
                            <span className="text-ink">{row.severity ?? "—"}</span>
                            <span className="type-instrument text-ink-2">Where</span>
                            <span className="text-ink-2 break-words">{row.work_site_name ?? "—"}</span>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs sm:text-sm">
                            <span className="type-instrument text-ink-2">Job</span>
                            <span className="text-ink-2 break-words">{row.job_name ?? "—"}</span>
                            <span className="type-instrument text-ink-2">Crew</span>
                            <span className="text-ink-2">{row.crew_name ?? "—"}</span>
                            <span className="type-instrument text-ink-2">Supervisor</span>
                            <span className="text-ink-2">{row.supervisor_name ?? "—"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block w-full min-w-0 overflow-x-auto max-h-[40vh] sm:max-h-[50vh] overflow-y-auto border-t border-line-light">
                      <table className="w-full text-left text-sm min-w-[700px]">
                        <thead className="sticky top-0 bg-paper-2 z-10">
                          <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Case #</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Date</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Employee</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Severity</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Where</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Job</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Crew</th>
                            <th className="p-1.5 sm:p-2 font-medium whitespace-nowrap">Supervisor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {incidentLogQuery.data.map((row, idx) => (
                            <tr
                              key={`${row.case_number ?? row.incident_date}-${idx}`}
                              className="border-b border-line-light hover:bg-paper-2"
                            >
                              <td className="p-1.5 sm:p-2 text-ink font-mono text-xs whitespace-nowrap">{row.case_number ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink whitespace-nowrap">{row.incident_date}</td>
                              <td className="p-1.5 sm:p-2 text-ink-2 max-w-[140px] truncate" title={row.employee_name ?? undefined}>{row.employee_name ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink whitespace-nowrap">{row.severity ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink-2 max-w-[120px] truncate" title={row.work_site_name ?? undefined}>{row.work_site_name ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink-2 max-w-[120px] truncate" title={row.job_name ?? undefined}>{row.job_name ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink-2 max-w-[100px] truncate" title={row.crew_name ?? undefined}>{row.crew_name ?? "—"}</td>
                              <td className="p-1.5 sm:p-2 text-ink-2 max-w-[100px] truncate" title={row.supervisor_name ?? undefined}>{row.supervisor_name ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {tab === "weekly" && (
              <motion.div
                key="weekly"
                id="panel-weekly"
                role="tabpanel"
                aria-labelledby="tab-weekly"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={DOCUMENT_PANEL}
              >
                <FrameTicks />
                <div className={PANEL_HEADER}>
                  <span className="text-sm text-bone-2">
                    Weekly Safety Audit Report runs (Friday 5 PM CST). Email + optional Google Sheets.
                  </span>
                  <button
                    type="button"
                    onClick={() => weeklyReportsQuery.refetch()}
                    disabled={weeklyReportsQuery.isFetching}
                    aria-label="Refresh weekly reports"
                    className={SECONDARY_BUTTON}
                  >
                    <RefreshCw
                      className={cn("w-4 h-4", weeklyReportsQuery.isFetching && "animate-spin")}
                    />
                    Refresh
                  </button>
                </div>
                {weeklyReportsQuery.isLoading && (
                  <AuditLoading />
                )}
                {weeklyReportsQuery.error && (
                  <div role="alert" className="border-t border-line-dark bg-surface-1 p-4 text-sm text-danger sm:p-6">
                    {weeklyReportsQuery.error.message}
                  </div>
                )}
                {weeklyReportsQuery.data && weeklyReportsQuery.data.length === 0 && (
                  <div className="border-b border-line-light p-6 text-sm leading-relaxed text-ink-2 sm:p-8">
                    No weekly report runs yet. Reports are generated every Friday at 5 PM CST.
                  </div>
                )}
                {weeklyReportsQuery.data && weeklyReportsQuery.data.length > 0 && (
                  <>
                    <div className="divide-y divide-line-light bg-paper md:hidden">
                      {weeklyReportsQuery.data.map((row) => {
                        const rd = row.report_data as {
                          compliance?: { dvirComplianceRate?: number; jsaComplianceRate?: number; equipmentComplianceRate?: number; activeUsers?: number };
                          incidents?: { totalIncidents?: number; oshaRecordable?: number };
                          certifications?: { certificationsCompleted?: number; certificationsExpiring?: number; certificationsOverdue?: number };
                        } | null;
                        const isExpanded = expandedWeeklyId === row.id;
                        return (
                          <div key={row.id} className="min-w-0 space-y-3 border-b border-line-light p-4 last:border-b-0 [overflow-wrap:anywhere]">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                              <span className="text-ink">
                                {row.week_start_date} → {row.week_end_date}
                              </span>
                              <span className="text-ink-2">
                                {row.generated_at ? new Date(row.generated_at).toLocaleString() : "—"}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
                              {row.email_sent ? (
                                <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-verdant-500 before:content-['']">
                                  <Check className="w-3.5 h-3.5" /> Email sent
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink-2">
                                  <X className="w-3.5 h-3.5" /> Email no
                                </span>
                              )}
                              {row.sheets_updated ? (
                                <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-verdant-500 before:content-['']">
                                  <Check className="w-3.5 h-3.5" /> Sheets
                                </span>
                              ) : (
                                <span className="text-ink-2">Sheets —</span>
                              )}
                            </div>
                            {row.error && (
                              <p className="text-xs text-[#AD2429] break-words">{row.error}</p>
                            )}
                            {rd && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setExpandedWeeklyId(isExpanded ? null : row.id)}
                                  className={cn("rounded-none inline-flex min-h-11 items-center gap-2 border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember", isExpanded ? "border-ember bg-ember/10 text-ember" : "border-line-light text-ink hover:bg-paper-2")}
                                  aria-expanded={isExpanded}
                                  aria-label={isExpanded ? "Collapse report details" : "Expand report details"}
                                >
                                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  {isExpanded ? "Hide" : "Show"} summary
                                </button>
                                {isExpanded && (
                                  <div className="grid min-w-0 grid-cols-2 gap-3 border border-line-light bg-paper-2 p-3 text-sm tabular-nums [overflow-wrap:anywhere]">
                                    {rd.compliance && (
                                      <>
                                        <span>DVIR: {rd.compliance.dvirComplianceRate ?? "—"}%</span>
                                        <span>JSA: {rd.compliance.jsaComplianceRate ?? "—"}%</span>
                                        <span>Equipment: {rd.compliance.equipmentComplianceRate ?? "—"}%</span>
                                        <span>Active users: {rd.compliance.activeUsers ?? "—"}</span>
                                      </>
                                    )}
                                    {rd.incidents && (
                                      <>
                                        <span>Incidents: {rd.incidents.totalIncidents ?? "—"}</span>
                                        <span>OSHA recordable: {rd.incidents.oshaRecordable ?? "—"}</span>
                                      </>
                                    )}
                                    {rd.certifications && (
                                      <>
                                        <span>Certs: {rd.certifications.certificationsCompleted ?? "—"}</span>
                                        <span>Expiring: {rd.certifications.certificationsExpiring ?? "—"}</span>
                                        <span>Overdue: {rd.certifications.certificationsOverdue ?? "—"}</span>
                                      </>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="hidden md:block w-full min-w-0 overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[520px]">
                        <thead className="bg-paper-2">
                          <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                            <th className="w-10 p-1.5 sm:p-2" aria-label="Expand" />
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Week</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Generated</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Email</th>
                            <th className="p-2 sm:p-3 font-medium whitespace-nowrap">Sheets</th>
                            <th className="p-2 sm:p-3 font-medium">Error</th>
                          </tr>
                        </thead>
                        <tbody>
                          {weeklyReportsQuery.data.map((row) => {
                            const rd = row.report_data as {
                              compliance?: { dvirComplianceRate?: number; jsaComplianceRate?: number; equipmentComplianceRate?: number; activeUsers?: number };
                              incidents?: { totalIncidents?: number; oshaRecordable?: number };
                              certifications?: { certificationsCompleted?: number; certificationsExpiring?: number; certificationsOverdue?: number };
                            } | null;
                            const isExpanded = expandedWeeklyId === row.id;
                            return (
                              <Fragment key={row.id}>
                                <tr className="border-b border-line-light hover:bg-paper-2">
                                  <td className="p-1.5 sm:p-2">
                                    <button
                                      type="button"
                                      onClick={() => setExpandedWeeklyId(isExpanded ? null : row.id)}
                                      className={cn("flex min-h-11 min-w-11 items-center justify-center rounded-none border p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember", isExpanded ? "border-ember bg-ember/10 text-ember" : "border-line-light text-ink hover:bg-paper-2")}
                                      aria-expanded={isExpanded}
                                      aria-label={isExpanded ? "Collapse report details" : "Expand report details"}
                                    >
                                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                    </button>
                                  </td>
                                  <td className="p-2 sm:p-3 text-ink whitespace-nowrap text-xs sm:text-sm">
                                    {row.week_start_date} → {row.week_end_date}
                                  </td>
                                  <td className="p-2 sm:p-3 text-ink-2 text-xs whitespace-nowrap">
                                    {row.generated_at ? new Date(row.generated_at).toLocaleString() : "—"}
                                  </td>
                                  <td className="p-2 sm:p-3">
                                    {row.email_sent ? (
                                      <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-verdant-500 before:content-[''] text-xs sm:text-sm">
                                        <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> <span className="hidden xs:inline">Sent</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink-2 text-xs sm:text-sm">
                                        <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> <span className="hidden xs:inline">No</span>
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-2 sm:p-3">
                                    {row.sheets_updated ? (
                                      <span className="inline-flex items-center gap-1.5 rounded-none border border-line-light px-2 py-1 text-ink before:h-1.5 before:w-1.5 before:shrink-0 before:rounded-full before:bg-verdant-500 before:content-[''] text-xs sm:text-sm">
                                        <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> <span className="hidden xs:inline">Yes</span>
                                      </span>
                                    ) : (
                                      <span className="text-ink-2">—</span>
                                    )}
                                  </td>
                                  <td className="p-2 sm:p-3 text-[#AD2429] max-w-[120px] sm:max-w-[200px] truncate text-xs sm:text-sm" title={row.error ?? undefined}>
                                    {row.error ?? "—"}
                                  </td>
                                </tr>
                                {isExpanded && rd && (
                                  <tr className="border-b border-line-light bg-paper-2">
                                    <td colSpan={6} className="p-3 sm:p-4 text-xs text-ink-2">
                                      <div className="grid grid-cols-2 gap-3 tabular-nums sm:grid-cols-4">
                                        {rd.compliance && (
                                          <>
                                            <span>DVIR: {rd.compliance.dvirComplianceRate ?? "—"}%</span>
                                            <span>JSA: {rd.compliance.jsaComplianceRate ?? "—"}%</span>
                                            <span>Equipment: {rd.compliance.equipmentComplianceRate ?? "—"}%</span>
                                            <span>Active users: {rd.compliance.activeUsers ?? "—"}</span>
                                          </>
                                        )}
                                        {rd.incidents && (
                                          <>
                                            <span>Incidents: {rd.incidents.totalIncidents ?? "—"}</span>
                                            <span>OSHA recordable: {rd.incidents.oshaRecordable ?? "—"}</span>
                                          </>
                                        )}
                                        {rd.certifications && (
                                          <>
                                            <span>Certs completed: {rd.certifications.certificationsCompleted ?? "—"}</span>
                                            <span>Expiring (30d): {rd.certifications.certificationsExpiring ?? "—"}</span>
                                            <span>Overdue: {rd.certifications.certificationsOverdue ?? "—"}</span>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </motion.div>
            )}

            {tab === "export" && (
              <motion.div
                key="export"
                id="panel-export"
                role="tabpanel"
                aria-labelledby="tab-export"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={DOCUMENT_PANEL}
              >
                <FrameTicks />
                <div className={PANEL_HEADER}>
                  <span className="text-sm text-bone-2">
                    Review and export each compliance dataset. Load with a date range, then export as CSV or PDF.
                  </span>
                </div>
                <div className="bg-surface-1 p-3 text-bone sm:p-6">
                  <ComplianceDataExportPanel />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
    </div>
  );
}

export default function AdminComplianceAudit() {
  const [tab, setTab] = useState<ComplianceAuditTabId>("audit");
  return (
    <DashboardLayout>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-[var(--canopy-dock-clearance)] pt-5 text-bone sm:px-8 sm:pt-8 lg:px-12">
        <ComplianceAuditContent tab={tab} setTab={setTab} />
      </div>
    </DashboardLayout>
  );
}
