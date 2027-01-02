import { useCallback, useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Truck,
  Wrench,
  ClipboardList,
  Search,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  X,
  Images,
  FileSignature,
  ListChecks,
  Loader2,
  Download,
  FileSpreadsheet,
  Table,
  FileDown,
  DollarSign,
  Plus,
  Trash2,
  Package,
  Calendar,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabaseClient";
import { AdvancedPagination } from "../../../components/ui/AdvancedPagination";
import { DateRangeChips } from "../../../components/ui/QuickFilterChips";
import { DataExporter, generateFilename, type ExportMetadata } from "../../../lib/exportUtils";
import { logReportExported } from "../../../lib/safetyAuditLog";
import { useAuth } from "../../../contexts/AuthContext";

import {
  type DVIRReport,
  VEHICLE_TRAILER_ITEMS,
  AERIAL_LIFT_ITEMS,
} from "./types";
import {
  getFailedDVIRItems,
  getDVIRStatus,
  hasMechanicUpdate,
  formatDateTime,
} from "./helpers";
import { dvirExportColumns, DVIR_PDF_EXPORT_COLUMNS } from "./exportColumns";

const PANEL = "relative min-w-0 border border-line-light bg-paper text-ink";
const INSET = "min-w-0 border border-line-light bg-paper-2 p-4";
const FIELD = "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-sm text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline-ember transition-colors motion-reduce:transition-none";
const SECONDARY = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone transition-colors hover:bg-surface-2 hover:border-bone-3 focus-visible:outline-ember disabled:border-dashed motion-reduce:transition-none";
const PAPER_ACTION = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border border-line-light bg-paper px-3 py-2 text-sm text-ink transition-colors hover:bg-paper-3 hover:border-ink-2 focus-visible:outline-ember motion-reduce:transition-none";

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px !m-0 ${paper ? "text-ink-2" : "text-bone-2"}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// These shared controls keep their existing callbacks and pagination behavior.
const SHARED_CONTROL_STYLES = `
  [data-dvir-canopy] .dvir-ranges { min-width: 0; max-width: 100%; }
  [data-dvir-canopy] .dvir-ranges > div { flex-wrap: wrap; }
  [data-dvir-canopy] .dvir-ranges button {
    min-height: 44px; border: 1px solid var(--line-dark); border-radius: 0;
    background: var(--surface-1); color: var(--bone); box-shadow: none;
    font-family: var(--font-mono); font-size: 11px;
  }
  [data-dvir-canopy] .dvir-ranges button:is([class*="bg-amber"], [aria-pressed="true"]) {
    border-color: var(--ember); background: rgba(255,61,0,.1); color: var(--ember);
  }
  [data-dvir-canopy] .dvir-pagination { --canopy-disabled-text: var(--ink-2); }
  [data-dvir-canopy] .dvir-pagination :is(button, select) {
    min-height: 44px; min-width: 44px; border: 1px solid var(--line-light);
    border-radius: 0; background-color: var(--paper); color: var(--ink);
    box-shadow: none;
  }
  [data-dvir-canopy] .dvir-pagination :is(span, label, p) { color: var(--ink-2); }
  [data-dvir-canopy] .dvir-pagination button:is([class*="bg-amber"], [aria-current="page"]) {
    border-color: var(--ember); background-color: rgba(255,61,0,.1); color: var(--ember);
  }
  [data-dvir-canopy] .dvir-pagination select {
    appearance: none; padding-right: 2.25rem; color-scheme: light;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23272625' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right .75rem center;
  }
  [data-dvir-canopy] .dvir-pagination :disabled {
    border-color: var(--line-light) !important; color: var(--ink-2) !important;
  }
  @media (prefers-reduced-motion: reduce) {
    [data-dvir-canopy] *, [data-dvir-canopy] *::before, [data-dvir-canopy] *::after {
      animation: none !important; transition: none !important;
    }
  }
`;

interface DVIRTabProps {
  dvirReports: DVIRReport[];
  dvirLoading: boolean;
  dvirError: string | null;
  dvirSearch: string;
  setDvirSearch: (value: string) => void;
  dvirStatus: "failed" | "passed";
  setDvirStatus: (value: "failed" | "passed") => void;
  dvirPage: number;
  setDvirPage: (value: number) => void;
  dvirPageSize: number;
  setDvirPageSize: (value: number) => void;
  dvirDateRange: string;
  setDvirDateRange: (value: string) => void;
  dvirTotalCount: number;
  showFilters: boolean;
  isExporting: boolean;
  setIsExporting: (value: boolean) => void;
  exportSuccess: string | null;
  setExportSuccess: (value: string | null) => void;
  userEmail: string | undefined;
  debouncedDvirSearch: string;
  onRefresh: () => void;
  setDvirReports: React.Dispatch<React.SetStateAction<DVIRReport[]>>;
  getDvirPublicUrl: (path?: string | null) => string | null;
}

export function DVIRTab({
  dvirReports,
  dvirLoading,
  dvirError,
  dvirSearch,
  setDvirSearch,
  dvirStatus,
  setDvirStatus,
  dvirPage,
  setDvirPage,
  dvirPageSize,
  setDvirPageSize,
  dvirDateRange,
  setDvirDateRange,
  dvirTotalCount,
  showFilters,
  isExporting,
  setIsExporting,
  exportSuccess,
  setExportSuccess,
  userEmail,
  debouncedDvirSearch,
  onRefresh,
  setDvirReports,
  getDvirPublicUrl,
}: DVIRTabProps) {
  const { user, role } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const isStoragePath = useCallback((s: string) => /[/\\]/.test(s) || /\.(png|jpe?g|webp)$/i.test(s), []);
  
  // Selection state
  const [selectedDvirId, setSelectedDvirId] = useState<string | null>(null);

  // Form state
  const [dvirUpdateTruckNumber, setDvirUpdateTruckNumber] = useState("");
  const [dvirUpdateDate, setDvirUpdateDate] = useState("");
  const [dvirUpdateDeficiency, setDvirUpdateDeficiency] = useState("");
  const [dvirUpdateRemarks, setDvirUpdateRemarks] = useState("");
  const [dvirUpdateCost, setDvirUpdateCost] = useState("");
  const [dvirUpdateParts, setDvirUpdateParts] = useState<{ part_name: string; quantity: number; part_number: string }[]>([]);
  const [savingDvirUpdate, setSavingDvirUpdate] = useState(false);
  const [dvirSaveMessage, setDvirSaveMessage] = useState<string | null>(null);

  // Filtered data
  const filteredDvirReports = useMemo(() => {
    let filtered = dvirReports;
    if (dvirStatus === "failed") {
      filtered = filtered.filter((r) => getDVIRStatus(r) === "failed");
    } else {
      filtered = filtered.filter((r) => getDVIRStatus(r) === "passed");
    }
    if (debouncedDvirSearch.trim()) {
      const query = debouncedDvirSearch.toLowerCase();
      filtered = filtered.filter(
        (r) => r.truck_number?.toLowerCase().includes(query) || r.drivers_name?.toLowerCase().includes(query)
      );
    }
    return filtered;
  }, [dvirReports, dvirStatus, debouncedDvirSearch]);

  const failedDvirCount = useMemo(() => dvirReports.filter((r) => getDVIRStatus(r) === "failed").length, [dvirReports]);
  const passedDvirCount = useMemo(() => dvirReports.filter((r) => getDVIRStatus(r) === "passed").length, [dvirReports]);

  const selectedDvir = useMemo(() => dvirReports.find((r) => r.id === selectedDvirId) || null, [dvirReports, selectedDvirId]);

  // Populate form when selection changes
  useEffect(() => {
    if (!selectedDvir) {
      setDvirUpdateTruckNumber("");
      setDvirUpdateDate("");
      setDvirUpdateDeficiency("");
      setDvirUpdateRemarks("");
      setDvirUpdateCost("");
      setDvirUpdateParts([]);
      return;
    }
    setDvirUpdateTruckNumber(selectedDvir.mechanic_truck_number || "");
    setDvirUpdateDate(selectedDvir.mechanic_date || "");
    setDvirUpdateDeficiency(selectedDvir.deficiency_corrected || "");
    setDvirUpdateRemarks(selectedDvir.mechanic_remarks || "");
    setDvirUpdateCost(selectedDvir.mechanic_cost?.toString() || "");
    const existingParts = selectedDvir.mechanic_parts_used;
    setDvirUpdateParts(existingParts?.map(p => ({ part_name: p.part_name, quantity: p.quantity, part_number: p.part_number || "" })) || []);
  }, [selectedDvir]);

  // Parts handlers
  const handleAddDvirPart = () => {
    setDvirUpdateParts(prev => [...prev, { part_name: "", quantity: 1, part_number: "" }]);
  };
  const handleDvirPartChange = (index: number, part: { part_name: string; quantity: number; part_number: string }) => {
    setDvirUpdateParts(prev => { const newParts = [...prev]; newParts[index] = part; return newParts; });
  };
  const handleDvirPartRemove = (index: number) => {
    setDvirUpdateParts(prev => prev.filter((_, i) => i !== index));
  };

  // Save handler
  const handleSaveDvirUpdate = async () => {
    if (!selectedDvir) return;
    try {
      setSavingDvirUpdate(true);
      setDvirSaveMessage(null);
      const validParts = dvirUpdateParts.filter(p => p.part_name.trim());
      const costValue = dvirUpdateCost ? parseFloat(dvirUpdateCost) : null;
      const { error } = await supabase.from("dvir_reports").update({
        mechanic_truck_number: dvirUpdateTruckNumber || null,
        mechanic_date: dvirUpdateDate || null,
        deficiency_corrected: dvirUpdateDeficiency || null,
        mechanic_remarks: dvirUpdateRemarks || null,
        mechanic_cost: costValue,
        mechanic_parts_used: validParts.length > 0 ? validParts : null,
      }).eq("id", selectedDvir.id);
      if (error) throw error;
      setDvirReports((prev) => prev.map((r) => r.id === selectedDvir.id ? { 
        ...r, 
        mechanic_truck_number: dvirUpdateTruckNumber || null, 
        mechanic_date: dvirUpdateDate || null, 
        deficiency_corrected: dvirUpdateDeficiency || null, 
        mechanic_remarks: dvirUpdateRemarks || null,
        mechanic_cost: costValue,
        mechanic_parts_used: validParts.length > 0 ? validParts : null,
      } : r));
      setDvirSaveMessage("Fix recorded successfully!");
      setTimeout(() => setDvirSaveMessage(null), 4000);
    } catch {
      setDvirSaveMessage("Failed to save. Please try again.");
      setTimeout(() => setDvirSaveMessage(null), 4000);
    } finally {
      setSavingDvirUpdate(false);
    }
  };

  // Export handler
  const handleExportDvir = useCallback(async (exportFormat: "csv" | "excel" | "pdf") => {
    setIsExporting(true);
    setExportSuccess(null);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const exporter = new DataExporter<DVIRReport>();
      const metadata: ExportMetadata = {
        reportType: "DVIR Reports Export",
        generatedAt: new Date(),
        exportedBy: userEmail || "Unknown",
        filters: {
          "Status": dvirStatus === "failed" ? "Needs Review" : "Passed",
          "Search": debouncedDvirSearch || "None",
        },
        totalRecords: filteredDvirReports.length,
      };
      
      const filename = generateFilename("DVIR_Reports", dvirStatus);
      
      switch (exportFormat) {
        case "csv":
          exporter.exportCSV({
            data: filteredDvirReports,
            columns: dvirExportColumns,
            filename,
            metadata,
          });
          setExportSuccess("DVIR data exported to CSV!");
          break;
        case "excel":
          exporter.exportExcel({
            data: filteredDvirReports,
            columns: dvirExportColumns,
            filename: filename.replace(".csv", ".xlsx"),
            metadata,
          });
          setExportSuccess("DVIR data exported to Excel!");
          break;
        case "pdf":
          exporter.exportPDF({
            data: filteredDvirReports,
            columns: DVIR_PDF_EXPORT_COLUMNS,
            filename: filename.replace(".csv", ".pdf"),
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: `Status: ${dvirStatus === "failed" ? "Needs Review" : "Passed"}`,
            orientation: "landscape",
          });
          setExportSuccess("DVIR data exported to PDF!");
          break;
      }
      await logReportExported(
        {
          reportType: "DVIR",
          dateFrom: dvirDateRange?.split("_")[0] ?? null,
          dateTo: dvirDateRange?.split("_")[1] ?? null,
          format: exportFormat,
          totalRecords: filteredDvirReports.length,
        },
        { userId: user?.id, role: role ?? undefined }
      );
      setTimeout(() => setExportSuccess(null), 3000);
    } catch {
      // Export failed silently
    } finally {
      setIsExporting(false);
    }
  }, [filteredDvirReports, dvirStatus, debouncedDvirSearch, userEmail, setIsExporting, setExportSuccess, user?.id, role, dvirDateRange]);

  // Media entries
  const dvirMediaEntries = useMemo(() => {
    if (!selectedDvir) return [];
    const base = [
      { label: "Oil Dipstick", path: selectedDvir.oil_dipstick_path },
      { label: "Tire Photo", path: selectedDvir.tire_photo_path },
      { label: "Coolant Photo", path: selectedDvir.coolant_photo_path },
      { label: "Damage Photo", path: selectedDvir.damage_photo_path },
      { label: "Detail / Clean Truck", path: selectedDvir.detail_clean_truck_photo_path },
    ];
    return base.filter((e) => e.path).map((e) => {
      const url = getDvirPublicUrl(e.path);
      return url ? { label: e.label, url } : null;
    }).filter((e): e is { label: string; url: string } => Boolean(e));
  }, [selectedDvir, getDvirPublicUrl]);

  const dvirSignatureEntries = useMemo(() => {
    if (!selectedDvir) return [];
    const base = [
      { label: "Final Driver", path: selectedDvir.final_driver_signature },
      { label: "General Foreman", path: selectedDvir.general_foreman_signature },
      { label: "Mechanic", path: selectedDvir.mechanic_signature },
      { label: "Driver Approval", path: selectedDvir.driver_approval_signature },
    ];
    const out: { label: string; url?: string; text?: string }[] = [];
    for (const e of base) {
      const path = e.path?.trim();
      if (!path) continue;
      if (isStoragePath(path)) {
        const url = getDvirPublicUrl(path);
        if (url) out.push({ label: e.label, url });
      } else {
        out.push({ label: e.label, text: path });
      }
    }
    return out;
  }, [selectedDvir, getDvirPublicUrl, isStoragePath]);

  const dvirTotalPages = Math.max(1, Math.ceil(dvirTotalCount / dvirPageSize));

  const fade = {
    initial: prefersReducedMotion ? false as const : { opacity: 0.84 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: 0.15 },
  };

  return (
    <div data-dvir-canopy className="min-w-0 space-y-6">
      <style>{SHARED_CONTROL_STYLES}</style>
      <section aria-label="DVIR filters" className="relative border border-line-dark bg-surface-1 p-4 sm:p-5">
        <FrameTicks />
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 xl:flex-row">
            <div className="grid grid-cols-2 gap-1 border border-line-dark bg-void p-1">
              {[
                { id: "failed" as const, label: "Need Review", shortLabel: "Review", icon: AlertTriangle, count: failedDvirCount },
                { id: "passed" as const, label: "Passed", shortLabel: "Pass", icon: CheckCircle2, count: passedDvirCount },
              ].map(({ id, label, shortLabel, icon: Icon, count }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setDvirStatus(id); setDvirPage(1); }}
                  aria-pressed={dvirStatus === id}
                  className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 border px-3 py-2 text-sm transition-colors motion-reduce:transition-none ${dvirStatus === id ? "border-ember bg-ember/10 text-ember" : "border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone"}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{label}</span><span className="sm:hidden">{shortLabel}</span>
                  <span className="border border-current px-1.5 py-0.5 font-mono text-[11px]">{count}</span>
                </button>
              ))}
            </div>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
              <input type="text" placeholder="Search truck # or driver name..." aria-label="Search truck number or driver name" value={dvirSearch}
                onChange={(e) => { setDvirSearch(e.target.value); setDvirPage(1); }}
                className={`${FIELD} h-full pl-10 pr-12`} />
              {dvirSearch && (
                <button type="button" onClick={() => { setDvirSearch(""); setDvirPage(1); }} aria-label="Clear search"
                  className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-ink-2 hover:text-ink focus-visible:outline-ember">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onRefresh} disabled={dvirLoading} title="Refresh data" aria-label="Refresh data" className={SECONDARY}>
                <RefreshCw className={`h-4 w-4 ${dvirLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
              </button>
              <div className="group relative">
                <button type="button" disabled={isExporting || filteredDvirReports.length === 0} className={SECONDARY}>
                  {isExporting ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                  <span>Export</span><ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="invisible absolute left-0 top-full z-20 w-44 pt-2 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 motion-reduce:transition-none xl:left-auto xl:right-0">
                  <div className="relative border border-line-dark bg-surface-1 p-1">
                    <FrameTicks />
                    <button type="button" onClick={() => handleExportDvir("csv")} disabled={isExporting} aria-label="Export DVIR as CSV" className={`${SECONDARY} w-full justify-start border-transparent`}><FileSpreadsheet className="h-4 w-4" aria-hidden />CSV</button>
                    <button type="button" onClick={() => handleExportDvir("excel")} disabled={isExporting} aria-label="Export DVIR as Excel" className={`${SECONDARY} w-full justify-start border-x-transparent border-b-transparent`}><Table className="h-4 w-4" aria-hidden />Excel</button>
                    <button type="button" onClick={() => handleExportDvir("pdf")} disabled={isExporting} aria-label="Export DVIR as PDF" className={`${SECONDARY} w-full justify-start border-x-transparent border-b-transparent`}><FileDown className="h-4 w-4" aria-hidden />PDF</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <AnimatePresence initial={false}>
            {showFilters && (
              <motion.div key="date-filters" {...fade} className="flex min-w-0 flex-col gap-3 border-t border-line-dark pt-4">
                <p className="type-instrument flex items-center gap-2 text-bone-2"><Calendar className="h-4 w-4" aria-hidden="true" />Date Range:</p>
                <div className="dvir-ranges">
                  <DateRangeChips activeRange={dvirDateRange} onRangeChange={(range) => { setDvirDateRange(range); setDvirPage(1); }} variant="amber" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence initial={false}>
          {exportSuccess && <motion.div key="export-success" {...fade} role="status" className="mt-4 flex items-center gap-3 border border-line-dark bg-surface-2 px-4 py-3 text-sm text-bone"><span className="h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden="true" /><CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />{exportSuccess}</motion.div>}
        </AnimatePresence>
      </section>

      {dvirLoading && (
        <div role="status" aria-label="Loading DVIR reports" className={`${PANEL} space-y-3 p-5`}>
          <FrameTicks paper /><span className="type-instrument text-ink-2">Loading DVIR reports</span>
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="flex min-h-16 items-center gap-4 border border-line-light bg-paper-2 px-4"><span className="h-3 w-3 bg-ink/20" /><span className="h-3 w-1/3 bg-ink/20" /><span className="ml-auto h-3 w-1/5 bg-ink/20" /></div>)}
        </div>
      )}
      {dvirError && <div role="alert" className="relative border border-danger bg-surface-1 px-5 py-4 text-sm text-bone"><FrameTicks /><AlertTriangle className="mb-2 h-5 w-5 text-danger" aria-hidden="true" />{dvirError}</div>}
      {!dvirLoading && !dvirError && (
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-3">
          <section aria-label="DVIR reports" className={`${PANEL} flex flex-col`}>
            <FrameTicks paper />
            <div className="flex items-center gap-3 border-b border-line-light px-4 py-4">
              <span className={`h-2 w-2 shrink-0 rounded-full ${dvirStatus === "failed" ? "bg-danger" : "bg-verdant-500"}`} aria-hidden="true" />
              <h2 className="type-instrument text-ink">{dvirStatus === "failed" ? "Need Review" : "Passed"}</h2>
              <span className="ml-auto border border-line-light px-2 py-1 font-mono text-[11px] text-ink">{filteredDvirReports.length}</span>
            </div>
            <div className="max-h-[420px] flex-1 overflow-y-auto">
              {filteredDvirReports.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center border border-line-light bg-paper-2 text-ink-2">
                    {dvirSearch ? <Search className="h-6 w-6" aria-hidden="true" /> : dvirStatus === "failed" ? <CheckCircle2 className="h-6 w-6" aria-hidden="true" /> : <ClipboardList className="h-6 w-6" aria-hidden="true" />}
                  </div>
                  <p className="type-novel text-xl text-ink">{dvirSearch ? "No matches found" : dvirStatus === "failed" ? "All clear!" : "No records"}</p>
                  <p className="mt-2 text-sm text-ink-2">{dvirSearch ? "Try a different search term" : dvirStatus === "failed" ? "No DVIRs need review" : "No passed DVIRs yet"}</p>
                </div>
              ) : filteredDvirReports.map((report) => {
                const { allFails } = getFailedDVIRItems(report);
                const status = getDVIRStatus(report);
                const mechanicFlag = hasMechanicUpdate(report);
                const isSelected = report.id === selectedDvirId;
                return (
                  <button key={report.id} type="button" onClick={() => setSelectedDvirId(isSelected ? null : report.id)} aria-pressed={isSelected}
                    className={`group flex min-h-20 w-full min-w-0 items-start gap-3 border px-4 py-4 text-left transition-colors motion-reduce:transition-none ${isSelected ? "relative border-ember bg-ember/10 text-ember" : "border-x-transparent border-b-line-light border-t-transparent bg-paper text-ink hover:bg-paper-2"}`}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${status === "failed" ? "bg-danger" : "bg-verdant-500"}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="break-words text-sm font-semibold">{report.truck_number || "N/A"}</span>
                        {mechanicFlag && <span className="type-instrument inline-flex items-center gap-1 border border-line-light px-1.5 py-1 text-ink"><CheckCircle2 className="h-3 w-3" aria-hidden="true" />Fixed</span>}
                      </div>
                      <p className="mt-2 break-words text-sm text-ink-2">{report.drivers_name || "Unknown"}</p>
                      <p className="mt-1 font-mono text-[11px] leading-relaxed text-ink-2">{formatDateTime(report.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {allFails.length > 0 && <span className="border border-danger/50 px-2 py-1 font-mono text-[11px] text-ink">{allFails.length}</span>}
                      <ChevronRight className={`h-4 w-4 ${isSelected ? "rotate-90 text-ember" : "text-ink-2"}`} aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
            {dvirTotalCount > 0 && (
              <div className="dvir-pagination min-w-0 border-t border-line-light bg-paper-2 px-3 py-3">
                <AdvancedPagination currentPage={dvirPage} totalPages={dvirTotalPages} totalItems={dvirTotalCount} pageSize={dvirPageSize} onPageChange={setDvirPage}
                  onPageSizeChange={(size) => { setDvirPageSize(size); setDvirPage(1); }} pageSizeOptions={[10, 15, 25, 50]} variant="amber" compact />
              </div>
            )}
          </section>

          <div className="min-w-0 lg:col-span-2">
            <AnimatePresence initial={false} mode="wait">
              {!selectedDvir ? (
                <motion.div key="empty-state" {...fade} className="relative flex min-h-[300px] flex-col items-center justify-center border border-line-dark bg-surface-1 px-5 py-8 text-center">
                  <FrameTicks />
                  <ClipboardList className="mb-5 h-10 w-10 text-bone-2" aria-hidden="true" />
                  <h2 className="type-novel text-2xl text-bone">Select a DVIR Report</h2>
                  <p className="mt-3 max-w-sm text-sm leading-relaxed text-bone-2">Choose a report from the list to view details and record fixes</p>
                </motion.div>
              ) : (
                <motion.div key={selectedDvirId} {...fade} className="min-w-0 space-y-6">
                  <section aria-label="Report Details" className={PANEL}>
                    <FrameTicks paper />
                    <div className="border-b border-line-dark bg-surface-1 px-5 py-5 text-bone">
                      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3">
                          <Truck className="mt-1 h-6 w-6 shrink-0 text-bone-2" aria-hidden="true" />
                          <div className="min-w-0">
                            <h2 className="type-novel break-words text-2xl text-bone">Truck {selectedDvir.truck_number || "N/A"}</h2>
                            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-bone-2">
                              <span className="break-words">{selectedDvir.drivers_name || "Unknown"}</span>
                              <span className="font-mono text-[11px] leading-5">{selectedDvir.mileage?.toLocaleString() || "—"} mi</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          {hasMechanicUpdate(selectedDvir) && <span className="type-instrument inline-flex items-center gap-2 border border-line-dark px-2 py-2 text-bone"><Wrench className="h-3.5 w-3.5" aria-hidden="true" />Fixed</span>}
                          <span className="type-instrument inline-flex items-center gap-2 border border-line-dark px-2 py-2 text-bone">
                            <span className={`h-1.5 w-1.5 rounded-full ${getDVIRStatus(selectedDvir) === "failed" ? "bg-danger" : "bg-verdant-500"}`} aria-hidden="true" />
                            {getDVIRStatus(selectedDvir) === "failed" ? <><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />Needs Review</> : <><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />Passed</>}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-5 px-4 py-5 sm:px-5">
                      {(() => {
                        const { vehicleFails, aerialFails, allFails } = getFailedDVIRItems(selectedDvir);
                        if (allFails.length === 0) {
                          return <div className={`${INSET} flex items-start gap-3`}><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden="true" /><div><p className="font-semibold text-ink">All items passed inspection</p><p className="mt-1 text-sm text-ink-2">No issues detected during review</p></div></div>;
                        }
                        return (
                          <div className="space-y-4">
                            <div className="flex items-start gap-3 border border-danger/50 bg-paper-2 p-4">
                              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
                              <div><p className="font-semibold text-ink">{allFails.length} Failed Item{allFails.length !== 1 ? "s" : ""}</p><p className="mt-1 text-sm text-ink-2">Requires mechanic attention</p></div>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                              {vehicleFails.length > 0 && <div className={`${INSET} max-h-48 overflow-y-auto`}><h3 className="type-instrument mb-3 text-ink-2">Vehicle / Trailer</h3><ul className="space-y-2">{vehicleFails.map((label) => <li key={label} className="flex items-start gap-2 text-sm text-ink"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-danger" aria-hidden="true" />{label}</li>)}</ul></div>}
                              {aerialFails.length > 0 && <div className={`${INSET} max-h-48 overflow-y-auto`}><h3 className="type-instrument mb-3 text-ink-2">Aerial Lift</h3><ul className="space-y-2">{aerialFails.map((label) => <li key={label} className="flex items-start gap-2 text-sm text-ink"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-danger" aria-hidden="true" />{label}</li>)}</ul></div>}
                            </div>
                          </div>
                        );
                      })()}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className={INSET}><h3 className="type-instrument mb-3 flex items-center gap-2 text-ink-2"><ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />Driver Notes</h3><p className="line-clamp-2 break-words text-sm text-ink">{selectedDvir.notes?.trim() || "No notes provided"}</p></div>
                        <div className={INSET}><h3 className="type-instrument mb-3 flex items-center gap-2 text-ink-2"><Truck className="h-3.5 w-3.5" aria-hidden="true" />Vehicle Info</h3><div className="grid gap-2 text-sm text-ink-2"><p className="break-words">Chipper: <span className="font-semibold text-ink">{selectedDvir.chipper_number || "—"}</span></p><p className="break-words">Trailer: <span className="font-semibold text-ink">{selectedDvir.trailer_number || "—"}</span></p></div></div>
                      </div>
                      {hasMechanicUpdate(selectedDvir) && (
                        <div className={INSET}>
                          <h3 className="type-instrument mb-3 flex items-center gap-2 text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden="true" /><Wrench className="h-3.5 w-3.5" aria-hidden="true" />Mechanic Fix Applied</h3>
                          <p className="break-words font-semibold text-ink">{selectedDvir.deficiency_corrected || "—"}</p>
                          {selectedDvir.mechanic_remarks && <p className="mt-3 break-words border-t border-line-light pt-3 text-sm text-ink-2">Remarks: {selectedDvir.mechanic_remarks}</p>}
                          {selectedDvir.mechanic_date && <p className="mt-2 font-mono text-[11px] text-ink-2">Date: {selectedDvir.mechanic_date}</p>}
                        </div>
                      )}
                      <details className="group min-w-0 border border-line-light">
                        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 bg-paper-2 px-4 py-3 text-sm font-semibold text-ink hover:bg-paper-3"><span className="flex items-center gap-2"><ListChecks className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />Full Checklist Review</span><ChevronRight className="h-4 w-4 shrink-0 group-open:rotate-90" aria-hidden="true" /></summary>
                        <div className="grid gap-3 p-3 sm:grid-cols-2">
                          <div className={INSET}><h3 className="type-instrument mb-3 text-ink-2">Vehicle / Trailer</h3><div className="max-h-52 space-y-1 overflow-y-auto">
                            {VEHICLE_TRAILER_ITEMS.map((item) => {
                              const value = selectedDvir.vehicle_trailer_checklist?.[item.id];
                              const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                              return <div key={item.id} className="flex items-start justify-between gap-3 border-b border-line-light py-2 text-sm text-ink"><span>{item.label}</span><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${status === "pass" ? "bg-verdant-500" : status === "fail" ? "bg-danger" : status === "na" ? "bg-ink-2" : "bg-ink-3"}`} aria-label={status} /></div>;
                            })}
                          </div></div>
                          <div className={INSET}><h3 className="type-instrument mb-3 text-ink-2">Aerial Lift</h3><div className="max-h-52 space-y-1 overflow-y-auto">
                            {AERIAL_LIFT_ITEMS.map((item) => {
                              const value = selectedDvir.aerial_checklist?.[item.id];
                              const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                              return <div key={item.id} className="flex items-start justify-between gap-3 border-b border-line-light py-2 text-sm text-ink"><span>{item.label}</span><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${status === "pass" ? "bg-verdant-500" : status === "fail" ? "bg-danger" : status === "na" ? "bg-ink-2" : "bg-ink-3"}`} aria-label={status} /></div>;
                            })}
                          </div></div>
                        </div>
                      </details>
                      <details className="group min-w-0 border border-line-light">
                        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 bg-paper-2 px-4 py-3 text-sm font-semibold text-ink hover:bg-paper-3"><span className="flex items-center gap-2"><Images className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />Photos ({dvirMediaEntries.length})</span><ChevronRight className="h-4 w-4 shrink-0 group-open:rotate-90" aria-hidden="true" /></summary>
                        {dvirMediaEntries.length === 0 ? <p className="px-4 py-3 text-sm text-ink-2">No photos uploaded</p> : <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3">{dvirMediaEntries.map((media) => <a key={media.label} href={media.url} target="_blank" rel="noopener noreferrer" className="block min-w-0 border border-line-light bg-paper-2 hover:border-ink-2"><img loading="lazy" src={media.url} alt={media.label} className="h-24 w-full object-cover" /><div className="truncate px-2 py-3 text-xs text-ink">{media.label}</div></a>)}</div>}
                      </details>
                      <details className="group min-w-0 border border-line-light">
                        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 bg-paper-2 px-4 py-3 text-sm font-semibold text-ink hover:bg-paper-3"><span className="flex items-center gap-2"><FileSignature className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />Signatures ({dvirSignatureEntries.length})</span><ChevronRight className="h-4 w-4 shrink-0 group-open:rotate-90" aria-hidden="true" /></summary>
                        {dvirSignatureEntries.length === 0 ? <p className="px-4 py-3 text-sm text-ink-2">No signatures</p> : <div className="grid gap-3 p-3 sm:grid-cols-2">{dvirSignatureEntries.map((sig) => "url" in sig && sig.url ? <a key={sig.label} href={sig.url} target="_blank" rel="noopener noreferrer" className="min-w-0 border border-line-light bg-paper-2 p-3 hover:border-ink-2"><div className="type-instrument mb-2 text-ink-2">{sig.label}</div><img loading="lazy" src={sig.url} alt={sig.label} className="h-20 w-full bg-paper object-contain" /></a> : <div key={sig.label} className={INSET}><div className="type-instrument mb-2 text-ink-2">{sig.label}</div><p className="break-words text-sm text-ink">{sig.text ?? "—"}</p></div>)}</div>}
                      </details>
                    </div>
                  </section>

                  <section aria-label="Record Mechanic Fix" className={`${PANEL} [--canopy-disabled-text:var(--ink-2)]`}>
                    <FrameTicks paper />
                    <div className="flex items-start gap-3 border-b border-line-light bg-paper-2 px-5 py-5">
                      <Wrench className="mt-1 h-5 w-5 shrink-0 text-ink-2" aria-hidden="true" />
                      <div><h2 className="type-novel text-2xl text-ink">Record Mechanic <span className="type-editorial-alt">Fix</span></h2><p className="mt-2 text-sm text-ink-2">Document repair work and parts used</p></div>
                    </div>
                    <div className="space-y-5 px-4 py-5 sm:px-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div><label htmlFor="dvir-fix-truck" className="type-instrument mb-2 block text-ink-2">Truck #</label><input id="dvir-fix-truck" value={dvirUpdateTruckNumber} onChange={(e) => setDvirUpdateTruckNumber(e.target.value)} placeholder="e.g., 101" className={FIELD} /></div>
                        <div><label htmlFor="dvir-fix-date" className="type-instrument mb-2 block text-ink-2">Date</label><div className="relative group"><ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" /><input id="dvir-fix-date" type="date" value={dvirUpdateDate} onChange={(e) => setDvirUpdateDate(e.target.value)} className={`${FIELD} pr-9 [color-scheme:light]`} /></div></div>
                      </div>
                      <div><label htmlFor="dvir-fix-applied" className="type-instrument mb-2 block text-ink-2">Fix Applied <span className="text-[#9D2026]">*</span></label><textarea id="dvir-fix-applied" value={dvirUpdateDeficiency} onChange={(e) => setDvirUpdateDeficiency(e.target.value)} rows={2} placeholder="What was done? E.g., Replaced brake pads..." className={`${FIELD} resize-y`} /></div>
                      <div><label htmlFor="dvir-fix-cost" className="type-instrument mb-2 block text-ink-2">Repair Cost <span>(Optional)</span></label><div className="relative"><DollarSign className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-2" aria-hidden="true" /><input id="dvir-fix-cost" type="number" step="0.01" min="0" value={dvirUpdateCost} onChange={(e) => setDvirUpdateCost(e.target.value)} placeholder="0.00" className={`${FIELD} pl-10`} /></div></div>

                      <div>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                          <span className="type-instrument text-ink-2">Parts Used <span>(Optional)</span></span>
                          <button type="button" onClick={handleAddDvirPart} className={PAPER_ACTION}><Plus className="h-4 w-4" aria-hidden="true" />Add Part</button>
                        </div>
                        <AnimatePresence initial={false} mode="popLayout">
                          {dvirUpdateParts.length > 0 ? (
                            <motion.div key="parts-list" {...fade} className="space-y-3">
                              {dvirUpdateParts.map((part, index) => (
                                <div key={index} className="flex min-w-0 items-start gap-2 border border-line-light bg-paper-2 p-3">
                                  <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                                    <input type="text" placeholder="Part name" aria-label={`Part ${index + 1} name`} value={part.part_name} onChange={(e) => handleDvirPartChange(index, { ...part, part_name: e.target.value })} className={`${FIELD} col-span-2`} />
                                    <input type="number" placeholder="Qty" aria-label={`Part ${index + 1} quantity`} min={1} value={part.quantity || ""} onChange={(e) => handleDvirPartChange(index, { ...part, quantity: parseInt(e.target.value) || 1 })} className={FIELD} />
                                    <input type="text" placeholder="Part #" aria-label={`Part ${index + 1} number`} value={part.part_number || ""} onChange={(e) => handleDvirPartChange(index, { ...part, part_number: e.target.value })} className={FIELD} />
                                  </div>
                                  <button type="button" onClick={() => handleDvirPartRemove(index)} aria-label={`Remove part ${index + 1}`} className="flex h-11 w-11 shrink-0 items-center justify-center border border-danger/40 text-[#9D2026] hover:bg-danger/10 focus-visible:outline-ember"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                                </div>
                              ))}
                            </motion.div>
                          ) : <motion.div key="no-parts" {...fade} className="border border-dashed border-line-light bg-paper-2 px-4 py-6 text-center"><Package className="mx-auto mb-3 h-8 w-8 text-ink-2" aria-hidden="true" /><p className="text-sm text-ink-2">No parts added yet</p></motion.div>}
                        </AnimatePresence>
                      </div>
                      <div><label htmlFor="dvir-fix-notes" className="type-instrument mb-2 block text-ink-2">Additional Notes <span>(Optional)</span></label><textarea id="dvir-fix-notes" value={dvirUpdateRemarks} onChange={(e) => setDvirUpdateRemarks(e.target.value)} rows={2} placeholder="Any additional details..." className={`${FIELD} resize-y`} /></div>
                      <AnimatePresence initial={false}>
                        {dvirSaveMessage && (
                          <motion.div key="save-message" {...fade} role={dvirSaveMessage.includes("success") ? "status" : "alert"} className={`flex items-start gap-3 border px-4 py-3 text-sm ${dvirSaveMessage.includes("success") ? "border-line-light bg-paper-2 text-ink" : "border-danger bg-paper-2 text-[#9D2026]"}`}>
                            {dvirSaveMessage.includes("success") ? <><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden="true" /><CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" /></> : <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />}{dvirSaveMessage}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      <button type="button" onClick={handleSaveDvirUpdate} disabled={savingDvirUpdate}
                        className="cta-ember cta-shape-leaf inline-flex min-h-11 w-full items-center justify-center gap-3 border px-4 py-4 text-sm font-semibold focus-visible:outline-ember disabled:border-dashed motion-reduce:transition-none">
                        {savingDvirUpdate ? <><Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />Saving...</> : <><CheckCircle2 className="h-5 w-5" aria-hidden="true" />Save Mechanic Update</>}
                      </button>
                    </div>
                  </section>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
}
