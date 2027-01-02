/**
 * FieldAuditHistoryPage — browse, filter, and drill into past field audits (Chunk 6).
 *
 * The filtered list is modeled on the Admin JSA oversight query
 * (useFieldAuditHistory ≈ useAdminJSAQuery: conditional filters, count-exact
 * pagination, read-time rollups), not the lighter HistoryPageShell. Filters:
 * date range, equipment type, person, and "open findings only". A row opens the
 * read-only FieldAuditDetailModal, from which each subject's timeline (findings
 * interleaved with field_notes) is one click away.
 */

import { useCallback, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  History,
  Loader2,
  MapPin,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import {
  useFieldAuditHistory,
  type FieldAuditHistoryRow,
  type FieldAuditStatusFilter,
} from "../../hooks/fieldAudit";
import { useCrewMembers } from "../../hooks/jobs/useCrewMembers";
import { useCrews } from "../../hooks/useCrews";
import { useWorkSitesQuery } from "../../hooks/queries/useWorkSites";
import { FieldAuditDetailModal } from "./field-audit";
import {
  FIELD_AUDIT_EQUIPMENT_TYPES,
  type RollupCounts,
} from "./fieldAuditConstants";

const PAGE_SIZE = 20;

const PANEL = "relative rounded-none border border-line-dark bg-surface-1 text-bone";
const PAPER = "relative rounded-none border border-line-light bg-paper text-ink";
const INPUT_CLASS = "w-full min-w-0 min-h-11 rounded-none border border-line-light bg-paper px-3.5 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus:border-ember transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed disabled:text-ink-2 [color-scheme:light]";
const LABEL_CLASS = "type-instrument block text-ink-2 mb-1.5";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const STATUS_FILTERS: { value: FieldAuditStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "submitted", label: "Submitted" },
  { value: "draft", label: "Drafts" },
];

