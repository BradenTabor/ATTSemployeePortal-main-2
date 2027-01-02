import { useEffect, useMemo, useState, useCallback, useRef, memo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { fromZonedTime } from "date-fns-tz";
import {
  Calendar,
  Search,
  Filter,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  Sparkles,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  ThumbsUp,
  ThumbsDown,
  Loader2,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { subscribeToTableChanges } from "../../lib/realtime";
import { logger } from "../../lib/logger";
import { formToast } from "../../lib/formToast";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { Z } from "@/lib/zIndex";

interface RTORequest {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  start_time?: string;
  end_time?: string;
  total_duration?: string;
  unpaid_break_minutes?: number | string | null;
  break_minutes?: number | string | null;
  unpaid_break_hours?: number | string | null;
  // PII: phone_number visible only to admins (enforced by RLS admin-only SELECT policy)
  phone_number?: string;
  reason: string;
  status: "Pending" | "Approved" | "Denied";
  submitted_at: string;
  email: string;
  full_name: string;
  admin_notes?: string;
}

// Presentation only: older stored totals can double-count the end date.
function formatRequestDuration(request: RTORequest, calendarDays: number | null): string {
  const { start_date, end_date, start_time, end_time } = request;
  const daysLabel = calendarDays ? `${calendarDays} day${calendarDays === 1 ? "" : "s"}` : "—";

  if (!start_date || !end_date) return request.total_duration || "—";
  if (!start_time && !end_time) return daysLabel;
  if (!start_time || !end_time) return request.total_duration || daysLabel;

  // Interpret the form's wall-clock values in the business timezone, including DST.
  const startDate = start_date.split("T")[0];
  const endDate = end_date.split("T")[0];
  const start = fromZonedTime(`${startDate}T${start_time}`, "America/Chicago").getTime();
  let end = fromZonedTime(`${endDate}T${end_time}`, "America/Chicago").getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "—";

  if (end <= start) {
    const nextDay = new Date(`${endDate}T00:00:00Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    end = fromZonedTime(`${nextDay.toISOString().slice(0, 10)}T${end_time}`, "America/Chicago").getTime();
  }
  if (end <= start || !Number.isFinite(end)) return "—";

  // Minute fields are aliases; prefer the explicitly unpaid value and never
  // subtract both representations of the same break.
  const breakMinutes = Number(request.unpaid_break_minutes ?? request.break_minutes ??
    Number(request.unpaid_break_hours ?? 0) * 60);
  const unpaidMinutes = Number.isFinite(breakMinutes) ? Math.max(0, breakMinutes) : 0;
  const minutes = Math.max(0, Math.round((end - start) / 60000 - unpaidMinutes));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours}h${remainder ? ` ${remainder}m` : ""}` : `${minutes}m`;
}

interface StatusConfig {
  label: string;
  color: "amber" | "emerald" | "red";
  bgColor: string;
  borderColor: string;
  textColor: string;
  icon: React.ReactNode;
  glowColor: string;
}

const FRAME = "relative rounded-none border border-line-dark bg-surface-1";
const SECONDARY = "rounded-none inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 border border-line-light bg-paper px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-paper-3 active:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent disabled:text-ink-2 motion-reduce:transition-none";
const PRIMARY = "rounded-none inline-flex min-h-11 items-center justify-center gap-1.5 border border-ember bg-ember px-3 py-2 text-xs font-semibold text-void transition-colors hover:bg-[#ff5a1f] active:bg-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:border-ink-2 disabled:bg-transparent disabled:text-ink-2 motion-reduce:transition-none";
const FIELD = "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper-2 pl-10 pr-3 py-3 text-sm text-ink placeholder:text-ink-2 [color-scheme:light] accent-ember focus:border-ember focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";

function SelectChevron() {
  return <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-current opacity-50">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
  Pending: {
    label: "Pending", color: "amber", bgColor: "bg-paper-2",
    borderColor: "border-line-light", textColor: "text-ink",
    icon: <Clock aria-hidden="true" className="h-3.5 w-3.5" />, glowColor: "",
  },
  Approved: {
    label: "Approved", color: "emerald", bgColor: "bg-paper-2",
    borderColor: "border-line-light", textColor: "text-ink",
    icon: <span aria-hidden="true" className="h-2 w-2 rounded-full bg-verdant-500 ring-1 ring-ink/20" />, glowColor: "",
  },
  Denied: {
    label: "Denied", color: "red", bgColor: "bg-paper-2",
    borderColor: "border-line-light", textColor: "text-ink",
    icon: <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />, glowColor: "",
  },
};

// ============================================================================
// REQUEST PAGINATION
// ============================================================================

interface EnhancedPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number | null;
  loading: boolean;
  pageSize: number;
  onPageChange: (page: number) => void;
}

const EnhancedPagination = memo(function EnhancedPagination({
  currentPage,
  totalPages,
  totalItems,
  loading,
  pageSize,
  onPageChange,
}: EnhancedPaginationProps) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems || 0);

  // Generate page numbers to display - fewer on mobile
  const pageNumbers = useMemo(() => {
    const pages: (number | "ellipsis")[] = [];
    const maxVisible = 3; // Reduced for mobile

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      if (currentPage > 3) {
        pages.push("ellipsis");
      }

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (currentPage < totalPages - 2) {
        pages.push("ellipsis");
      }

      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  }, [currentPage, totalPages]);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 px-3 sm:px-6 py-3 sm:py-4">
      {/* Item count */}
      <div className="text-[11px] sm:text-sm text-ink-2 order-2 sm:order-1">
        <span className="font-semibold text-ink">{startItem}</span>
        <span className="text-ink-2"> – </span>
        <span className="font-semibold text-ink">{endItem}</span>
        <span className="text-ink-2"> of </span>
        <span className="font-semibold text-ink">{totalItems || 0}</span>
        <span className="text-ink-2 ml-1 hidden xs:inline">requests</span>
      </div>

      {/* Page navigation */}
      <div className="flex items-center gap-1 sm:gap-1.5 order-1 sm:order-2">
        {/* Previous button */}
        <motion.button
          disabled={currentPage === 1 || loading}
          onClick={() => onPageChange(currentPage - 1)}
          className={SECONDARY}
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </motion.button>

        {/* Page numbers - Hidden on smallest screens, show current/total instead */}
        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((page, idx) =>
            page === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center text-ink-2 text-xs sm:text-sm"
              >
                ⋯
              </span>
            ) : (
              <motion.button
                key={page}
                disabled={loading}
                onClick={() => onPageChange(page)}
                className={SECONDARY + (currentPage === page ? " !border-ember !bg-ember/10 !text-ember" : "")}
              >
                {page}
              </motion.button>
            )
          )}
        </div>

        {/* Mobile: Simple current/total display */}
        <div className="sm:hidden flex items-center gap-1 px-2">
          <span className="text-xs font-semibold text-ink">{currentPage}</span>
          <span className="text-[11px] text-ink-2">/</span>
          <span className="text-xs text-ink-2">{totalPages}</span>
        </div>

        {/* Next button */}
        <motion.button
          disabled={currentPage >= totalPages || loading}
          onClick={() => onPageChange(currentPage + 1)}
          className={SECONDARY}
          aria-label="Next page"
        >
          <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </motion.button>
      </div>
    </div>
  );
});

