import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Truck,
  Wrench,
  Shield,
  AlertTriangle,
  Filter,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { logger } from "../../lib/logger";

import {
  type DVIRReport,
  type EquipmentInspection,
  getDVIRStatus,
  hasMechanicUpdate,
  inspectionNeedsAttention,
  equipmentHasMechanicFix,
  getDateRangeStart,
  DVIRTab,
  EquipmentTab,
} from "./equipment-logs";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function MechanicEquipmentLogs() {
  const { role, user } = useAuth();
  const hasAccess = role === "mechanic" || role === "admin";

  // Tab state
  const [activeTab, setActiveTab] = useState<"dvir" | "equipment">("dvir");

  // DVIR state
  const [dvirReports, setDvirReports] = useState<DVIRReport[]>([]);
  const [dvirLoading, setDvirLoading] = useState(true);
  const [dvirError, setDvirError] = useState<string | null>(null);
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

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  // Device capabilities
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // Storage helpers
  const getDvirPublicUrl = useCallback((path?: string | null) => {
    if (!path) return null;
    const { data } = supabase.storage.from("dvir-photos").getPublicUrl(path);
    return data.publicUrl ?? null;
  }, []);

  const getEquipmentPublicUrl = useCallback((path?: string | null) => {
    if (!path) return null;
    const { data } = supabase.storage.from("equipment-inspection-photos").getPublicUrl(path);
    return data.publicUrl ?? null;
  }, []);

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
  // COMPUTED STATS
  // ==========================================================================

  const stats = useMemo(() => {
    // DVIRs that still need review (have failures AND no mechanic fix)
    const dvirNeedsReview = dvirReports.filter((r) => getDVIRStatus(r) === "failed").length;
    // All DVIRs with mechanic updates
    const dvirFixed = dvirReports.filter((r) => hasMechanicUpdate(r)).length;
    
    // Equipment that still needs attention (has failures AND no mechanic fix)
    const equipNeedsReview = equipmentInspections.filter((i) => inspectionNeedsAttention(i)).length;
    // All equipment with mechanic fixes
    const equipFixed = equipmentInspections.filter((i) => equipmentHasMechanicFix(i)).length;
    
    return {
      totalDvir: dvirReports.length,
      totalEquip: equipmentInspections.length,
      needsReview: dvirNeedsReview + equipNeedsReview,
      fixed: dvirFixed + equipFixed,
      dvirNeedsReview,
      dvirFixed,
      equipNeedsReview,
      equipFixed,
    };
  }, [dvirReports, equipmentInspections]);

  // ==========================================================================
  // ACCESS DENIED
  // ==========================================================================

  if (!hasAccess) {
    return (
      <DashboardLayout title="Fleet & Equipment Center" pageHeading>
        <div className="mx-auto w-full max-w-[1320px] px-5 py-8 sm:px-8">
          <div className="relative border border-line-dark bg-surface-1 p-6 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,3.5rem)] text-bone">Fleet & Equipment <span className="type-editorial-alt">Center</span></h1>
            <Shield className="mb-4 mt-8 h-10 w-10 text-danger" aria-hidden="true" />
            <h2 className="type-novel mb-2 text-2xl text-bone">Access Denied</h2>
            <p className="text-bone-2">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Fleet & Equipment Center" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 bg-void px-5 pb-8 pt-3 sm:px-8 sm:pt-6">
        <motion.header
          initial={enableAnimations ? { opacity: 0.84 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="relative border border-line-dark bg-surface-1 p-5 sm:p-8"
        >
          <FrameTicks />
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="type-instrument flex items-center gap-2 text-bone-2"><Wrench className="h-4 w-4" aria-hidden="true" />Mechanics Portal</p>
            <span className="type-instrument inline-flex items-center gap-2 border border-line-dark px-3 py-2 text-bone-2">
              <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden="true" />
              {role === "admin" ? "ADMIN ACCESS" : "MECHANIC"}
            </span>
          </div>
          <h1 className="type-novel max-w-4xl text-[clamp(2rem,5vw,3.75rem)] text-bone">Fleet & Equipment <span className="type-editorial-alt">Center</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone-2 sm:text-base">Review and repair DVIR reports and equipment inspections</p>
        </motion.header>

        <section className="relative border border-line-dark bg-surface-1 p-5 sm:p-6" aria-label="Items Requiring Attention">
          <FrameTicks />
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-ember" aria-hidden="true" />
              <div>
                <p className="type-instrument text-bone">Items Requiring Attention</p>
                <p className="mt-2 text-sm text-bone-2">DVIR & Equipment issues pending review</p>
              </div>
            </div>
            <div className="border-t border-line-dark pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-right">
              <p className="type-numeric text-4xl text-bone sm:text-5xl">{stats.needsReview}</p>
              <p className="mt-3 font-mono text-[11px] text-bone-2">{stats.dvirNeedsReview} DVIR • {stats.equipNeedsReview} Equipment</p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-2 border-y border-line-dark py-3 sm:flex sm:flex-wrap">
          {[
            { id: "dvir" as const, label: "DVIR Reports", shortLabel: "DVIR", icon: Truck, count: stats.totalDvir, badge: stats.dvirNeedsReview },
            { id: "equipment" as const, label: "Equipment Inspections", shortLabel: "Equipment", icon: Wrench, count: stats.totalEquip, badge: stats.equipNeedsReview },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 border px-3 py-3 text-sm font-medium transition-colors motion-reduce:transition-none sm:px-4 ${activeTab === tab.id ? "border-ember bg-ember/10 text-ember" : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2 hover:text-bone"}`}
            >
              <tab.icon className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
              <span className="hidden sm:inline">{tab.label}</span><span className="sm:hidden">{tab.shortLabel}</span>
              <span className="border border-current px-1.5 py-0.5 font-mono text-[11px]">{tab.count}</span>
              {tab.badge > 0 && <span className="border border-line-dark px-1.5 py-0.5 font-mono text-[11px] text-bone-2">{tab.badge}<span className="sr-only"> requiring attention</span></span>}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-pressed={showFilters}
            className={`col-span-2 inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-3 text-sm transition-colors motion-reduce:transition-none sm:ml-auto ${showFilters ? "border-ember bg-ember/10 text-ember" : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2 hover:text-bone"}`}
          >
            <Filter className="h-4 w-4" aria-hidden="true" /><span>Filters</span>
          </button>
        </div>

          {/* DVIR TAB CONTENT */}
          {activeTab === "dvir" && (
            <DVIRTab
              dvirReports={dvirReports}
              dvirLoading={dvirLoading}
              dvirError={dvirError}
              dvirSearch={dvirSearch}
              setDvirSearch={setDvirSearch}
              dvirStatus={dvirStatus}
              setDvirStatus={setDvirStatus}
              dvirPage={dvirPage}
              setDvirPage={setDvirPage}
              dvirPageSize={dvirPageSize}
              setDvirPageSize={setDvirPageSize}
              dvirDateRange={dvirDateRange}
              setDvirDateRange={setDvirDateRange}
              dvirTotalCount={dvirTotalCount}
              showFilters={showFilters}
              isExporting={isExporting}
              setIsExporting={setIsExporting}
              exportSuccess={exportSuccess}
              setExportSuccess={setExportSuccess}
              userEmail={user?.email}
              debouncedDvirSearch={debouncedDvirSearch}
              onRefresh={fetchDvirReports}
              setDvirReports={setDvirReports}
              getDvirPublicUrl={getDvirPublicUrl}
            />
          )}

          {/* EQUIPMENT TAB CONTENT */}
          {activeTab === "equipment" && (
            <EquipmentTab
              equipmentInspections={equipmentInspections}
              equipmentLoading={equipmentLoading}
              equipmentError={equipmentError}
              equipmentSearch={equipmentSearch}
              setEquipmentSearch={setEquipmentSearch}
              equipmentStatus={equipmentStatus}
              setEquipmentStatus={setEquipmentStatus}
              equipmentType={equipmentType}
              setEquipmentType={setEquipmentType}
              equipmentPage={equipmentPage}
              setEquipmentPage={setEquipmentPage}
              equipmentPageSize={equipmentPageSize}
              setEquipmentPageSize={setEquipmentPageSize}
              equipmentDateRange={equipmentDateRange}
              setEquipmentDateRange={setEquipmentDateRange}
              equipmentTotalCount={equipmentTotalCount}
              showFilters={showFilters}
              isExporting={isExporting}
              setIsExporting={setIsExporting}
              exportSuccess={exportSuccess}
              setExportSuccess={setExportSuccess}
              userEmail={user?.email}
              debouncedEquipmentSearch={debouncedEquipmentSearch}
              onRefresh={fetchEquipmentInspections}
              setEquipmentInspections={setEquipmentInspections}
              getEquipmentPublicUrl={getEquipmentPublicUrl}
            />
          )}
        </div>
    </DashboardLayout>
  );
}
