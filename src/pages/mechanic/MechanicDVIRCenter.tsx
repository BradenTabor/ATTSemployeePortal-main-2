import { useEffect, useMemo, useState, useCallback, memo } from "react";
import { motion, AnimatePresence, useReducedMotion, useInView } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { DateField } from "../../components/forms/GlassyPickers";
import {
  AlertTriangle,
  CheckCircle2,
  Wrench,
  Loader2,
  Search,
  X,
  ChevronRight,
  ChevronDown,
  Images,
  FileSignature,
  Truck,
  Shield,
  ListChecks,
  ClipboardList,
  ChevronLeft,
  DollarSign,
  Plus,
  Trash2,
  Package,
} from "lucide-react";
import { logger } from "../../lib/logger";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useRef } from "react";
import { getDeviceCapabilities } from "../../lib/mobilePerf";

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";
const FIELD = `w-full min-w-0 min-h-11 rounded-none border border-line-light bg-paper px-3 py-2.5 text-base text-ink placeholder:text-ink-2 transition-colors focus:border-ember ${FOCUS}`;

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px !m-0 ${paper ? "text-ink/50" : "text-bone/60"}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function DVIRLoadingSkeleton() {
  return (
    <div role="status" aria-label="Loading DVIR reports" className="grid gap-4 lg:grid-cols-3">
      <span className="sr-only">Loading DVIR reports…</span>
      <div aria-hidden="true" className="relative space-y-4 border border-line-dark bg-surface-1 p-5">
        <FrameTicks />
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="space-y-2 border-b border-line-dark pb-4">
            <div className="h-4 w-2/3 bg-bone/20" />
            <div className="h-3 w-full bg-bone/10" />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="relative space-y-5 border border-line-light bg-paper p-5 lg:col-span-2">
        <FrameTicks paper />
        <div className="h-7 w-1/2 bg-ink/20" />
        <div className="h-24 bg-ink/10" />
        <div className="h-24 bg-ink/10" />
      </div>
    </div>
  );
}

