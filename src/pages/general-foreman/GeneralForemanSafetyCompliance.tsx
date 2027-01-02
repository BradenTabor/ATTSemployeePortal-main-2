import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  ClipboardList,
  Search,
  MapPin,
  User,
  Users,
  UserPlus,
  Clock,
  AlignLeft,
  Thermometer,
  Wind,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  FileText,
  CheckCircle2,
  FileEdit,
  Calendar,
  SortDesc,
  X,
  Maximize2,
  Minimize2,
  Info,
  Download,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { PaginationControls } from "../../components/PaginationControls";
import type { DailyJsaRecord, JsaSpan, ObserverSignature, SharedUser } from "../forms/DailyJSAForm";
import TableSkeleton from "../../components/skeletons/TableSkeleton";
import CardListSkeleton from "../../components/skeletons/CardListSkeleton";
import { logger } from "../../lib/logger";
import JsaExportModal from "./JsaExportModal";
import type { AdminJsaRow } from "../admin/admin-jsa/types";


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

type GFJsaRow = DailyJsaRecord & {
  user_email?: string | null;
  user_name?: string | null;
  user_role?: string | null;
};

type UserProfileMeta = {
  email?: string | null;
  role?: string | null;
  full_name?: string | null;
};

const pageSize = 20;

type JobSelection = {
  key: string;
  label?: string;
};

type WeatherPayload = {
  conditions?: Record<string, boolean>;
  modifiers?: Record<string, boolean>;
};

const WEATHER_CONDITIONS = [
  { key: "sunny", label: "Sunny" },
  { key: "rain", label: "Rain" },
  { key: "overcast", label: "Overcast" },
  { key: "windy", label: "Windy" },
];

const WEATHER_MODIFIERS = [
  { key: "hot_dry", label: "Hot / Dry" },
  { key: "wet", label: "Wet" },
  { key: "cold", label: "Cold" },
  { key: "ice_snow", label: "Ice / Snow" },
];

const HAZARD_ITEMS = [
  { key: "lines_energized", label: "Lines energized" },
  { key: "secondary_voltage", label: "Secondary voltage" },
  { key: "open_wire_secondary", label: "Open-wire secondary" },
  { key: "guy_wire_present", label: "Guy wire present" },
  { key: "rotten_poles", label: "Rotten poles" },
  { key: "broken_poles", label: "Broken/damaged poles" },
  { key: "line_clearances_signed", label: "Line clearances needed & signed" },
  { key: "voltages_grounded-none", label: "Voltages grounded-none" },
  { key: "voltages_verified", label: "Grounds verified" },
];

const TRAFFIC_HAZARDS = [
  { key: "hills", label: "Hills" },
  { key: "curves", label: "Curves" },
  { key: "heavy_traffic", label: "Heavy traffic" },
  { key: "construction_zone", label: "Construction zone" },
  { key: "school_zone", label: "School zone" },
  { key: "closing_lane", label: "Closing a lane" },
  { key: "flagger_needed", label: "Flagger needed" },
  { key: "flagger_trained", label: "Flagger trained" },
  { key: "has_stop_paddles", label: "Stop/Slow paddles ready" },
  { key: "has_radios", label: "Required radios ready" },
];

const TRAFFIC_SETUP = [
  { key: "warning_signs_used", label: "Proper warning signs used" },
  { key: "warning_signs_distance", label: "Signs at correct distance" },
  { key: "reflective_cones", label: "Reflective cones placed" },
  { key: "cone_separation", label: "Cone separation correct" },
  { key: "buffer_zone", label: "Buffer/Taper zone correct" },
];

const statusFilters = [
  { label: "All", value: "all" },
  { label: "Draft", value: "draft" },
  { label: "Completed", value: "completed" },
];

// Neutral, hairline document status chips
const statusBadge: Record<string, string> = {
  draft: "bg-transparent text-[var(--gf-muted)] border border-dashed border-[var(--gf-line)]",
  completed: "bg-transparent text-[var(--gf-text)] border border-[var(--gf-line)]",
};