// ============================================================================
// COMPACT REQUEST ROW (CANOPY / ORBITAL)
// ============================================================================

interface CompactRequestRowProps {
  request: RTORequest;
  statusConfig: StatusConfig;
  formatDateRange: (start: string, end: string) => string;
  calculateInclusiveDays: (start: string, end: string) => number | null;
  formatDateTime: (value: string) => string;
  formatTimeRange: (start?: string, end?: string) => string | null;
  updatingId: string | null;
  onApprove: (id: string) => void;
  onDenyClick: (id: string) => void;
  index: number;
}

const CompactRequestRow = memo(function CompactRequestRow({
  request,
  statusConfig,
  formatDateRange,
  calculateInclusiveDays,
  formatDateTime,
  formatTimeRange,
  updatingId,
  onApprove,
  onDenyClick,
  index,
}: CompactRequestRowProps) {
  const days = calculateInclusiveDays(request.start_date, request.end_date);
  const initials = request.full_name
    ? request.full_name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : request.email?.charAt(0).toUpperCase() ?? "?";

  return (
    <motion.tr
      initial={false}
      className="group border-b border-line-light bg-paper text-ink transition-colors hover:bg-paper-2 last:border-b-0"
      style={{ animationDelay: (index * 20) + "ms" }}
    >
      {/* Employee */}
      <td className="min-w-0 break-words px-3 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-light bg-paper-3 text-[11px] font-semibold text-ink">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate max-w-[140px]">
              {request.full_name || "Unknown"}
            </p>
            <p className="text-[11px] text-ink-2 truncate max-w-[140px]">
              {request.email || "—"}
            </p>
          </div>
        </div>
      </td>

      {/* Dates & Times */}
      <td className="min-w-0 break-words px-3 py-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-3.5 h-3.5 text-ink-2 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm text-ink font-medium truncate">
              {formatDateRange(request.start_date, request.end_date)}
            </p>
            {formatTimeRange(request.start_time, request.end_time) && (
              <p className="text-[11px] text-ink-2">
                {formatTimeRange(request.start_time, request.end_time)}
              </p>
            )}
            <p className="text-[11px] text-ink-2">
              {formatRequestDuration(request, days)}
            </p>
          </div>
        </div>
      </td>

      {/* Reason */}
      <td className="min-w-0 px-3 py-3">
        <p className="text-sm text-ink truncate">
          {request.reason || "—"}
        </p>
      </td>

      {/* Status */}
      <td className="min-w-0 break-words px-3 py-3">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none font-mono text-[11px] ${statusConfig.bgColor} ${statusConfig.borderColor} ${statusConfig.textColor} border ${statusConfig.glowColor}`}
        >
          {statusConfig.icon}
          {statusConfig.label}
        </span>
      </td>

      {/* Submitted */}
      <td className="min-w-0 break-words px-3 py-3">
        <p className="text-sm text-ink-2">
          {formatDateTime(request.submitted_at)}
        </p>
      </td>

      {/* Actions */}
      <td className="min-w-0 break-words px-3 py-3">
        {request.status === "Pending" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <motion.button
              disabled={updatingId === request.id}
              onClick={() => onApprove(request.id)}
              className={PRIMARY}
            >
              {updatingId === request.id ? (
                <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
              ) : (
                <ThumbsUp className="w-3 h-3" />
              )}
              Approve
            </motion.button>
            <motion.button
              disabled={updatingId === request.id}
              onClick={() => onDenyClick(request.id)}
              className={SECONDARY}
            >
              <ThumbsDown className="w-3 h-3" />
              Deny
            </motion.button>
          </div>
        ) : (
          request.admin_notes && (
            <p className="text-[11px] text-ink-2 truncate max-w-[150px]" title={request.admin_notes}>
              {request.admin_notes}
            </p>
          )
        )}
      </td>
    </motion.tr>
  );
});

// ============================================================================
// COMPACT MOBILE CARD (CANOPY / ORBITAL)
// ============================================================================

interface CompactMobileCardProps {
  request: RTORequest;
  statusConfig: StatusConfig;
  formatDateRange: (start: string, end: string) => string;
  calculateInclusiveDays: (start: string, end: string) => number | null;
  formatDateTime: (value: string) => string;
  formatTimeRange: (start?: string, end?: string) => string | null;
  updatingId: string | null;
  onApprove: (id: string) => void;
  onDenyClick: (id: string) => void;
  index: number;
}

const CompactMobileCard = memo(function CompactMobileCard({
  request,
  statusConfig,
  formatDateRange,
  calculateInclusiveDays,
  formatDateTime,
  formatTimeRange,
  updatingId,
  onApprove,
  onDenyClick,
  index,
}: CompactMobileCardProps) {
  const days = calculateInclusiveDays(request.start_date, request.end_date);
  const initials = request.full_name
    ? request.full_name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : request.email?.charAt(0).toUpperCase() ?? "?";

  return (
    <motion.div
      initial={false}
      className="relative border border-line-light bg-paper p-3 text-ink"
      style={{ animationDelay: (index * 40) + "ms" }}
    >
      <FrameTicks />
      {/* Header: Avatar + Name + Status */}
      <div className="flex items-start justify-between gap-2 sm:gap-3 mb-2.5 sm:mb-3">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-light bg-paper-3 text-xs font-semibold text-ink">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-ink truncate">
              {request.full_name || "Unknown"}
            </p>
            <p className="text-[11px] sm:text-xs text-ink-2 truncate">
              {request.email || "—"}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-none font-mono text-[11px] ${statusConfig.bgColor} ${statusConfig.borderColor} ${statusConfig.textColor} border flex-shrink-0`}
        >
          <span className="[&>svg]:w-2.5 [&>svg]:h-2.5 sm:[&>svg]:w-3.5 sm:[&>svg]:h-3.5">{statusConfig.icon}</span>
          <span>{statusConfig.label}</span>
        </span>
      </div>

      {/* Details grid */}
      <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div className="flex items-start gap-1.5 sm:gap-2">
          <CalendarDays className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase text-ink-2 mb-0.5 font-mono font-medium tracking-[0.14em]">
              Dates
            </p>
            <p className="text-ink font-medium text-sm break-words">
              {formatDateRange(request.start_date, request.end_date)}
            </p>
            {formatTimeRange(request.start_time, request.end_time) && (
              <p className="text-[11px] text-ink-2 mt-0.5">
                {formatTimeRange(request.start_time, request.end_time)}
              </p>
            )}
            <p className="text-[11px] text-ink-2 mt-0.5">
              {formatRequestDuration(request, days)}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-1.5 sm:gap-2">
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase text-ink-2 mb-0.5 font-mono font-medium tracking-[0.14em]">
              Submitted
            </p>
            <p className="text-ink font-medium text-sm break-words">
              {formatDateTime(request.submitted_at)}
            </p>
          </div>
        </div>
      </div>

      {/* Reason */}
      {request.reason && (
        <div className="mt-2.5 sm:mt-3 pt-2.5 sm:pt-3 border-t border-line-light">
          <p className="text-[11px] uppercase text-ink-2 mb-0.5 sm:mb-1 font-mono font-medium tracking-[0.14em]">
            Reason
          </p>
          <p className="break-words text-sm text-ink line-clamp-2">
            {request.reason}
          </p>
        </div>
      )}

      {/* Admin Notes (for decided requests) */}
      {request.status !== "Pending" && request.admin_notes && (
        <div className="mt-2 pt-2 border-t border-line-light">
          <p className="text-[11px] uppercase text-ink-2 mb-0.5 font-mono font-medium tracking-[0.14em]">
            Admin Note
          </p>
          <p className="break-words text-sm text-ink-2 line-clamp-2">
            {request.admin_notes}
          </p>
        </div>
      )}

      {/* Actions for Pending requests */}
      {request.status === "Pending" && (
        <div className="mt-2.5 sm:mt-3 pt-2.5 sm:pt-3 border-t border-line-light flex gap-2">
          <motion.button
            disabled={updatingId === request.id}
            onClick={() => onApprove(request.id)}
            className={PRIMARY + " flex-1"}
          >
            {updatingId === request.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <ThumbsUp className="w-3.5 h-3.5" />
            )}
            Approve
          </motion.button>
          <motion.button
            disabled={updatingId === request.id}
            onClick={() => onDenyClick(request.id)}
            className={SECONDARY + " flex-1"}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            Deny
          </motion.button>
        </div>
      )}
    </motion.div>
  );
});

