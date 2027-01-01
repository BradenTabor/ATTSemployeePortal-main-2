import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { Z } from "../../lib/zIndex";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import { useAdminJSAQuery } from "../../hooks/queries/useAdminJSAQuery";
import { useDailyJSAStats } from "../../hooks/queries/useDailyJSAStats";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  ClipboardList,
  Search,
  User,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  FileText,
  CheckCircle2,
  FileEdit,
  Calendar,
  SortDesc,
  SortAsc,
  X,
  Download,
  ChevronsLeft,
  ChevronsRight,
  Users,
  TrendingUp,
  Filter,
  ChevronDown,
  ArrowUpDown,
  FileSpreadsheet,
  Table,
  FileDown,
  MapPin,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import {
  DataExporter,
  generateFilename,
  formatJsaPhotoUrls,
  type ExportMetadata,
} from "../../lib/exportUtils";
import { logReportExported } from "../../lib/safetyAuditLog";
import { SIGNED_URL_EXPIRY } from "../../hooks/jsa/useJSAPhotoUpload";

// Import from extracted module
import {
  type AdminJsaRow,
  type SortField,
  type SortDirection,
  PAGE_SIZE_OPTIONS,
  DEFAULT_PAGE_SIZE,
  STATUS_FILTERS,
  TYPE_FILTERS,
  JSA_EXPORT_COLUMNS,
  JSA_PDF_EXPORT_COLUMNS,
  formatDate,
  formatDateTime,
  StatCard,
  MobileJsaCard,
  SelectedJsaDetail,
  persistAdminJSAState,
  loadAdminJSAState,
} from "./admin-jsa";
import { JsaFrameTicks, JsaStatusBadge } from "./admin-jsa/components";

// Use STATUS_FILTERS from module
const statusFilters = STATUS_FILTERS;

// Use imported constants from module
const jsaExportColumns = JSA_EXPORT_COLUMNS;

const DARK_BUTTON = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-sm font-medium text-bone transition-colors hover:bg-surface-3 active:bg-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";
const PAPER_BUTTON = "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-light bg-paper px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-paper-3 active:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";
const PAPER_FIELD = "min-h-11 min-w-0 max-w-full rounded-none border border-line-light bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember [color-scheme:light]";

function JsaLoadingSkeleton({ rows }: { rows: number }) {
  return (
    <div role="status" aria-label="Loading JSA records" className="space-y-4 bg-paper p-4 text-ink sm:p-6">
      <span className="sr-only">Loading JSA records…</span>
      <div className="h-4 w-36 bg-ink/20 motion-safe:animate-pulse" aria-hidden="true" />
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="grid grid-cols-[1fr_2fr] gap-4 border-t border-line-light py-4 sm:grid-cols-4">
          <div className="h-3 w-3/4 bg-ink/15 motion-safe:animate-pulse" />
          <div className="h-3 bg-ink/20 motion-safe:animate-pulse" />
          <div className="hidden h-3 w-3/4 bg-ink/15 motion-safe:animate-pulse sm:block" />
          <div className="hidden h-3 w-1/2 bg-ink/15 motion-safe:animate-pulse sm:block" />
        </div>
      ))}
    </div>
  );
}

