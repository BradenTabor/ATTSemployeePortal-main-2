import { useMemo, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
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
  Calendar,
  RefreshCw,
} from "lucide-react";
import { supabase } from "../../../lib/supabaseClient";
import TableSkeleton from "../../../components/skeletons/TableSkeleton";
import CardListSkeleton from "../../../components/skeletons/CardListSkeleton";
import { AdvancedPagination } from "../../../components/ui/AdvancedPagination";
import { DateRangeChips } from "../../../components/ui/QuickFilterChips";
import type { EquipmentInspection } from "./types";
import { GENERAL_EQUIPMENT_ITEMS, EQUIPMENT_TYPE_OPTIONS } from "./types";
import { inspectionHasFailures, getSpecificItems } from "./helpers";
import { ScrollRevealSection } from "./animations";
import { listItemVariants, listItemVariantsReduced, detailTransition, detailTransitionReduced } from "../../../lib/animationVariants";

interface EquipmentTabProps {
  inspections: EquipmentInspection[];
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  search: string;
  onSearchChange: (value: string) => void;
  status: "attention" | "all" | "passed";
  onStatusChange: (status: "attention" | "all" | "passed") => void;
  equipmentType: string;
  onEquipmentTypeChange: (type: string) => void;
  dateRange: string;
  onDateRangeChange: (range: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  totalCount: number;
  showFilters: boolean;
  onRefresh: () => void;
  enableAnimations: boolean;
}

export function EquipmentTab({
  inspections,
  loading,
  error,
  selectedId,
  onSelectId,
  search,
  onSearchChange,
  status,
  onStatusChange,
  equipmentType,
  onEquipmentTypeChange,
  dateRange,
  onDateRangeChange,
  page,
  onPageChange,
  pageSize,
  onPageSizeChange,
  totalCount,
  showFilters,
  onRefresh,
  enableAnimations: _enableAnimations,
}: EquipmentTabProps) {
  // Note: _enableAnimations passed from parent but we use useReducedMotion() for consistency
  void _enableAnimations;
  const prefersReducedMotion = useReducedMotion();

  // Storage helper
  const getEquipmentPublicUrl = useCallback((path?: string | null) => {
    if (!path) return null;
    const { data } = supabase.storage.from("equipment-inspection-photos").getPublicUrl(path);
    return data.publicUrl ?? null;
  }, []);

  // Filtered data
  const filteredInspections = useMemo(() => {
    let filtered = inspections;
    if (status === "attention") {
      filtered = filtered.filter((i) => inspectionHasFailures(i));
    } else if (status === "passed") {
      filtered = filtered.filter((i) => !inspectionHasFailures(i));
    }
    return filtered;
  }, [inspections, status]);

  const selectedEquipment = useMemo(() => inspections.find((i) => i.id === selectedId) || null, [inspections, selectedId]);

  // Photo entries
  const photoEntries = useMemo(() => {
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

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Filter Bar - compressed, mobile-optimized */}
      <ScrollRevealSection delay={0}>
        <div
          role="search"
          aria-label="Filter equipment inspections"
          className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 sm:p-4"
        >
          <div className="flex flex-col gap-3 sm:gap-4">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <div className="relative min-w-0 sm:w-auto">
                <select
                  value={status}
                  onChange={(e) => { onStatusChange(e.target.value as typeof status); onPageChange(1); }}
                  className="w-full sm:w-auto bg-[var(--gf-panel)] border border-[var(--gf-line)] rounded-none pl-3 sm:pl-4 pr-9 py-2.5 sm:py-3 text-xs sm:text-sm text-[var(--gf-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:border-[var(--gf-line)] appearance-none cursor-pointer transition-colors min-h-[44px]"
                  aria-label="Filter by status"
                >
                  <option value="attention">Needs Attention</option>
                  <option value="all">All Inspections</option>
                  <option value="passed">Passed Only</option>
                </select>
                <ChevronDown className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)] pointer-events-none" aria-hidden />
              </div>
              <div className="relative min-w-0 sm:w-auto">
                <select
                  value={equipmentType}
                  onChange={(e) => { onEquipmentTypeChange(e.target.value); onPageChange(1); }}
                  className="w-full sm:w-auto bg-[var(--gf-panel)] border border-[var(--gf-line)] rounded-none pl-3 sm:pl-4 pr-9 py-2.5 sm:py-3 text-xs sm:text-sm text-[var(--gf-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:border-[var(--gf-line)] appearance-none cursor-pointer transition-colors min-h-[44px]"
                  aria-label="Filter by equipment type"
                >
                  <option value="">All Types</option>
                  {EQUIPMENT_TYPE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)] pointer-events-none" aria-hidden />
              </div>
              <div className="relative flex-1 min-w-0">
                <Search className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)] pointer-events-none" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => { onSearchChange(e.target.value); onPageChange(1); }}
                  placeholder="Search equipment or operator…"
                  className="w-full bg-[var(--gf-panel)] border border-[var(--gf-line)] rounded-none pl-9 sm:pl-10 pr-9 py-2.5 sm:py-3 text-xs sm:text-sm text-[var(--gf-text)] placeholder:text-[var(--gf-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:border-[var(--gf-line)] transition-colors min-h-[44px]"
                  aria-label="Search by equipment number or operator"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => { onSearchChange(""); onPageChange(1); }}
                    className="absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center rounded-none text-[var(--gf-text)] hover:text-[var(--gf-text)] hover:bg-[var(--gf-panel)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="p-2.5 sm:p-3 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-muted)] hover:bg-[var(--gf-panel)] disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper min-h-[44px] min-w-[44px] flex items-center justify-center"
                title="Refresh data"
                aria-label="Refresh equipment inspections"
              >
                <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
              </button>
            </div>
            <AnimatePresence>
              {showFilters && (
                <motion.div
                  initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0.15 : 0.25, ease: [0.4, 0, 0.2, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 sm:pt-4 border-t border-[var(--gf-line)] flex flex-col sm:flex-row gap-2 sm:gap-3 items-start sm:items-center">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)]" aria-hidden />
                      <span className="font-mono text-[11px] text-[var(--gf-muted)]">Date range</span>
                    </div>
                    <div className="gf-widgets min-w-0 max-w-full">
                      <DateRangeChips
                        activeRange={dateRange}
                        onRangeChange={(range) => { onDateRangeChange(range); onPageChange(1); }}
                        variant="purple"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </ScrollRevealSection>

      {/* Content */}
      <ScrollRevealSection delay={0.1}>
        {loading && (
          <div className="gf-widgets gf-skeleton space-y-3">
            <div className="hidden lg:block"><TableSkeleton rows={5} columns={4} variant="purple" /></div>
            <div className="lg:hidden"><CardListSkeleton rows={4} variant="purple" /></div>
          </div>
        )}
        {error && (
          <div className="rounded-none border border-danger/50 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </div>
        )}
        {!loading && !error && (
          <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
            <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] overflow-hidden flex flex-col min-h-0">
              <div className="px-3 py-2.5 sm:px-4 sm:py-3 bg-[var(--gf-panel)] border-b border-[var(--gf-line)] flex-shrink-0">
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full flex-shrink-0 ${status === "attention" ? "bg-danger" : status === "passed" ? "bg-[var(--verdant)]" : "bg-ink-3"}`} aria-hidden />
                  <span className="text-xs sm:text-sm font-bold text-[var(--gf-text)]">{status === "attention" ? "Needs Attention" : status === "passed" ? "Passed" : "All"}</span>
                  <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-none font-mono text-[11px] sm:text-xs font-bold bg-[var(--gf-panel)] text-[var(--gf-text)] tabular-nums">{filteredInspections.length}</span>
                </div>
              </div>
              <div className="max-h-[260px] sm:max-h-[320px] lg:max-h-[400px] overflow-y-auto flex-1 scroll-container min-h-0">
                {filteredInspections.length === 0 ? (
                  <div className="p-5 sm:p-6 text-center">
                    <div className="w-11 h-11 sm:w-14 sm:h-14 mx-auto mb-3 sm:mb-4 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] flex items-center justify-center" aria-hidden>
                      <ClipboardList className="w-5 h-5 sm:w-7 sm:h-7 text-[var(--gf-muted)]" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-[var(--gf-text)] mb-0.5 sm:mb-1">No matches found</p>
                    <p className="text-[11px] sm:text-xs text-[var(--gf-muted)]">Try adjusting your filters</p>
                  </div>
                ) : (
                  filteredInspections.map((inspection, index) => {
                    const isSelected = inspection.id === selectedId;
                    const hasFailures = inspectionHasFailures(inspection);
                    const hasFix = Boolean(inspection.mechanic_fixes?.trim());
                    return (
                      <motion.button
                        key={inspection.id}
                        type="button"
                        custom={index}
                        variants={prefersReducedMotion ? listItemVariantsReduced : listItemVariants}
                        initial={prefersReducedMotion ? false : "hidden"}
                        animate="visible"
                        onClick={() => onSelectId(isSelected ? null : inspection.id)}
                        className={`w-full text-left px-3 py-2.5 sm:px-4 sm:py-3 transition-colors duration-150 flex items-center gap-2 sm:gap-3 border-b border-[var(--gf-line)] last:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset min-h-[44px] sm:min-h-[48px] touch-target ${
                          isSelected
                          ? "bg-ember/10 border-l border-l-ember text-ember"
                          : "border-l border-l-transparent hover:bg-paper-2 hover:border-l-ember"
                        }`}
                        aria-pressed={isSelected}
                        aria-label={`${inspection.equipment_number || "N/A"}, ${inspection.equipment_type || ""}. ${hasFailures ? "Needs review" : "Passed"}. Select to view details.`}
                      >
                        <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full flex-shrink-0 ${hasFailures ? "bg-danger" : "bg-[var(--verdant)]"}`} aria-hidden />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                            <span className="font-semibold text-xs sm:text-sm text-[var(--gf-text)] truncate">{inspection.equipment_number || "N/A"}</span>
                            <span className="font-mono text-[11px] sm:font-mono text-[11px] text-[var(--gf-muted)] truncate bg-[var(--gf-panel)] px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-none">{inspection.equipment_type || ""}</span>
                            {hasFix && (
                              <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2 sm:py-0.5 bg-transparent border border-[var(--gf-line)] rounded-none font-mono text-[11px] sm:font-mono text-[11px] font-semibold text-[var(--gf-muted)]">
                                <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" aria-hidden /> Fixed
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 min-w-0">
                            <span className="text-[11px] sm:text-xs text-[var(--gf-muted)] truncate">{inspection.submitted_by || "Unknown"}</span>
                            <span className="text-[var(--gf-muted)] shrink-0" aria-hidden>•</span>
                            <span className="font-mono text-[11px] sm:text-xs text-[var(--gf-muted)] truncate">{new Date(inspection.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                          </div>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0 transition-transform duration-200 ${isSelected ? "text-[var(--gf-muted)] rotate-90" : "text-[var(--gf-muted)]"}`} aria-hidden />
                      </motion.button>
                    );
                  })
                )}
              </div>
              {totalCount > 0 && (
                <div className="px-3 py-2.5 sm:px-4 sm:py-3 gf-widgets border-t border-[var(--gf-line)] bg-[var(--gf-panel)] flex-shrink-0">
                  <AdvancedPagination
                    currentPage={page}
                    totalPages={totalPages}
                    totalItems={totalCount}
                    pageSize={pageSize}
                    onPageChange={onPageChange}
                    onPageSizeChange={(size) => { onPageSizeChange(size); onPageChange(1); }}
                    pageSizeOptions={[10, 15, 25, 50]}
                    variant="purple"
                    compact
                  />
                </div>
              )}
            </div>

            {/* Detail Panel - compressed, mobile-optimized */}
            <div className="lg:col-span-2 min-w-0">
              <AnimatePresence mode="wait">
                {!selectedEquipment ? (
                  <motion.div 
                    key="empty-state" 
                    {...(prefersReducedMotion ? detailTransitionReduced : detailTransition)} 
                    className="gf-frame gf-paper h-full min-h-[200px] sm:min-h-[260px] rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-5 sm:p-8 flex flex-col items-center justify-center text-center"
                  >
                    <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] flex items-center justify-center mb-4 sm:mb-6" aria-hidden>
                      <ClipboardList className="w-6 h-6 sm:w-8 sm:h-8 text-[var(--gf-muted)]" />
                    </div>
                    <p className="text-base sm:text-lg font-bold text-[var(--gf-text)] mb-0.5 sm:mb-1">Select an inspection</p>
                    <p className="text-xs sm:text-sm text-[var(--gf-muted)]">Choose a record from the list to view details</p>
                  </motion.div>
                ) : (
                  <motion.div key={selectedId} {...(prefersReducedMotion ? detailTransitionReduced : detailTransition)} className="space-y-3 sm:space-y-4">
                    <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] overflow-hidden">
                      <div className="bg-[var(--gf-panel)] border-b border-[var(--gf-line)] px-3 py-3 sm:px-5 sm:py-4">
                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 sm:gap-4">
                          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] flex items-center justify-center flex-shrink-0" aria-hidden>
                              <Wrench className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--gf-muted)]" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base sm:text-lg font-bold text-[var(--gf-text)] truncate">{selectedEquipment.equipment_number || "Unknown"}</h3>
                              <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-[var(--gf-muted)] mt-0.5 flex-wrap">
                                <span className="font-medium bg-[var(--gf-panel)] px-2 py-0.5 rounded-none">{selectedEquipment.equipment_type || "Equipment"}</span>
                                <span className="text-[var(--gf-muted)] shrink-0" aria-hidden>•</span>
                                <span className="font-semibold tabular-nums">{new Date(selectedEquipment.inspection_date).toLocaleDateString()}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 flex-wrap">
                            {selectedEquipment.mechanic_fixes && (
                              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 bg-transparent border border-[var(--gf-line)] rounded-none font-mono text-[11px] sm:text-xs font-bold text-[var(--gf-muted)]">
                                <Wrench className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden /> Fixed
                              </span>
                            )}
                            <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1.5 sm:px-3 sm:py-2 rounded-none font-mono text-[11px] sm:text-xs font-bold ${inspectionHasFailures(selectedEquipment) ? "border border-danger/50 text-danger" : "border border-[var(--gf-line)] text-[var(--gf-text)]"}`}>
                              {inspectionHasFailures(selectedEquipment) ? <><AlertTriangle className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden /> Needs Review</> : <><CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden /> Passed</>}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="px-3 py-3 sm:px-5 sm:py-4 space-y-3 sm:space-y-4">
                        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
                          <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 sm:p-4">
                            <div className="font-mono text-[11px] sm:text-xs uppercase text-[var(--gf-muted)] mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.14em]">Submitted by</div>
                            <p className="text-xs sm:text-sm text-[var(--gf-text)] font-medium">{selectedEquipment.submitted_by || "Unknown"}</p>
                          </div>
                          <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 sm:p-4">
                            <div className="font-mono text-[11px] sm:text-xs uppercase text-[var(--gf-muted)] mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.14em]">Notes</div>
                            <p className="text-xs sm:text-sm text-[var(--gf-text)] line-clamp-2">{selectedEquipment.notes?.trim() || "No notes"}</p>
                          </div>
                        </div>
                        {selectedEquipment.mechanic_fixes && (
                          <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 sm:p-5">
                            <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs uppercase text-[var(--gf-muted)] mb-2 sm:mb-3 font-mono font-medium tracking-[0.14em]">
                              <Wrench className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" aria-hidden /> Mechanic fix
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--gf-text)] font-medium">{selectedEquipment.mechanic_fixes}</p>
                            {selectedEquipment.last_mechanic_updated_at && <p className="font-mono text-[11px] sm:text-xs text-[var(--gf-muted)] mt-2 sm:mt-3">Updated {new Date(selectedEquipment.last_mechanic_updated_at).toLocaleDateString()}</p>}
                          </div>
                        )}
                        <details className="group rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] overflow-hidden focus-within:ring-2 focus-within:ring-ember focus-within:ring-offset-2 focus-within:ring-offset-paper" open>
                          <summary className="flex items-center justify-between cursor-pointer px-3 py-2.5 sm:px-4 sm:py-3.5 text-xs sm:text-sm font-semibold text-[var(--gf-text)] hover:text-[var(--gf-text)] hover:bg-[var(--gf-panel)] transition-colors list-none [&::-webkit-details-marker]:hidden touch-target">
                            <span className="flex items-center gap-1.5 sm:gap-2 min-w-0"><ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)] shrink-0" aria-hidden /> <span className="truncate">Checklists</span></span>
                            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-200 group-open:rotate-90 text-[var(--gf-muted)]" aria-hidden />
                          </summary>
                          <div className="grid gap-2 sm:gap-3 md:gap-4 sm:grid-cols-2 p-2.5 sm:p-3 md:p-4 border-t border-[var(--gf-line)] bg-[var(--gf-panel)]">
                            <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-2.5 sm:p-3 md:p-4 min-w-0">
                              <div className="font-mono text-[11px] sm:text-xs uppercase text-[var(--gf-muted)] mb-1.5 sm:mb-2 md:mb-3 font-mono font-medium tracking-[0.14em]">General</div>
                              <div className="max-h-24 xs:max-h-28 sm:max-h-32 md:max-h-40 overflow-y-auto space-y-0.5 sm:space-y-1 md:space-y-1.5 scroll-container">
                                {GENERAL_EQUIPMENT_ITEMS.map((item) => {
                                  const value = selectedEquipment.general_checklist?.[item.id];
                                  const itemStatus = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                  return (
                                    <div key={item.id} className="flex items-center justify-between py-1 sm:py-1.5 md:py-2 text-[11px] sm:text-xs md:text-sm text-[var(--gf-text)] gap-2 border-b border-[var(--gf-line)] last:border-0">
                                      <span className="truncate">{item.label}</span>
                                      <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full flex-shrink-0 ${itemStatus === "pass" ? "bg-[var(--verdant)]" : itemStatus === "fail" ? "bg-danger" : itemStatus === "na" ? "bg-amber" : "bg-ink-3"}`} />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            <div className="gf-frame gf-paper rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-2.5 sm:p-3 md:p-4 min-w-0">
                              <div className="font-mono text-[11px] sm:text-xs uppercase text-[var(--gf-muted)] mb-1.5 sm:mb-2 md:mb-3 font-mono font-medium tracking-[0.14em]">Template</div>
                              {getSpecificItems(selectedEquipment.template).length === 0 ? <p className="text-[11px] sm:text-xs md:text-sm text-[var(--gf-muted)] py-1">No template</p> : (
                                <div className="max-h-24 xs:max-h-28 sm:max-h-32 md:max-h-40 overflow-y-auto space-y-0.5 sm:space-y-1 md:space-y-1.5 scroll-container">
                                  {getSpecificItems(selectedEquipment.template).map((item) => {
                                    const value = selectedEquipment.specific_checklist?.[item.id];
                                    const itemStatus = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                    return (
                                      <div key={item.id} className="flex items-center justify-between py-1 sm:py-1.5 md:py-2 text-[11px] sm:text-xs md:text-sm text-[var(--gf-text)] gap-2 border-b border-[var(--gf-line)] last:border-0">
                                        <span className="truncate">{item.label}</span>
                                        <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full flex-shrink-0 ${itemStatus === "pass" ? "bg-[var(--verdant)]" : itemStatus === "fail" ? "bg-danger" : itemStatus === "na" ? "bg-amber" : "bg-ink-3"}`} />
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </details>
                        <details className="group rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] overflow-hidden focus-within:ring-2 focus-within:ring-ember focus-within:ring-offset-2 focus-within:ring-offset-paper">
                          <summary className="flex items-center justify-between cursor-pointer px-3 py-2.5 sm:px-4 sm:py-3.5 text-xs sm:text-sm font-semibold text-[var(--gf-text)] hover:text-[var(--gf-text)] hover:bg-[var(--gf-panel)] transition-colors list-none [&::-webkit-details-marker]:hidden touch-target">
                            <span className="flex items-center gap-1.5 sm:gap-2 min-w-0"><Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)] shrink-0" aria-hidden /> <span className="truncate">Photos ({photoEntries.length})</span></span>
                            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 transition-transform duration-200 group-open:rotate-90 text-[var(--gf-muted)]" aria-hidden />
                          </summary>
                          <div className="p-3 sm:p-4 border-t border-[var(--gf-line)] bg-[var(--gf-panel)]">
                            {photoEntries.length === 0 ? <p className="text-xs sm:text-sm text-[var(--gf-muted)]">No photos uploaded</p> : (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
                                {photoEntries.map((photo) => (
                                  <a key={photo.label} href={photo.url} target="_blank" rel="noopener noreferrer" className="block rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] overflow-hidden transition-colors hover:border-[var(--gf-line)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper">
                                    <img loading="lazy" src={photo.url} alt={photo.label} className="h-16 sm:h-20 w-full object-cover" />
                                    <div className="px-2 py-1.5 sm:px-3 sm:py-2 font-mono text-[11px] sm:text-xs text-[var(--gf-muted)] truncate font-medium">{photo.label}</div>
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </details>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </ScrollRevealSection>
    </div>
  );
}