// ============================================================================
// FILTER CHIP (CANOPY / ORBITAL)
// ============================================================================

interface FilterChipProps {
  label: string;
  value: string;
  onClear: () => void;
}

const FilterChip = memo(function FilterChip({ label, value, onClear }: FilterChipProps) {
  return (
    <motion.span
      initial={false}
      className="inline-flex max-w-full items-center gap-1.5 border border-ember bg-ember/10 pl-3 text-xs text-ember [&>span]:min-w-0 [&>span]:break-words"
    >
      <span className="text-bone-2">{label}:</span>
      <span className="font-medium">{value}</span>
      <button
        type="button"
        onClick={onClear}
        aria-label="Clear filter"
        title="Clear filter"
        className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-none hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
      >
        <X className="w-3 h-3" />
      </button>
    </motion.span>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

// WF-020: State persistence key for AdminRTO filters/pagination
const ADMIN_RTO_STATE_KEY = 'atts:admin:rto:state';

interface AdminRTOState {
  searchQuery: string;
  statusFilter: string | null;
  monthFilter: string | null;
  currentPage: number;
}

function getPersistedAdminRTOState(): Partial<AdminRTOState> {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(ADMIN_RTO_STATE_KEY);
    if (stored) {
      return JSON.parse(stored) as Partial<AdminRTOState>;
    }
  } catch { /* ignore */ }
  return {};
}

function persistAdminRTOState(state: Partial<AdminRTOState>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ADMIN_RTO_STATE_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

export function AdminRTOContent() {
  const { role: currentUserRole, user, loading: authLoading } = useAuth();
  const [requests, setRequests] = useState<RTORequest[]>([]);
  const [loading, setLoading] = useState(true);
  
  // WF-020: Initialize state from localStorage
  const persistedState = getPersistedAdminRTOState();
  const [searchQuery, setSearchQuery] = useState(persistedState.searchQuery ?? "");
  const [statusFilter, setStatusFilter] = useState<string | null>(persistedState.statusFilter ?? null);
  const [monthFilter, setMonthFilter] = useState<string | null>(persistedState.monthFilter ?? null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  // Pagination State
  const pageSize = 15;
  const [currentPage, setCurrentPage] = useState(persistedState.currentPage ?? 1);
  const [totalRequests, setTotalRequests] = useState<number | null>(null);

  const totalPages =
    totalRequests && totalRequests > 0
      ? Math.max(1, Math.ceil(totalRequests / pageSize))
      : 1;

  // WF-020: Persist state changes to localStorage
  useEffect(() => {
    persistAdminRTOState({
      searchQuery,
      statusFilter,
      monthFilter,
      currentPage,
    });
  }, [searchQuery, statusFilter, monthFilter, currentPage]);

  // Fetch RTO requests with pagination
  const fetchRTORequests = useCallback(
    async (showSpinner: boolean = true) => {
      if (!user) return;

      if (showSpinner) setLoading(true);

      try {
        const from = (currentPage - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
          .from("rto_requests")
          .select("id, user_id, start_date, end_date, start_time, end_time, total_duration, phone_number, reason, status, submitted_at, email, full_name, admin_notes", { count: "exact" })
          .order("submitted_at", { ascending: false });

        if (debouncedSearchQuery.trim()) {
          const term = debouncedSearchQuery.trim();
          query = query.or(
            `email.ilike.%${term}%,full_name.ilike.%${term}%`
          );
        }

        if (statusFilter) {
          query = query.eq("status", statusFilter);
        }

        if (monthFilter) {
          const [yearStr, monthStr] = monthFilter.split("-");
          const year = Number(yearStr);
          const month = Number(monthStr);
          if (!Number.isNaN(year) && !Number.isNaN(month)) {
            // Use YYYY-MM-DD strings (not .toISOString()) for date column comparison
            // to avoid UTC off-by-one at month boundaries
            const monthStartStr = `${year}-${String(month).padStart(2, "0")}-01`;
            const nextMonth = month === 12 ? 1 : month + 1;
            const nextYear = month === 12 ? year + 1 : year;
            const nextMonthStartStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
            query = query
              .gte("start_date", monthStartStr)
              .lt("start_date", nextMonthStartStr);
          }
        }

        const { data, error, count } = await query.range(from, to);

        if (error) {
          logger.error("Error fetching RTO requests:", error);
          setRequests([]);
          return;
        }

        setRequests((data || []) as RTORequest[]);
        if (typeof count === "number") {
          setTotalRequests(count);
        }
      } catch (err) {
        logger.error("Unexpected error loading RTO requests:", err);
        setRequests([]);
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [currentPage, pageSize, debouncedSearchQuery, statusFilter, monthFilter, user]
  );

  // Load + Realtime subscribe
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setRequests([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      if (cancelled) return;
      await fetchRTORequests(true);
    };

    load();

    const unsubscribe = subscribeToTableChanges({
      channelName: "rto-requests-admin",
      table: "rto_requests",
      onInsert: () => {
        if (!cancelled) fetchRTORequests(false);
      },
      onUpdate: () => {
        if (!cancelled) fetchRTORequests(false);
      },
      onDelete: () => {
        if (!cancelled) fetchRTORequests(false);
      },
      onError: (error) => {
        logger.error("Realtime subscription error:", error);
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authLoading, user, fetchRTORequests]);

  const filteredRequests = useMemo(() => {
    let filtered = requests;

    if (debouncedSearchQuery.trim()) {
      const query = debouncedSearchQuery.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.email?.toLowerCase().includes(query) ||
          r.full_name?.toLowerCase().includes(query)
      );
    }

    if (statusFilter) {
      filtered = filtered.filter((r) => r.status === statusFilter);
    }

    return filtered;
  }, [requests, debouncedSearchQuery, statusFilter]);

  const requestStats = useMemo(
    () => ({
      pending: requests.filter((r) => r.status === "Pending").length,
      approved: requests.filter((r) => r.status === "Approved").length,
      denied: requests.filter((r) => r.status === "Denied").length,
      total: totalRequests || requests.length,
    }),
    [requests, totalRequests]
  );

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatTimeRange = (startTime?: string, endTime?: string): string | null => {
    if (!startTime || !endTime) return null;
    const fmt = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      if (Number.isNaN(h) || Number.isNaN(m)) return t;
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    };
    return `${fmt(startTime)} – ${fmt(endTime)}`;
  };

  const formatDateWithWeekday = (dateStr: string) => {
    const [datePart] = dateStr.split("T");
    if (!datePart) return null;
    const [yStr, mStr, dStr] = datePart.split("-");
    const y = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
    // Construct in local timezone to avoid UTC midnight off-by-one
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const formatDateRange = (startDate: string, endDate: string): string => {
    const startFormatted = formatDateWithWeekday(startDate);
    const endFormatted = formatDateWithWeekday(endDate);

    if (!startFormatted && !endFormatted) return "—";
    if (startFormatted && !endFormatted) return startFormatted;
    if (!startFormatted && endFormatted) return endFormatted;
    if (startFormatted && endFormatted && startFormatted === endFormatted) return startFormatted;
    return `${startFormatted ?? ""} → ${endFormatted ?? ""}`;
  };

  const calculateInclusiveDays = (startDate: string, endDate: string): number | null => {
    if (!startDate || !endDate) return null;
    const [sy, sm, sd] = startDate.split("T")[0].split("-").map(Number);
    const [ey, em, ed] = endDate.split("T")[0].split("-").map(Number);
    if ([sy, sm, sd, ey, em, ed].some((v) => Number.isNaN(v))) return null;

    // Calendar days must not lose an hour when Central time enters DST.
    const start = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));
    if (end.getTime() < start.getTime()) return null;

    const diffInDays =
      Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    return Math.max(diffInDays, 1);
  };

  const monthOptions = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 12 }).map((_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
      return {
        value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      };
    });
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(Math.max(1, Math.min(page, totalPages)));
  }, [totalPages]);

  // Approve/Deny state
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [denyDialogId, setDenyDialogId] = useState<string | null>(null);
  const [denyReason, setDenyReason] = useState("");

  // AdminRTO uses local state (not React Query); no queryClient invalidation needed.
  const handleStatusUpdate = useCallback(async (
    id: string,
    newStatus: "Approved" | "Denied",
    adminNotes?: string,
  ) => {
    setUpdatingId(id);
    try {
      const updatePayload: Record<string, string> = { status: newStatus };
      if (newStatus === "Approved" && user?.id) updatePayload.approved_by = user.id;
      if (adminNotes) updatePayload.admin_notes = adminNotes;

      const { error } = await supabase
        .from("rto_requests")
        .update(updatePayload)
        .eq("id", id);

      if (error) throw error;

      logger.info("Admin updated RTO status", {
        id,
        status: newStatus,
        adminId: user?.id,
      });

      formToast.success(
        `Request ${newStatus}`,
        `The time-off request has been ${newStatus.toLowerCase()}.`
      );

      fetchRTORequests(false);
    } catch (err) {
      logger.error("Failed to update RTO status:", err);
      formToast.error(
        "Update Failed",
        err instanceof Error ? err.message : "Could not update request status."
      );
    } finally {
      setUpdatingId(null);
      setDenyDialogId(null);
      setDenyReason("");
    }
  }, [user?.id, fetchRTORequests]);

  const denyDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!denyDialogId) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = denyDialogRef.current;
    dialog?.focus();
    const handleDialogKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setDenyDialogId(null);
        setDenyReason("");
      }
      if (event.key !== "Tab" || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>("button:not(:disabled), textarea:not(:disabled), [tabindex='0']"));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", handleDialogKey);
    return () => {
      document.removeEventListener("keydown", handleDialogKey);
      previousFocus?.focus();
    };
  }, [denyDialogId]);

  const hasActiveFilters = searchQuery || statusFilter || monthFilter;

  if (currentUserRole !== "admin") {
    return (
      <div className="flex min-h-[320px] items-center justify-center bg-void p-4 text-bone">
        <div className={FRAME + " p-6 text-center"}>
          <FrameTicks />
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-danger" />
          <h2 className="type-novel mb-2 text-2xl text-bone">Access Denied</h2>
          <p className="text-bone-2">
            You do not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="w-full min-w-0 bg-void pb-6 pt-3 text-bone sm:pt-4">
        <header className={FRAME + " mb-3 p-4 text-bone sm:mb-4 sm:p-6 " + (enableAnimations ? "anim-stagger" : "")}>
          <FrameTicks />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="type-instrument flex items-center gap-2 text-bone-2">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />Admin • Time Off
            </span>
            <span className="type-instrument border border-ember bg-ember/10 px-2 py-1 text-ember">{requestStats.pending} pending</span>
          </div>
          <h1 className="type-novel max-w-2xl text-[clamp(1.75rem,5vw,3rem)] text-bone">
            Request Time Off <span className="type-editorial-alt">Control</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone-2">
            Filter, triage, and approve requests with every status at your fingertips
          </p>
          <div className="mt-4 grid grid-cols-2 border-l border-t border-line-dark sm:grid-cols-4">
            {[
              { label: "Total requests", value: requestStats.total, icon: CalendarDays },
              { label: "Pending", value: requestStats.pending, icon: Clock },
              { label: "Approved", value: requestStats.approved, icon: CheckCircle2 },
              { label: "Denied", value: requestStats.denied, icon: AlertCircle },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="anim-lift min-w-0 border-b border-r border-line-dark bg-surface-2 p-3 motion-reduce:transform-none">
                <div className="type-instrument flex items-center gap-2 text-bone-2">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span>{label}</span>
                </div>
                <p className="type-numeric mt-2 break-words text-[clamp(1.25rem,3vw,1.75rem)] text-bone">{value}</p>
              </div>
            ))}
          </div>
        </header>

        <div className="space-y-3 sm:space-y-4">
          {/* Filters Section - CANOPY / ORBITAL */}
          <motion.div
            initial={false}
            className={FRAME + " p-3 text-bone sm:p-4"}
          >
            <FrameTicks />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
              {/* Search */}
              <div className="relative min-w-0 sm:col-span-1">
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name or email..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={FIELD}
                />
              </div>

              {/* Status & Month - side by side on mobile */}
              <div className="grid grid-cols-2 gap-2 sm:contents">
                {/* Status Filter */}
                <div className="relative min-w-0">
                  <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    aria-label="Filter by status"
                    title="Filter by status"
                    value={statusFilter || ""}
                    onChange={(e) => {
                      setStatusFilter(e.target.value || null);
                      setCurrentPage(1);
                    }}
                    className={FIELD + " appearance-none cursor-pointer pr-9"}
                  >
                    <option value="">All Status</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Denied">Denied</option>
                  </select>
                  <SelectChevron />
                </div>

                {/* Month Filter */}
                <div className="relative min-w-0">
                  <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2" />
                  <select
                    aria-label="Filter by month"
                    title="Filter by month"
                    value={monthFilter || ""}
                    onChange={(e) => {
                      setMonthFilter(e.target.value || null);
                      setCurrentPage(1);
                    }}
                    className={FIELD + " appearance-none cursor-pointer pr-9"}
                  >
                    <option value="">All Months</option>
                    {monthOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                </div>
              </div>
            </div>

            {/* Active Filters */}
            <AnimatePresence>
              {hasActiveFilters && (
                <motion.div
                  key="active-rto-filters"
                  initial={false}
                  className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-line-dark"
                >
                  {searchQuery && (
                    <FilterChip
                      label="Search"
                      value={searchQuery}
                      onClear={() => setSearchQuery("")}
                    />
                  )}
                  {statusFilter && (
                    <FilterChip
                      label="Status"
                      value={statusFilter}
                      onClear={() => setStatusFilter(null)}
                    />
                  )}
                  {monthFilter && (
                    <FilterChip
                      label="Month"
                      value={monthOptions.find((o) => o.value === monthFilter)?.label || monthFilter}
                      onClear={() => setMonthFilter(null)}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Requests Table/Cards - CANOPY / ORBITAL */}
          <motion.div
            initial={false}
            className="relative min-w-0 border border-line-light bg-paper text-ink"
          >
            <FrameTicks />
            {loading ? (
              <div role="status" aria-label="Loading requests" className="divide-y divide-line-dark bg-surface-1 p-3 text-bone">
                <span className="sr-only">Loading requests</span>
                {Array.from({ length: 6 }, (_, index) => (
                  <div key={index} aria-hidden="true" className="grid min-h-[280px] grid-cols-2 content-start gap-4 py-4 lg:min-h-[88px] lg:grid-cols-6 lg:items-center">
                    <div className="h-10 bg-surface-2" />
                    <div className="h-10 bg-surface-2" />
                    <div className="col-span-2 h-10 bg-surface-2 lg:col-span-1" />
                    <div className="h-8 bg-surface-2" />
                    <div className="h-8 bg-surface-2" />
                    <div className="col-span-2 h-11 bg-surface-2 lg:col-span-1" />
                  </div>
                ))}
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="min-h-[280px] space-y-3 px-4 py-12 text-center">
                <div className="mx-auto inline-flex h-14 w-14 items-center justify-center border border-line-light bg-paper-2">
                  <Calendar className="w-6 h-6 text-ink" />
                </div>
                <h3 className="text-lg font-semibold text-ink">No Requests Found</h3>
                <p className="text-sm text-ink-2 max-w-sm mx-auto">
                  {hasActiveFilters
                    ? "Adjust your filters to see more results."
                    : "No time-off requests have been submitted yet."}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden min-w-0 lg:block">
                  <table className="w-full table-fixed">
                    <thead className="border-b border-line-light bg-paper-2">
                      <tr className="text-[11px] uppercase text-ink font-mono font-medium tracking-[0.14em]">
                        <th className="px-4 py-3 text-left font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5" />
                            Employee
                          </span>
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <CalendarDays className="w-3.5 h-3.5" />
                            Dates
                          </span>
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">Reason</th>
                        <th className="px-4 py-3 text-left font-semibold">Status</th>
                        <th className="px-4 py-3 text-left font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            Submitted
                          </span>
                        </th>
                        <th className="px-4 py-3 text-left font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="anim-stagger">
                      {filteredRequests.map((request, index) => {
                        const statusConfig =
                          STATUS_CONFIG[request.status] || STATUS_CONFIG.Pending;
                        return (
                          <CompactRequestRow
                            key={request.id}
                            request={request}
                            statusConfig={statusConfig}
                            formatDateRange={formatDateRange}
                            calculateInclusiveDays={calculateInclusiveDays}
                            formatDateTime={formatDateTime}
                            formatTimeRange={formatTimeRange}
                            updatingId={updatingId}
                            onApprove={(id) => handleStatusUpdate(id, "Approved")}
                            onDenyClick={(id) => setDenyDialogId(id)}
                            index={index}
                          />
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="anim-stagger space-y-3 bg-paper-2 p-3 lg:hidden">
                  {filteredRequests.map((request, index) => {
                    const statusConfig =
                      STATUS_CONFIG[request.status] || STATUS_CONFIG.Pending;
                    return (
                      <CompactMobileCard
                        key={request.id}
                        request={request}
                        statusConfig={statusConfig}
                        formatDateRange={formatDateRange}
                        calculateInclusiveDays={calculateInclusiveDays}
                        formatDateTime={formatDateTime}
                        formatTimeRange={formatTimeRange}
                        updatingId={updatingId}
                        onApprove={(id) => handleStatusUpdate(id, "Approved")}
                        onDenyClick={(id) => setDenyDialogId(id)}
                        index={index}
                      />
                    );
                  })}
                </div>

                {/* Request Pagination */}
                <div className="border-t border-line-light bg-paper-2 text-ink">
                  <EnhancedPagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={totalRequests}
                    loading={loading}
                    pageSize={pageSize}
                    onPageChange={handlePageChange}
                  />
                </div>
              </>
            )}
          </motion.div>
        </div>
      </div>

      {/* Deny Confirmation Dialog */}
      {createPortal(<AnimatePresence>
        {denyDialogId && (
          <motion.div key="deny-rto-dialog" style={{ zIndex: Z.modal }}
            initial={false}
            className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-4"
            onClick={() => { setDenyDialogId(null); setDenyReason(""); }}
          >
            <motion.div
            initial={false}
              ref={denyDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="rto-deny-title"
              tabIndex={-1}
              className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-none border border-line-light bg-paper p-5 text-ink shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
              onClick={(e) => e.stopPropagation()}
            >
              <FrameTicks />
              <h3 id="rto-deny-title" className="type-novel mb-1 text-xl text-ink">
                Deny Time-Off Request
              </h3>
              <p className="text-sm text-ink-2 mb-4">
                Are you sure you want to deny this request? You can optionally provide a reason.
              </p>

              <textarea
                value={denyReason}
                onChange={(e) => setDenyReason(e.target.value.slice(0, 200))}
                placeholder="Reason for denial (optional)"
                maxLength={200}
                rows={3}
                className="min-h-28 w-full resize-none rounded-none border border-line-light bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              />
              <p className="text-right text-[11px] text-ink-2 mt-1 mb-4">
                {denyReason.length}/200
              </p>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => { setDenyDialogId(null); setDenyReason(""); }}
                  className={SECONDARY}
                >
                  Cancel
                </button>
                <motion.button
                  disabled={updatingId === denyDialogId}
                  onClick={() => handleStatusUpdate(denyDialogId, "Denied", denyReason || undefined)}
                  className={SECONDARY}
                >
                  {updatingId === denyDialogId ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <ThumbsDown className="w-3.5 h-3.5" />
                  )}
                  Deny Request
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </>
  );
}

export default function AdminRTO() {
  return (
    <DashboardLayout title="RTO Management" pageHeading>
      <AdminRTOContent />
    </DashboardLayout>
  );
}