function formatAuditDate(d: string): string {
  const dt = new Date(`${d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function HistoryRollup({ rollup }: { rollup: RollupCounts }) {
  if (rollup.total === 0) {
    return (
      <span className="inline-flex items-center rounded-none border border-line-light bg-paper px-2 py-0.5 text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
        No checks
      </span>
    );
  }
  if (rollup.fail > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-none border border-danger/40 bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-ink">
        <AlertTriangle className="w-3 h-3" aria-hidden />
        {rollup.fail} fail
        {rollup.openFail > 0 && <span className="text-danger">· {rollup.openFail} open</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-none border border-line-light bg-paper px-2 py-0.5 text-[11px] font-semibold text-ink">
      <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden />
      All pass
    </span>
  );
}

function SubjectCounts({ row }: { row: FieldAuditHistoryRow }) {
  if (row.peopleCount === 0 && row.equipmentCount === 0) {
    return <span className="text-xs text-ink-2">—</span>;
  }
  return (
    <span className="inline-flex items-center gap-2 text-xs text-ink-2">
      {row.peopleCount > 0 && (
        <span className="inline-flex items-center gap-1">
          <User className="w-3.5 h-3.5 text-ink-2" aria-hidden />
          {row.peopleCount}
        </span>
      )}
      {row.equipmentCount > 0 && (
        <span className="inline-flex items-center gap-1">
          <Wrench className="w-3.5 h-3.5 text-ink-2" aria-hidden />
          {row.equipmentCount}
        </span>
      )}
    </span>
  );
}

export default function FieldAuditHistoryPage() {
  const { user } = useAuth();
  const reduce = useReducedMotion();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<FieldAuditStatusFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [equipmentType, setEquipmentType] = useState("");
  const [personId, setPersonId] = useState("");
  const [openFailsOnly, setOpenFailsOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(true);
  // `?audit=<id>` deep link (submission receipt → "View in history") opens the
  // detail modal directly; closing it strips the param so back/refresh behave.
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(
    () => searchParams.get("audit"),
  );
  const closeDetail = useCallback(() => {
    setSelectedId(null);
    if (searchParams.has("audit")) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("audit");
          return next;
        },
        { replace: true },
      );
    }
  }, [searchParams, setSearchParams]);

  const { crewMembers } = useCrewMembers();
  const { crews } = useCrews();
  const { data: workSites = [] } = useWorkSitesQuery();

  const siteNameById = useMemo(
    () => new Map(workSites.map((s) => [s.id, s.name])),
    [workSites],
  );
  const crewNameById = useMemo(
    () => new Map(crews.map((c) => [c.id, c.name])),
    [crews],
  );
  const sortedPeople = useMemo(
    () =>
      [...crewMembers].sort((a, b) =>
        (a.full_name || a.email || "").localeCompare(b.full_name || b.email || ""),
      ),
    [crewMembers],
  );

  const { data, isLoading, isFetching, error } = useFieldAuditHistory(
    {
      page,
      pageSize: PAGE_SIZE,
      statusFilter,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      equipmentType: equipmentType || undefined,
      personId: personId || undefined,
      openFailsOnly: openFailsOnly || undefined,
    },
    Boolean(user),
  );

  const records = useMemo(() => data?.records ?? [], [data?.records]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Reset to page 1 whenever a filter changes. Done as an adjust-state-during-
  // render (the React-recommended alternative to a setState-in-effect): when the
  // filter signature changes, snap back to the first page before paint.
  const filterSignature = `${statusFilter}|${dateFrom}|${dateTo}|${equipmentType}|${personId}|${openFailsOnly ? 1 : 0}`;
  const [appliedFilterSignature, setAppliedFilterSignature] = useState(filterSignature);
  if (appliedFilterSignature !== filterSignature) {
    setAppliedFilterSignature(filterSignature);
    setPage(1);
  }

  const hasActiveFilters =
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(equipmentType) ||
    Boolean(personId) ||
    openFailsOnly ||
    statusFilter !== "all";

  const clearAllFilters = () => {
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
    setEquipmentType("");
    setPersonId("");
    setOpenFailsOnly(false);
  };

  const locationLabel = (row: FieldAuditHistoryRow): string =>
    row.work_site_id
      ? siteNameById.get(row.work_site_id) ?? "Work site"
      : row.location_text || "—";
  const crewLabel = (row: FieldAuditHistoryRow): string =>
    row.crew_id ? crewNameById.get(row.crew_id) ?? "Crew" : row.crew_name || "—";

  return (
    <DashboardLayout title="Field Audit History" pageHeading>
      <div className="relative mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-12 pt-4 text-bone sm:px-8">
        <div className="relative z-10 space-y-5" data-testid="field-audit-history-page">
          {/* Header */}
          <header className={`${PANEL} p-5 sm:p-6`}>
            <FrameTicks />
            <Link
              to="/safety-officer/field-audit"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-bone-2 hover:text-bone-2 min-h-11 transition-colors motion-reduce:transition-none mb-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember rounded-none"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden />
              Back to Field Audit
            </Link>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center shrink-0">
                <History className="w-6 h-6 text-bone-2" aria-hidden />
              </div>
              <div className="min-w-0">
                <h1 className="type-novel text-bone text-[clamp(1.6rem,3.8vw,2.6rem)]">
                  Field Audit <span className="type-editorial-alt">History</span>
                </h1>
                <p className="text-sm text-bone-2 mt-1">
                  Review past site-visit audits, filter by equipment, person, or
                  open findings, and drill into a subject&apos;s full timeline.
                </p>
              </div>
            </div>
          </header>

          {/* Filters */}
          <section className={`${PAPER} overflow-hidden`}>
            <FrameTicks />
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            >
              <span className="inline-flex items-center gap-2 text-xs uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                <Filter className="w-4 h-4" aria-hidden />
                Filters
              </span>
              {hasActiveFilters && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    clearAllFilters();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      clearAllFilters();
                    }
                  }}
                  className="inline-flex min-h-11 items-center gap-1 rounded-none bg-paper-2 border border-line-light px-2.5 py-1 text-[11px] font-semibold text-ink-2 hover:text-ink hover:border-ink-2 transition-colors motion-reduce:transition-none"
                >
                  <X className="w-3 h-3" aria-hidden />
                  Clear all
                </span>
              )}
            </button>

            <AnimatePresence initial={false}>
              {showFilters && (
                <motion.div
                  initial={reduce ? false : { height: 0, opacity: 1 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: reduce ? 0.1 : 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="px-4 sm:px-5 pb-4 pt-1 space-y-3 border-t border-line-light">
                    {/* Status segmented control */}
                    <div className="grid grid-cols-3 gap-1.5 pb-0.5">
                      {STATUS_FILTERS.map((f) => {
                        const active = statusFilter === f.value;
                        return (
                          <button
                            key={f.value}
                            type="button"
                            onClick={() => setStatusFilter(f.value)}
                            className={`inline-flex min-h-11 items-center justify-center rounded-none px-2 py-2 text-xs font-semibold transition-colors motion-reduce:transition-none shrink-0 ${
                              active
                                ? "bg-ember/10 text-ember border border-ember"
                                : "bg-paper-2 border border-line-light text-ink-2 hover:text-ink hover:border-ink-2"
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className={LABEL_CLASS} htmlFor="fa-hist-from">
                          From
                        </label>
                        <div className="relative">
                          <Calendar className="w-4 h-4 text-ink-2 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" aria-hidden />
                          <input
                            id="fa-hist-from"
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            data-testid="field-audit-history-date-from"
                            className={`${INPUT_CLASS} pl-9 pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0`}
                          />
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                        </div>
                      </div>
                      <div>
                        <label className={LABEL_CLASS} htmlFor="fa-hist-to">
                          To
                        </label>
                        <div className="relative">
                          <Calendar className="w-4 h-4 text-ink-2 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" aria-hidden />
                          <input
                            id="fa-hist-to"
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            data-testid="field-audit-history-date-to"
                            className={`${INPUT_CLASS} pl-9 pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0`}
                          />
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                        </div>
                      </div>
                      <div>
                        <label className={LABEL_CLASS} htmlFor="fa-hist-equipment">
                          Equipment type
                        </label>
                        <div className="relative">
                          <select
                          id="fa-hist-equipment"
                          value={equipmentType}
                          onChange={(e) => setEquipmentType(e.target.value)}
                          data-testid="field-audit-history-equipment"
                          className={`${INPUT_CLASS} appearance-none pr-9`}
                        >
                          <option value="">All equipment</option>
                          {FIELD_AUDIT_EQUIPMENT_TYPES.map((t) => (
                            <option key={t.token} value={t.token}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                        </div>
                      </div>
                      <div>
                        <label className={LABEL_CLASS} htmlFor="fa-hist-person">
                          Person
                        </label>
                        <div className="relative">
                          <select
                          id="fa-hist-person"
                          value={personId}
                          onChange={(e) => setPersonId(e.target.value)}
                          data-testid="field-audit-history-person"
                          className={`${INPUT_CLASS} appearance-none pr-9`}
                        >
                          <option value="">All people</option>
                          {sortedPeople.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name || p.email || "Crew member"}
                            </option>
                          ))}
                        </select>
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex min-h-11 items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={openFailsOnly}
                        onChange={(e) => setOpenFailsOnly(e.target.checked)}
                        data-testid="field-audit-history-open-fails"
                        className="h-4 w-4 rounded-none border-line-light bg-paper accent-ember focus-visible:ring-2 focus-visible:ring-ember focus:ring-offset-0"
                      />
                      <span className="text-sm text-ink-2">
                        Only audits with open findings (unescalated fails)
                      </span>
                    </label>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Results */}
          <section className={`${PAPER} overflow-hidden`}>
            <FrameTicks />
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-line-light">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                <ClipboardList className="w-4 h-4 text-ink-2" aria-hidden />
                Audits
                <span className="text-[11px] font-mono tabular-nums text-ink-2">
                  {total}
                </span>
              </span>
              {isFetching && !isLoading && (
                <Loader2 className="w-4 h-4 text-ink-2 animate-spin motion-reduce:animate-none" aria-hidden />
              )}
            </div>

            {error ? (
              <div className="px-5 py-10 text-center text-sm text-danger">
                {error instanceof Error ? error.message : "Could not load audits."}
              </div>
            ) : isLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 px-5 py-12 text-sm text-ink-2" role="status" aria-busy="true">
                <div className="grid w-full gap-2" aria-hidden><span className="h-11 border border-line-light bg-paper-3" /><span className="h-11 border border-line-light bg-paper-3" /><span className="h-11 border border-line-light bg-paper-3" /></div>
                Loading audits…
              </div>
            ) : records.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <ClipboardList className="w-10 h-10 text-ink-2 mx-auto mb-3" aria-hidden />
                <p className="text-sm text-ink-2">No audits match your filters.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-3 inline-flex min-h-11 items-center text-ink hover:text-ink-2 underline text-sm"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-[11px] uppercase text-ink-2 border-b border-line-light font-mono font-medium tracking-[0.14em]">
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Crew</th>
                        <th className="px-4 py-3">Subjects</th>
                        <th className="px-4 py-3">Findings</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((row) => (
                        <tr
                          key={row.id}
                          onClick={() => setSelectedId(row.id)}
                          data-testid="field-audit-history-row"
                          className="border-b border-line-light text-sm text-ink-2 transition cursor-pointer hover:bg-paper-2"
                        >
                          <td className="px-4 py-3 font-medium whitespace-nowrap">
                            {formatAuditDate(row.audit_date)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-ink-2 shrink-0" aria-hidden />
                              <span className="truncate max-w-[200px]">{locationLabel(row)}</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 text-ink-2">
                            <span className="truncate block max-w-[140px]">{crewLabel(row)}</span>
                          </td>
                          <td className="px-4 py-3">
                            <SubjectCounts row={row} />
                          </td>
                          <td className="px-4 py-3">
                            <HistoryRollup rollup={row.rollup} />
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-[11px] font-semibold ${
                                row.status === "draft"
                                  ? "border-line-light bg-paper text-ink-2"
                                  : "border-line-light bg-paper text-ink"
                              }`}
                            >
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.status === "draft" ? "bg-ember" : "bg-verdant-500"}`} aria-hidden />
                              {row.status === "draft" ? "Draft" : "Submitted"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="md:hidden divide-y divide-line-light">
                  {records.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      data-testid="field-audit-history-row"
                      className="w-full text-left px-4 py-3.5 hover:bg-paper-2 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-inset"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {formatAuditDate(row.audit_date)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-none border px-2 py-0.5 text-[11px] font-semibold ${
                            row.status === "draft"
                              ? "border-line-light bg-paper text-ink-2"
                              : "border-line-light bg-paper text-ink"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.status === "draft" ? "bg-ember" : "bg-verdant-500"}`} aria-hidden />
                              {row.status === "draft" ? "Draft" : "Submitted"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-2">
                        <MapPin className="w-3.5 h-3.5 text-ink-2 shrink-0" aria-hidden />
                        <span className="truncate">{locationLabel(row)}</span>
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <SubjectCounts row={row} />
                        <HistoryRollup rollup={row.rollup} />
                      </div>
                    </button>
                  ))}
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-line-light">
                  <span className="text-xs text-ink-2">
                    <span className="text-ink-2 font-semibold">
                      {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)}
                    </span>{" "}
                    of {total}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      disabled={page <= 1}
                      aria-label="Previous page"
                      className="min-h-11 min-w-11 flex items-center justify-center p-2 rounded-none bg-paper-2 border border-line-light text-ink-2 hover:bg-paper-2 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden />
                    </button>
                    <span className="text-xs text-ink-2 tabular-nums px-1">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      disabled={page >= totalPages}
                      aria-label="Next page"
                      className="min-h-11 min-w-11 flex items-center justify-center p-2 rounded-none bg-paper-2 border border-line-light text-ink-2 hover:bg-paper-2 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Quiet hint mirroring the dashboard's calm-state pattern */}
          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-bone-2">
            <Users className="w-3 h-3" aria-hidden />
            Open an audit to see each subject&apos;s findings and field-note history.
          </p>
        </div>

        {selectedId && (
          <FieldAuditDetailModal auditId={selectedId} onClose={closeDetail} />
        )}
      </div>
    </DashboardLayout>
  );
}