// Scroll reveal wrapper component
function ScrollRevealSection({ 
  children, 
  delay = 0,
  className = "" 
}: { 
  children: React.ReactNode; 
  delay?: number;
  className?: string;
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      ref={ref}
      initial={prefersReducedMotion ? false : { opacity: 1, y: 16 }}
      animate={isInView && !prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 1 }}
      transition={{ duration: prefersReducedMotion ? 0.1 : 0.45, delay: prefersReducedMotion ? 0 : delay, ease: [0.2, 0.7, 0.2, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

type ChecklistValue = "" | "P" | "F" | "N/A";

interface ChecklistItem {
  id: string;
  label: string;
}

/** Part used in a repair/fix */
interface MechanicPart {
  part_name: string;
  quantity: number;
  part_number?: string;
  cost?: number;
}

interface DVIRReport {
  id: string;
  created_at: string;
  user_id: string | null;
  truck_number: string | null;
  mileage: number | null;
  drivers_name: string | null;
  chipper_number: string | null;
  trailer_number: string | null;
  truck_gvwr: string | null;
  trailer_chipper_gvwr: string | null;
  medical_card_required: string | null;
  drivers_license_number: string | null;
  drivers_license_class: string | null;
  drivers_license_exp: string | null;
  drivers_license_required: string | null;
  has_medical_card: string | null;
  medical_card_exp: string | null;
  copy_of_registration: string | null;
  copy_of_insurance: string | null;
  notes: string | null;
  vehicle_trailer_checklist: Record<string, ChecklistValue> | null;
  aerial_checklist: Record<string, ChecklistValue> | null;
  aerial_notes: string | null;
  mechanic_truck_number: string | null;
  mechanic_date: string | null;
  deficiency_corrected: string | null;
  mechanic_remarks: string | null;
  final_driver_signature: string | null;
  general_foreman_signature: string | null;
  mechanic_signature: string | null;
  driver_approval_signature: string | null;
  oil_dipstick_path: string;
  tire_photo_path: string | null;
  coolant_photo_path: string | null;
  damage_photo_path: string | null;
  detail_clean_truck_photo_path: string | null;
  /** Cost tracking fields from migration 20260114000000 */
  mechanic_cost: number | null;
  mechanic_parts_used: MechanicPart[] | null;
}

const VEHICLE_TRAILER_ITEMS: ChecklistItem[] = [
  { id: "air_compressor", label: "Air Compressor" },
  { id: "air_line", label: "Air Line" },
  { id: "batteries", label: "Batteries" },
  { id: "service_brakes", label: "Service Brakes" },
  { id: "brake_connections", label: "Brake Connections" },
  { id: "parking_brakes", label: "Parking Brakes" },
  { id: "clutch", label: "Clutch" },
  { id: "AC/heater", label: "AC/Heater" },
  { id: "defroster", label: "Defroster" },
  { id: "drive_line", label: "Drive Line" },
  { id: "engine", label: "Engine" },
  { id: "fifth_wheel", label: "Fifth Wheel" },
  { id: "horn", label: "Horn" },
  { id: "head_lights", label: "Head Lights" },
  {
    id: "safety_equipment",
    label: "Safety Equipment (First Aid, Fire Ext., Spare Fuses, etc.)",
  },
  { id: "taillights", label: "Taillights" },
  { id: "brake_lights", label: "Brake Lights" },
  { id: "turn_indicators", label: "Turn Indicators" },
  { id: "dash_lights", label: "Dash Lights" },
  { id: "safety_lights", label: "Safety Lights" },
  { id: "clearance_lights", label: "Clearance Lights" },
  { id: "mirrors", label: "Mirrors" },
  { id: "muffler", label: "Muffler" },
  { id: "oil_pressure", label: "Oil Pressure" },
  { id: "radiator", label: "Radiator" },
  { id: "fuel_tanks", label: "Fuel Tanks" },
  { id: "rear_end", label: "Rear End" },
  { id: "springs", label: "Springs" },
  { id: "starter", label: "Starter" },
  { id: "steering", label: "Steering" },
  { id: "tires", label: "Tires" },
  { id: "wheels", label: "Wheels" },
  { id: "windows", label: "Windows" },
  { id: "windshield_wipers", label: "Windshield Wipers" },
  { id: "reflectors", label: "Reflectors" },
  { id: "trailer_tires", label: "Trailer Tires" },
  { id: "trailer_wheels", label: "Trailer Wheels" },
  { id: "trailer_brakes", label: "Trailer Brakes" },
  { id: "trailer_brake_connections", label: "Trailer Brake Connections" },
  { id: "trailer_doors", label: "Trailer Doors" },
  { id: "trailer_springs", label: "Trailer Springs" },
  { id: "trailer_lights_all", label: "Trailer Lights (All)" },
  { id: "landing_gear", label: "Landing Gear" },
  { id: "trailer_hitch", label: "Trailer Hitch" },
  { id: "coupling_chains", label: "Coupling Chains" },
  { id: "axles", label: "Axles" },
  { id: "trailer_floor", label: "Trailer Floor" },
];

const AERIAL_LIFT_ITEMS: ChecklistItem[] = [
  { id: "hydraulic_oil_level", label: "Oil Level in Hydraulic Reservoir" },
  { id: "hydraulic_system_leaks", label: "Hydraulic System free of Leaks" },
  {
    id: "hydraulic_cylinders_leaks",
    label: "Hydraulic Cylinders free of Leaks",
  },
  { id: "fasteners_tight", label: "Fasteners at Proper Tightness" },
  { id: "booms_no_cracks", label: "Booms free of Cracks and Damage" },
  {
    id: "booms_no_debris",
    label: "Booms and Components free of Debris or Obstructions",
  },
  {
    id: "boom_functions_working",
    label: "All Boom Functions Working Properly",
  },
  {
    id: "grease_fittings_recent",
    label: "All Grease Fittings greased within 5 days",
  },
  {
    id: "dielectric_test_up_to_date",
    label: "Dielectric Inspection Test Up to Date",
  },
];

function getFailedItems(report: DVIRReport) {
  const vehicleFails: string[] = [];
  const aerialFails: string[] = [];

  if (report.vehicle_trailer_checklist) {
    for (const item of VEHICLE_TRAILER_ITEMS) {
      const val = report.vehicle_trailer_checklist[item.id];
      if (val === "F") {
        vehicleFails.push(item.label);
      }
    }
  }

  if (report.aerial_checklist) {
    for (const item of AERIAL_LIFT_ITEMS) {
      const val = report.aerial_checklist[item.id];
      if (val === "F") {
        aerialFails.push(item.label);
      }
    }
  }

  return { vehicleFails, aerialFails, allFails: [...vehicleFails, ...aerialFails] };
}

function getStatus(report: DVIRReport) {
  const { allFails } = getFailedItems(report);
  return allFails.length > 0 ? "failed" : "passed";
}

function hasMechanicUpdate(report: DVIRReport) {
  return Boolean(
    report.deficiency_corrected ||
      report.mechanic_remarks ||
      report.mechanic_date
  );
}

// Animation variants - defined outside component for stable references
const listItemVariants = {
  hidden: { opacity: 1, x: -10 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: {
      delay: Math.min(i * 0.02, 0.15), // Cap max delay for better performance
      duration: 0.2,
      ease: [0.4, 0, 0.2, 1] as [number, number, number, number],
    },
  }),
};

// Reduced motion variants
const listItemVariantsReduced = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.1 } },
};

// Stable page transition configs
const pageTransition = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.2 },
};

const pageTransitionReduced = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.1 },
};

