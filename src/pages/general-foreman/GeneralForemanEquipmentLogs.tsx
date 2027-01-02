import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Truck,
  Wrench,
  Shield,
  AlertTriangle,
  HardHat,
  Filter,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { logger } from "../../lib/logger";
import type { DVIRReport, EquipmentInspection } from "./equipment-logs/types";
import { getDVIRStatus, inspectionHasFailures, getDateRangeStart } from "./equipment-logs/helpers";
import { ScrollRevealSection } from "./equipment-logs/animations";
import { DVIRTab } from "./equipment-logs/DVIRTab";
import { EquipmentTab } from "./equipment-logs/EquipmentTab";


const RECORD_STYLES = `
  .gf-records {
    --gf-panel: var(--surface-1); --gf-text: var(--bone);
    --gf-muted: var(--bone-2); --gf-line: var(--line-dark);
    color: var(--gf-text);
  }
  .gf-records.gf-paper, .gf-records .gf-paper {
    --gf-panel: var(--paper); --gf-text: var(--ink);
    --gf-muted: var(--ink-2); --gf-line: var(--line-light);
    color: var(--gf-text); background-color: var(--paper);
  }
  .gf-records .gf-frame:not(.fixed) { position: relative; }
  .gf-records .gf-frame::after, .gf-records.gf-frame::after {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    border: 1px solid currentColor; opacity: .45;
    clip-path: polygon(0 0, 8px 0, 8px 1px, calc(100% - 8px) 1px, calc(100% - 8px) 0, 100% 0, 100% 8px, calc(100% - 1px) 8px, calc(100% - 1px) calc(100% - 8px), 100% calc(100% - 8px), 100% 100%, calc(100% - 8px) 100%, calc(100% - 8px) calc(100% - 1px), 8px calc(100% - 1px), 8px 100%, 0 100%, 0 calc(100% - 8px), 1px calc(100% - 8px), 1px 8px, 0 8px);
  }
  .gf-records :where(button, summary, input:not([type="checkbox"]), select) {
    min-height: 44px; border-radius: 0; touch-action: manipulation;
  }
  .gf-records :where(button) { min-width: 44px; }
  .gf-records :where(button, a, input, select, summary):focus-visible {
    outline: 2px solid var(--ember); outline-offset: 2px;
  }
  .gf-records :where(button, summary):not(:disabled):hover { border-color: var(--ember); }
  .gf-records .cta-ember { border-radius: 18px 0 18px 0; }
  .gf-records :where(input, select) { max-width: 100%; min-width: 0; }
  .gf-records input[type="date"]::-webkit-calendar-picker-indicator { opacity: 0; cursor: pointer; }
  .gf-records input::placeholder { color: var(--gf-muted); opacity: 1; }
  .gf-records input[type="checkbox"] { accent-color: var(--ember); }
  .gf-records :where(th, .font-mono) { font-family: var(--font-mono); font-size: 11px; }
  .gf-records :where(p, h1, h2, h3, h4, td) { overflow-wrap: anywhere; }
  .gf-records :where(.grid, .flex) { min-width: 0; }
  .gf-records [aria-pressed="true"], .gf-records [aria-selected="true"] {
    background-color: rgb(255 61 0 / .1) !important;
    border-color: var(--ember) !important; color: var(--ember) !important;
  }
  .gf-records :is([aria-pressed="true"], [aria-selected="true"]) :where(span, svg, div) { color: inherit !important; }
  .gf-records :is(button, input, select):disabled {
    border: 1px dashed var(--gf-line) !important;
    background: transparent !important; color: var(--gf-muted) !important;
  }
  /* Independently owned pagination, date chips and skeletons inherit this view. */
  .gf-records .gf-widgets :where([class*="rounded-"]) { border-radius: 0 !important; }
  .gf-records .gf-widgets :where([class*="shadow"], [class*="backdrop-blur"]) {
    box-shadow: none !important; backdrop-filter: none !important;
  }
  .gf-records .gf-widgets :where([class*="bg-"]) {
    background-color: var(--gf-panel); background-image: none !important;
  }
  .gf-records .gf-widgets :where([class*="border-"]) { border-color: var(--gf-line); }
  .gf-records .gf-widgets :where([class*="text-"]) { color: var(--gf-text); }
  .gf-records .gf-widgets button:is([class*="bg-purple-500"], [class*="from-purple"]) {
    background-color: rgb(255 61 0 / .1); border: 1px solid var(--ember); color: var(--ember);
  }
  .gf-records .gf-widgets select {
    appearance: none; padding-right: 2.25rem;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%236A6966' stroke-width='1.5'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E") !important;
    background-position: right .75rem center; background-repeat: no-repeat; background-size: 1rem;
  }
  .gf-records .gf-skeleton :where([class*="bg-"]) { background-color: var(--surface-3) !important; }
  .gf-records .gf-skeleton, .gf-records .gf-skeleton * { animation: none !important; }
  @media (max-width: 639px) {
    .gf-records input:not([type="checkbox"]), .gf-records select { font-size: 16px; }
    .gf-records .gf-widgets :where(.flex) { flex-wrap: wrap; }
    .gf-records .gf-widgets :where(select) { max-width: 100%; }
    .gf-records .gf-detail-heading { flex-direction: column; align-items: flex-start; }
  }
  @media (prefers-reduced-motion: reduce) {
    .gf-records *, .gf-records *::before, .gf-records *::after {
      animation: none !important; transition: none !important;
      filter: none !important;
    }
    .gf-records :where([style*="transform"], [class*="animate-"]) { transform: none !important; }
    .gf-records .gf-batch-bar { transform: none !important; left: 20px; right: 20px; width: auto; }
  }
`;

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function GeneralForemanEquipmentLogs() {
  const { role } = useAuth();
  const hasAccess = role === "general_foreman" || role === "admin";

  // Tab state
  const [activeTab, setActiveTab] = useState<"dvir" | "equipment">("dvir");

  // DVIR state
  const [dvirReports, setDvirReports] = useState<DVIRReport[]>([]);
  const [dvirLoading, setDvirLoading] = useState(true);
  const [dvirError, setDvirError] = useState<string | null>(null);
  const [selectedDvirId, setSelectedDvirId] = useState<string | null>(null);
  const [dvirSearch, setDvirSearch] = useState("");
  const debouncedDvirSearch = useDebouncedValue(dvirSearch, 300);
  const [dvirStatus, setDvirStatus] = useState<"failed" | "passed">("failed");
  const [dvirPage, setDvirPage] = useState(1);
  const [dvirPageSize, setDvirPageSize] = useState(15);
  const [dvirDateRange, setDvirDateRange] = useState<string>("all");
  const [dvirTotalCount, setDvirTotalCount] = useState(0);

  // Equipment state
  const [equipmentInspections, setEquipmentInspections] = useState<EquipmentInspection[]>([]);
  const [equipmentLoading, setEquipmentLoading] = useState(true);
  const [equipmentError, setEquipmentError] = useState<string | null>(null);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [equipmentSearch, setEquipmentSearch] = useState("");
  const debouncedEquipmentSearch = useDebouncedValue(equipmentSearch, 300);
  const [equipmentStatus, setEquipmentStatus] = useState<"attention" | "all" | "passed">("attention");
  const [equipmentType, setEquipmentType] = useState<string>("");
  const [equipmentPage, setEquipmentPage] = useState(1);
  const [equipmentPageSize, setEquipmentPageSize] = useState(12);
  const [equipmentTotalCount, setEquipmentTotalCount] = useState(0);
  const [equipmentDateRange, setEquipmentDateRange] = useState<string>("all");
  
  // Filter state
  const [showFilters, setShowFilters] = useState(false);

  // Device capabilities
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // ==========================================================================
  // DVIR FETCH
  // ==========================================================================

  const fetchDvirReports = useCallback(async () => {
    if (!hasAccess) return;
    try {
      setDvirLoading(true);
      setDvirError(null);
      const from = (dvirPage - 1) * dvirPageSize;
      const to = from + dvirPageSize - 1;

      let query = supabase
        .from("dvir_reports")
        .select(`
          id, created_at, user_id, truck_number, mileage, drivers_name,
          chipper_number, trailer_number, notes, vehicle_trailer_checklist,
          aerial_checklist, mechanic_truck_number, mechanic_date,
          deficiency_corrected, mechanic_remarks, oil_dipstick_path,
          tire_photo_path, coolant_photo_path, damage_photo_path,
          detail_clean_truck_photo_path, final_driver_signature,
          general_foreman_signature, mechanic_signature, driver_approval_signature,
          mechanic_cost, mechanic_parts_used,
          report_date, truck_gvwr, trailer_chipper_gvwr, medical_card_required,
          drivers_license_number, drivers_license_class, drivers_license_exp,
          drivers_license_required, has_medical_card, medical_card_exp,
          copy_of_registration, copy_of_insurance, aerial_notes
        `, { count: "exact" })
        .order("created_at", { ascending: false });

      // Apply date range filter
      const dateStart = getDateRangeStart(dvirDateRange);
      if (dateStart) {
        query = query.gte("created_at", dateStart);
      }

      // Apply search filter at DB level if provided
      if (debouncedDvirSearch.trim()) {
        const pattern = `%${debouncedDvirSearch.trim()}%`;
        query = query.or(`truck_number.ilike.${pattern},drivers_name.ilike.${pattern}`);
      }

      const { data, error: supabaseError, count } = await query.range(from, to);

      if (supabaseError) throw supabaseError;
      setDvirReports((data as DVIRReport[]) || []);
      setDvirTotalCount(count ?? 0);
    } catch (err) {
      logger.error("Error loading DVIR reports:", err);
      setDvirError("Failed to load DVIR reports.");
      setDvirReports([]);
      setDvirTotalCount(0);
    } finally {
      setDvirLoading(false);
    }
  }, [hasAccess, dvirPage, dvirPageSize, dvirDateRange, debouncedDvirSearch]);

  useEffect(() => {
    if (hasAccess) fetchDvirReports();
  }, [fetchDvirReports, hasAccess]);

  // ==========================================================================
  // EQUIPMENT FETCH
  // ==========================================================================

  const fetchEquipmentInspections = useCallback(async () => {
    if (!hasAccess) return;
    try {
      setEquipmentLoading(true);
      setEquipmentError(null);
      const from = (equipmentPage - 1) * equipmentPageSize;
      const to = from + equipmentPageSize - 1;

      let query = supabase
        .from("daily_equipment_inspections")
        .select(`
          id, created_at, submitted_by, equipment_type, equipment_number,
          inspection_date, template, notes, general_checklist, specific_checklist,
          overview_photo_path, damage_photo_path, attachments_photo_path,
          hydraulic_photo_path, mechanic_fixes, last_mechanic_updated_at,
          mechanic_cost, mechanic_parts_used, additional_photo_paths
        `, { count: "exact" })
        .order("created_at", { ascending: false });

      // Apply date range filter
      const dateStart = getDateRangeStart(equipmentDateRange);
      if (dateStart) {
        query = query.gte("created_at", dateStart);
      }

      if (equipmentType) {
        query = query.eq("equipment_type", equipmentType);
      }

      if (debouncedEquipmentSearch.trim()) {
        const pattern = `%${debouncedEquipmentSearch.trim()}%`;
        query = query.or(`equipment_number.ilike.${pattern},submitted_by.ilike.${pattern}`);
      }

      const { data, error: supabaseError, count } = await query.range(from, to);

      if (supabaseError) throw supabaseError;
      setEquipmentInspections((data as EquipmentInspection[]) || []);
      setEquipmentTotalCount(count ?? 0);
    } catch (err) {
      logger.error("Error loading equipment inspections:", err);
      setEquipmentError("Failed to load equipment inspections.");
      setEquipmentInspections([]);
      setEquipmentTotalCount(0);
    } finally {
      setEquipmentLoading(false);
    }
  }, [hasAccess, equipmentPage, equipmentPageSize, equipmentType, debouncedEquipmentSearch, equipmentDateRange]);

  useEffect(() => {
    if (hasAccess) fetchEquipmentInspections();
  }, [fetchEquipmentInspections, hasAccess]);

  // ==========================================================================
  // COMPUTED VALUES
  // ==========================================================================

  const failedDvirCount = useMemo(() => dvirReports.filter((r) => getDVIRStatus(r) === "failed").length, [dvirReports]);

  const stats = useMemo(() => {
    const dvirNeedsReview = dvirReports.filter((r) => getDVIRStatus(r) === "failed").length;
    const equipNeedsReview = equipmentInspections.filter((i) => inspectionHasFailures(i)).length;
    return {
      totalDvir: dvirReports.length,
      totalEquip: equipmentInspections.length,
      needsReview: dvirNeedsReview + equipNeedsReview,
    };
  }, [dvirReports, equipmentInspections]);

  // Call hook unconditionally, before any conditional returns
  const prefersReducedMotion = useReducedMotion();

  // ==========================================================================
  // ACCESS DENIED
  // ==========================================================================

  if (!hasAccess) {
    return (
      <DashboardLayout title="Equipment Logs" hideHeader pageHeading>
        <div className="gf-records mx-auto max-w-[1320px] px-5 sm:px-8 min-h-[60vh] flex items-center justify-center">
          <style>{RECORD_STYLES}</style>
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-none bg-[var(--gf-panel)] flex items-center justify-center mx-auto mb-6 border border-[var(--gf-line)]" aria-hidden>
              <Shield className="w-8 h-8 text-[var(--gf-muted)]" />
            </div>
            <h2 className="type-novel text-3xl text-[var(--gf-text)] mb-2">Access Denied</h2>
            <p className="text-sm text-[var(--gf-text)]">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <DashboardLayout title="Equipment Logs" hideHeader pageHeading>
      <div className="gf-records bg-void w-full max-w-[1320px] mx-auto px-5 sm:px-8 pt-4 sm:pt-6 pb-8">
        <style>{RECORD_STYLES}</style>
        {/* Editorial page header */}
        <header className="mb-4 sm:mb-6">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`gf-frame border border-line-dark bg-surface-1 px-5 py-4 sm:px-6 sm:py-5`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] font-mono text-[11px] uppercase text-[var(--gf-muted)] font-medium tracking-[0.14em]">
                <HardHat className="w-3.5 h-3.5" aria-hidden />
                General Foreman
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] font-mono text-[11px] font-medium text-[var(--gf-muted)]">
                {role === "admin" ? "Admin" : "Gen Foreman"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-px h-10 sm:h-12 bg-ember flex-shrink-0" aria-hidden />
              <div>
                <h1 className="type-novel text-bone text-[clamp(1.6rem,3.8vw,2.6rem)]">
                  Equipment <span className="type-editorial-alt">Logs</span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--gf-text)] mt-0.5">
                  Combined DVIR and equipment inspection oversight
                </p>
              </div>
            </div>
          </motion.div>
        </header>

        {/* Stats - compressed, mobile-optimized */}
        <ScrollRevealSection delay={0}>
          <div className="mb-4 sm:mb-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 1 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15, delay: 0.05 }}
              className={`gf-frame gf-paper border border-line-light bg-paper p-4 sm:p-5 transition-colors duration-150`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-5 md:gap-6">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] flex items-center justify-center flex-shrink-0" aria-hidden>
                    <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--gf-muted)]" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] uppercase text-[var(--gf-muted)] mb-0.5 sm:mb-1 font-medium tracking-[0.14em]">Needs Review</p>
                    <p className="type-numeric text-2xl xs:text-3xl sm:text-4xl text-[var(--gf-text)] tabular-nums leading-tight">
                      {stats.needsReview}
                      <span className="ml-1.5 sm:ml-2 text-sm sm:text-base font-medium text-[var(--gf-muted)]">items</span>
                    </p>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-4 md:gap-6">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)]" aria-hidden />
                    <span className="font-mono text-[11px] uppercase text-[var(--gf-muted)] font-medium tracking-[0.14em]">DVIR</span>
                    <span className="text-lg sm:text-xl font-bold text-[var(--gf-text)] tabular-nums">{failedDvirCount}</span>
                  </div>
                  <div className="w-px h-6 sm:h-8 bg-[var(--gf-panel)]" aria-hidden />
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--gf-muted)]" aria-hidden />
                    <span className="font-mono text-[11px] uppercase text-[var(--gf-muted)] font-medium tracking-[0.14em]">Equipment</span>
                    <span className="text-lg sm:text-xl font-bold text-[var(--gf-text)] tabular-nums">
                      {equipmentInspections.filter((i) => inspectionHasFailures(i)).length}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </ScrollRevealSection>

        {/* Tabs - compressed, mobile-optimized */}
        <ScrollRevealSection delay={0.05}>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 sm:mb-6">
            {[
              { id: "dvir" as const, label: "DVIR Reports", icon: Truck, count: stats.totalDvir },
              { id: "equipment" as const, label: "Equipment Inspections", icon: Wrench, count: stats.totalEquip },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 py-2.5 sm:px-4 sm:py-3 rounded-none text-xs sm:text-sm font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper min-h-[44px] touch-target ${
                  activeTab === tab.id
                  ? "border border-ember bg-ember/10 text-ember"
                  : "bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-text)] hover:bg-[var(--gf-panel)] hover:border-[var(--gf-line)] hover:text-[var(--gf-text)]"
                }`}
                aria-pressed={activeTab === tab.id}
                aria-label={`${tab.label}, ${tab.count} items`}
              >
                <tab.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" aria-hidden />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.id === "dvir" ? "DVIR" : "Equipment"}</span>
                <span className="border border-current px-1.5 sm:px-2 py-0.5 font-mono text-[11px] tabular-nums">
                  {tab.count}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`ml-auto inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2.5 sm:px-4 sm:py-3 rounded-none text-xs sm:text-sm font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper min-h-[44px] min-w-[44px] touch-target ${
                showFilters
                ? "bg-ember/10 border border-ember text-ember"
                : "bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-text)] hover:bg-[var(--gf-panel)] hover:border-[var(--gf-line)] hover:text-[var(--gf-text)]"
              }`}
              aria-pressed={showFilters}
              aria-label={showFilters ? "Hide filters" : "Show filters"}
            >
              <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden />
              <span className="hidden sm:inline">Filters</span>
            </button>
          </div>
        </ScrollRevealSection>

        {/* Tab Content */}
        {activeTab === "dvir" && (
          <DVIRTab
            reports={dvirReports}
            loading={dvirLoading}
            error={dvirError}
            selectedId={selectedDvirId}
            onSelectId={setSelectedDvirId}
            search={dvirSearch}
            onSearchChange={setDvirSearch}
            status={dvirStatus}
            onStatusChange={setDvirStatus}
            dateRange={dvirDateRange}
            onDateRangeChange={setDvirDateRange}
            page={dvirPage}
            onPageChange={setDvirPage}
            pageSize={dvirPageSize}
            onPageSizeChange={setDvirPageSize}
            totalCount={dvirTotalCount}
            showFilters={showFilters}
            onRefresh={fetchDvirReports}
            enableAnimations={enableAnimations}
          />
        )}

        {activeTab === "equipment" && (
          <EquipmentTab
            inspections={equipmentInspections}
            loading={equipmentLoading}
            error={equipmentError}
            selectedId={selectedEquipmentId}
            onSelectId={setSelectedEquipmentId}
            search={equipmentSearch}
            onSearchChange={setEquipmentSearch}
            status={equipmentStatus}
            onStatusChange={setEquipmentStatus}
            equipmentType={equipmentType}
            onEquipmentTypeChange={setEquipmentType}
            dateRange={equipmentDateRange}
            onDateRangeChange={setEquipmentDateRange}
            page={equipmentPage}
            onPageChange={setEquipmentPage}
            pageSize={equipmentPageSize}
            onPageSizeChange={setEquipmentPageSize}
            totalCount={equipmentTotalCount}
            showFilters={showFilters}
            onRefresh={fetchEquipmentInspections}
            enableAnimations={enableAnimations}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
