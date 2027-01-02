import { useCallback, useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from "framer-motion";
import {
  Wrench,
  ClipboardList,
  Search,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  X,
  Camera,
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
import TableSkeleton from "../../../components/skeletons/TableSkeleton";
import CardListSkeleton from "../../../components/skeletons/CardListSkeleton";
import { AdvancedPagination } from "../../../components/ui/AdvancedPagination";
import { DateRangeChips } from "../../../components/ui/QuickFilterChips";
import { DataExporter, generateFilename, type ExportMetadata } from "../../../lib/exportUtils";
import { logReportExported } from "../../../lib/safetyAuditLog";
import { useAuth } from "../../../contexts/AuthContext";

import {
  type EquipmentInspection,
  GENERAL_EQUIPMENT_ITEMS,
  EQUIPMENT_TYPE_OPTIONS,
} from "./types";
import {
  inspectionHasFailures,
  getSpecificItems,
} from "./helpers";
import {
  listItemVariants,
  listItemVariantsReduced,
  detailTransition,
  detailTransitionReduced,
} from "../../../lib/animationVariants";
import { equipmentExportColumns, EQUIPMENT_PDF_EXPORT_COLUMNS } from "./exportColumns";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface EquipmentTabProps {
  equipmentInspections: EquipmentInspection[];
  equipmentLoading: boolean;
  equipmentError: string | null;
  equipmentSearch: string;
  setEquipmentSearch: (value: string) => void;
  equipmentStatus: "attention" | "all" | "passed";
  setEquipmentStatus: (value: "attention" | "all" | "passed") => void;
  equipmentType: string;
  setEquipmentType: (value: string) => void;
  equipmentPage: number;
  setEquipmentPage: (value: number) => void;
  equipmentPageSize: number;
  setEquipmentPageSize: (value: number) => void;
  equipmentDateRange: string;
  setEquipmentDateRange: (value: string) => void;
  equipmentTotalCount: number;
  showFilters: boolean;
  isExporting: boolean;
  setIsExporting: (value: boolean) => void;
  exportSuccess: string | null;
  setExportSuccess: (value: string | null) => void;
  userEmail: string | undefined;
  debouncedEquipmentSearch: string;
  onRefresh: () => void;
  setEquipmentInspections: React.Dispatch<React.SetStateAction<EquipmentInspection[]>>;
  getEquipmentPublicUrl: (path?: string | null) => string | null;
}

export function EquipmentTab({
  equipmentInspections,
  equipmentLoading,
  equipmentError,
  equipmentSearch,
  setEquipmentSearch,
  equipmentStatus,
  setEquipmentStatus,
  equipmentType,
  setEquipmentType,
  equipmentPage,
  setEquipmentPage,
  equipmentPageSize,
  setEquipmentPageSize,
  equipmentDateRange,
  setEquipmentDateRange,
  equipmentTotalCount,
  showFilters,
  isExporting,
  setIsExporting,
  exportSuccess,
  setExportSuccess,
  userEmail,
  debouncedEquipmentSearch,
  onRefresh,
  setEquipmentInspections,
  getEquipmentPublicUrl,
}: EquipmentTabProps) {
  const { user, role } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  // Selection state
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);

  // Form state
  const [equipmentMechanicNotes, setEquipmentMechanicNotes] = useState("");
  const [equipmentUpdateCost, setEquipmentUpdateCost] = useState("");
  const [equipmentUpdateParts, setEquipmentUpdateParts] = useState<{ part_name: string; quantity: number; part_number: string }[]>([]);
  const [savingEquipmentFix, setSavingEquipmentFix] = useState(false);
  const [equipmentSaveMessage, setEquipmentSaveMessage] = useState<string | null>(null);

  // Filtered data
  const filteredEquipmentInspections = useMemo(() => {
    let filtered = equipmentInspections;
    if (equipmentStatus === "attention") {
      filtered = filtered.filter((i) => inspectionHasFailures(i));
    } else if (equipmentStatus === "passed") {
      filtered = filtered.filter((i) => !inspectionHasFailures(i));
    }
    return filtered;
  }, [equipmentInspections, equipmentStatus]);

  const selectedEquipment = useMemo(() => equipmentInspections.find((i) => i.id === selectedEquipmentId) || null, [equipmentInspections, selectedEquipmentId]);

  // Populate form when selection changes
  useEffect(() => {
    if (!selectedEquipment) {
      setEquipmentMechanicNotes("");
      setEquipmentUpdateCost("");
      setEquipmentUpdateParts([]);
      return;
    }
    setEquipmentMechanicNotes(selectedEquipment.mechanic_fixes || "");
    setEquipmentUpdateCost(selectedEquipment.mechanic_cost?.toString() || "");
    const existingParts = selectedEquipment.mechanic_parts_used;
    setEquipmentUpdateParts(existingParts?.map(p => ({ part_name: p.part_name, quantity: p.quantity, part_number: p.part_number || "" })) || []);
  }, [selectedEquipment]);

  // Parts handlers
  const handleAddEquipmentPart = () => {
    setEquipmentUpdateParts(prev => [...prev, { part_name: "", quantity: 1, part_number: "" }]);
  };
  const handleEquipmentPartChange = (index: number, part: { part_name: string; quantity: number; part_number: string }) => {
    setEquipmentUpdateParts(prev => { const newParts = [...prev]; newParts[index] = part; return newParts; });
  };
  const handleEquipmentPartRemove = (index: number) => {
    setEquipmentUpdateParts(prev => prev.filter((_, i) => i !== index));
  };

  // Save handler
  const handleSaveEquipmentFix = async () => {
    if (!selectedEquipment) return;
    try {
      setSavingEquipmentFix(true);
      setEquipmentSaveMessage(null);
      const validParts = equipmentUpdateParts.filter(p => p.part_name.trim());
      const costValue = equipmentUpdateCost ? parseFloat(equipmentUpdateCost) : null;
      const { error } = await supabase.from("daily_equipment_inspections").update({
        mechanic_fixes: equipmentMechanicNotes.trim() || null,
        last_mechanic_updated_at: new Date().toISOString(),
        mechanic_cost: costValue,
        mechanic_parts_used: validParts.length > 0 ? validParts : null,
      }).eq("id", selectedEquipment.id);
      if (error) throw error;
      setEquipmentInspections((prev) => prev.map((i) => i.id === selectedEquipment.id ? {
        ...i,
        mechanic_fixes: equipmentMechanicNotes.trim() || null,
        last_mechanic_updated_at: new Date().toISOString(),
        mechanic_cost: costValue,
        mechanic_parts_used: validParts.length > 0 ? validParts : null,
      } : i));
      setEquipmentSaveMessage("Fix recorded successfully!");
      setTimeout(() => setEquipmentSaveMessage(null), 4000);
    } catch {
      setEquipmentSaveMessage("Failed to save. Please try again.");
      setTimeout(() => setEquipmentSaveMessage(null), 4000);
    } finally {
      setSavingEquipmentFix(false);
    }
  };

  // Export handler
  const handleExportEquipment = useCallback(async (exportFormat: "csv" | "excel" | "pdf") => {
    setIsExporting(true);
    setExportSuccess(null);

    try {
      await new Promise(resolve => setTimeout(resolve, 200));

      const exporter = new DataExporter<EquipmentInspection>();
      const metadata: ExportMetadata = {
        reportType: "Equipment Inspections Export",
        generatedAt: new Date(),
        exportedBy: userEmail || "Unknown",
        filters: {
          "Status": equipmentStatus === "attention" ? "Needs Attention" : equipmentStatus === "passed" ? "Passed" : "All",
          "Type": equipmentType || "All Types",
          "Search": debouncedEquipmentSearch || "None",
        },
        totalRecords: filteredEquipmentInspections.length,
      };

      const filename = generateFilename("Equipment_Inspections", equipmentType || equipmentStatus);

      switch (exportFormat) {
        case "csv":
          exporter.exportCSV({
            data: filteredEquipmentInspections,
            columns: equipmentExportColumns,
            filename,
            metadata,
          });
          setExportSuccess("Equipment data exported to CSV!");
          break;
        case "excel":
          exporter.exportExcel({
            data: filteredEquipmentInspections,
            columns: equipmentExportColumns,
            filename: filename.replace(".csv", ".xlsx"),
            metadata,
          });
          setExportSuccess("Equipment data exported to Excel!");
          break;
        case "pdf":
          exporter.exportPDF({
            data: filteredEquipmentInspections,
            columns: EQUIPMENT_PDF_EXPORT_COLUMNS,
            filename: filename.replace(".csv", ".pdf"),
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: equipmentType ? `Type: ${equipmentType}` : "All Equipment Types",
            orientation: "landscape",
          });
          setExportSuccess("Equipment data exported to PDF!");
          break;
      }
      await logReportExported(
        {
          reportType: "Equipment",
          dateFrom: equipmentDateRange?.split("_")[0] ?? null,
          dateTo: equipmentDateRange?.split("_")[1] ?? null,
          format: exportFormat,
          totalRecords: filteredEquipmentInspections.length,
        },
        { userId: user?.id, role: role ?? undefined }
      );
      setTimeout(() => setExportSuccess(null), 3000);
    } catch {
      // Export failed silently
    } finally {
      setIsExporting(false);
    }
  }, [filteredEquipmentInspections, equipmentStatus, equipmentType, debouncedEquipmentSearch, userEmail, setIsExporting, setExportSuccess, user?.id, role, equipmentDateRange]);

  // Photo entries
  const equipmentPhotoEntries = useMemo(() => {
    if (!selectedEquipment) return [];
    const photos = [
      { label: "Overview", path: selectedEquipment.overview_photo_path },
      { label: "Damage / Wear", path: selectedEquipment.damage_photo_path },
      { label: "Attachments / Teeth", path: selectedEquipment.attachments_photo_path },
      { label: "Hydraulic Fluid", path: selectedEquipment.hydraulic_photo_path },
    ];
    return photos.filter((p) => p.path).map((p) => {
      const url = getEquipmentPublicUrl(p.path);
      return url ? { label: p.label, url } : null;
    }).filter((p): p is { label: string; url: string } => Boolean(p));
  }, [selectedEquipment, getEquipmentPublicUrl]);

  const equipmentTotalPages = Math.max(1, Math.ceil(equipmentTotalCount / equipmentPageSize));

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.15 }}>
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-4 text-bone">
      {/* EQUIPMENT FILTER BAR */}
      <div>
        <motion.div
          layout={!prefersReducedMotion}
          className="relative border border-line-dark bg-surface-1 p-4"
        >
          <FrameTicks />
          <div className="flex flex-col gap-4">
            {/* Primary filters row */}
            <div className="flex min-w-0 flex-col gap-3 xl:flex-row">
              {/* Status dropdown */}
              <div className="relative">
                <select
                  value={equipmentStatus}
                  onChange={(e) => { setEquipmentStatus(e.target.value as typeof equipmentStatus); setEquipmentPage(1); }}
                  className="w-full xl:w-auto px-4 py-3 appearance-none cursor-pointer pr-9 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm"
                >
                  <option value="attention">🔴 Needs Attention</option>
                  <option value="all">📋 All Inspections</option>
                  <option value="passed">✅ Passed Only</option>
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2 pointer-events-none" />
              </div>

              {/* Type dropdown */}
              <div className="relative">
                <select
                  value={equipmentType}
                  onChange={(e) => { setEquipmentType(e.target.value); setEquipmentPage(1); }}
                  className="w-full xl:w-auto px-4 py-3 appearance-none cursor-pointer pr-9 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm"
                >
                  <option value="">All Equipment Types</option>
                  {EQUIPMENT_TYPE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2 pointer-events-none" />
              </div>

              {/* Search */}
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
                <input
                  value={equipmentSearch}
                  onChange={(e) => { setEquipmentSearch(e.target.value); setEquipmentPage(1); }}
                  placeholder="Search equipment # or operator..."
                  className="w-full pl-11 pr-11 py-3 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm"
                />
                {equipmentSearch && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    onClick={() => { setEquipmentSearch(""); setEquipmentPage(1); }}
                    className="absolute right-0 top-1/2 -translate-y-1/2 text-ink-2 hover:text-ink transition-colors p-1.5 rounded-none hover:bg-paper min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </motion.button>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <motion.button
                  onClick={onRefresh}
                  disabled={equipmentLoading}
                  className="p-3 rounded-none border border-line-dark text-bone disabled:opacity-50 transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border disabled:border-dashed disabled:border-line-dark hover:bg-surface-2"
                  title="Refresh data"
                >
                  <RefreshCw className={`w-4 h-4 ${equipmentLoading ? "motion-safe:animate-spin" : ""}`} />
                </motion.button>

                {/* Export Dropdown */}
                <div className="relative group">
                  <motion.button
                    disabled={isExporting || filteredEquipmentInspections.length === 0}
                    className="inline-flex items-center gap-2 px-4 py-3 rounded-none border border-line-dark text-bone text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border disabled:border-dashed disabled:border-line-dark hover:bg-surface-2"
                  >
                    {isExporting ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" /> : <Download className="w-4 h-4" />}
                    <span className="hidden sm:inline">Export</span>
                  </motion.button>
                  <div className="absolute right-0 top-full mt-2 w-40 bg-surface-1 border border-line-dark rounded-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:visible group-focus-within:opacity-100 transition-colors z-20 overflow-hidden">
                    <button type="button" onClick={() => handleExportEquipment("csv")} disabled={isExporting} aria-label="Export equipment as CSV" className="w-full flex items-center gap-3 px-4 py-3 text-sm text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50">
                      <FileSpreadsheet className="w-4 h-4 text-bone-2" aria-hidden /> CSV
                    </button>
                    <button type="button" onClick={() => handleExportEquipment("excel")} disabled={isExporting} aria-label="Export equipment as Excel" className="w-full flex items-center gap-3 px-4 py-3 text-sm text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors border-t border-line-dark min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50">
                      <Table className="w-4 h-4 text-bone-2" aria-hidden /> Excel
                    </button>
                    <button type="button" onClick={() => handleExportEquipment("pdf")} disabled={isExporting} aria-label="Export equipment as PDF" className="w-full flex items-center gap-3 px-4 py-3 text-sm text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors border-t border-line-dark min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50">
                      <FileDown className="w-4 h-4 text-bone-2" aria-hidden /> PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Advanced filters row - collapsible */}
            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="overflow-hidden"
                >
                  <div className="pt-4 border-t border-line-dark flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <div className="flex items-center gap-2 px-3 py-2 rounded-none bg-surface-2 border border-line-dark">
                      <Calendar className="w-4 h-4 text-bone-2" />
                      <span className="text-xs font-semibold text-bone-2">Date Range:</span>
                    </div>
                    <DateRangeChips
                      activeRange={equipmentDateRange}
                      onRangeChange={(range) => { setEquipmentDateRange(range); setEquipmentPage(1); }}
                      variant="amber"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Export Success Message */}
          <AnimatePresence>
            {exportSuccess && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 px-4 py-3 rounded-none border border-line-dark text-sm text-bone-2 font-semibold flex items-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" /> {exportSuccess}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Equipment Content */}
      <div>
        {equipmentLoading && (
          <div className="space-y-3 [&_*]:rounded-none [&_.animate-pulse]:motion-reduce:animate-none [&_[class*=bg-]]:bg-surface-3">
            <div className="hidden lg:block"><TableSkeleton rows={5} columns={4} variant="ember" /></div>
            <div className="lg:hidden"><CardListSkeleton rows={4} variant="ember" /></div>
          </div>
        )}
        {equipmentError && <div className="rounded-none border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger font-medium">{equipmentError}</div>}
        {!equipmentLoading && !equipmentError && (
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            {/* EQUIPMENT LIST PANEL */}
            <motion.div
              layout={!prefersReducedMotion}
              className="relative flex min-w-0 flex-col overflow-hidden border border-line-dark bg-surface-1"
            >
              <FrameTicks />
              {/* Panel Header */}
              <div className="flex items-center justify-between border-b border-line-dark bg-surface-2 px-4 py-3">
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.15 }}
                    className={`w-3 h-3 rounded-full ${
                      equipmentStatus === "attention" ? "bg-danger" :
                      equipmentStatus === "passed" ? "bg-verdant" :
                      "bg-bone-3"
                    }`}
                  />
                  <span className="text-sm font-bold text-bone">
                    {equipmentStatus === "attention" ? "Needs Attention" : equipmentStatus === "passed" ? "Passed" : "All Equipment"}
                  </span>
                  <span className="px-2.5 py-1 rounded-none text-xs font-black bg-surface-2 text-bone">
                    {filteredEquipmentInspections.length}
                  </span>
                </div>
              </div>

              {/* List content */}
              <div className="max-h-[420px] overflow-y-auto flex-1 divide-y divide-line-dark">
                {filteredEquipmentInspections.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-8 text-center"
                  >
                    <motion.div
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.15 }}
                      className="w-20 h-20 mx-auto mb-4 rounded-none border border-line-dark flex items-center justify-center"
                    >
                      <Wrench className="w-9 h-9 text-bone" />
                    </motion.div>
                    <p className="text-base font-bold text-bone mb-1">No equipment found</p>
                    <p className="text-sm text-bone-2">Try adjusting your filters</p>
                  </motion.div>
                ) : (
                  filteredEquipmentInspections.map((inspection, index) => {
                    const isSelected = inspection.id === selectedEquipmentId;
                    const hasFailures = inspectionHasFailures(inspection);
                    const hasFix = Boolean(inspection.mechanic_fixes?.trim());
                    return (
                      <motion.button
                        key={inspection.id}
                        custom={index}
                        variants={prefersReducedMotion ? listItemVariantsReduced : listItemVariants}
                        initial="hidden"
                        animate="visible"
                        onClick={() => setSelectedEquipmentId(isSelected ? null : inspection.id)}
                        className={`min-h-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember w-full text-left px-4 py-3 transition-colors duration-200 flex items-center gap-3 group ${
                          isSelected
                            ? "border border-ember bg-ember/10 text-ember"
                            : "border border-transparent text-bone hover:bg-surface-2"
                        }`}
                      >
                        <motion.div
                          className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${hasFailures ? "bg-danger" : "bg-verdant"}`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-inherit truncate">{inspection.equipment_number || "N/A"}</span>
                            <span className="text-[11px] text-bone-2 px-1.5 py-0.5 bg-surface-2 rounded-none truncate">{inspection.equipment_type || ""}</span>
                            {hasFix && (
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="inline-flex items-center px-2 py-0.5 bg-surface-2 border border-line-dark rounded-none text-[11px] text-bone-2 font-semibold"
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 mr-1" />
                                Fixed
                              </motion.span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-bone-2 truncate">{inspection.submitted_by || "Unknown"}</span>
                            <span className="text-bone-2">•</span>
                            <span className="text-[11px] text-bone-2">{new Date(inspection.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                          </div>
                        </div>
                        <ChevronRight className={`w-4 h-4 transition-colors duration-200 flex-shrink-0 ${isSelected ? "text-ember " : "text-bone-2 group-hover:text-bone-2"}`} />
                      </motion.button>
                    );
                  })
                )}
              </div>

              {/* Pagination */}
              {equipmentTotalCount > 0 && (
                <div className="px-3 py-3 border-t border-line-dark bg-surface-2">
                  <AdvancedPagination
                    currentPage={equipmentPage}
                    totalPages={equipmentTotalPages}
                    totalItems={equipmentTotalCount}
                    pageSize={equipmentPageSize}
                    onPageChange={setEquipmentPage}
                    onPageSizeChange={(size) => { setEquipmentPageSize(size); setEquipmentPage(1); }}
                    pageSizeOptions={[10, 12, 25, 50]}
                    variant="amber"
                    compact
                  />
                </div>
              )}
            </motion.div>

            {/* Equipment Detail Panel */}
            <div className="min-w-0">
              <AnimatePresence mode="wait">
                {!selectedEquipment ? (
                  <motion.div
                    key="empty-state"
                    {...(prefersReducedMotion ? detailTransitionReduced : detailTransition)}
                    className="relative flex h-full min-h-[300px] flex-col items-center justify-center border border-line-dark bg-surface-1 p-6 text-center"
                  >
                    <motion.div
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.15 }}
                      className="inline-flex items-center justify-center w-16 h-16 rounded-none bg-surface-2 border border-line-dark mb-4"
                    >
                      <ClipboardList className="w-7 h-7 text-bone-2" />
                    </motion.div>
                    <p className="text-base font-semibold text-bone-2 mb-1">Select an Inspection</p>
                    <p className="text-sm text-bone-2">Choose an equipment inspection from the list to view details</p>
                  </motion.div>
                ) : (
                  <motion.div key={selectedEquipmentId} {...(prefersReducedMotion ? detailTransitionReduced : detailTransition)} className="space-y-4">
                    {/* Inspection Details */}
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="relative overflow-hidden border border-line-dark bg-surface-1"
                    >
                      <FrameTicks />
                      {/* Detail Header */}
                      <div className="border-b border-line-dark px-5 py-4">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-center gap-4 min-w-0">
                            <motion.div
                              className="w-12 h-12 rounded-none border border-line-dark flex items-center justify-center flex-shrink-0"
                            >
                              <Wrench className="w-6 h-6 text-bone-2" />
                            </motion.div>
                            <div className="min-w-0">
                              <h3 className="text-lg font-bold text-bone truncate">{selectedEquipment.equipment_number || "Unknown"}</h3>
                              <div className="flex items-center gap-2 text-sm text-bone-2 mt-0.5">
                                <span className="px-2 py-0.5 bg-surface-2 rounded-none text-bone-2 text-xs">{selectedEquipment.equipment_type || "Equipment"}</span>
                                <span className="text-bone-2">•</span>
                                <span className="text-bone-2">{new Date(selectedEquipment.inspection_date).toLocaleDateString()}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {selectedEquipment.mechanic_fixes && (
                              <motion.span
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-2 border border-line-dark rounded-none text-xs font-semibold text-bone-2"
                              >
                                <Wrench className="w-3.5 h-3.5" />Fixed
                              </motion.span>
                            )}
                            <motion.span
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-semibold  ${
                                inspectionHasFailures(selectedEquipment)
                                  ? "bg-danger/10 text-danger border border-danger/40 "
                                  : "bg-surface-1 text-bone border border-line-dark "
                              }`}
                            >
                              {inspectionHasFailures(selectedEquipment)
                                ? <><AlertTriangle className="w-3.5 h-3.5" />Needs Review</>
                                : <><CheckCircle2 className="w-3.5 h-3.5" />Passed</>}
                            </motion.span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4 bg-paper px-4 py-4 text-ink">
                        {/* Info */}
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="rounded-none border border-line-light bg-paper p-2.5">
                            <div className="text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">Submitted by</div>
                            <p className="text-xs text-ink-2">{selectedEquipment.submitted_by || "Unknown"}</p>
                          </div>
                          <div className="rounded-none border border-line-light bg-paper p-2.5">
                            <div className="text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">Notes</div>
                            <p className="text-xs text-ink-2 line-clamp-2">{selectedEquipment.notes?.trim() || "No notes"}</p>
                          </div>
                        </div>

                        {/* Existing Fix */}
                        {selectedEquipment.mechanic_fixes && (
                          <div className="rounded-none border border-line-light bg-paper p-2.5">
                            <div className="text-[11px] uppercase text-ink-2 mb-1.5 font-mono font-medium tracking-[0.14em]">Mechanic Fix</div>
                            <p className="text-xs text-ink-2">{selectedEquipment.mechanic_fixes}</p>
                            {selectedEquipment.last_mechanic_updated_at && <p className="text-[11px] text-ink-2 mt-1">Updated {new Date(selectedEquipment.last_mechanic_updated_at).toLocaleDateString()}</p>}
                          </div>
                        )}

                        {/* Checklists */}
                        <details className="group" open>
                          <summary className="flex items-center justify-between cursor-pointer py-2 text-xs font-medium text-ink-2 hover:text-ink-2 transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border disabled:border-dashed disabled:border-line-light">
                            <span className="flex items-center gap-1.5"><ClipboardList className="w-3.5 h-3.5 text-ink-2" />Checklists</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:" />
                          </summary>
                          <div className="grid gap-2 sm:grid-cols-2 pt-2">
                            <div className="rounded-none border border-line-light bg-paper p-2.5">
                              <div className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">General</div>
                              <div className="max-h-48 overflow-y-auto space-y-0.5">
                                {GENERAL_EQUIPMENT_ITEMS.map((item) => {
                                  const value = selectedEquipment.general_checklist?.[item.id];
                                  const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                  return (
                                    <div key={item.id} className="flex items-center justify-between py-1 text-[11px] text-ink-2 gap-2">
                                      <span className="truncate">{item.label}</span>
                                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${status === "pass" ? "bg-verdant" : status === "fail" ? "bg-danger" : status === "na" ? "bg-amber" : "bg-bone-3"}`} />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            <div className="rounded-none border border-line-light bg-paper p-2.5">
                              <div className="text-[11px] uppercase text-ink-2 mb-2 font-mono font-medium tracking-[0.14em]">Template</div>
                              {getSpecificItems(selectedEquipment.template).length === 0 ? <p className="text-[11px] text-ink-2">No template</p> : (
                                <div className="max-h-48 overflow-y-auto space-y-0.5">
                                  {getSpecificItems(selectedEquipment.template).map((item) => {
                                    const value = selectedEquipment.specific_checklist?.[item.id];
                                    const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                    return (
                                      <div key={item.id} className="flex items-center justify-between py-1 text-[11px] text-ink-2 gap-2">
                                        <span className="truncate">{item.label}</span>
                                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${status === "pass" ? "bg-verdant" : status === "fail" ? "bg-danger" : status === "na" ? "bg-amber" : "bg-bone-3"}`} />
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </details>

                        {/* Photos */}
                        <details className="group">
                          <summary className="flex items-center justify-between cursor-pointer py-2 text-xs font-medium text-ink-2 hover:text-ink-2 transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border disabled:border-dashed disabled:border-line-light">
                            <span className="flex items-center gap-1.5"><Camera className="w-3.5 h-3.5 text-ink-2" />Photos ({equipmentPhotoEntries.length})</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform group-open:" />
                          </summary>
                          {equipmentPhotoEntries.length === 0 ? <p className="text-[11px] text-ink-2 pt-1">No photos uploaded</p> : (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                              {equipmentPhotoEntries.map((photo) => (
                                <a key={photo.label} href={photo.url} target="_blank" rel="noopener noreferrer" className="group/img block rounded-none border border-line-light bg-paper overflow-hidden transition-colors hover:border-line-light">
                                  <img loading="lazy" src={photo.url} alt={photo.label} className="h-16 w-full object-cover transition-transform duration-200" />
                                  <div className="px-1.5 py-1 text-[11px] text-ink-2 truncate">{photo.label}</div>
                                </a>
                              ))}
                            </div>
                          )}
                        </details>
                      </div>
                    </motion.div>

                    {/* Equipment Mechanic Fix Form */}
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.15 }}
                      className="relative overflow-hidden border border-line-dark bg-surface-1"
                    >
                      <FrameTicks />
                      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-line-dark">
                        <div className="flex items-center gap-3">
                          <motion.div
                            className="w-8 h-8 rounded-none border border-line-dark flex items-center justify-center"
                          >
                            <Wrench className="w-4 h-4 text-bone-2" />
                          </motion.div>
                          <h2 className="type-novel text-lg text-bone">Record Equipment <span className="type-editorial italic">Fix</span></h2>
                        </div>
                        {selectedEquipment.last_mechanic_updated_at && (
                          <span className="text-[11px] text-bone-2">Updated {new Date(selectedEquipment.last_mechanic_updated_at).toLocaleDateString()}</span>
                        )}
                      </div>
                      <div className="space-y-4 bg-paper px-5 py-4 text-ink">
                        {/* Fix Description */}
                        <div>
                          <label className="block text-[11px] uppercase text-ink-2 mb-1.5 font-medium font-mono tracking-[0.14em]">Fix Applied *</label>
                          <textarea value={equipmentMechanicNotes} onChange={(e) => setEquipmentMechanicNotes(e.target.value)} rows={2} placeholder="What was done? E.g., Replaced fuel filter..." className="w-full px-4 py-3 resize-none min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm" />
                        </div>

                        {/* Cost */}
                        <div>
                          <label className="block text-[11px] uppercase text-ink-2 mb-1.5 font-medium font-mono tracking-[0.14em]">Cost (Optional)</label>
                          <div className="relative">
                            <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
                            <input type="number" step="0.01" min="0" value={equipmentUpdateCost} onChange={(e) => setEquipmentUpdateCost(e.target.value)} placeholder="0.00" className="w-full pl-10 pr-4 py-2.5 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm" />
                          </div>
                        </div>

                        {/* Parts */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-[11px] uppercase text-ink-2 font-medium font-mono tracking-[0.14em]">Parts Used (Optional)</label>
                            <motion.button
                              type="button"
                              onClick={handleAddEquipmentPart}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-[11px] font-semibold text-ink-2 hover:text-ink-2 hover:bg-paper border border-line-light transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border disabled:border-dashed disabled:border-line-light"
                            >
                              <Plus className="w-3 h-3" />Add Part
                            </motion.button>
                          </div>
                          <AnimatePresence mode="popLayout">
                            {equipmentUpdateParts.length > 0 ? (
                              <motion.div layout={!prefersReducedMotion} className="space-y-2">
                                {equipmentUpdateParts.map((part, index) => (
                                  <motion.div
                                    key={index}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="flex gap-2 items-start"
                                  >
                                    <div className="grid min-w-0 flex-1 grid-cols-3 gap-2">
                                      <input type="text" placeholder="Part name" value={part.part_name} onChange={(e) => handleEquipmentPartChange(index, { ...part, part_name: e.target.value })} className="col-span-2 sm:col-span-1 px-3 py-2.5 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm" />
                                      <input type="number" placeholder="Qty" min={1} value={part.quantity || ""} onChange={(e) => handleEquipmentPartChange(index, { ...part, quantity: parseInt(e.target.value) || 1 })} className="px-3 py-2.5 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm" />
                                      <input type="text" placeholder="Part #" value={part.part_number || ""} onChange={(e) => handleEquipmentPartChange(index, { ...part, part_number: e.target.value })} className="px-3 py-2.5 min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-50 text-sm" />
                                    </div>
                                    <motion.button
                                      type="button"
                                      onClick={() => handleEquipmentPartRemove(index)}
                                      className="p-2.5 rounded-none text-danger hover:text-danger hover:bg-danger/10 transition-colors min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </motion.button>
                                  </motion.div>
                                ))}
                              </motion.div>
                            ) : (
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="rounded-none border border-dashed border-line-light p-4 text-center bg-paper"
                              >
                                <Package className="w-6 h-6 text-ink-2 mx-auto mb-2" />
                                <p className="text-xs text-ink-2">No parts added yet</p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Save Message */}
                        <AnimatePresence>
                          {equipmentSaveMessage && (
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className={`rounded-none px-4 py-3 text-sm font-medium flex items-center gap-2 ${
                                equipmentSaveMessage.includes("success")
                                  ? "bg-paper border border-line-light text-ink-2"
                                  : "bg-danger/10 border border-danger/40 text-danger"
                              }`}
                            >
                              {equipmentSaveMessage.includes("success") ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                              {equipmentSaveMessage}
                            </motion.div>
                          )}
                        </AnimatePresence>

                        {/* Save Button */}
                        <motion.button
                          type="button"
                          onClick={handleSaveEquipmentFix}
                          disabled={savingEquipmentFix}
                          className="w-full min-h-11 inline-flex items-center justify-center gap-2 border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void hover:bg-ember/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-light disabled:bg-paper disabled:text-ink-2"
                        >
                          {savingEquipmentFix ? <><Loader2 className="w-4 h-4 motion-safe:animate-spin" />Saving...</> : <><CheckCircle2 className="w-4 h-4" />Save Equipment Fix</>}
                        </motion.button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </div>
    </div>
    </MotionConfig>
  );
}