// Memoized report row
const ReportListItem = memo(function ReportListItem({
  report,
  index,
  isSelected,
  onSelect,
  formatDateTime,
  prefersReducedMotion,
}: {
  report: DVIRReport;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  formatDateTime: (iso: string | null | undefined) => string;
  prefersReducedMotion: boolean | null;
}) {
  const { allFails } = getFailedItems(report);
  const mechanicFlag = hasMechanicUpdate(report);
  const status = getStatus(report);

  return (
    <motion.button
      custom={index}
      variants={prefersReducedMotion ? listItemVariantsReduced : listItemVariants}
      initial="hidden"
      animate="visible"
      onClick={onSelect}
      className={`w-full min-h-11 text-left px-4 py-3 border transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none flex items-center gap-3 group ${
        isSelected
          ? "border-ember bg-ember/10 text-ember"
          : "border-transparent text-bone hover:bg-surface-2"
      }`}
    >
      {/* Status indicator dot */}
      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
        status === "failed" ? "bg-danger" : "bg-verdant-500"
      }`} />
      
      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className={`font-medium text-sm truncate ${isSelected ? "text-ember" : "text-bone"}`}>
            {report.truck_number || "N/A"}
          </span>
          {mechanicFlag && (
            <span className="inline-flex items-center px-1.5 py-0.5 bg-surface-2 border border-line-dark rounded-none font-mono text-[11px] text-bone-2 font-medium">
              Fixed
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
          <span className="text-[11px] text-bone-2 truncate">
            {report.drivers_name || "Unknown"}
          </span>
          <span className="text-[11px] text-bone-2">•</span>
          <span className="text-[11px] text-bone-2">
            {formatDateTime(report.created_at)}
          </span>
        </div>
      </div>
      
      {/* Right side */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {allFails.length > 0 && (
          <span className="font-mono text-[11px] text-danger border border-danger/40 px-1.5 py-0.5">
            {allFails.length}
          </span>
        )}
        <ChevronRight aria-hidden="true" className={`w-4 h-4 transition-colors ${
          isSelected ? "text-ember" : "text-bone-2 group-hover:text-bone-2"
        }`} />
      </div>
    </motion.button>
  );
});

export default function MechanicDVIRCenter() {
  const { role } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const unauthorized = role && role !== "mechanic" && role !== "admin";

  const [reports, setReports] = useState<DVIRReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  const [activeTab, setActiveTab] = useState<"failed" | "passed">("failed");

  // Pagination State
  const pageSize = 15;
  const [currentPage, setCurrentPage] = useState(1);

  // Mechanic update form state
  const [updateTruckNumber, setUpdateTruckNumber] = useState("");
  const [updateDate, setUpdateDate] = useState("");
  const [updateDeficiencyCorrected, setUpdateDeficiencyCorrected] = useState("");
  const [updateRemarks, setUpdateRemarks] = useState("");
  const [updateCost, setUpdateCost] = useState("");
  const [updateParts, setUpdateParts] = useState<{ part_name: string; quantity: number; part_number: string }[]>([]);
  const [savingUpdate, setSavingUpdate] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const getPublicUrl = useCallback((path?: string | null) => {
    if (!path) return null;
    const { data } = supabase.storage.from("dvir-photos").getPublicUrl(path);
    return data.publicUrl ?? null;
  }, []);

  const isStoragePath = useCallback((s: string) => /[/\\]/.test(s) || /\.(png|jpe?g|webp)$/i.test(s), []);

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      const { data, error: supabaseError } = await supabase
        .from("dvir_reports")
        .select(
          `
            id,
            created_at,
            user_id,
            truck_number,
            mileage,
            drivers_name,
            chipper_number,
            trailer_number,
            truck_gvwr,
            trailer_chipper_gvwr,
            medical_card_required,
            drivers_license_number,
            drivers_license_class,
            drivers_license_exp,
            drivers_license_required,
            has_medical_card,
            medical_card_exp,
            copy_of_registration,
            copy_of_insurance,
            notes,
            vehicle_trailer_checklist,
            aerial_checklist,
            aerial_notes,
            mechanic_truck_number,
            mechanic_date,
            deficiency_corrected,
            mechanic_remarks,
            final_driver_signature,
            general_foreman_signature,
            mechanic_signature,
            driver_approval_signature,
            oil_dipstick_path,
            tire_photo_path,
            coolant_photo_path,
            damage_photo_path,
            detail_clean_truck_photo_path
          `
        )
        .order("created_at", { ascending: false })
        .range(from, to);

      if (supabaseError) throw supabaseError;

      setReports(data as DVIRReport[] || []);
    } catch (err) {
      logger.error("Error loading DVIR reports for mechanic center:", err);
      setError("Failed to load DVIR reports.");
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Filter reports based on active tab and search
  const filteredReports = useMemo(() => {
    let filtered = reports;

    // Filter by status
    if (activeTab === "failed") {
      filtered = filtered.filter((r) => getStatus(r) === "failed");
    } else {
      filtered = filtered.filter((r) => getStatus(r) === "passed");
    }

    // Filter by search query
    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.truck_number?.toLowerCase().includes(query) ||
          r.drivers_name?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [reports, activeTab, debouncedSearchQuery]);

  const failedReports = useMemo(
    () => reports.filter((r) => getStatus(r) === "failed"),
    [reports]
  );
  const passedReports = useMemo(
    () => reports.filter((r) => getStatus(r) === "passed"),
    [reports]
  );
  // Count of reports with mechanic updates - available for future stats display
  const _mechanicUpdatedCount = useMemo(
    () => reports.filter((r) => hasMechanicUpdate(r)).length,
    [reports]
  );
  void _mechanicUpdatedCount; // Suppress unused warning until used in UI

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedId) || null,
    [reports, selectedId]
  );

  const mediaEntries = useMemo(() => {
    if (!selectedReport) return [];
    const base = [
      { label: "Oil Dipstick", path: selectedReport.oil_dipstick_path },
      { label: "Tire Photo", path: selectedReport.tire_photo_path },
      { label: "Coolant Photo", path: selectedReport.coolant_photo_path },
      { label: "Damage Photo", path: selectedReport.damage_photo_path },
      { label: "Detail / Clean Truck Photo", path: selectedReport.detail_clean_truck_photo_path },
    ];
    return base
      .filter((entry) => entry.path)
      .map((entry) => {
        const url = getPublicUrl(entry.path);
        return url ? { label: entry.label, url } : null;
      })
      .filter((entry): entry is { label: string; url: string } => Boolean(entry));
  }, [selectedReport, getPublicUrl]);

  const signatureEntries = useMemo(() => {
    if (!selectedReport) return [];
    const base = [
      { label: "Final Driver Signature", path: selectedReport.final_driver_signature },
      { label: "General Foreman Signature", path: selectedReport.general_foreman_signature },
      { label: "Mechanic Signature", path: selectedReport.mechanic_signature },
      { label: "Driver Approval Signature", path: selectedReport.driver_approval_signature },
    ];
    const out: { label: string; url?: string; text?: string }[] = [];
    for (const entry of base) {
      const path = entry.path?.trim();
      if (!path) continue;
      if (isStoragePath(path)) {
        const url = getPublicUrl(path);
        if (url) out.push({ label: entry.label, url });
      } else {
        out.push({ label: entry.label, text: path });
      }
    }
    return out;
  }, [selectedReport, getPublicUrl, isStoragePath]);

  useEffect(() => {
    if (!selectedReport) {
      setUpdateTruckNumber("");
      setUpdateDate("");
      setUpdateDeficiencyCorrected("");
      setUpdateRemarks("");
      setUpdateCost("");
      setUpdateParts([]);
      return;
    }

    setUpdateTruckNumber(selectedReport.mechanic_truck_number || "");
    setUpdateDate(selectedReport.mechanic_date || "");
    setUpdateDeficiencyCorrected(selectedReport.deficiency_corrected || "");
    setUpdateRemarks(selectedReport.mechanic_remarks || "");
    setUpdateCost(selectedReport.mechanic_cost?.toString() || "");
    const existingParts = selectedReport.mechanic_parts_used;
    setUpdateParts(existingParts?.map(p => ({ part_name: p.part_name, quantity: p.quantity, part_number: p.part_number || "" })) || []);
  }, [selectedReport]);

  const handleSelectReport = (reportId: string) => {
    setSaveMessage(null);
    setSelectedId((prev) => (prev === reportId ? null : reportId));
  };

  // Add/remove parts handlers
  const handleAddPart = () => {
    setUpdateParts(prev => [...prev, { part_name: "", quantity: 1, part_number: "" }]);
  };

  const handlePartChange = (index: number, part: { part_name: string; quantity: number; part_number: string }) => {
    setUpdateParts(prev => {
      const newParts = [...prev];
      newParts[index] = part;
      return newParts;
    });
  };

  const handlePartRemove = (index: number) => {
    setUpdateParts(prev => prev.filter((_, i) => i !== index));
  };

  const handleSaveUpdate = async () => {
    if (!selectedReport) return;

    try {
      setSavingUpdate(true);
      setSaveMessage(null);

      // Filter out empty parts
      const validParts = updateParts.filter(p => p.part_name.trim());
      const costValue = updateCost ? parseFloat(updateCost) : null;

      const { error } = await supabase
        .from("dvir_reports")
        .update({
          mechanic_truck_number: updateTruckNumber || null,
          mechanic_date: updateDate || null,
          deficiency_corrected: updateDeficiencyCorrected || null,
          mechanic_remarks: updateRemarks || null,
          mechanic_cost: costValue,
          mechanic_parts_used: validParts.length > 0 ? validParts : null,
        })
        .eq("id", selectedReport.id);

      if (error) throw error;

      setReports((prev) =>
        prev.map((r) =>
          r.id === selectedReport.id
            ? {
                ...r,
                mechanic_truck_number: updateTruckNumber || null,
                mechanic_date: updateDate || null,
                deficiency_corrected: updateDeficiencyCorrected || null,
                mechanic_remarks: updateRemarks || null,
              }
            : r
        )
      );

      setSaveMessage("✅ Mechanic update saved successfully!");
      setTimeout(() => setSaveMessage(null), 4000);
    } catch (err) {
      logger.error("Error saving mechanic DVIR update:", err);
      setSaveMessage("❌ Failed to save update. Please try again.");
      setTimeout(() => setSaveMessage(null), 4000);
    } finally {
      setSavingUpdate(false);
    }
  };

  const formatDateTime = (iso: string | null | undefined) => {
    if (!iso) return "Unknown date";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const clearFilters = () => {
    setSearchQuery("");
    setActiveTab("failed");
    setCurrentPage(1);
  };

  const hasActiveFilters = searchQuery || activeTab !== "failed";

  const totalPages =
    filteredReports.length > 0
      ? Math.max(1, Math.ceil(filteredReports.length / pageSize))
      : 1;

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !prefersReducedMotion && !caps.prefersReducedMotion && !caps.isMobile;

  if (unauthorized) {
    return (
      <DashboardLayout title="Mechanic DVIR Center" pageHeading>
        <div className="min-h-screen bg-void px-5 sm:px-8 flex items-center justify-center">
          <div className="relative border border-line-dark bg-surface-1 p-8 text-center">
            <FrameTicks />
            <Shield aria-hidden="true" className="w-16 h-16 text-danger mx-auto mb-4" />
            <h2 className="type-novel text-2xl text-bone mb-2">Access Denied</h2>
            <p className="text-bone-2">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Mechanic DVIR Center" pageHeading>
      <div className="w-full min-h-screen bg-void text-bone">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 pb-8 pt-5 sm:pt-8">
          <motion.section
            initial={enableAnimations ? { opacity: 1, y: 16 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: enableAnimations ? 0.45 : 0.1, ease: [0.2, 0.7, 0.2, 1] }}
            className="relative mb-6 border border-line-dark bg-surface-1 p-5 sm:p-8"
          >
            <FrameTicks />
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-dark pb-4">
              <p className="type-instrument text-bone-2">01 / Mechanics</p>
              <span className="type-instrument border border-line-dark px-2 py-1 text-bone-2">
                {role === "admin" ? "ADMIN" : "MECH"}
              </span>
            </div>
            <h2 className="type-novel mt-5 text-[clamp(1.75rem,5vw,3rem)] text-bone">
              Inspections &amp; <span className="type-editorial-alt">repairs</span>
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
              Review inspections and document repairs
            </p>
          </motion.section>

          <div className="space-y-3 sm:space-y-4">
            {/* Status and search */}
            <ScrollRevealSection delay={0}>
              <div className="relative border border-line-dark bg-surface-1 p-3 sm:p-4">
                <FrameTicks />
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                  {/* Status Toggle */}
                  <div className="flex w-full shrink-0 gap-1 p-1 bg-void border border-line-dark sm:w-auto">
                    {[
                      { id: "failed", label: "Need Review", icon: AlertTriangle, count: failedReports.length, color: "text-danger" },
                      { id: "passed", label: "Passed", icon: CheckCircle2, count: passedReports.length, color: "text-bone-2" },
                    ].map(({ id, label, icon: Icon, count, color }) => (
                      <button
                        key={id}
                        onClick={() => {
                          setActiveTab(id as "failed" | "passed");
                          setCurrentPage(1);
                        }}
                        className={`${FOCUS} inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap px-2 sm:flex-none sm:gap-1.5 sm:px-3 py-1.5 sm:py-2 border rounded-none text-[11px] sm:text-xs font-medium transition-colors ${
                          activeTab === id
                            ? "border-ember bg-ember/10 text-ember"
                            : "border-transparent text-bone-2 hover:text-bone hover:bg-surface-2"
                        }`}
                      >
                        <Icon aria-hidden="true" className={`w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0 ${activeTab === id ? "text-ember" : color}`} />
                        <span>{label}</span>
                        <span className={`px-1 sm:px-1.5 py-0.5 rounded-none font-mono text-[11px] font-medium ${
                          activeTab === id ? "border border-ember/40 text-ember" : "border border-line-dark text-bone-2"
                        }`}>
                          {count}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Search */}
                  <div className="relative flex-1 min-w-0">
                    <Search aria-hidden="true" className="absolute left-2 sm:left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2 flex-shrink-0" />
                    <input
                      type="text"
                      placeholder="Search truck or driver..."
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      className={`${FIELD} pl-10 pr-12`}
                    />
                    {searchQuery && (
                      <button
                        onClick={() => {
                          setSearchQuery("");
                          setCurrentPage(1);
                        }}
                        className={`absolute right-0 top-1/2 -translate-y-1/2 min-h-11 min-w-11 flex items-center justify-center text-ink-2 hover:text-ink transition-colors ${FOCUS}`}
                        aria-label="Clear search"
                      >
                        <X aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    )}
                  </div>

                  {/* Clear filters */}
                  {hasActiveFilters && (
                    <button
                      onClick={clearFilters}
                      className={`inline-flex min-h-11 items-center justify-center gap-2 border border-line-dark px-3 py-2 text-xs text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors ${FOCUS}`}
                    >
                      <X aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </ScrollRevealSection>

            {/* DVIR records */}
            <ScrollRevealSection delay={0.1}>
              {/* Loading / Error */}
              {loading && <DVIRLoadingSkeleton />}

              {error && (
                <div role="alert" className="rounded-none border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </div>
              )}

              {!loading && !error && (
                <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
                  {/* Reports list */}
                  <div className="relative border border-line-dark bg-surface-1 flex flex-col min-h-0">
                    <FrameTicks />
                    {/* Reports header */}
                    <div className="flex items-center justify-between px-4 py-3 bg-surface-2 border-b border-line-dark shrink-0 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${activeTab === "failed" ? "bg-danger" : "bg-verdant-500"}`} />
                        <span className="text-xs font-medium text-bone-2">
                          {activeTab === "failed" ? "Need Review" : "Passed"}
                        </span>
                        <span className="text-[11px] text-bone-2">({filteredReports.length})</span>
                      </div>
                      {/* Compact pagination */}
                      {filteredReports.length > 0 && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                            aria-label="Previous page"
                            className={`relative flex min-h-11 min-w-11 items-center justify-center border border-line-dark text-bone-2 hover:text-bone hover:bg-surface-3 disabled:border-dashed disabled:cursor-not-allowed transition-colors ${FOCUS}`}
                          >
                            <ChevronLeft aria-hidden="true" className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[11px] text-bone-2 min-w-[40px] text-center">
                            {currentPage}/{totalPages}
                          </span>
                          <button
                            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                            disabled={currentPage === totalPages}
                            aria-label="Next page"
                            className={`relative flex min-h-11 min-w-11 items-center justify-center border border-line-dark text-bone-2 hover:text-bone hover:bg-surface-3 disabled:border-dashed disabled:cursor-not-allowed transition-colors ${FOCUS}`}
                          >
                            <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Scrollable list - shorter on mobile so detail panel is visible */}
                    <div className="max-h-[220px] sm:max-h-[320px] lg:max-h-[500px] overflow-y-auto flex-1 min-h-0 divide-y divide-line-dark">
                      {filteredReports.length === 0 ? (
                        <div className="p-4 text-center text-bone-2">
                          <CheckCircle2 aria-hidden="true" className="w-8 h-8 text-bone-2 mx-auto mb-2" />
                          <p className="text-sm">
                            {searchQuery ? "No matches" : activeTab === "failed" ? "All clear!" : "No records"}
                          </p>
                        </div>
                      ) : (
                        filteredReports.map((report, index) => (
                          <ReportListItem
                            key={report.id}
                            report={report}
                            index={index}
                            isSelected={report.id === selectedId}
                            onSelect={() => handleSelectReport(report.id)}
                            formatDateTime={formatDateTime}
                            prefersReducedMotion={prefersReducedMotion}
                          />
                        ))
                      )}
                    </div>
                  </div>

                  {/* Report detail */}
                  <div className="lg:col-span-2 min-w-0">
                    <AnimatePresence mode="wait">
                      {!selectedReport ? (
                        <motion.div
                          key="empty-state"
                          {...(prefersReducedMotion ? pageTransitionReduced : pageTransition)}
                          className="h-full min-h-[200px] sm:min-h-[280px] lg:min-h-[300px] relative border border-line-dark bg-surface-1 p-5 sm:p-8 flex flex-col items-center justify-center text-center"
                        >
                          <FrameTicks />
                          <div className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-none bg-surface-2 border border-line-dark mb-2 sm:mb-3">
                            <ClipboardList aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5 text-bone-2" />
                          </div>
                          <p className="type-novel text-xl text-bone mb-1">
                            Select a DVIR
                          </p>
                          <p className="text-[11px] sm:text-xs text-bone-2">
                            Choose a report to view details
                          </p>
                        </motion.div>
                      ) : (
                        <motion.div
                          key={selectedId}
                          {...(prefersReducedMotion ? pageTransitionReduced : pageTransition)}
                          className="space-y-2 sm:space-y-3"
                        >
                          {/* Inspection document */}
                          <div className="relative border border-line-light bg-paper min-w-0">
                            <FrameTicks paper />
                            {/* Report header */}
                            <div className="bg-paper-2 border-b border-line-light px-3 sm:px-4 py-2 sm:py-3">
                              <div className="flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
                                <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-none border border-line-light flex items-center justify-center flex-shrink-0">
                                    <Truck aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5 text-ink-2" />
                                  </div>
                                  <div className="min-w-0">
                                    <h3 className="type-novel text-xl sm:text-2xl text-ink break-words">
                                      Truck {selectedReport.truck_number || "N/A"}
                                    </h3>
                                    <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-ink-2 flex-wrap">
                                      <span className="truncate">{selectedReport.drivers_name || "Unknown"}</span>
                                      <span className="text-ink-2">•</span>
                                      <span>{selectedReport.mileage?.toLocaleString() || "—"} mi</span>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
                                  {hasMechanicUpdate(selectedReport) && (
                                    <span className="inline-flex items-center gap-1 border border-line-light px-2 py-1 font-mono text-[11px] text-ink">
                                      <Wrench aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                      Fixed
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-none text-[11px] sm:text-xs font-medium ${
                                      getStatus(selectedReport) === "failed"
                                        ? "bg-danger/15 text-[#A1242B] border border-danger/25"
                                        : "bg-paper-2 text-ink border border-line-light"
                                    }`}
                                  >
                                    {getStatus(selectedReport) === "failed" ? (
                                      <>
                                        <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5" />
                                        Review
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle2 aria-hidden="true" className="w-3.5 h-3.5" />
                                        Passed
                                      </>
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Inspection findings */}
                            <div className="px-3 sm:px-4 py-3 sm:py-4 space-y-3 sm:space-y-4">
                              {/* Failed items */}
                              {(() => {
                                const { vehicleFails, aerialFails, allFails } = getFailedItems(selectedReport);

                                if (allFails.length === 0) {
                                  return (
                                    <div className="rounded-none border border-line-light bg-paper-2 px-3 py-2 flex items-center gap-2">
                                      <CheckCircle2 aria-hidden="true" className="w-4 h-4 text-ink flex-shrink-0" />
                                      <span className="text-sm text-ink">All items passed</span>
                                    </div>
                                  );
                                }

                                return (
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-xs font-medium text-[#A1242B]">
                                      <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5" />
                                      {allFails.length} Failed Item{allFails.length !== 1 ? "s" : ""}
                                    </div>

                                    <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
                                      {vehicleFails.length > 0 && (
                                        <div className="rounded-none border border-danger/20 bg-danger/5 p-2 sm:p-2.5 max-h-32 sm:max-h-40 overflow-y-auto">
                                          <div className="text-[11px] uppercase text-[#A1242B] mb-1.5 font-mono font-medium tracking-[0.14em]">Vehicle / Trailer</div>
                                          <ul className="space-y-1">
                                            {vehicleFails.map((label) => (
                                              <li key={label} className="flex items-start gap-1.5 text-xs text-[#A1242B]">
                                                <span className="w-1 h-1 bg-danger rounded-full mt-1.5 flex-shrink-0" />
                                                {label}
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}

                                      {aerialFails.length > 0 && (
                                        <div className="rounded-none border border-danger/30 bg-danger/5 p-2 sm:p-2.5 max-h-32 sm:max-h-40 overflow-y-auto">
                                          <div className="text-[11px] uppercase text-[#A1242B] mb-1.5 font-mono font-medium tracking-[0.14em]">Aerial Lift</div>
                                          <ul className="space-y-1">
                                            {aerialFails.map((label) => (
                                              <li key={label} className="flex items-start gap-1.5 text-xs text-[#A1242B]">
                                                <span className="w-1 h-1 bg-danger rounded-full mt-1.5 flex-shrink-0" />
                                                {label}
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })()}

                              {/* Driver notes and vehicle details */}
                              <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
                                <div className="rounded-none border border-line-light bg-paper-2 p-2 sm:p-2.5">
                                  <div className="text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">Driver Notes</div>
                                  <p className="text-sm text-ink-2 break-words">
                                    {selectedReport.notes?.trim() || "No notes"}
                                  </p>
                                </div>
                                <div className="rounded-none border border-line-light bg-paper-2 p-2 sm:p-2.5">
                                  <div className="text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">Vehicle Info</div>
                                  <div className="grid grid-cols-1 gap-1 text-xs text-ink-2 break-words">
                                    <span>Chipper: {selectedReport.chipper_number || "—"}</span>
                                    <span>Trailer: {selectedReport.trailer_number || "—"}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Full checklist review */}
                              <details className="group border-t border-line-light">
                                <summary className={`flex items-center justify-between min-h-11 cursor-pointer py-3 text-[11px] sm:text-xs font-medium text-ink-2 hover:text-ink transition-colors ${FOCUS}`}>
                                  <span className="flex items-center gap-1.5">
                                    <ListChecks aria-hidden="true" className="w-3.5 h-3.5 text-ink-2" />
                                    Full Checklist Review
                                  </span>
                                  <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                                </summary>
                                <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 pt-1.5 sm:pt-2">
                                  <div className="rounded-none border border-line-light bg-paper-2 p-2 sm:p-2.5">
                                    <div className="text-[11px] uppercase text-ink-2 mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.14em]">Vehicle / Trailer</div>
                                    <div className="max-h-36 sm:max-h-48 overflow-y-auto space-y-0.5">
                                      {VEHICLE_TRAILER_ITEMS.map((item) => {
                                        const value = selectedReport.vehicle_trailer_checklist?.[item.id];
                                        const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                        return (
                                          <div key={item.id} className="flex items-center justify-between py-1 text-[11px] text-ink-2 gap-2 border-b border-line-light">
                                            <span className="min-w-0 break-words">{item.label}</span>
                                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                              status === "pass" ? "bg-verdant-500" : status === "fail" ? "bg-danger" : status === "na" ? "bg-ink-2" : "bg-surface-3"
                                            }`} />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  <div className="rounded-none border border-line-light bg-paper-2 p-2 sm:p-2.5">
                                    <div className="text-[11px] uppercase text-ink-2 mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.14em]">Aerial Lift</div>
                                    <div className="max-h-36 sm:max-h-48 overflow-y-auto space-y-0.5">
                                      {AERIAL_LIFT_ITEMS.map((item) => {
                                        const value = selectedReport.aerial_checklist?.[item.id];
                                        const status = value === "P" ? "pass" : value === "F" ? "fail" : value === "N/A" ? "na" : "pending";
                                        return (
                                          <div key={item.id} className="flex items-center justify-between py-1 text-[11px] text-ink-2 gap-2 border-b border-line-light">
                                            <span className="min-w-0 break-words">{item.label}</span>
                                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                              status === "pass" ? "bg-verdant-500" : status === "fail" ? "bg-danger" : status === "na" ? "bg-ink-2" : "bg-surface-3"
                                            }`} />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              </details>

                              {/* Photos Section - Collapsible */}
                              <details className="group border-t border-line-light">
                                <summary className={`flex items-center justify-between min-h-11 cursor-pointer py-3 text-[11px] sm:text-xs font-medium text-ink-2 hover:text-ink transition-colors ${FOCUS}`}>
                                  <span className="flex items-center gap-1.5">
                                    <Images aria-hidden="true" className="w-3.5 h-3.5 text-ink-2" />
                                    Photos ({mediaEntries.length})
                                  </span>
                                  <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                                </summary>
                                {mediaEntries.length === 0 ? (
                                  <p className="text-[11px] text-ink-2 pt-1">No photos uploaded</p>
                                ) : (
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2 pt-1.5 sm:pt-2">
                                    {mediaEntries.map((media) => (
                                      <a
                                        key={media.label}
                                        href={media.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`group/img block rounded-none border border-line-light bg-paper overflow-hidden transition-colors hover:border-ink/50 ${FOCUS}`}
                                      >
                                        <img loading="lazy" src={media.url} alt={media.label} className="h-16 sm:h-20 w-full object-cover transition-transform duration-200 motion-safe:group-hover/img:scale-105" />
                                        <div className="px-1 sm:px-1.5 py-0.5 sm:py-1 text-[11px] text-ink-2 truncate">{media.label}</div>
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </details>

                              {/* Signatures Section - Collapsible */}
                              <details className="group border-t border-line-light">
                                <summary className={`flex items-center justify-between min-h-11 cursor-pointer py-3 text-[11px] sm:text-xs font-medium text-ink-2 hover:text-ink transition-colors ${FOCUS}`}>
                                  <span className="flex items-center gap-1.5">
                                    <FileSignature aria-hidden="true" className="w-3.5 h-3.5 text-ink-2" />
                                    Signatures ({signatureEntries.length})
                                  </span>
                                  <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                                </summary>
                                {signatureEntries.length === 0 ? (
                                  <p className="text-[11px] text-ink-2 pt-1">No signatures</p>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                                    {signatureEntries.map((signature) =>
                                      "url" in signature && signature.url ? (
                                        <a
                                          key={signature.label}
                                          href={signature.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className={`rounded-none border border-line-light bg-paper p-2 transition-colors hover:border-ink/50 ${FOCUS}`}
                                        >
                                          <div className="text-[11px] text-ink-2 mb-1 truncate">{signature.label}</div>
                                          <img loading="lazy" src={signature.url} alt={signature.label} className="h-16 w-full object-contain" />
                                        </a>
                                      ) : (
                                        <div
                                          key={signature.label}
                                          className="rounded-none border border-line-light bg-paper p-2"
                                        >
                                          <div className="text-[11px] text-ink-2 mb-1 truncate">{signature.label}</div>
                                          <p className="text-[11px] text-ink truncate">{signature.text ?? "—"}</p>
                                        </div>
                                      )
                                    )}
                                  </div>
                                )}
                              </details>
                            </div>
                          </div>

                          {/* Repair record */}
                          <div className="relative border border-line-light bg-paper min-w-0">
                            <FrameTicks paper />
                            <div className="flex items-center justify-between px-3 sm:px-4 py-3 bg-paper-2 border-b border-line-light">
                              <div className="flex items-center gap-1.5 sm:gap-2">
                                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-none bg-paper-2 border border-line-light flex items-center justify-center">
                                  <Wrench aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-ink-2" />
                                </div>
                                <span className="text-xs sm:text-sm font-medium text-ink">Record Fix</span>
                              </div>
                            </div>

                            <div className="px-4 sm:px-5 py-4 sm:py-5 space-y-4">
                              {/* Truck # & Date Row */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-[11px] uppercase text-ink-2 mb-1 font-mono font-medium tracking-[0.14em]">Truck #</label>
                                  <input
                                    value={updateTruckNumber}
                                    onChange={(e) => setUpdateTruckNumber(e.target.value)}
                                    placeholder="e.g., 101"
                                    className={FIELD}
                                  />
                                </div>
                                <div className="relative min-w-0">
                                  <DateField
                                    label="Date"
                                    value={updateDate}
                                    onValueChange={setUpdateDate}
                                    variant="ember"
                                    containerClassName="min-w-0 text-ink [&_*]:rounded-none [&_*]:shadow-none [&_*]:backdrop-blur-none [&_input]:bg-paper [&_input]:text-ink [&_button]:min-h-11 [&_button]:text-ink [&_svg]:text-ink-2"
                                    labelClassName="!font-mono !text-[11px] !uppercase !tracking-[0.12em] !text-ink-2"
                                    className="!min-h-11 !rounded-none !border-line-light !bg-paper !bg-none !py-2.5 !pl-9 !pr-9 !text-base !text-ink focus-visible:!ring-ember"
                                  />
                                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3 h-4 w-4 text-ink-2" />
                                </div>
                              </div>

                              {/* Fix Description */}
                              <div>
                                <label className="block text-[11px] uppercase text-ink-2 mb-0.5 sm:mb-1 font-mono font-medium tracking-[0.14em]">Fix Applied *</label>
                                <textarea
                                  value={updateDeficiencyCorrected}
                                  onChange={(e) => setUpdateDeficiencyCorrected(e.target.value)}
                                  placeholder="What was done? E.g., Replaced brake pads..."
                                  rows={2}
                                  className={FIELD}
                                />
                              </div>

                              {/* Cost Input */}
                              <div>
                                <label className="block text-[11px] uppercase text-ink-2 mb-0.5 sm:mb-1 font-mono font-medium tracking-[0.14em]">Cost (Optional)</label>
                                <div className="relative">
                                  <DollarSign aria-hidden="true" className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2" />
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={updateCost}
                                    onChange={(e) => setUpdateCost(e.target.value)}
                                    placeholder="0.00"
                                    className={`${FIELD} pl-9`}
                                  />
                                </div>
                              </div>

                              {/* Parts Used - stacked on mobile, grid on sm+ */}
                              <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                  <label className="text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                                    Parts Used (Optional)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={handleAddPart}
                                    className={`inline-flex min-h-11 items-center gap-1 border border-line-light bg-paper px-3 py-2 text-xs text-ink hover:bg-paper-3 transition-colors ${FOCUS}`}
                                  >
                                    <Plus aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                    Add Part
                                  </button>
                                </div>
                                
                                {updateParts.length > 0 && (
                                  <div className="space-y-1.5 sm:space-y-2">
                                    {updateParts.map((part, index) => (
                                      <div key={index} className="flex gap-1 sm:gap-1.5 items-start">
                                        <div className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-1 sm:gap-1.5">
                                          <input
                                            type="text"
                                            placeholder="Part name"
                                            value={part.part_name}
                                            onChange={(e) => handlePartChange(index, { ...part, part_name: e.target.value })}
                                            className={`${FIELD} col-span-2 sm:col-span-1`}
                                          />
                                          <input
                                            type="number"
                                            placeholder="Qty"
                                            min={1}
                                            value={part.quantity || ""}
                                            onChange={(e) => handlePartChange(index, { ...part, quantity: parseInt(e.target.value) || 1 })}
                                            className={FIELD}
                                          />
                                          <input
                                            type="text"
                                            placeholder="Part #"
                                            value={part.part_number || ""}
                                            onChange={(e) => handlePartChange(index, { ...part, part_number: e.target.value })}
                                            className={FIELD}
                                          />
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handlePartRemove(index)}
                                          aria-label="Remove part"
                                          className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-light text-[#A1242B] hover:border-danger hover:bg-danger/10 transition-colors ${FOCUS}`}
                                        >
                                          <Trash2 aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                
                                {updateParts.length === 0 && (
                                  <div className="rounded-none border border-dashed border-line-light p-2 sm:p-3 text-center">
                                    <Package aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5 text-ink-2 mx-auto mb-0.5 sm:mb-1" />
                                    <p className="text-[11px] text-ink-2">No parts added yet</p>
                                  </div>
                                )}
                              </div>

                              {/* Remarks */}
                              <div>
                                <label className="block text-[11px] uppercase text-ink-2 mb-0.5 sm:mb-1 font-mono font-medium tracking-[0.14em]">Additional Notes (Optional)</label>
                                <textarea
                                  value={updateRemarks}
                                  onChange={(e) => setUpdateRemarks(e.target.value)}
                                  rows={2}
                                  placeholder="Any additional details..."
                                  className={FIELD}
                                />
                              </div>

                              <AnimatePresence>
                                {saveMessage && (
                                  <motion.div
                                    key="save-feedback"
                                    role={saveMessage.includes("✅") ? "status" : "alert"}
                                    initial={prefersReducedMotion ? false : { opacity: 0, y: -5 }}
                                    animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -5 }}
                                    transition={{ duration: prefersReducedMotion ? 0.1 : 0.15 }}
                                    className={`rounded-none px-3 py-2 text-xs font-medium ${
                                      saveMessage.includes("✅")
                                        ? "bg-paper-2 border border-line-light text-ink"
                                        : "bg-danger/10 border border-danger/20 text-[#A1242B]"
                                    }`}
                                  >
                                    {saveMessage}
                                  </motion.div>
                                )}
                              </AnimatePresence>

                              <button
                                type="button"
                                onClick={handleSaveUpdate}
                                disabled={savingUpdate}
                                className={`cta-ember cta-shape-leaf w-full inline-flex min-h-11 items-center justify-center gap-2 border border-ember px-4 py-3 text-sm font-semibold disabled:border-dashed disabled:cursor-not-allowed transition-colors ${FOCUS}`}
                              >
                                {savingUpdate ? (
                                  <>
                                    <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                                    Saving...
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
                                    Save Update
                                  </>
                                )}
                              </button>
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
        </div>
      </div>
    </DashboardLayout>
  );
}
