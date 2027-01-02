/**
 * Compliance Data Export Panel — review and export all compliance datasets
 * for the Admin Compliance Audit page. Each section: optional date range,
 * Load, preview count, Export CSV / PDF.
 */

import { useState, useCallback } from "react";
import {
  Loader2,
  FileDown,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Package,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { supabase } from "../../lib/supabaseClient";
import {
  DataExporter,
  generateFilename,
  getExportColumns,
  formatDateForExport,
  formatCurrency,
  formatValue,
  type ExportMetadata,
  type ExportColumn,
} from "../../lib/exportUtils";
import { logReportExported } from "../../lib/safetyAuditLog";
import { cn } from "../../lib/utils";
import { logger } from "../../lib/logger";
import {
  classifySmsExportQueryResult,
  isSmsLogColumnMissing,
  isSmsLogUnavailableError,
  SmsLogUnavailableError,
  SMS_LOG_COLUMN_MISSING_MESSAGE,
  SMS_LOG_UNAVAILABLE_MESSAGE,
  SMS_OPT_OUT_EVENTS_UNAVAILABLE_MESSAGE,
} from "../../lib/smsExportLoadState";
import { useAuth } from "../../contexts/AuthContext";
import { dvirExportColumns, equipmentExportColumns, DVIR_PDF_EXPORT_COLUMNS, EQUIPMENT_PDF_EXPORT_COLUMNS } from "../../pages/mechanic/equipment-logs/exportColumns";
import type { DVIRReport } from "../../pages/mechanic/equipment-logs/types";
import type { EquipmentInspection } from "../../pages/mechanic/equipment-logs/types";

const PAGE_SIZE = 5000;

/** Days back the From field is pre-filled with when a section does not ask for more. */
const DEFAULT_RANGE_DAYS = 90;

/**
 * Days back for opt-out events. Deliberately wider than every other section:
 * opt-out records are low-volume and long-lived, and the oldest row is the one
 * that matters most, so a 90-day default hides the evidence instead of paging it.
 * See 11-COMPLIANCE-SOP.md 5.6.
 */
const OPT_OUT_RANGE_DAYS = 730;

function getDefaultDateRange(days: number = DEFAULT_RANGE_DAYS): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

// -----------------------------------------------------------------------------
// Section: one dataset with date range, Load, count, Export
// -----------------------------------------------------------------------------

type ExportFormat = "csv" | "pdf";

interface SectionConfig<T> {
  id: string;
  title: string;
  description: string;
  columns: ExportColumn<T>[];
  /** Optional slim column set for PDF (fewer columns, short headers, full data). */
  pdfColumns?: ExportColumn<T>[];
  /** Optional on-screen preview columns (e.g. masked phone). Falls back to no table. */
  previewColumns?: ExportColumn<T>[];
  reportType: string;
  filenamePrefix: string;
  fetchData: (from: string, to: string) => Promise<T[]>;
  getRowCount: (data: T[]) => number;
  /** Optional count label (e.g. empty range vs loaded). */
  formatCountLabel?: (count: number) => string;
  /** Caveats written into the CSV header and under the PDF table, and shown above the preview. */
  exportNotes?: string[];
  /** Days back to pre-fill the From field with. Defaults to DEFAULT_RANGE_DAYS. */
  defaultRangeDays?: number;
}

function maskPhoneLast4(phone: string | null | undefined): string {
  if (!phone) return "—";
  const digits = phone.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return last4.length > 0 ? `***${last4}` : "—";
}

function cellPreviewValue<T>(col: ExportColumn<T>, row: T): string {
  const raw = row[col.key];
  if (col.format) return col.format(raw, row);
  return formatValue(raw);
}

function ExportSection<T>({
  config,
  defaultFrom,
  defaultTo,
  exportedBy,
  onExport,
}: {
  config: SectionConfig<T>;
  defaultFrom: string;
  defaultTo: string;
  exportedBy: string;
  onExport: (reportType: string, format: ExportFormat, totalRecords: number, dateFrom: string, dateTo: string) => Promise<void>;
}) {
  const reduce = useReducedMotion();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [data, setData] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unavailableMessage, setUnavailableMessage] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const handleLoad = useCallback(async () => {
    setError(null);
    setUnavailableMessage(null);
    const fromTrim = from.trim();
    const toTrim = to.trim();
    if (!fromTrim || !toTrim) {
      setError("Please select both From and To dates.");
      return;
    }
    if (fromTrim > toTrim) {
      setError("From date must be on or before To date.");
      return;
    }
    setLoading(true);
    try {
      const rows = await config.fetchData(fromTrim, toTrim);
      setData(rows);
    } catch (e) {
      setData(null);
      if (isSmsLogUnavailableError(e)) {
        setUnavailableMessage(e.message || SMS_LOG_UNAVAILABLE_MESSAGE);
        setError(null);
      } else {
        setUnavailableMessage(null);
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    } finally {
      setLoading(false);
    }
  }, [config, from, to]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!data || data.length === 0) return;
      setExporting(format);
      try {
        const exporter = new DataExporter<T>();
        const metadata: ExportMetadata = {
          reportType: config.reportType,
          generatedAt: new Date(),
          exportedBy,
          filters: { "Date From": from, "Date To": to },
          totalRecords: data.length,
          notes: config.exportNotes,
        };
        const dateContext = `${from}_to_${to}`;
        const filename = generateFilename(config.filenamePrefix, dateContext, format === "csv" ? "csv" : "pdf");
        if (format === "csv") {
          exporter.exportCSV({
            data,
            columns: config.columns,
            filename,
            metadata,
          });
        } else {
          const pdfColumns = config.pdfColumns ?? getExportColumns(config.columns as ExportColumn<T>[], "pdf");
          await exporter.exportPDF({
            data,
            columns: pdfColumns,
            filename,
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: `${from} to ${to}`,
            orientation: "landscape",
          });
        }
        await onExport(config.reportType, format, data.length, from, to);
      } finally {
        setExporting(null);
      }
    },
    [data, config, from, to, exportedBy, onExport]
  );

  const count = data ? config.getRowCount(data) : 0;

  const previewRows = data && config.previewColumns ? data.slice(0, 5) : [];

  return (
    <div
      className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone"
      aria-busy={loading}
      data-testid={`export-section-${config.id}`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex min-h-11 w-full min-w-0 items-center justify-between gap-3 px-5 py-5 text-left transition-colors hover:bg-surface-2 motion-reduce:transition-none sm:px-6"
        aria-expanded={expanded}
      >
        <div className="min-w-0">
          <h3 className="type-novel text-lg text-bone sm:text-xl">{config.title}</h3>
          <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-bone-2">{config.description}</p>
        </div>
        {expanded ? <ChevronUp aria-hidden="true" className="h-4 w-4 shrink-0 text-bone-2" /> : <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-bone-2" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            key={config.id}
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0.1 : 0.2 }}
            className="overflow-hidden border-t border-line-dark"
          >
            <div className="space-y-4 px-5 py-5 sm:px-6">
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2" htmlFor={`${config.id}-from`}>From</label>
                  <div className="relative group">
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                    <input
                      id={`${config.id}-from`}
                      data-testid={`export-section-${config.id}-from`}
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                      className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-3 pr-9 text-base text-ink focus-visible:outline-ember sm:text-sm [color-scheme:light]"
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2" htmlFor={`${config.id}-to`}>To</label>
                  <div className="relative group">
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                    <input
                      id={`${config.id}-to`}
                      data-testid={`export-section-${config.id}-to`}
                      type="date"
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-3 pr-9 text-base text-ink focus-visible:outline-ember sm:text-sm [color-scheme:light]"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLoad}
                  disabled={loading}
                  data-testid={`export-section-${config.id}-load`}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-3 text-sm font-medium text-bone transition-colors hover:bg-surface-3 disabled:border-dashed motion-reduce:transition-none"
                >
                  <RefreshCw aria-hidden="true" className={cn("w-4 h-4", loading && "animate-spin motion-reduce:animate-none")} />
                  Load
                </button>
              </div>
              {unavailableMessage && (
                <div
                  role="status"
                  data-testid={`export-section-${config.id}-unavailable`}
                  className="border border-blueprint/40 bg-blueprint/10 px-4 py-3 text-sm text-bone"
                >
                  <p className="font-medium text-blueprint">SMS log unavailable</p>
                  <p className="mt-1 text-bone-2">{unavailableMessage}</p>
                  <p className="mt-1 text-bone-2">
                    Export is disabled until the migration is applied. This is not an empty date range.
                  </p>
                </div>
              )}
              {error && <p role="alert" className="border border-danger/40 bg-danger/10 p-3 text-sm text-danger">{error}</p>}
              {data !== null && !unavailableMessage && (
                <>
                  <p className="font-mono text-[11px] leading-relaxed text-bone-2" data-testid={`export-section-${config.id}-count`}>
                    {config.formatCountLabel
                      ? config.formatCountLabel(count)
                      : `${count} record${count !== 1 ? "s" : ""} loaded.`}
                  </p>
                  {config.exportNotes?.map((note) => (
                    <p
                      key={note}
                      className="text-sm leading-relaxed text-bone-2"
                      data-testid={`export-section-${config.id}-note`}
                    >
                      {note}
                    </p>
                  ))}
                  {previewRows.length > 0 && config.previewColumns && (
                    <div className="min-w-0 overflow-x-auto border border-line-light bg-paper text-ink [color-scheme:light]">
                      <table className="block w-full text-sm text-ink sm:table sm:min-w-[900px]">
                        <thead className="hidden bg-paper-2 text-ink-2 sm:table-header-group">
                          <tr>
                            {config.previewColumns.map((col) => (
                              <th key={String(col.key)} className="px-3 py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.12em]">
                                {col.header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="block sm:table-row-group">
                          {previewRows.map((row, idx) => (
                            <tr key={idx} className="block border-t border-line-light p-3 sm:table-row sm:p-0">
                              {config.previewColumns!.map((col) => (
                                <td key={String(col.key)} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 border-b border-line-light py-2 last:border-0 sm:table-cell sm:max-w-[12rem] sm:px-3 sm:py-3">
                                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-2 sm:hidden">{col.header}</span>
                                  <span className="min-w-0 break-words [overflow-wrap:anywhere]">{cellPreviewValue(col, row)}</span>
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {count > previewRows.length && (
                        <p className="border-t border-line-light px-3 py-3 font-mono text-[11px] leading-relaxed text-ink-2">
                          Showing first {previewRows.length} of {count}. Full phone numbers appear in CSV only.
                        </p>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleExport("csv")}
                      disabled={count === 0 || exporting !== null}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-3 text-sm font-medium text-bone transition-colors hover:bg-surface-3 disabled:border-dashed motion-reduce:transition-none sm:flex-none"
                    >
                      <FileDown aria-hidden="true" className="w-4 h-4" />
                      {exporting === "csv" ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : "Export CSV"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport("pdf")}
                      disabled={count === 0 || exporting !== null}
                      className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-3 text-sm font-medium text-bone transition-colors hover:bg-surface-3 disabled:border-dashed motion-reduce:transition-none sm:flex-none"
                    >
                      <FileDown aria-hidden="true" className="w-4 h-4" />
                      {exporting === "pdf" ? <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : "Export PDF"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Column definitions for datasets that don't have shared export columns
// -----------------------------------------------------------------------------

interface JsaRow {
  id: string;
  job_date: string;
  work_location: string | null;
  status: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string | null;
  notes: string | null;
  jsa_photo_paths: string[] | null;
}

const JSA_COLUMNS: ExportColumn<JsaRow>[] = [
  { header: "ID", key: "id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Job Date", key: "job_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Work Location", key: "work_location", format: (v) => formatValue(v), width: 24 },
  { header: "Status", key: "status", format: (v) => formatValue(v), width: 12 },
  { header: "Created", key: "created_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Notes", key: "notes", format: (v) => formatValue(v), width: 30 },
  { header: "Paper JSA Photos", key: "jsa_photo_paths", format: (v) => {
    const paths = v as string[] | null;
    if (!paths || paths.length === 0) return "None";
    return `${paths.length} attached`;
  }, width: 18 },
];

interface RtoRow {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: string | null;
  submitted_at: string | null;
  email: string | null;
  full_name: string | null;
}

const RTO_COLUMNS: ExportColumn<RtoRow>[] = [
  { header: "ID", key: "id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Full Name", key: "full_name", format: (v) => formatValue(v), width: 20 },
  { header: "Email", key: "email", format: (v) => formatValue(v), width: 28 },
  { header: "Start Date", key: "start_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "End Date", key: "end_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Reason", key: "reason", format: (v) => formatValue(v), width: 30 },
  { header: "Status", key: "status", format: (v) => formatValue(v), width: 12 },
  { header: "Submitted At", key: "submitted_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
];

interface ComplianceRewardRow {
  user_id: string;
  date_for: string;
  forms_completed: string[] | unknown;
  points_awarded: number | null;
}

const COMPLIANCE_REWARDS_COLUMNS: ExportColumn<ComplianceRewardRow>[] = [
  { header: "User ID", key: "user_id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Date", key: "date_for", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Forms Completed", key: "forms_completed", format: (v) => (Array.isArray(v) ? v.join(", ") : formatValue(v)), width: 30 },
  { header: "Points", key: "points_awarded", format: (v) => String(v ?? 0), width: 10 },
];

interface AnnouncementRewardRow {
  user_id: string;
  user_name?: string;
  announcement_id: string;
  points_awarded: number | null;
  claimed_at: string;
}

const ANNOUNCEMENT_REWARDS_COLUMNS: ExportColumn<AnnouncementRewardRow>[] = [
  { header: "User", key: "user_name", format: (v, row) => (v as string) || (row?.user_id as string) || "—", width: 22 },
  { header: "Announcement ID", key: "announcement_id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 14 },
  { header: "Points", key: "points_awarded", format: (v) => String(v ?? 0), width: 10 },
  { header: "Claimed At", key: "claimed_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
];

interface CertificationRecordRow {
  id: string;
  user_id: string;
  certification_type_id: string;
  certified_at: string | null;
  expires_at: string;
  status: string | null;
  created_at: string;
}

const CERTIFICATION_RECORDS_COLUMNS: ExportColumn<CertificationRecordRow>[] = [
  { header: "ID", key: "id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "User ID", key: "user_id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Cert Type ID", key: "certification_type_id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 14 },
  { header: "Certified At", key: "certified_at", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Expires At", key: "expires_at", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Status", key: "status", format: (v) => formatValue(v), width: 14 },
  { header: "Created", key: "created_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
];

interface MaintenanceLogRow {
  id: string;
  truck_number: string | null;
  maintenance_type: string | null;
  description: string | null;
  service_date: string | null;
  mileage_at_service: number | null;
  cost: number | null;
  performed_by_name: string | null;
  created_at: string;
}

const MAINTENANCE_LOG_COLUMNS: ExportColumn<MaintenanceLogRow>[] = [
  { header: "ID", key: "id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Truck #", key: "truck_number", format: (v) => formatValue(v), width: 14 },
  { header: "Type", key: "maintenance_type", format: (v) => formatValue(v), width: 18 },
  { header: "Description", key: "description", format: (v) => formatValue(v), width: 35 },
  { header: "Service Date", key: "service_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Mileage", key: "mileage_at_service", format: (v) => (v != null ? String(v) : "—"), width: 12 },
  { header: "Cost", key: "cost", format: (v) => formatCurrency(v as number | null), width: 12 },
  { header: "Performed By", key: "performed_by_name", format: (v) => formatValue(v), width: 20 },
  { header: "Created", key: "created_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
];

interface SafetyIncidentRow {
  id: string;
  incident_date: string | null;
  severity: string | null;
  description: string | null;
  case_number: string | null;
  work_site_name: string | null;
  created_at: string;
}

const SAFETY_INCIDENTS_COLUMNS: ExportColumn<SafetyIncidentRow>[] = [
  { header: "ID", key: "id", format: (v) => (v as string)?.slice(0, 8) ?? "—", width: 12 },
  { header: "Case #", key: "case_number", format: (v) => formatValue(v), width: 14 },
  { header: "Incident Date", key: "incident_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Severity", key: "severity", format: (v) => formatValue(v), width: 14 },
  { header: "Description", key: "description", format: (v) => formatValue(v), width: 40 },
  { header: "Work Site", key: "work_site_name", format: (v) => formatValue(v), width: 24 },
  { header: "Created", key: "created_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
];

interface ComplianceSummaryRow {
  date: string;
  dvir_count: number;
  dvir_users: number;
  equipment_count: number;
  equipment_users: number;
  jsa_count: number;
  jsa_users: number;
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

interface IncidentLogRow {
  case_number: string | null;
  incident_date: string;
  incident_time: string | null;
  employee_name: string | null;
  employee_job_title: string | null;
  work_site_name: string | null;
  description: string | null;
  severity: string | null;
  reported_at: string | null;
  [key: string]: unknown;
}

const INCIDENT_LOG_COLUMNS: ExportColumn<IncidentLogRow>[] = [
  { header: "Case #", key: "case_number", format: (v) => formatValue(v), width: 14 },
  { header: "Incident Date", key: "incident_date", format: (v) => formatDateForExport(v as string), width: 14 },
  { header: "Employee", key: "employee_name", format: (v) => formatValue(v), width: 20 },
  { header: "Job Title", key: "employee_job_title", format: (v) => formatValue(v), width: 18 },
  { header: "Where", key: "work_site_name", format: (v) => formatValue(v), width: 24 },
  { header: "Description", key: "description", format: (v) => formatValue(v), width: 36 },
  { header: "Severity", key: "severity", format: (v) => formatValue(v), width: 12 },
  { header: "Reported At", key: "reported_at", format: (v) => formatDateForExport(v as string, true), width: 20 },
];

interface SmsExportRow {
  sent_at: string;
  recipient: string;
  role: string;
  phone_e164: string | null;
  phone_masked: string;
  message_type: string;
  category: string;
  provider_status: string | null;
  delivery_status: string | null;
  delivery_detail: string | null;
  opt_out_snapshot: string;
  price: number | null;
}

/** Delivery outcomes as stored by the receipt ingestion, in reader-facing wording. */
const DELIVERY_STATUS_LABELS: Record<string, string> = {
  delivered: "Delivered to handset",
  sent_to_network: "Sent to network (no receipt)",
  failed: "Failed at carrier",
  cancelled: "Cancelled",
  queued: "Queued",
  unknown: "Unknown",
};

function formatDeliveryStatus(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) return "No receipt";
  return DELIVERY_STATUS_LABELS[value] ?? value;
}

function formatOptOutSnapshot(value: unknown): string {
  if (!value || typeof value !== "object") return "—";
  const o = value as { operational?: boolean; marketing?: boolean };
  const parts: string[] = [];
  if (typeof o.operational === "boolean") parts.push(`op:${o.operational ? "out" : "in"}`);
  if (typeof o.marketing === "boolean") parts.push(`mkt:${o.marketing ? "out" : "in"}`);
  return parts.length > 0 ? parts.join(", ") : "—";
}

/**
 * The status ClickSend returns when it accepts a message for sending. It is not a
 * carrier delivery receipt, and the column is named so no reader assumes it is one.
 */
const SMS_SUBMISSION_STATUS_HEADER = "Provider Status (submission)";
const SMS_DELIVERY_STATUS_HEADER = "Delivery Status (carrier receipt)";

const SMS_STATUS_CAVEATS = [
  "Provider Status (submission) reflects the provider's acceptance of the message at submission time, not carrier delivery confirmation.",
  "Delivery Status (carrier receipt) is the outcome the carrier reported afterwards. \"No receipt\" means no delivery receipt has been ingested for that message — most often because it predates the provider's ~4-month history retention — and is not evidence of either delivery or failure.",
];

const SMS_CSV_COLUMNS: ExportColumn<SmsExportRow>[] = [
  { header: "Date/Time", key: "sent_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 22 },
  { header: "Role", key: "role", format: (v) => formatValue(v), width: 14 },
  { header: "Phone (E.164)", key: "phone_e164", format: (v) => formatValue(v), width: 16 },
  { header: "Message Type", key: "message_type", format: (v) => formatValue(v), width: 24 },
  { header: "Category", key: "category", format: (v) => formatValue(v), width: 12 },
  { header: SMS_SUBMISSION_STATUS_HEADER, key: "provider_status", format: (v) => formatValue(v), width: 22 },
  { header: SMS_DELIVERY_STATUS_HEADER, key: "delivery_status", format: formatDeliveryStatus, width: 24 },
  { header: "Delivery Detail", key: "delivery_detail", format: (v) => formatValue(v), width: 30 },
  { header: "Opt-out at Send", key: "opt_out_snapshot", format: (v) => formatValue(v), width: 18 },
  { header: "Cost", key: "price", format: (v) => (v == null ? "—" : formatCurrency(v as number)), width: 10 },
];

/** On-screen preview: mask phone to last 4; no full E.164. */
const SMS_PREVIEW_COLUMNS: ExportColumn<SmsExportRow>[] = [
  { header: "Date/Time", key: "sent_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 22 },
  { header: "Role", key: "role", format: (v) => formatValue(v), width: 14 },
  { header: "Phone", key: "phone_masked", format: (v) => formatValue(v), width: 10 },
  { header: "Type", key: "message_type", format: (v) => formatValue(v), width: 20 },
  { header: SMS_SUBMISSION_STATUS_HEADER, key: "provider_status", format: (v) => formatValue(v), width: 20 },
  { header: SMS_DELIVERY_STATUS_HEADER, key: "delivery_status", format: formatDeliveryStatus, width: 22 },
  { header: "Cost", key: "price", format: (v) => (v == null ? "—" : formatCurrency(v as number)), width: 10 },
];

/** PDF: no phone column (full E.164 is CSV-only). */
const SMS_PDF_COLUMNS: ExportColumn<SmsExportRow>[] = [
  { header: "Date/Time", key: "sent_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 22 },
  { header: "Role", key: "role", format: (v) => formatValue(v), width: 12 },
  { header: "Type", key: "message_type", format: (v) => formatValue(v), width: 22 },
  { header: "Category", key: "category", format: (v) => formatValue(v), width: 12 },
  { header: SMS_SUBMISSION_STATUS_HEADER, key: "provider_status", format: (v) => formatValue(v), width: 20 },
  { header: SMS_DELIVERY_STATUS_HEADER, key: "delivery_status", format: formatDeliveryStatus, width: 22 },
  { header: "Opt-out", key: "opt_out_snapshot", format: (v) => formatValue(v), width: 16 },
  { header: "Cost", key: "price", format: (v) => (v == null ? "—" : formatCurrency(v as number)), width: 10 },
];

// -----------------------------------------------------------------------------
// SMS Opt-Out Events — inbound signals, deliberately separate from the send log
// -----------------------------------------------------------------------------

interface SmsOptOutEventRow {
  received_at: string;
  recipient: string;
  phone_e164: string | null;
  phone_masked: string;
  keyword: string;
  source: string;
  applied_operational: boolean;
  applied_marketing: boolean;
  raw_message: string | null;
  raw_message_excerpt: string;
}

/**
 * `admin_manual` on its own does not tell a reader whether the row was a live event or
 * something written down afterwards, so each label says which it is.
 */
const OPT_OUT_SOURCE_LABELS: Record<string, string> = {
  webhook: "Inbound reply (live, via webhook)",
  reconciliation: "Provider opt-out list (reconciliation)",
  admin_manual: "Admin-entered (not a live inbound message)",
};

function formatOptOutSource(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) return "—";
  return OPT_OUT_SOURCE_LABELS[value] ?? value;
}

function formatAppliedFlag(value: unknown): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "—";
}

const RAW_MESSAGE_EXCERPT_CHARS = 160;

function excerptRawMessage(value: string | null | undefined): string {
  if (!value) return "—";
  const collapsed = value.replace(/\s+/g, " ").trim();
  if (collapsed.length <= RAW_MESSAGE_EXCERPT_CHARS) return collapsed;
  return `${collapsed.slice(0, RAW_MESSAGE_EXCERPT_CHARS)}…`;
}

const OPT_OUT_EXPORT_NOTES = [
  "This section records inbound opt-out signals — what recipients said to us, and what the app did about it. The SMS Communications section records what we sent. They answer different questions and are deliberately not merged.",
  "Source states whether the row was a live inbound message, a match found against the provider's opt-out list during reconciliation, or an entry made by an admin. Admin-entered rows were not received as messages; read the Raw Message column for their provenance.",
  "Applied (Operational) and Applied (Marketing) record whether this event changed the corresponding opt-out flag on the recipient's account. \"No\" means the event was logged without changing enforcement state — the flag was already in that state, the row was entered retrospectively, or reconciliation was running in review-only mode.",
  "Raw Message is exported in full in CSV and excerpted in PDF and on screen. Where the original message body was never captured, the column carries a provenance note instead — it is not a verbatim quote of what the recipient sent.",
  "This section defaults to the last 2 years, not the 90 days the other sections use. Opt-out records are low-volume and long-lived, and the oldest ones carry the most evidential weight, so a short default would hide them. Widen the From date further if the question covers a longer period.",
];

const OPT_OUT_CSV_COLUMNS: ExportColumn<SmsOptOutEventRow>[] = [
  { header: "Received At", key: "received_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 24 },
  { header: "Phone (E.164)", key: "phone_e164", format: (v) => formatValue(v), width: 16 },
  { header: "Keyword", key: "keyword", format: (v) => formatValue(v), width: 10 },
  { header: "Source", key: "source", format: formatOptOutSource, width: 34 },
  { header: "Applied (Operational)", key: "applied_operational", format: formatAppliedFlag, width: 20 },
  { header: "Applied (Marketing)", key: "applied_marketing", format: formatAppliedFlag, width: 18 },
  { header: "Raw Message", key: "raw_message", format: (v) => formatValue(v), width: 60 },
];

/** On-screen preview: mask phone to last 4; no full E.164. */
const OPT_OUT_PREVIEW_COLUMNS: ExportColumn<SmsOptOutEventRow>[] = [
  { header: "Received At", key: "received_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 22 },
  { header: "Phone", key: "phone_masked", format: (v) => formatValue(v), width: 10 },
  { header: "Keyword", key: "keyword", format: (v) => formatValue(v), width: 10 },
  { header: "Source", key: "source", format: formatOptOutSource, width: 30 },
  { header: "Applied (Op)", key: "applied_operational", format: formatAppliedFlag, width: 12 },
  { header: "Applied (Mkt)", key: "applied_marketing", format: formatAppliedFlag, width: 12 },
  { header: "Raw Message", key: "raw_message_excerpt", format: (v) => formatValue(v), width: 40 },
];

/** PDF: no phone column (full E.164 is CSV-only). */
const OPT_OUT_PDF_COLUMNS: ExportColumn<SmsOptOutEventRow>[] = [
  { header: "Received At", key: "received_at", format: (v) => formatDateForExport(v as string, true), width: 22 },
  { header: "Recipient", key: "recipient", format: (v) => formatValue(v), width: 22 },
  { header: "Keyword", key: "keyword", format: (v) => formatValue(v), width: 10 },
  { header: "Source", key: "source", format: formatOptOutSource, width: 32 },
  { header: "Applied (Op)", key: "applied_operational", format: formatAppliedFlag, width: 12 },
  { header: "Applied (Mkt)", key: "applied_marketing", format: formatAppliedFlag, width: 12 },
  { header: "Raw Message", key: "raw_message_excerpt", format: (v) => formatValue(v), width: 50 },
];

// -----------------------------------------------------------------------------
// Panel
// -----------------------------------------------------------------------------

export default function ComplianceDataExportPanel() {
  const { user, role } = useAuth();
  const defaultRange = getDefaultDateRange();

  const onExport = useCallback(
    async (
      reportType: string,
      format: ExportFormat,
      totalRecords: number,
      dateFrom: string,
      dateTo: string
    ) => {
      try {
        await logReportExported(
          { reportType, dateFrom, dateTo, format, totalRecords },
          { userId: user?.id, role: role ?? undefined }
        );
      } catch (e) {
        logger.error('[ComplianceDataExportPanel] audit log failed', e);
      }
    },
    [user, role]
  );

  const sections: SectionConfig<unknown>[] = [
    {
      id: "dvir",
      title: "DVIR submission data",
      description: "Daily vehicle inspection reports.",
      reportType: "DVIR Submissions",
      filenamePrefix: "DVIR_Submissions",
      columns: dvirExportColumns as ExportColumn<unknown>[],
      pdfColumns: DVIR_PDF_EXPORT_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("dvir_reports")
          .select("id, user_id, report_date, truck_number, mileage, driver_name, vehicle_condition, trailer_condition, vehicle_trailer_checklist, above_below_checklist, notes, deficiency_notes, status, created_at, updated_at")
          .gte("report_date", fromDate)
          .lte("report_date", toDate)
          .order("report_date", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as unknown as DVIRReport[];
      },
    },
    {
      id: "jsa",
      title: "JSA submission data",
      description: "Job safety analysis forms.",
      reportType: "JSA Submissions",
      filenamePrefix: "JSA_Submissions",
      columns: JSA_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("daily_jsa")
          .select("id, job_date, work_location, status, user_id, created_at, updated_at, notes, jsa_photo_paths")
          .gte("job_date", fromDate)
          .lte("job_date", toDate)
          .order("job_date", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as JsaRow[];
      },
    },
    {
      id: "equipment",
      title: "Equipment inspection submission data",
      description: "Daily equipment inspections.",
      reportType: "Equipment Inspections",
      filenamePrefix: "Equipment_Inspections",
      columns: equipmentExportColumns as ExportColumn<unknown>[],
      pdfColumns: EQUIPMENT_PDF_EXPORT_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("daily_equipment_inspections")
          .select("id, user_id, submitted_by, equipment_type, equipment_number, inspection_date, template, notes, general_checklist, specific_checklist, overview_photo_path, damage_photo_path, attachments_photo_path, hydraulic_photo_path, created_at")
          .gte("inspection_date", fromDate)
          .lte("inspection_date", toDate)
          .order("inspection_date", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as unknown as EquipmentInspection[];
      },
    },
    {
      id: "mechanic",
      title: "Mechanic fixes and updates data",
      description: "Vehicle maintenance log (repairs, parts, cost).",
      reportType: "Mechanic Fixes & Maintenance",
      filenamePrefix: "Mechanic_Maintenance_Log",
      columns: MAINTENANCE_LOG_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("vehicle_maintenance_log")
          .select("id, truck_number, maintenance_type, description, service_date, mileage_at_service, cost, performed_by_name, created_at")
          .gte("service_date", fromDate)
          .lte("service_date", toDate)
          .order("service_date", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as MaintenanceLogRow[];
      },
    },
    {
      id: "compliance_summary",
      title: "Compliance summary data",
      description: "Daily DVIR, Equipment, and JSA submission counts.",
      reportType: "Compliance Summary by Day",
      filenamePrefix: "Compliance_Summary_By_Day",
      columns: COMPLIANCE_SUMMARY_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase.rpc("get_compliance_summary_by_day", {
          p_date_from: fromDate,
          p_date_to: toDate,
        });
        if (error) throw new Error(error.message);
        return (data ?? []).map((row: { date: string } & Record<string, number>) => ({
          ...row,
          date: String(row.date).slice(0, 10),
        })) as ComplianceSummaryRow[];
      },
    },
    {
      id: "incident_log",
      title: "Incident log data",
      description: "OSHA 300/301 incident log (injuries/illnesses).",
      reportType: "Incident Log (OSHA 300/301)",
      filenamePrefix: "Incident_Log_OSHA_300_301",
      columns: INCIDENT_LOG_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase.rpc("get_incident_log_osha_300_301", {
          p_date_from: fromDate,
          p_date_to: toDate,
        });
        if (error) throw new Error(error.message);
        return (data ?? []).map((row: Record<string, unknown>) => ({
          ...row,
          incident_date: row.incident_date != null ? String(row.incident_date).slice(0, 10) : null,
          reported_at: row.reported_at != null ? String(row.reported_at) : null,
        })) as IncidentLogRow[];
      },
    },
    {
      id: "rto",
      title: "RTO requests data",
      description: "Request time off submissions and status.",
      reportType: "RTO Requests",
      filenamePrefix: "RTO_Requests",
      columns: RTO_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("rto_requests")
          .select("id, user_id, start_date, end_date, reason, status, submitted_at, email, full_name")
          .gte("submitted_at", `${fromDate}T00:00:00`)
          .lte("submitted_at", `${toDate}T23:59:59`)
          .order("submitted_at", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as RtoRow[];
      },
    },
    {
      id: "compliance_rewards",
      title: "Safety analytics (compliance rewards)",
      description: "Form completion rewards by user and date.",
      reportType: "Compliance Rewards",
      filenamePrefix: "Compliance_Rewards",
      columns: COMPLIANCE_REWARDS_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("compliance_rewards")
          .select("user_id, date_for, forms_completed, points_awarded")
          .gte("date_for", fromDate)
          .lte("date_for", toDate)
          .order("date_for", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as ComplianceRewardRow[];
      },
    },
    {
      id: "announcement_rewards",
      title: "Safety analytics (announcement rewards)",
      description: "Safety announcement engagement claims.",
      reportType: "Announcement Rewards",
      filenamePrefix: "Announcement_Rewards",
      columns: ANNOUNCEMENT_REWARDS_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("announcement_rewards")
          .select("user_id, announcement_id, points_awarded, claimed_at")
          .gte("claimed_at", `${fromDate}T00:00:00`)
          .lte("claimed_at", `${toDate}T23:59:59`)
          .order("claimed_at", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        const rows = (data ?? []) as AnnouncementRewardRow[];
        const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
        if (userIds.length === 0) return rows;
        const { data: profiles } = await supabase
          .from("user_profiles")
          .select("user_id, full_name, email")
          .in("user_id", userIds);
        const nameByUserId = new Map<string, string>();
        for (const p of profiles ?? []) {
          const name = (p as { user_id: string; full_name: string | null; email: string | null }).full_name
            || (p as { user_id: string; full_name: string | null; email: string | null }).email
            || (p as { user_id: string }).user_id;
          nameByUserId.set((p as { user_id: string }).user_id, name);
        }
        return rows.map((r) => ({
          ...r,
          user_name: nameByUserId.get(r.user_id) ?? r.user_id,
        }));
      },
    },
    {
      id: "certifications",
      title: "Certifications data",
      description: "Certification records (completed, expired, status).",
      reportType: "Certification Records",
      filenamePrefix: "Certification_Records",
      columns: CERTIFICATION_RECORDS_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("certification_records")
          .select("id, user_id, certification_type_id, certified_at, expires_at, status, created_at")
          .gte("created_at", `${fromDate}T00:00:00`)
          .lte("created_at", `${toDate}T23:59:59`)
          .order("created_at", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as CertificationRecordRow[];
      },
    },
    {
      id: "safety_incidents",
      title: "Safety risk / incident data",
      description: "Safety incidents (OSHA recordable, severity, site).",
      reportType: "Safety Incidents",
      filenamePrefix: "Safety_Incidents",
      columns: SAFETY_INCIDENTS_COLUMNS as ExportColumn<unknown>[],
      getRowCount: (d) => d.length,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("safety_incidents")
          .select("id, incident_date, severity, description, case_number, work_site_name, created_at")
          .gte("incident_date", fromDate)
          .lte("incident_date", toDate)
          .order("incident_date", { ascending: false })
          .limit(PAGE_SIZE);
        if (error) throw new Error(error.message);
        return (data ?? []) as SafetyIncidentRow[];
      },
    },
    {
      id: "sms",
      title: "SMS Communications",
      description:
        "Unified SMS send log (live sends only; dry-runs excluded). Submission status and carrier delivery status are separate columns. Phone last-4 in preview; full E.164 in CSV only.",
      reportType: "SMS Communications",
      filenamePrefix: "SMS_Communications",
      columns: SMS_CSV_COLUMNS as ExportColumn<unknown>[],
      pdfColumns: SMS_PDF_COLUMNS as ExportColumn<unknown>[],
      previewColumns: SMS_PREVIEW_COLUMNS as ExportColumn<unknown>[],
      exportNotes: SMS_STATUS_CAVEATS,
      getRowCount: (d) => d.length,
      formatCountLabel: (count) =>
        count === 0
          ? "0 records in range (query succeeded; no SMS in this date range)."
          : `${count} record${count !== 1 ? "s" : ""} loaded.`,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("sms_message_log_compat")
          .select(
            "id, user_id, phone_e164, message_type, category, provider_status, delivery_status, delivery_status_text, opt_out_state_at_send, price, sent_at, is_dry_run"
          )
          .eq("is_dry_run", false)
          .gte("sent_at", `${fromDate}T00:00:00`)
          .lte("sent_at", `${toDate}T23:59:59.999`)
          .order("sent_at", { ascending: false })
          .limit(PAGE_SIZE);

        const loadState = classifySmsExportQueryResult({ data, error });
        if (loadState === "unavailable") {
          logger.warn("[ComplianceDataExportPanel] sms_message_log_compat unavailable", {
            message: error?.message,
            code: error?.code,
          });
          throw new SmsLogUnavailableError(
            isSmsLogColumnMissing(error) ? SMS_LOG_COLUMN_MISSING_MESSAGE : SMS_LOG_UNAVAILABLE_MESSAGE
          );
        }
        if (loadState === "error") {
          throw new Error(error?.message ?? "Failed to load SMS log");
        }

        type CompatRow = {
          id: string;
          user_id: string | null;
          phone_e164: string | null;
          message_type: string;
          category: string;
          provider_status: string | null;
          delivery_status: string | null;
          delivery_status_text: string | null;
          opt_out_state_at_send: unknown;
          price: number | null;
          sent_at: string;
        };

        const rows = (data ?? []) as CompatRow[];
        const userIds = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))];

        const profileByUserId = new Map<string, { full_name: string | null; role: string | null; email: string | null }>();
        const testUserIds = new Set<string>();

        if (userIds.length > 0) {
          const { data: profiles, error: profileError } = await supabase
            .from("app_users")
            .select("user_id, full_name, role, email")
            .in("user_id", userIds);
          if (profileError) throw new Error(profileError.message);
          for (const p of profiles ?? []) {
            const row = p as {
              user_id: string;
              full_name: string | null;
              role: string | null;
              email: string | null;
            };
            if (row.email && /@atts\.test/i.test(row.email)) {
              testUserIds.add(row.user_id);
              continue;
            }
            profileByUserId.set(row.user_id, {
              full_name: row.full_name,
              role: row.role,
              email: row.email,
            });
          }
        }

        return rows
          .filter((r) => !r.user_id || !testUserIds.has(r.user_id))
          .map((r): SmsExportRow => {
            const profile = r.user_id ? profileByUserId.get(r.user_id) : undefined;
            const phoneMasked = maskPhoneLast4(r.phone_e164);
            const recipient =
              (profile?.full_name && profile.full_name.trim()) ||
              (r.user_id ? profile?.email?.trim() || r.user_id.slice(0, 8) : phoneMasked);
            return {
              sent_at: r.sent_at,
              recipient,
              role: profile?.role ?? (r.user_id ? "—" : "static"),
              phone_e164: r.phone_e164,
              phone_masked: phoneMasked,
              message_type: r.message_type,
              category: r.category,
              provider_status: r.provider_status,
              delivery_status: r.delivery_status,
              delivery_detail: r.delivery_status_text,
              opt_out_snapshot: formatOptOutSnapshot(r.opt_out_state_at_send),
              price: r.price,
            };
          });
      },
    },
    {
      id: "sms_opt_out_events",
      title: "SMS Opt-Out Events",
      description:
        "Inbound STOP/START/HELP replies, reconciliation matches against the provider's opt-out list, and admin-entered opt-out records. Separate from SMS Communications: this is what was said to us, not what we sent. Phone last-4 in preview; full E.164 in CSV only. Defaults to the last 2 years rather than 90 days — these records are low-volume and the oldest ones matter most.",
      reportType: "SMS Opt-Out Events",
      defaultRangeDays: OPT_OUT_RANGE_DAYS,
      filenamePrefix: "SMS_Opt_Out_Events",
      columns: OPT_OUT_CSV_COLUMNS as ExportColumn<unknown>[],
      pdfColumns: OPT_OUT_PDF_COLUMNS as ExportColumn<unknown>[],
      previewColumns: OPT_OUT_PREVIEW_COLUMNS as ExportColumn<unknown>[],
      exportNotes: OPT_OUT_EXPORT_NOTES,
      getRowCount: (d) => d.length,
      formatCountLabel: (count) =>
        count === 0
          ? "0 records in range (query succeeded; no opt-out events in this date range)."
          : `${count} record${count !== 1 ? "s" : ""} loaded.`,
      fetchData: async (fromDate, toDate) => {
        const { data, error } = await supabase
          .from("sms_opt_out_events")
          .select(
            "id, phone_e164, user_id, keyword, raw_message, source, applied_operational, applied_marketing, received_at"
          )
          .gte("received_at", `${fromDate}T00:00:00`)
          .lte("received_at", `${toDate}T23:59:59.999`)
          .order("received_at", { ascending: false })
          .limit(PAGE_SIZE);

        const loadState = classifySmsExportQueryResult({ data, error });
        if (loadState === "unavailable") {
          logger.warn("[ComplianceDataExportPanel] sms_opt_out_events unavailable", {
            message: error?.message,
            code: error?.code,
          });
          throw new SmsLogUnavailableError(SMS_OPT_OUT_EVENTS_UNAVAILABLE_MESSAGE);
        }
        if (loadState === "error") {
          throw new Error(error?.message ?? "Failed to load SMS opt-out events");
        }

        type OptOutRow = {
          id: string;
          phone_e164: string | null;
          user_id: string | null;
          keyword: string;
          raw_message: string | null;
          source: string;
          applied_operational: boolean;
          applied_marketing: boolean;
          received_at: string;
        };

        const rows = (data ?? []) as OptOutRow[];
        const userIds = [...new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))];

        const profileByUserId = new Map<string, { full_name: string | null; email: string | null }>();
        const testUserIds = new Set<string>();

        if (userIds.length > 0) {
          const { data: profiles, error: profileError } = await supabase
            .from("app_users")
            .select("user_id, full_name, email")
            .in("user_id", userIds);
          if (profileError) throw new Error(profileError.message);
          for (const p of profiles ?? []) {
            const row = p as { user_id: string; full_name: string | null; email: string | null };
            if (row.email && /@atts\.test/i.test(row.email)) {
              testUserIds.add(row.user_id);
              continue;
            }
            profileByUserId.set(row.user_id, { full_name: row.full_name, email: row.email });
          }
        }

        return rows
          .filter((r) => !r.user_id || !testUserIds.has(r.user_id))
          .map((r): SmsOptOutEventRow => {
            const profile = r.user_id ? profileByUserId.get(r.user_id) : undefined;
            const phoneMasked = maskPhoneLast4(r.phone_e164);
            const recipient =
              (profile?.full_name && profile.full_name.trim()) ||
              profile?.email?.trim() ||
              phoneMasked;
            return {
              received_at: r.received_at,
              recipient,
              phone_e164: r.phone_e164,
              phone_masked: phoneMasked,
              keyword: r.keyword,
              source: r.source,
              applied_operational: r.applied_operational,
              applied_marketing: r.applied_marketing,
              raw_message: r.raw_message,
              raw_message_excerpt: excerptRawMessage(r.raw_message),
            };
          });
      },
    },
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-5 px-5 sm:px-8">
      <div className="flex items-start gap-3 border border-blueprint/30 bg-blueprint/5 p-4 text-sm leading-relaxed text-bone-2">
        <Package aria-hidden="true" className="h-5 w-5 shrink-0 text-blueprint" />
        <span>
          Load each dataset with a date range, then export as CSV or PDF. Exports are logged to the safety audit log.
        </span>
      </div>
      <div className="space-y-2">
        {sections.map((section) => {
          const range = section.defaultRangeDays
            ? getDefaultDateRange(section.defaultRangeDays)
            : defaultRange;
          return (
            <ExportSection
              key={section.id}
              config={section}
              defaultFrom={range.from}
              defaultTo={range.to}
              exportedBy={user?.email ?? "Admin"}
              onExport={onExport}
            />
          );
        })}
      </div>
    </div>
  );
}