export default function GeneralForemanSafetyCompliance() {
  const { role } = useAuth();
  const hasAccess = role === "general_foreman" || role === "admin";
  
  const [records, setRecords] = useState<GFJsaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "completed">("all");
  const [dateFilter, setDateFilter] = useState("");
  const [signatureFilter, setSignatureFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDetailFullscreen, setIsDetailFullscreen] = useState(false);

  // Export state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exportRecords, setExportRecords] = useState<AdminJsaRow[] | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const fetchRecords = useCallback(async () => {
    if (!hasAccess) return;
    setLoading(true);
    setError(null);

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    try {
      // ARCH-015: Select only needed columns instead of SELECT *
      // Fields used in list view and detail view
      let query = supabase
        .from("daily_jsa")
        .select(`
          id,
          user_id,
          job_date,
          work_location,
          circuit_number,
          status,
          employee_signature,
          nearest_hospital,
          nearest_clinic,
          notes,
          updated_at,
          created_at,
          jobs_performed,
          weather_conditions,
          hazards_present,
          traffic_hazards,
          traffic_setup,
          spans,
          observer_signatures,
          shared_with_users,
          call_in_time,
          call_out_time,
          oc_contact,
          doc_contact,
          gf_contact,
          safety_contact,
          weather_hazards,
          jsa_photo_paths,
          submission_type
        `, { count: "exact" })
        .order("updated_at", { ascending: false })
        .range(from, to);

      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }

      if (dateFilter) {
        query = query.eq("job_date", dateFilter);
      }

      if (searchQuery.trim()) {
        const pattern = `%${searchQuery.trim()}%`;
        query = query.or(
          `work_location.ilike.${pattern},circuit_number.ilike.${pattern},notes.ilike.${pattern}`
        );
      }

      if (signatureFilter.trim()) {
        query = query.ilike("employee_signature", `%${signatureFilter.trim()}%`);
      }

      const { data, error: listError, count } = await query;

      if (listError) {
        throw listError;
      }

      const rows = (data as DailyJsaRecord[]) || [];
      const userIds = Array.from(
        new Set(rows.map((row) => row.user_id).filter(Boolean))
      );
      const userMap = new Map<string, UserProfileMeta>();

      if (userIds.length > 0) {
        // Batch query for large datasets
        const batchSize = 100;
        const batches = [];
        for (let i = 0; i < userIds.length; i += batchSize) {
          batches.push(userIds.slice(i, i + batchSize));
        }

        const results = await Promise.all(
          batches.map((batch) =>
            supabase
              .from("user_profiles")
              .select("user_id, email, role, full_name")
              .in("user_id", batch)
          )
        );

        results.forEach((result) => {
          if (result.error) {
            logger.warn("[GeneralForemanSafetyCompliance] Failed to load user metadata:", result.error.message);
          } else {
            (result.data as Array<UserProfileMeta & { user_id: string }> | null)?.forEach(
              (profile) => {
                userMap.set(profile.user_id, {
                  email: profile.email,
                  role: profile.role,
                  full_name: profile.full_name,
                });
              }
            );
          }
        });
      }

      const enriched = rows.map((row) => {
        const meta = userMap.get(row.user_id) || ({} as UserProfileMeta);
        return {
          ...row,
          user_email: meta.email || null,
          user_name: meta.full_name || meta.email || "Unknown User",
          user_role: meta.role || "No role assigned",
        };
      });

      setRecords(enriched);
      setSelectedId((prev) => {
        if (prev && enriched.some((row) => row.id === prev)) {
          return prev;
        }
        return enriched[0]?.id ?? null;
      });
      setTotal(typeof count === "number" ? count : enriched.length);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to load JSAs.";
      logger.error("[GeneralForemanSafetyCompliance] Failed to load JSAs:", err);
      setError(message);
      setRecords([]);
      setTotal(0);
      setSelectedId(null);
    } finally {
      setLoading(false);
    }
  }, [hasAccess, page, searchQuery, statusFilter, dateFilter, signatureFilter]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, dateFilter, signatureFilter]);

  const selectedRecord = useMemo(
    () => records.find((row) => row.id === selectedId) || null,
    [records, selectedId]
  );

  // Lock background scroll when detail modal is open
  useEffect(() => {
    if (!selectedRecord) return;
    const scrollContainer = document.querySelector('.scroll-container');
    if (scrollContainer) (scrollContainer as HTMLElement).style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      if (scrollContainer) (scrollContainer as HTMLElement).style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [selectedRecord]);

  // ── Batch selection helpers ───────────────────────────────
  const toggleSelectRecord = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSelectAllOnPage = useCallback(() => {
    setSelectedIds(prev => {
      const pageIds = records.map(r => r.id);
      const allSelected = pageIds.every(id => prev.has(id));
      if (allSelected) {
        const next = new Set(prev);
        pageIds.forEach(id => next.delete(id));
        return next;
      }
      return new Set([...prev, ...pageIds]);
    });
  }, [records]);

  const clearSelection = useCallback(() => setSelectedIds(new Set()), []);

  const allOnPageSelected = records.length > 0 && records.every(r => selectedIds.has(r.id));

  const openBatchExport = useCallback(() => {
    const rows = records.filter(r => selectedIds.has(r.id)) as AdminJsaRow[];
    if (rows.length === 0) return;
    setExportRecords(rows);
  }, [records, selectedIds]);

  const openSingleExport = useCallback((record: GFJsaRow) => {
    setExportRecords([record as AdminJsaRow]);
  }, []);

  if (!hasAccess) {
    return (
      <DashboardLayout title="Safety Compliance" hideHeader pageHeading>
        <div className="gf-records mx-auto max-w-[1320px] px-5 sm:px-8 min-h-[60vh] flex items-center justify-center">
          <style>{RECORD_STYLES}</style>
          <div className="text-center">
            <div className="w-20 h-20 rounded-none bg-[var(--gf-panel)] flex items-center justify-center mx-auto mb-4">
              <Shield className="w-10 h-10 text-[var(--gf-muted)]" />
            </div>
            <h2 className="type-novel text-3xl text-[var(--gf-text)] mb-2">Access Denied</h2>
            <p className="text-[var(--gf-muted)]">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Count drafts and completed for tab badges
  const draftCount = records.filter((row) => row.status === "draft").length;
  const completedCount = records.filter((row) => row.status === "completed").length;

  // Check if any filters are active
  const hasActiveFilters = searchQuery.trim() || dateFilter || signatureFilter.trim();

  const clearAllFilters = () => {
    setSearchQuery("");
    setDateFilter("");
    setSignatureFilter("");
    setStatusFilter("all");
  };

  return (
    <DashboardLayout title="Safety Compliance" hideHeader pageHeading>
      <div className="gf-records bg-void w-full max-w-[1320px] mx-auto px-5 sm:px-8 pb-4 pt-4 sm:pt-6">
        <style>{RECORD_STYLES}</style>
        {/* Editorial page header */}
        <header className="mb-4 sm:mb-5">
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={`gf-frame border border-line-dark bg-surface-1 px-5 py-4 sm:px-6 sm:py-5`}
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] font-mono text-[11px] uppercase text-[var(--gf-muted)] font-medium tracking-[0.14em]">
                <Shield className="w-3.5 h-3.5" aria-hidden />
                General Foreman &middot; Safety
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] font-mono text-[11px] font-medium text-[var(--gf-muted)]">
                <ClipboardList className="w-3 h-3" aria-hidden />
                {statusFilter === "all" ? "All statuses" : statusFilter}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-px h-10 sm:h-12 bg-ember flex-shrink-0" aria-hidden />
              <div>
                <h1 className="type-novel text-bone text-[clamp(1.6rem,3.8vw,2.6rem)]">
                  Safety Compliance <span className="type-editorial-alt">Review</span>
                </h1>
                <p className="text-xs sm:text-sm text-[var(--gf-text)] mt-0.5 max-w-xl">
                  Review crew JSA submissions and ensure field safety compliance
                </p>
              </div>
            </div>
          </motion.div>
        </header>

        <div className="space-y-6">
          {/* Status tabs */}
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="flex flex-wrap items-center gap-2"
          >
            {statusFilters.map((filter) => {
              const isActive = statusFilter === filter.value;
              const count = filter.value === "all" ? total : filter.value === "draft" ? draftCount : completedCount;
              const Icon = filter.value === "draft" ? FileEdit : filter.value === "completed" ? CheckCircle2 : FileText;
              
              return (
                <motion.button
                  key={filter.value}
                  type="button"
                  onClick={() => setStatusFilter(filter.value as "all" | "draft" | "completed")}
                  whileTap={{ opacity: 0.85 }}
                  aria-pressed={isActive}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-none text-sm font-semibold transition-all duration-200 ${
                    isActive
                    ? "border border-ember bg-ember/10 text-ember"
                    : "bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-muted)] hover:border-[var(--gf-line)] hover:text-[var(--gf-text)]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {filter.label}
                  <span className={`px-2 py-0.5 rounded-none text-xs ${
                    isActive
                    ? "bg-[var(--gf-panel)] text-[var(--gf-text)]"
                    : "bg-[var(--gf-panel)] text-[var(--gf-muted)]"
                    }`}>
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </motion.div>

          {/* Search & Filters Bar */}
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, delay: 0.05 }}
            className={`gf-frame gf-paper border border-line-light bg-paper p-4 sm:p-5 space-y-4`}
          >
            {/* Filter Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs uppercase text-[var(--gf-muted)] font-mono font-medium tracking-[0.14em]">
                <Search className="w-4 h-4" />
                Search & Filter
              </div>
              <AnimatePresence>
                {hasActiveFilters && (
                  <motion.button
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-xs font-semibold text-[var(--gf-muted)] hover:text-[var(--gf-text)] bg-[var(--gf-panel)] border border-[var(--gf-line)] hover:border-[var(--gf-line)] transition-all"
                  >
                    <X className="w-3 h-3" />
                    Clear all filters
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {/* Search Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--gf-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Location, circuit, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] pl-10 pr-4 py-2.5 text-sm text-[var(--gf-text)] placeholder:text-[var(--gf-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                />
              </div>

              {/* Date Filter */}
              <div className="relative">
                <Calendar className="w-4 h-4 text-[var(--gf-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] pl-10 pr-9 py-2.5 text-sm text-[var(--gf-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember [color-scheme:light]"
                />
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
              </div>

              {/* Signer Filter */}
              <div className="relative">
                <User className="w-4 h-4 text-[var(--gf-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter by signer name…"
                  value={signatureFilter}
                  onChange={(e) => setSignatureFilter(e.target.value)}
                  className="w-full rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] pl-10 pr-4 py-2.5 text-sm text-[var(--gf-text)] placeholder:text-[var(--gf-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                />
              </div>

              {/* Results Summary */}
              <div className="flex items-center justify-center lg:justify-end gap-3 text-sm text-[var(--gf-muted)]">
                <div className="flex items-center gap-2">
                  <SortDesc className="w-4 h-4 text-[var(--gf-muted)]" />
                  <span className="font-mono text-[11px] text-[var(--gf-muted)]">Most recent first</span>
                </div>
                <span className="text-[var(--gf-muted)] font-semibold">
                  {page}/{totalPages}
                </span>
              </div>
            </div>

            {error && (
              <div className="rounded-none border border-danger/50 bg-danger/10 text-danger px-4 py-3 text-sm">
                {error}
              </div>
            )}
          </motion.div>
        </div>

        {/* Main Content */}
        <div className="mt-6">
          <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, delay: 0.1 }}
            className={`gf-frame gf-paper border border-line-light bg-paper p-4 sm:p-6`}
          >
            {loading ? (
              <div className="gf-widgets gf-skeleton"><TableSkeleton rows={6} columns={6} variant="purple" /></div>
            ) : records.length === 0 ? (
              <div className="p-12 text-center text-[var(--gf-muted)] text-sm">
                No JSAs match your filters yet.
              </div>
            ) : (
              <>
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="font-mono text-[11px] uppercase text-[var(--gf-muted)] border-b border-[var(--gf-line)] font-mono font-medium tracking-[0.14em]">
                        <th className="px-3 py-3 w-10">
                          <input
                            type="checkbox"
                            checked={allOnPageSelected}
                            onChange={toggleSelectAllOnPage}
                            className="w-11 h-11 accent-ember rounded-none cursor-pointer"
                            aria-label="Select all on page"
                          />
                        </th>
                        <th className="px-6 py-3 text-left">Job Date</th>
                        <th className="px-6 py-3 text-left">Location</th>
                        <th className="px-6 py-3 text-left">Owner</th>
                        <th className="px-6 py-3 text-left">Driver Signature</th>
                        <th className="px-6 py-3 text-left">Status</th>
                        <th className="px-6 py-3 text-left">Updated</th>
                        <th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((record) => {
                        const isSelected = record.id === selectedId;
                        return (
                          <tr
                            key={record.id}
                            onClick={() => setSelectedId(record.id)}
                            className={`border-b border-[var(--gf-line)] text-sm text-[var(--gf-text)] transition cursor-pointer ${
                              isSelected ? "bg-ember/10 border-l border-l-ember text-ember" : "hover:bg-paper-2"
                            }`}
                          >
                            <td className="px-3 py-4" onClick={e => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={selectedIds.has(record.id)}
                                onChange={() => toggleSelectRecord(record.id)}
                                className="w-11 h-11 accent-ember rounded-none cursor-pointer"
                                aria-label={`Select JSA for ${record.work_location || 'unknown location'}`}
                              />
                            </td>
                            <td className="px-6 py-4">{formatDate(record.job_date)}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-[var(--gf-muted)]" />
                                <span className="font-semibold text-[var(--gf-text)]">
                                  {record.work_location || "N/A"}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--gf-muted)]">{record.circuit_number || "—"}</p>
                            </td>
                            <td className="px-6 py-4">
                              {(() => {
                                const ownerName =
                                  record.user_name || record.employee_signature?.trim() || "Unknown User";
                                const ownerEmail = record.user_email || "Not available";
                                return (
                                  <>
                                    <div className="flex items-center gap-2">
                                      <User className="w-4 h-4 text-[var(--gf-muted)]" />
                                      <span>{ownerName}</span>
                                    </div>
                                    <p className="text-xs text-[var(--gf-muted)] mt-1">
                                      {ownerEmail} · {record.user_role || "employee"}
                                    </p>
                                  </>
                                );
                              })()}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2 text-sm text-[var(--gf-text)]">
                                <User className="w-3.5 h-3.5 text-[var(--gf-muted)]" />
                                <span className="font-medium">
                                  {record.employee_signature?.trim() || "—"}
                                </span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center gap-2 px-3 py-1 rounded-none text-xs font-semibold ${
                                    statusBadge[record.status || "draft"] || statusBadge.draft
                                  }`}
                                >
                                  {record.status || "draft"}
                                </span>
                                {record.submission_type === "paper" && (
                                  <span className="inline-flex px-2 py-0.5 rounded-none font-mono text-[11px] font-medium bg-[var(--gf-panel)] text-[var(--gf-muted)] border border-[var(--gf-line)]">
                                    Paper
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-xs text-[var(--gf-muted)]">
                              {formatDateTime(record.updated_at || record.created_at)}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedId(record.id);
                                }}
                                className={`text-sm font-semibold ${
                                  isSelected ? "text-[var(--gf-text)]" : "text-[var(--gf-muted)] hover:text-[var(--gf-text)]"
                                }`}
                              >
                                {isSelected ? (
                                  <span className="flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4" />
                                  </span>
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="lg:hidden space-y-4">
                  {records.map((record) => (
                    <MobileJsaCard
                      key={record.id}
                      record={record}
                      isSelected={record.id === selectedId}
                      onSelect={() => setSelectedId(record.id)}
                      isChecked={selectedIds.has(record.id)}
                      onCheckToggle={() => toggleSelectRecord(record.id)}
                    />
                  ))}
                </div>

                {total > pageSize && (
                  <div className="gf-widgets pt-4">
                    <PaginationControls
                      currentPage={page}
                      totalPages={totalPages}
                      totalItems={total}
                      loading={loading}
                      pageSize={pageSize}
                      onPreviousClick={() => setPage((prev) => Math.max(1, prev - 1))}
                      onNextClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                      label="JSAs"
                    />
                  </div>
                )}
              </>
            )}
          </motion.div>
        </div>

        {/* Detail Panel - Portaled to body to escape scroll containers */}
        {createPortal(
          <AnimatePresence mode="wait">
            {selectedRecord && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => setSelectedId(null)}
                  className="fixed inset-0 bg-void/80 z-[9998]"
                />
                {/* Modal */}
                <motion.div
                  key={isDetailFullscreen ? "fullscreen" : "modal"}
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                  className={`gf-records gf-paper gf-frame fixed z-[9999] border border-line-light bg-paper overflow-auto ${
                    isDetailFullscreen
                    ? "inset-2 sm:inset-4"
                    : "inset-3 sm:inset-6 md:inset-8 lg:inset-12 xl:inset-x-[15%] xl:inset-y-8 max-h-[calc(100vh-24px)] sm:max-h-[calc(100vh-48px)]"
                  }`}
                >
                  {loading ? (
                    <div className="gf-widgets gf-skeleton p-4 sm:p-6">
                      <CardListSkeleton rows={2} variant="purple" />
                    </div>
                  ) : (
                    <SelectedJsaDetail 
                      record={selectedRecord} 
                      onClose={() => setSelectedId(null)}
                      isFullscreen={isDetailFullscreen}
                      onToggleFullscreen={() => setIsDetailFullscreen(!isDetailFullscreen)}
                      onExport={() => openSingleExport(selectedRecord)}
                    />
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}

        {/* Floating Batch Export Bar */}
        <AnimatePresence>
          {selectedIds.size > 0 && (
            <motion.div
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="gf-batch-bar fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-40px)] sm:w-auto z-40 pb-safe"
            >
              <div className={`gf-frame border border-line-dark bg-surface-1 flex flex-wrap items-center justify-center gap-3 px-4 py-3`}>
                <span className="text-xs text-[var(--gf-muted)] font-semibold whitespace-nowrap">
                  {selectedIds.size} selected
                </span>
                <motion.button
                  type="button"
                  onClick={openBatchExport}
                  whileTap={{ opacity: 0.85 }}
                  className="cta-ember rounded-leaf-sm inline-flex items-center gap-2 border border-ember px-4 py-2 text-xs font-semibold min-h-[44px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </motion.button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-xs text-[var(--gf-muted)] hover:text-[var(--gf-muted)] transition font-medium"
                >
                  Clear
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Export Modal */}
        {exportRecords && (
          <JsaExportModal
            records={exportRecords}
            onClose={() => setExportRecords(null)}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

function DetailRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-center justify-between text-xs text-[var(--gf-muted)]">
      <span className="uppercase tracking-wide">{label}</span>
      <span className="text-[var(--gf-text)] font-semibold">{value || "—"}</span>
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SelectedJsaDetail({
  record,
  onClose,
  isFullscreen,
  onToggleFullscreen,
  onExport,
}: {
  record: GFJsaRow;
  onClose: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onExport: () => void;
}) {
  // Use employee_signature as fallback for name if profile data unavailable
  const ownerName = record.user_name || record.employee_signature?.trim() || "Unknown User";
  const ownerEmail = record.user_email || "Not available";
  const ownerRole = record.user_role || "—";
  const jobs = (record.jobs_performed as JobSelection[] | undefined) ?? [];
  const weather = (record.weather_conditions as WeatherPayload | undefined) || {
    conditions: {},
    modifiers: {},
  };
  const weatherConditions = getActiveLabels(weather.conditions, WEATHER_CONDITIONS);
  const weatherModifiers = getActiveLabels(weather.modifiers, WEATHER_MODIFIERS);
  const hazardLabels = getActiveLabels(record.hazards_present, HAZARD_ITEMS);
  const trafficHazards = getActiveLabels(record.traffic_hazards, TRAFFIC_HAZARDS);
  const trafficSetup = getActiveLabels(record.traffic_setup, TRAFFIC_SETUP);
  const spanEntries = (record.spans as JsaSpan[] | undefined) ?? [];
  const observers = (Array.isArray(record.observer_signatures) ? record.observer_signatures : []) as ObserverSignature[];
  const sharedUsers = (Array.isArray(record.shared_with_users) ? record.shared_with_users : []) as SharedUser[];

  return (
    <div className={`space-y-5 break-words text-sm text-[var(--gf-text)] ${isFullscreen ? "p-6 max-w-4xl mx-auto" : "p-6"}`}>
      <div className="gf-detail-heading flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="p-3 bg-[var(--gf-panel)] rounded-none border border-[var(--gf-line)]">
            <ClipboardList className="w-5 h-5 text-[var(--gf-muted)]" />
          </div>
          <div>
            <p className="text-xs uppercase text-[var(--gf-muted)] font-mono font-medium tracking-[0.14em]">JSA Details</p>
            <p className="text-lg font-semibold text-[var(--gf-text)]">
              {record.work_location || "Untitled location"}
            </p>
            <p className="text-xs text-[var(--gf-muted)]">{record.circuit_number || "No circuit noted"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExport}
            aria-label="Export JSA"
            className="p-2 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-muted)] hover:bg-[var(--gf-panel)] transition-all"
            title="Export JSA"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="p-2 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-muted)] hover:bg-[var(--gf-panel)] transition-all"
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" aria-hidden="true" /> : <Maximize2 className="w-4 h-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-none bg-[var(--gf-panel)] border border-[var(--gf-line)] text-[var(--gf-muted)] hover:text-[var(--gf-text)] hover:bg-[var(--gf-panel)] transition-all"
            aria-label="Close compliance overview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`space-y-4 ${isFullscreen ? "grid md:grid-cols-2 gap-4 space-y-0" : ""}`}>
        <DetailCard title="Owner & Job" icon={<User className="w-4 h-4" />}>
          <div className="grid grid-cols-1 gap-1 text-xs text-[var(--gf-muted)]">
            <div className="flex items-center justify-between text-xs text-[var(--gf-muted)] py-1">
              <span className="uppercase tracking-wide">Owner</span>
              <div className="flex items-center gap-1.5 text-[var(--gf-text)] font-semibold text-right max-w-[60%]">
                <span className="truncate">{ownerName}</span>
                {ownerName === "Unknown User" && record.user_id && (
                  <Info
                    className="w-3 h-3 text-[var(--gf-muted)] flex-shrink-0 cursor-help"
                    aria-label={`User ID: ${record.user_id}`}
                  />
                )}
              </div>
            </div>
            <DetailRow label="Email" value={ownerEmail} />
            <DetailRow label="Role" value={ownerRole} />
            <DetailRow label="Job Date" value={formatDate(record.job_date)} />
            <DetailRow label="Call Times" value={`${record.call_in_time || "—"} → ${record.call_out_time || "—"}`} />
            <DetailRow label="Status" value={record.status} />
            <DetailRow label="Type" value={record.submission_type === "paper" ? "Paper" : "Digital"} />
            <DetailRow label="Updated" value={formatDateTime(record.updated_at)} />
            <DetailRow label="Driver Signature" value={record.employee_signature?.trim() || "—"} />
          </div>
        </DetailCard>

        <DetailCard title="Observers" icon={<Users className="w-4 h-4" />}>
          {observers.length === 0 ? (
            <p className="text-xs text-[var(--gf-muted)]">No observers for this JSA.</p>
          ) : (
            <div className="space-y-3 max-h-48 overflow-y-auto">
              {observers.map((obs, idx) => (
                <div
                  key={idx}
                  className="rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-semibold text-[var(--gf-text)] truncate">{obs.name}</span>
                    <span className="font-mono text-[11px] text-[var(--gf-muted)] shrink-0">
                      {obs.timestamp ? new Date(obs.timestamp).toLocaleDateString() : "—"}
                    </span>
                  </div>
                  {obs.role && <p className="text-[var(--gf-muted)]">{obs.role}</p>}
                  {obs.signature_data && (
                    <p
                      className="text-base text-[var(--gf-muted)] break-words pt-1"
                      style={{ fontFamily: "Caveat, cursive" }}
                    >
                      {obs.signature_data}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </DetailCard>

        <DetailCard title="Shared with" icon={<UserPlus className="w-4 h-4" />}>
          {sharedUsers.length === 0 ? (
            <p className="text-xs text-[var(--gf-muted)]">Not shared with any users.</p>
          ) : (
            <div className="space-y-2">
              {sharedUsers.map((u) => (
                <div
                  key={u.id}
                  className="rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-2.5 space-y-1 text-xs text-[var(--gf-muted)]"
                >
                  <div className="font-semibold text-[var(--gf-text)] truncate">{u.full_name || "Unknown"}</div>
                  <div className="text-[var(--gf-muted)] truncate">{u.email || "—"}</div>
                  {u.role ? <div className="text-[var(--gf-muted)]">{u.role}</div> : null}
                </div>
              ))}
            </div>
          )}
        </DetailCard>

        <DetailCard title="Emergency & Supervisors" icon={<Shield className="w-4 h-4" />}>
          <div className="grid grid-cols-1 gap-1 text-xs text-[var(--gf-muted)]">
            <DetailRow label="Nearest Hospital" value={record.nearest_hospital || "—"} />
            <DetailRow label="Nearest Clinic" value={record.nearest_clinic || "—"} />
            <DetailRow label="OC Contact" value={record.oc_contact || "—"} />
            <DetailRow label="DOC Contact" value={record.doc_contact || "—"} />
            <DetailRow label="GF Contact" value={record.gf_contact || "—"} />
            <DetailRow label="Safety Contact" value={record.safety_contact || "—"} />
          </div>
        </DetailCard>

        <DetailCard title="Jobs & Weather" icon={<Thermometer className="w-4 h-4" />}>
          <ChipSection title="Jobs Performed" chips={jobs.map((job) => job.label ?? job.key)} emptyText="No jobs selected." />
          <ChipSection title="Conditions" chips={weatherConditions} />
          <ChipSection title="Surface" chips={weatherModifiers} />
          <p className="text-xs text-[var(--gf-muted)] pt-2">
            <span className="font-semibold text-[var(--gf-text)]">Weather hazards: </span>
            {record.weather_hazards?.trim() || "None provided."}
          </p>
        </DetailCard>

        <DetailCard title="Hazards & Traffic" icon={<AlertTriangle className="w-4 h-4" />}>
          <ChipSection title="Electrical / Structural" chips={hazardLabels} emptyText="No hazards flagged." />
          <ChipSection title="Traffic Hazards" chips={trafficHazards} emptyText="No traffic hazards flagged." />
          <ChipSection title="Work Zone Setup" chips={trafficSetup} emptyText="No setup details flagged." />
        </DetailCard>

        <DetailCard title="Span Walk-through" icon={<Wind className="w-4 h-4" />} className={isFullscreen ? "md:col-span-2" : ""}>
          {spanEntries.length === 0 ? (
            <p className="text-xs text-[var(--gf-muted)]">No spans documented.</p>
          ) : (
            <div className={`grid gap-3 ${isFullscreen ? "md:grid-cols-2 lg:grid-cols-3" : ""}`}>
              {spanEntries.map((span) => (
                <div
                  key={span.spanNumber}
                  className="rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-3 text-xs text-[var(--gf-text)] space-y-1"
                >
                  <div className="flex items-center justify-between text-[var(--gf-muted)]">
                    <span className="font-semibold text-[var(--gf-text)]">Span #{span.spanNumber}</span>
                    <span className="text-[var(--gf-muted)]">{span.location || "No location"}</span>
                  </div>
                  <p>
                    <span className="text-[var(--gf-muted)] uppercase tracking-wide">Hazards:</span>{" "}
                    {span.hazards?.trim() || "None"}
                  </p>
                  <p>
                    <span className="text-[var(--gf-muted)] uppercase tracking-wide">Mitigation:</span>{" "}
                    {span.mitigation?.trim() || "None"}
                  </p>
                  {span.initials && (
                    <p className="text-[var(--gf-muted)]">
                      Initials: <span className="text-[var(--gf-text)]">{span.initials}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </DetailCard>

        <DetailCard title="Notes & Signature" icon={<AlignLeft className="w-4 h-4" />} className={isFullscreen ? "md:col-span-2" : ""}>
          <p className="text-xs text-[var(--gf-muted)]">
            <span className="font-semibold text-[var(--gf-text)]">Signature:</span>{" "}
            {record.employee_signature || "Not captured"}
          </p>
          <p className="text-xs text-[var(--gf-muted)] mt-2">
            <span className="font-semibold text-[var(--gf-text)]">Notes:</span>{" "}
            {record.notes?.trim() || "No notes provided for this JSA."}
          </p>
        </DetailCard>
      </div>
    </div>
  );
}

function MobileJsaCard({
  record,
  onSelect,
  isSelected,
  isChecked,
  onCheckToggle,
}: {
  record: GFJsaRow;
  onSelect: () => void;
  isSelected: boolean;
  isChecked: boolean;
  onCheckToggle: () => void;
}) {
  return (
    <div
      className={`rounded-none border ${
        isSelected ? "border-ember bg-ember/10" : "border-[var(--gf-line)]"
        } bg-[var(--gf-panel)] p-4 space-y-3 `}
    >
      <div className="gf-detail-heading flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={onCheckToggle}
            className="w-11 h-11 accent-ember rounded-none cursor-pointer mt-1 flex-shrink-0"
            aria-label={`Select JSA for ${record.work_location || 'unknown location'}`}
          />
          <div>
          <p className="text-xs uppercase text-[var(--gf-muted)] mb-1 font-mono font-medium tracking-[0.14em]">
            {formatDate(record.job_date)}
          </p>
          <p className="text-base font-semibold text-[var(--gf-text)]">
            {record.work_location || "Untitled location"}
          </p>
          <p className="text-xs text-[var(--gf-muted)]">
            {record.circuit_number || "Circuit pending"}
          </p>
        </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-none font-mono text-[11px] font-semibold ${
              statusBadge[record.status || "draft"] || statusBadge.draft
            }`}
          >
            {record.status || "draft"}
          </span>
          {record.submission_type === "paper" && (
            <span className="inline-flex px-1.5 py-0.5 rounded-none font-mono text-[11px] font-medium bg-[var(--gf-panel)] text-[var(--gf-muted)] border border-[var(--gf-line)]">
              Paper
            </span>
          )}
        </div>
      </div>

      <div className="text-xs text-[var(--gf-muted)] space-y-1.5">
        <div className="flex items-center gap-2">
          <User className="w-3.5 h-3.5 text-[var(--gf-muted)]" />
          <span className="text-[var(--gf-text)]">
            {record.user_name || record.employee_signature?.trim() || "Unknown User"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <User className="w-3.5 h-3.5 text-[var(--gf-muted)]" />
          <span className="text-[var(--gf-text)]">
            Signer: {record.employee_signature?.trim() || "—"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-[var(--gf-muted)]" />
          <span>{formatDateTime(record.updated_at || record.created_at)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onSelect}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--gf-muted)] hover:text-[var(--gf-text)]"
        >
          View detail
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function DetailCard({
  title,
  icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`gf-frame rounded-none border border-[var(--gf-line)] bg-[var(--gf-panel)] p-4 space-y-3 ${className}`}>
      <div className="flex items-center gap-2 text-xs uppercase text-[var(--gf-muted)] font-mono font-medium tracking-[0.14em]">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function ChipSection({
  title,
  chips,
  emptyText = "No data provided.",
}: {
  title: string;
  chips: string[];
  emptyText?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="font-mono text-[11px] uppercase text-[var(--gf-muted)] font-medium tracking-[0.14em]">{title}</p>
      {chips.length === 0 ? (
        <p className="text-xs text-[var(--gf-muted)]">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-none font-mono text-[11px] text-[var(--gf-text)] bg-[var(--gf-panel)] border border-[var(--gf-line)]"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function getActiveLabels(
  map: Record<string, boolean> | null | undefined,
  catalog: { key: string; label: string }[]
) {
  if (!map) return [];
  return catalog.filter((item) => map[item.key]).map((item) => item.label);
}