export function AdminJSAContent() {
  const { isAdmin, user, role } = useAuth();
  const [allUsers, setAllUsers] = useState<{ id: string; name: string; email: string }[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "completed">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "digital" | "paper">("all");
  const [dateFilter, setDateFilter] = useState("");
  const [dateEndFilter, setDateEndFilter] = useState("");
  const [signatureFilter, setSignatureFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>("updated_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [isDetailFullscreen, setIsDetailFullscreen] = useState(false);
  const [showFilters, setShowFilters] = useState(true);
  const [jumpToPage, setJumpToPage] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const tableRef = useRef<HTMLDivElement>(null);

  const statsQuery = useDailyJSAStats(!!isAdmin);
  const stats = statsQuery.data ?? {
    total: 0,
    drafts: 0,
    completed: 0,
    todayCount: 0,
    weekCount: 0,
  };

  // Use React Query for caching
  const { data, isLoading: loading, error: queryError } = useAdminJSAQuery(
    {
      page,
      pageSize,
      statusFilter,
      typeFilter: typeFilter || undefined,
      dateFilter: dateFilter || undefined,
      dateEndFilter: dateEndFilter || undefined,
      searchQuery: searchQuery || undefined,
      signatureFilter: signatureFilter || undefined,
      userFilter: userFilter || undefined,
      sortField,
      sortDirection,
    },
    isAdmin
  );

  const records = useMemo(() => data?.records ?? [], [data?.records]);
  const total = data?.total ?? 0;
  const error = queryError ? (queryError instanceof Error ? queryError.message : "Failed to load JSA records.") : null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Restore persisted state on mount
  useEffect(() => {
    const saved = loadAdminJSAState();
    if (!saved) return;
    if (typeof saved.page === "number" && saved.page >= 1) setPage(saved.page);
    if (typeof saved.pageSize === "number") setPageSize(saved.pageSize);
    if (typeof saved.searchQuery === "string") setSearchQuery(saved.searchQuery);
    if (saved.statusFilter) setStatusFilter(saved.statusFilter);
    if (saved.typeFilter) setTypeFilter(saved.typeFilter);
    if (typeof saved.dateFilter === "string") setDateFilter(saved.dateFilter);
    if (typeof saved.dateEndFilter === "string") setDateEndFilter(saved.dateEndFilter);
    if (typeof saved.signatureFilter === "string") setSignatureFilter(saved.signatureFilter);
    if (typeof saved.userFilter === "string") setUserFilter(saved.userFilter);
    if (saved.sortField) setSortField(saved.sortField as SortField);
    if (saved.sortDirection) setSortDirection(saved.sortDirection);
    if (typeof saved.showFilters === "boolean") setShowFilters(saved.showFilters);
  }, []);

  // Preserve an explicit selection; loading/filtering must not open a dialog.
  useEffect(() => {
    if (records.length > 0) {
      setSelectedId((prev) => {
        if (prev && records.some((row) => row.id === prev)) {
          return prev;
        }
        return null;
      });
    } else {
      setSelectedId(null);
    }
  }, [records]);

  // Fetch all users for the filter dropdown and export "Submitted By" resolution.
  // Use user_id (auth uid) so lookup matches daily_jsa.user_id; list key remains id for dropdown value.
  useEffect(() => {
    if (!isAdmin) return;
    const fetchUsers = async () => {
      const { data } = await supabase
        .from("user_profiles")
        .select("user_id, id, email, full_name")
        .order("full_name", { ascending: true });

      if (data) {
        setAllUsers(
          (data as { user_id: string; id: string; email: string | null; full_name: string | null }[]).map((u) => ({
            id: u.user_id ?? u.id,
            name: u.full_name || u.email || u.user_id || "Unknown",
            email: u.email ?? "",
          }))
        );
      }
    };
    fetchUsers();
  }, [isAdmin]);

  // Note: Data fetching is now handled by useAdminJSAQuery hook (React Query)

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, dateFilter, dateEndFilter, signatureFilter, userFilter, pageSize]);

  const selectedRecord = useMemo(
    () => records.find((row) => row.id === selectedId) || null,
    [records, selectedId]
  );

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // WF-019: Persist state changes to localStorage
  useEffect(() => {
    persistAdminJSAState({
      page,
      pageSize,
      searchQuery,
      statusFilter,
      typeFilter,
      dateFilter,
      dateEndFilter,
      signatureFilter,
      userFilter,
      sortField,
      sortDirection,
      showFilters,
    });
  }, [page, pageSize, searchQuery, statusFilter, typeFilter, dateFilter, dateEndFilter, signatureFilter, userFilter, sortField, sortDirection, showFilters]);

  // Handle sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // Handle page jump
  const handleJumpToPage = () => {
    const pageNum = parseInt(jumpToPage, 10);
    if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
      setPage(pageNum);
      setJumpToPage("");
    }
  };

  // Export JSA records
  const handleExport = useCallback(async (exportFormat: "csv" | "excel" | "pdf") => {
    setIsExporting(true);
    try {
      // Map user_name to user_id since user_name is a computed field from join
      const dbSortField = sortField === "user_name" ? "user_id" : sortField;
      let query = supabase.from("daily_jsa").select("*").order(dbSortField, { ascending: sortDirection === "asc" });

      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      if (typeFilter && typeFilter !== "all") query = query.eq("submission_type", typeFilter);
      if (dateFilter) query = query.gte("job_date", dateFilter);
      if (dateEndFilter) query = query.lte("job_date", dateEndFilter);
      if (searchQuery.trim()) {
        const pattern = `%${searchQuery.trim()}%`;
        query = query.or(`work_location.ilike.${pattern},circuit_number.ilike.${pattern},notes.ilike.${pattern}`);
      }
      if (signatureFilter.trim()) query = query.ilike("employee_signature", `%${signatureFilter.trim()}%`);
      if (userFilter) query = query.eq("user_id", userFilter);

      const { data } = await query;
      if (!data || data.length === 0) return;

      // Enrich with user names
      const enrichedData: AdminJsaRow[] = data.map((record) => {
        const userMeta = allUsers.find((u) => u.id === record.user_id);
        return {
          ...record,
          user_name: userMeta?.name || "Unknown",
          user_email: userMeta?.email || null,
        };
      });

      const exporter = new DataExporter<AdminJsaRow>();

      // Batch-generate signed URLs for JSA photos (CSV/Excel only — PDF uses count)
      const photoUrlMap = new Map<string, string>();
      if (exportFormat !== "pdf") {
        const allPhotoPaths = enrichedData.flatMap(
          (r) => (Array.isArray(r.jsa_photo_paths) ? r.jsa_photo_paths : [])
        );
        if (allPhotoPaths.length > 0) {
          const { data: signedData } = await supabase.storage
            .from("jsa-photos")
            .createSignedUrls(allPhotoPaths, SIGNED_URL_EXPIRY.export);
          if (signedData) {
            signedData.forEach((item) => {
              if (item.signedUrl && item.path) photoUrlMap.set(item.path, item.signedUrl);
            });
          }
        }
      }

      // Build CSV/Excel columns with signed URLs injected into the photo column formatter.
      // Target by header name ("Paper JSA Photos") — not just key — because the
      // "Documentation Note" column shares the same key and must keep its own format.
      const exportColumns = jsaExportColumns.map((col) => {
        if (col.key === "jsa_photo_paths" && col.header === "Paper JSA Photos" && exportFormat !== "pdf") {
          return {
            ...col,
            format: (v: unknown) => formatJsaPhotoUrls(v as string[] | null, photoUrlMap),
          };
        }
        return col;
      });

      const metadata: ExportMetadata = {
        reportType: "Daily JSA Records Export",
        generatedAt: new Date(),
        exportedBy: "Admin Portal",
        filters: {
          "Status": statusFilter === "all" ? "All" : statusFilter === "completed" ? "Completed" : "Draft",
          "Type": typeFilter === "all" ? "All" : typeFilter === "paper" ? "Paper" : "Digital",
          "Date Range": dateFilter || dateEndFilter ? `${dateFilter || "Start"} to ${dateEndFilter || "End"}` : "All Time",
          "Search": searchQuery.trim() || "None",
        },
        totalRecords: enrichedData.length,
      };

      const dateContext = dateFilter || dateEndFilter ? `${dateFilter || "start"}_to_${dateEndFilter || "now"}` : undefined;
      const filename = generateFilename("JSA_Records_Export", dateContext);

      switch (exportFormat) {
        case "csv":
          exporter.exportCSV({
            data: enrichedData,
            columns: exportColumns,
            filename,
            metadata,
          });
          break;
        case "excel":
          // Must await async export methods to ensure loading state and error handling work correctly
          await exporter.exportExcel({
            data: enrichedData,
            columns: exportColumns,
            filename: filename.replace(".csv", ".xlsx"),
            metadata,
          });
          break;
        case "pdf":
          // Use dedicated PDF column set: fewer columns, short headers, truncated text for readability
          await exporter.exportPDF({
            data: enrichedData,
            columns: JSA_PDF_EXPORT_COLUMNS,
            filename: filename.replace(".csv", ".pdf"),
            metadata,
            companyName: "All Terrain Tree Service",
            subtitle: `Status: ${statusFilter === "all" ? "All" : statusFilter === "completed" ? "Completed" : "Draft"} — For full data export to CSV or Excel.`,
            orientation: "landscape",
          });
          break;
      }
      await logReportExported(
        {
          reportType: "JSA",
          dateFrom: dateFilter ?? null,
          dateTo: dateEndFilter ?? null,
          format: exportFormat,
          totalRecords: enrichedData.length,
        },
        { userId: user?.id, role: role ?? undefined }
      );
    } finally {
      setIsExporting(false);
    }
  }, [sortField, sortDirection, statusFilter, dateFilter, dateEndFilter, searchQuery, signatureFilter, userFilter, allUsers, user?.id, role, typeFilter]);

  // Keyboard shortcuts
  const closeDetail = useCallback(() => {
    if (!document.querySelector('[aria-label="Paper JSA photo (full size)"]')) setSelectedId(null);
  }, []);
  const { modalRef } = useModalOverlay({ isOpen: selectedId !== null, onClose: closeDetail, zIndex: Z.modal });
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[aria-label="Paper JSA photo (full size)"]')) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "ArrowLeft" && page > 1) {
        e.preventDefault();
        setPage((p) => p - 1);
      } else if (e.key === "ArrowRight" && page < totalPages) {
        e.preventDefault();
        setPage((p) => p + 1);
      } else if (e.key === "ArrowDown" && records.length > 0) {
        e.preventDefault();
        const currentIndex = records.findIndex((r) => r.id === selectedId);
        if (currentIndex < records.length - 1) {
          setSelectedId(records[currentIndex + 1].id);
        }
      } else if (e.key === "ArrowUp" && records.length > 0) {
        e.preventDefault();
        const currentIndex = records.findIndex((r) => r.id === selectedId);
        if (currentIndex > 0) {
          setSelectedId(records[currentIndex - 1].id);
        }
      } else if (e.key === "Escape" && isDetailFullscreen) {
        e.preventDefault();
        setIsDetailFullscreen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [page, totalPages, records, selectedId, isDetailFullscreen]);

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void px-5 text-bone">
        <div className="relative w-full max-w-lg border border-line-dark bg-surface-1 p-8 text-center">
          <JsaFrameTicks />
          <Shield className="mx-auto mb-6 h-12 w-12 text-danger" />
          <h2 className="type-novel mb-3 text-3xl text-bone">Access Denied</h2>
          <p className="text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  // Check if any filters are active
  const hasActiveFilters = searchQuery.trim() || dateFilter || dateEndFilter || signatureFilter.trim() || userFilter || typeFilter !== "all";

  const clearAllFilters = () => {
    setSearchQuery("");
    setDateFilter("");
    setDateEndFilter("");
    setSignatureFilter("");
    setUserFilter("");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  const SortableHeader = ({
    field,
    children,
    className = "",
  }: {
    field: SortField;
    children: React.ReactNode;
    className?: string;
  }) => {
    const isActive = sortField === field;
    return (
      <th
        className={`group h-11 cursor-pointer px-4 py-4 text-left transition-colors hover:bg-paper-3 motion-reduce:transition-none ${className}`}
        onClick={() => handleSort(field)}
      >
        <div className="flex items-center gap-1.5">
          <span>{children}</span>
          {isActive ? (
            sortDirection === "asc" ? (
              <SortAsc className="w-3.5 h-3.5 text-ink" />
            ) : (
              <SortDesc className="w-3.5 h-3.5 text-ink" />
            )
          ) : (
            <ArrowUpDown className="w-3.5 h-3.5 text-ink-2 group-hover:text-ink transition-colors" />
          )}
        </div>
      </th>
    );
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-8 pt-6 text-bone sm:px-8 sm:pt-8 lg:px-12">
        <header className="relative mb-6 border border-line-dark bg-surface-1 p-5 sm:p-8">
          <JsaFrameTicks />
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-line-dark pb-4">
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-bone-2">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Admin • Safety
            </p>
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-bone-2">
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              {statusFilter === "all" ? "All statuses" : statusFilter}
            </p>
          </div>
          <div className="flex items-end justify-between gap-6">
            <div className="min-w-0 max-w-3xl">
              <h1 className={`type-novel text-[clamp(2rem,5vw,4rem)] text-bone ${enableAnimations ? "anim-ink-in" : ""}`}>
                Job Safety Analysis <span className="type-editorial-alt block">Oversight</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-bone-2 sm:text-base">
                Audit crew submissions, manage drafts, and surface field hazards • Use arrow keys to navigate
              </p>
            </div>
            <div aria-hidden="true" className="hidden h-28 w-28 shrink-0 items-center justify-center border border-blueprint/30 text-blueprint lg:flex">
              <Shield className="h-16 w-16 stroke-[0.75]" />
            </div>
          </div>
        </header>

        {/* Quick Stats Dashboard */}
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: enableAnimations ? 0.12 : 0 }}
          className="anim-stagger mb-6 grid auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5 [&>:last-child]:col-span-2 sm:[&>:last-child]:col-span-1"
        >
          <StatCard icon={<FileText />} label="Total JSAs" value={stats.total} color="gold" />
          <StatCard icon={<FileEdit />} label="Drafts" value={stats.drafts} color="amber" />
          <StatCard icon={<CheckCircle2 />} label="Completed" value={stats.completed} color="emerald" />
          <StatCard icon={<Calendar />} label="Today" value={stats.todayCount} color="blue" />
          <StatCard icon={<TrendingUp />} label="This Week" value={stats.weekCount} color="purple" />
        </motion.div>

        <div className="space-y-4">
          {/* Status Tabs & Actions */}
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: enableAnimations ? 0.12 : 0 }}
            className="flex flex-col justify-between gap-3 md:flex-row md:flex-wrap md:items-center"
          >
            {/* Status Filter Buttons */}
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {statusFilters.map((filter) => {
                const isActive = statusFilter === filter.value;
                const count =
                  filter.value === "all" ? stats.total : filter.value === "draft" ? stats.drafts : stats.completed;
                const Icon = filter.value === "draft" ? FileEdit : filter.value === "completed" ? CheckCircle2 : FileText;

                return (
                  <motion.button
                    key={filter.value}
                    type="button"
                    onClick={() => setStatusFilter(filter.value as "all" | "draft" | "completed")}
                    className={`inline-flex min-h-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
                      isActive
                        ? "cta-ember cta-shape-tab border-ember bg-ember text-void"
                        : "rounded-none border-line-dark bg-surface-1 text-bone hover:bg-surface-3 active:bg-void"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span className="hidden xs:inline">{filter.label}</span>
                    <span className="xs:hidden">{filter.label.slice(0, 3)}</span>
                    <span
                      className={`px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                        isActive ? "bg-void/10 text-void" : "bg-surface-3 text-bone"
                      }`}
                    >
                      {count}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="flex shrink-0 items-center gap-2">
              <motion.button
                onClick={() => setShowFilters(!showFilters)}
                className={DARK_BUTTON}
              >
                <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden sm:inline">{showFilters ? "Hide" : "Show"} Filters</span>
                <span className="sm:hidden">Filter</span>
                <ChevronDown className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform motion-reduce:transition-none ${showFilters ? "rotate-180" : ""}`} />
              </motion.button>

              {/* Export Dropdown */}
              <div className="relative group">
                <motion.button
                  disabled={isExporting}
                  className={DARK_BUTTON}
                >
                  <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>{isExporting ? "Exporting..." : "Export"}</span>
                </motion.button>
                <div className="invisible absolute right-0 top-full z-20 mt-1 w-36 border border-line-dark bg-surface-1 group-hover:visible group-focus-within:visible">
                  <button type="button" onClick={() => handleExport("csv")} disabled={isExporting} aria-label="Export JSA as CSV" className={`${DARK_BUTTON} w-full justify-start border-0`}>
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden /> CSV
                  </button>
                  <button type="button" onClick={() => handleExport("excel")} disabled={isExporting} aria-label="Export JSA as Excel" className={`${DARK_BUTTON} w-full justify-start border-0`}>
                    <Table className="w-3.5 h-3.5" aria-hidden /> Excel
                  </button>
                  <button type="button" onClick={() => handleExport("pdf")} disabled={isExporting} aria-label="Export JSA as PDF" className={`${DARK_BUTTON} w-full justify-start border-0`}>
                    <FileDown className="w-3.5 h-3.5" aria-hidden /> PDF
                  </button>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Search & Filters Bar */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: enableAnimations ? 0.12 : 0 }}
                className="overflow-hidden"
              >
                <div className="relative space-y-4 border border-line-light bg-paper p-4 text-ink sm:p-6">
                  <JsaFrameTicks />
                  {/* Filter Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase leading-5 tracking-[0.12em] text-ink">
                      <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span className="hidden xs:inline">Search & Filter</span>
                      <span className="xs:hidden">Filters</span>
                    </div>
                    <AnimatePresence>
                      {hasActiveFilters && (
                        <motion.button
                          initial={false}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: enableAnimations ? 0.12 : 0 }}
                          type="button"
                          onClick={clearAllFilters}
                          className={PAPER_BUTTON}
                        >
                          <X className="w-3 h-3" />
                          <span className="hidden sm:inline">Clear all</span>
                          <span className="sm:hidden">Clear</span>
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4 [&>div]:min-w-0">
                    {/* Search Input */}
                    <div className="relative sm:col-span-2 lg:col-span-2">
                      <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Location, circuit, notes..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={`${PAPER_FIELD} w-full pl-9`}
                      />
                    </div>

                    {/* User Filter Dropdown */}
                    <div className="relative">
                      <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                      <select
                        value={userFilter}
                        onChange={(e) => setUserFilter(e.target.value)}
                        aria-label="Filter by user"
                        title="Filter by user"
                        className={`${PAPER_FIELD} w-full appearance-none cursor-pointer pl-9 pr-9`}
                      >
                        <option value="">All Users</option>
                        {allUsers.map((user) => (
                          <option key={user.id} value={user.id}>
                            {user.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Type Filter (Digital / Paper) */}
                    <div className="relative">
                      <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                      <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value as "all" | "digital" | "paper")}
                        aria-label="Filter by submission type"
                        title="Filter by type"
                        className={`${PAPER_FIELD} w-full appearance-none cursor-pointer pl-9 pr-9`}
                      >
                        {TYPE_FILTERS.map((f) => (
                          <option key={f.value} value={f.value}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    {/* Date Filters - Side by side on mobile */}
                    <div className="grid min-w-0 grid-cols-1 gap-3 sm:contents">
                      {/* Date Start Filter */}
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                        <input
                          type="date"
                          value={dateFilter}
                          onChange={(e) => setDateFilter(e.target.value)}
                          title="Start date"
                          className={`${PAPER_FIELD} w-full pl-9`}
                        />
                      </div>

                      {/* Date End Filter */}
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                        <input
                          type="date"
                          value={dateEndFilter}
                          onChange={(e) => setDateEndFilter(e.target.value)}
                          title="End date"
                          className={`${PAPER_FIELD} w-full pl-9`}
                        />
                      </div>
                    </div>

                    {/* Signer Filter */}
                    <div className="relative">
                      <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Signer name…"
                        value={signatureFilter}
                        onChange={(e) => setSignatureFilter(e.target.value)}
                        className={`${PAPER_FIELD} w-full pl-9`}
                      />
                    </div>
                  </div>

                  {error && (
                    <div role="alert" className="border border-danger bg-paper px-4 py-3 text-sm text-[#A51D27]">
                      {error}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Main Content Grid */}
        <div className="mt-6">
          {/* Table Section */}
          <motion.div
            ref={tableRef}
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: enableAnimations ? 0.12 : 0 }}
            className="relative flex min-w-0 flex-col border border-line-light bg-paper text-ink"
          >
              <JsaFrameTicks />
              {loading ? (
                <JsaLoadingSkeleton rows={6} />
              ) : records.length === 0 ? (
                <div className="flex min-h-64 flex-1 items-center justify-center p-6 text-center text-sm text-ink-2 sm:p-12">
                  <div>
                    <ClipboardList className="mx-auto mb-4 h-12 w-12 text-ink-2" />
                    <p>No JSAs match your filters yet.</p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={clearAllFilters}
                        className={`${PAPER_BUTTON} mt-4`}
                      >
                        Clear all filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden lg:block overflow-x-auto flex-1">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-line-light bg-paper-2 font-mono text-[11px] font-medium uppercase leading-5 tracking-[0.12em] text-ink-2">
                          <SortableHeader field="job_date">Job Date</SortableHeader>
                          <SortableHeader field="work_location">Location</SortableHeader>
                          <SortableHeader field="user_name">Owner</SortableHeader>
                          <th className="px-4 py-3 text-left">Signer</th>
                          <SortableHeader field="status">Status</SortableHeader>
                          <SortableHeader field="updated_at">Updated</SortableHeader>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {records.map((record, index) => {
                          const isSelected = record.id === selectedId;
                          return (
                            <tr
                              key={record.id}
                              onClick={() => setSelectedId(record.id)}
                              className={`cursor-pointer border-b border-line-light text-sm text-ink transition-colors motion-reduce:transition-none ${
                                isSelected
                                  ? "bg-paper-2 shadow-[inset_3px_0_0_#FF3D00]"
                                  : "hover:bg-paper-2"
                              }`}
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <span className="text-ink-2 text-xs w-5">{(page - 1) * pageSize + index + 1}</span>
                                  <span className="font-medium">{formatDate(record.job_date)}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <MapPin className="w-4 h-4 text-ink flex-shrink-0" />
                                  <div className="min-w-0">
                                    <span className="font-semibold text-ink block truncate max-w-[200px]">
                                      {record.work_location || "N/A"}
                                    </span>
                                    <p className="text-xs text-ink-2 truncate max-w-[200px]">
                                      {record.circuit_number || "—"}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <User className="w-4 h-4 text-ink flex-shrink-0" />
                                  <div className="min-w-0">
                                    <span className="block truncate max-w-[140px]">
                                      {record.user_name || record.user_email || record.user_id}
                                    </span>
                                    <p className="text-xs text-ink-2">{record.user_role || "employee"}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-sm text-ink truncate block max-w-[120px]">
                                  {record.employee_signature?.trim() || "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <JsaStatusBadge status={record.status} />
                                  {record.submission_type === "paper" && (
                                    <span className="inline-flex border border-line-light px-2 py-1 font-mono text-[11px] leading-5 text-ink">
                                      Paper
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-xs text-ink-2">
                                {formatDateTime(record.updated_at || record.created_at)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedId(record.id);
                                  }}
                                  aria-label={isSelected ? "Selected JSA" : "Open JSA details"}
                                  aria-pressed={isSelected}
                                  className={`${PAPER_BUTTON} relative px-2 ${isSelected ? "border-ember" : ""}`}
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

                  {/* Mobile Cards */}
                  <div className="lg:hidden space-y-3 p-4">
                    {records.map((record) => (
                      <MobileJsaCard
                        key={record.id}
                        record={record}
                        isSelected={record.id === selectedId}
                        onSelect={() => setSelectedId(record.id)}
                      />
                    ))}
                  </div>

                  {/* Enhanced Pagination - Mobile optimized */}
                  <div className="border-t border-line-light bg-paper-2 p-3 sm:p-4">
                    <div className="flex flex-col gap-3 sm:gap-4">
                      {/* Mobile: Compact info row */}
                      <div className="flex items-center justify-between sm:hidden">
                        <span className="font-mono text-[11px] leading-5 text-ink-2">
                          <span className="text-ink font-semibold">
                            {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)}
                          </span>{" "}
                          of {total}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                            aria-label="Items per page"
                            title="Items per page"
                            className={PAPER_FIELD}
                          >
                            {PAGE_SIZE_OPTIONS.map((size) => (
                              <option key={size} value={size}>
                                {size}
                              </option>
                            ))}
                          </select>
                          <span className="font-mono text-[11px] leading-5 text-ink-2">/ page</span>
                        </div>
                      </div>

                      <div className="flex flex-col items-stretch justify-between gap-4 xl:flex-row xl:items-center">
                        {/* Desktop: Page Size & Info */}
                        <div className="hidden sm:flex items-center gap-4">
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-ink-2">
                            <span>Show</span>
                            <select
                              value={pageSize}
                              onChange={(e) => setPageSize(Number(e.target.value))}
                              aria-label="Items per page"
                              title="Items per page"
                              className={PAPER_FIELD}
                            >
                              {PAGE_SIZE_OPTIONS.map((size) => (
                                <option key={size} value={size}>
                                  {size}
                                </option>
                              ))}
                            </select>
                            <span>per page</span>
                          </div>
                          <span className="text-xs sm:text-sm text-ink-2">
                            Showing{" "}
                            <span className="text-ink font-semibold">
                              {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)}
                            </span>{" "}
                            of <span className="text-ink font-semibold">{total}</span>
                          </span>
                        </div>

                        {/* Navigation - responsive */}
                        <div className="flex w-full flex-wrap items-center justify-center gap-1 sm:gap-2 xl:w-auto xl:justify-end">
                          <button
                            type="button"
                            onClick={() => setPage(1)}
                            disabled={page === 1 || loading}
                            className={`${PAPER_BUTTON} px-2`}
                            title="First page"
                          >
                            <ChevronsLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1 || loading}
                            className={`${PAPER_BUTTON} px-2`}
                            title="Previous page"
                          >
                            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>

                          {/* Page Number Display / Jump */}
                          <div className="flex items-center gap-1 sm:gap-2">
                            <span className="text-[11px] sm:text-sm text-ink-2 hidden xs:inline">Page</span>
                            <input
                              type="text"
                              value={jumpToPage || page}
                              onChange={(e) => setJumpToPage(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  handleJumpToPage();
                                }
                              }}
                              onBlur={handleJumpToPage}
                              aria-label="Jump to page"
                              title="Jump to page"
                              className={`${PAPER_FIELD} w-11 px-1 text-center sm:w-12`}
                            />
                            <span className="text-[11px] sm:text-sm text-ink-2">/ {totalPages}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            disabled={page >= totalPages || loading}
                            className={`${PAPER_BUTTON} px-2`}
                            title="Next page"
                          >
                            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPage(totalPages)}
                            disabled={page >= totalPages || loading}
                            className={`${PAPER_BUTTON} px-2`}
                            title="Last page"
                          >
                            <ChevronsRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
        </div>

        {/* Detail Panel - Overlay Modal */}
        {createPortal(<AnimatePresence mode="wait">
          {selectedRecord && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: enableAnimations ? 0.12 : 0 }}
                onClick={() => setSelectedId(null)}
                className="fixed inset-0 bg-void/80"
                style={{ zIndex: Z.modal - 1 }}
              />
              {/* Modal */}
              <motion.div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-label="JSA details"
                style={{ zIndex: Z.modal }}
                key={isDetailFullscreen ? "fullscreen" : "modal"}
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: enableAnimations ? 0.12 : 0 }}
                className={`fixed z-50 min-w-0 overflow-hidden border border-line-dark bg-paper text-ink shadow-[0_24px_80px_rgba(0,0,0,0.55)] ${
                  isDetailFullscreen
                    ? "inset-2 sm:inset-4"
                    : "inset-3 sm:inset-6 md:inset-8 lg:inset-12 xl:inset-x-[15%] xl:inset-y-8 max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)]"
                }`}
              >
                {loading ? (
                  <JsaLoadingSkeleton rows={2} />
                ) : (
                  <SelectedJsaDetail
                    record={selectedRecord}
                    onClose={() => setSelectedId(null)}
                    isFullscreen={isDetailFullscreen}
                    onToggleFullscreen={() => setIsDetailFullscreen(!isDetailFullscreen)}
                  />
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>, document.body)}

        {/* Keyboard shortcut hint - Desktop only */}
        <div className="mt-6 hidden text-center font-mono text-[11px] leading-6 text-bone-2 sm:block">
          Use <kbd className="border border-line-dark bg-surface-1 px-1.5 py-0.5 font-mono text-[11px] text-bone">←</kbd>{" "}
          <kbd className="border border-line-dark bg-surface-1 px-1.5 py-0.5 font-mono text-[11px] text-bone">→</kbd> for pages,{" "}
          <kbd className="border border-line-dark bg-surface-1 px-1.5 py-0.5 font-mono text-[11px] text-bone">↑</kbd>{" "}
          <kbd className="border border-line-dark bg-surface-1 px-1.5 py-0.5 font-mono text-[11px] text-bone">↓</kbd> for rows,{" "}
          <kbd className="border border-line-dark bg-surface-1 px-1.5 py-0.5 font-mono text-[11px] text-bone">Esc</kbd> to exit fullscreen
        </div>
      </div>
  );
}

export default function AdminJSA() {
  return (
    <DashboardLayout title="Daily JSA Oversight" pageHeading>
      <AdminJSAContent />
    </DashboardLayout>
  );
}
