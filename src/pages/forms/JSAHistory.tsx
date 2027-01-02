import { useEffect, useMemo, useState, useCallback } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { logger } from "../../lib/logger";
import {
  HistoryPageShell,
  HistoryPagination,
  HistoryEmptyState,
  HistoryErrorState,
  JsaDetailModal,
} from "../../components/history";
import { HistoryFrameTicks, HistoryLoadingState } from "../../components/history/HistoryPageShell";
import {
  AlertTriangle,
  ClipboardList,
  Users,
  HardHat,
  UserPlus,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { DailyJsaRecord, ObserverSignature, JsaSpan } from "./DailyJSAForm";

const HISTORY_CARD = "relative min-h-11 min-w-0 rounded-none border border-line-light bg-paper text-ink [overflow-wrap:anywhere]";

function getHazardsCount(record: DailyJsaRecord): number {
  let count = 0;
  if (record.hazards_present) {
    count += Object.values(record.hazards_present).filter(Boolean).length;
  }
  if (record.traffic_hazards) {
    count += Object.values(record.traffic_hazards).filter(Boolean).length;
  }
  return count;
}

function getPpeCount(record: DailyJsaRecord): number {
  if (!record.ppe) return 0;
  return Object.values(record.ppe).filter(
    (item: { required?: boolean }) => item?.required
  ).length;
}

function getObserverCount(record: DailyJsaRecord): number {
  if (!record.observer_signatures) return 0;
  return Array.isArray(record.observer_signatures)
    ? record.observer_signatures.length
    : 0;
}

function getStatus(record: DailyJsaRecord): "draft" | "completed" {
  return (record.status as "draft" | "completed") || "draft";
}

export default function JSAHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams] = useSearchParams();

  // Initialize state from URL params
  const [jsas, setJsas] = useState<DailyJsaRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchTermFromUrl = searchParams.get('search') || '';
  // Validate page parameter: must be numeric, default to 1 if invalid
  const pageParam = searchParams.get('page') || '1';
  const pageFromUrl = /^\d+$/.test(pageParam) ? parseInt(pageParam, 10) : 1;
  const [searchTerm, setSearchTerm] = useState(searchTermFromUrl);
  const [selectedJsa, setSelectedJsa] = useState<DailyJsaRecord | null>(null);

  const pageSize = 20;
  const [currentPage, setCurrentPage] = useState(isNaN(pageFromUrl) || pageFromUrl < 1 ? 1 : pageFromUrl);
  const [totalJsas, setTotalJsas] = useState<number | null>(null);

  // Sync URL params when search or page changes
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchTerm.trim()) {
      params.set('search', searchTerm.trim());
    }
    if (currentPage > 1) {
      params.set('page', currentPage.toString());
    }
    const queryString = params.toString();
    const newUrl = queryString ? `?${queryString}` : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, [searchTerm, currentPage]);

  // Initialize search term from URL on mount (only if different)
  useEffect(() => {
    if (searchTermFromUrl && searchTerm !== searchTermFromUrl) {
      setSearchTerm(searchTermFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTermFromUrl]); // Only run on mount/URL change, not when searchTerm changes

  const totalPages =
    totalJsas != null && totalJsas > 0
      ? Math.max(1, Math.ceil(totalJsas / pageSize))
      : 1;

  const fetchJSAs = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      // Query JSAs where user is owner OR user is in shared_with_users array.
      // RLS jsa_select allows both; PostgREST .cs = JSONB @> containment (array contains object with id).
      const sharedWithFilter = `shared_with_users.cs.${JSON.stringify([{ id: user.id }])}`;
      const { data, error: supabaseError, count } = await supabase
        .from("daily_jsa")
        .select(`*`, { count: "exact" })
        .or(`user_id.eq.${user.id},${sharedWithFilter}`)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (supabaseError) throw supabaseError;
      setJsas((data as DailyJsaRecord[]) || []);
      setTotalJsas(typeof count === "number" ? count : data?.length ?? 0);
    } catch (err: unknown) {
      logger.error("Error loading JSA history:", err);
      setError("Failed to load your JSA history.");
      setJsas([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, currentPage, pageSize]);

  useEffect(() => {
    fetchJSAs();
  }, [fetchJSAs]);

  // Reset to page 1 when search term changes (but preserve in URL)
  useEffect(() => {
    if (searchTerm !== searchTermFromUrl) {
      setCurrentPage(1);
    }
  }, [searchTerm, searchTermFromUrl]);

  const filteredJsas = useMemo(() => {
    if (!searchTerm.trim()) return jsas;
    const query = searchTerm.trim().toLowerCase();
    return jsas.filter((jsa) => {
      const haystack = [
        jsa.work_location,
        jsa.circuit_number,
        jsa.notes,
        ...(jsa.jobs_performed || []).map(
          (job: { label?: string; key?: string }) => job.label || job.key
        ),
        ...(jsa.spans || []).flatMap((span: JsaSpan) => [
          span.location,
          span.hazards,
          span.mitigation,
        ]),
        ...(jsa.observer_signatures || []).map(
          (obs: ObserverSignature) => obs.name
        ),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [jsas, searchTerm]);

  const handleJsaClick = (jsa: DailyJsaRecord) => setSelectedJsa(jsa);
  const closeDetail = () => setSelectedJsa(null);

  const handleEdit = useCallback(
    (record: DailyJsaRecord) => {
      setSelectedJsa(null);
      const jsaType = (record as DailyJsaRecord & { jsa_type?: string }).jsa_type;
      const path =
        jsaType === "tree_felling"
          ? `/forms/jsa/tree-felling/${record.id}`
          : `/forms/jsa/${record.id}`;
      setTimeout(() => navigate(path), 150);
    },
    [navigate]
  );

  // Handle "Duplicate" - transform JSA to form state and navigate
  const handleDuplicate = useCallback((jsa: DailyJsaRecord) => {
    // Use the same transform function that DailyJSAForm uses
    // We'll store the raw record and let the form transform it
    const templateData = {
      // Store the record ID so form can fetch and transform it
      recordId: jsa.id,
      // Also store a flag to indicate this is a duplicate (not edit)
      isDuplicate: true,
    };

    // Store template data in sessionStorage
    sessionStorage.setItem('jsa-duplicate', JSON.stringify(templateData));

    // Navigate to new JSA form (no ID = new form)
    navigate('/forms/jsa');

    // Close modal
    setSelectedJsa(null);
  }, [navigate]);

  return (
    <DashboardLayout title="JSA History" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 bg-void px-5 pb-8 text-bone sm:px-8">
        <HistoryPageShell
          headingLevel="h1"
          subtitle="Safety compliance"
          title="Job Safety Analysis History"
          description="Review your JSA submissions, track identified hazards, and verify observer signatures."
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="Search by location, circuit, hazards, or keywords…"
          variant="emerald"
          totalCount={totalJsas}
        />

        {loading ? (
          <HistoryLoadingState />
        ) : error ? (
          <HistoryErrorState message={error} />
        ) : filteredJsas.length === 0 ? (
          <HistoryEmptyState
            title="No JSAs match your filters"
            description={
              jsas.length === 0
                ? "You have not submitted a JSA yet. Complete your first JSA to see it here."
                : "Try a different keyword or clear filters to view the full list."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredJsas.map((jsa, index) => {
                const hazardsCount = getHazardsCount(jsa);
                const ppeCount = getPpeCount(jsa);
                const observerCount = getObserverCount(jsa);
                const status = getStatus(jsa);
                const isOwner = jsa.user_id === user?.id;
                const isShared = !isOwner;
                const sharedUsersCount = Array.isArray(jsa.shared_with_users)
                  ? jsa.shared_with_users.length
                  : 0;

                return (
                  <motion.div
                    key={jsa.id}
                    initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.3, delay: prefersReducedMotion ? 0 : index * 0.04 }}
                    className="h-full"
                  >
                    <motion.button
                      type="button"
                      onClick={() => handleJsaClick(jsa)}
                      whileHover={prefersReducedMotion ? undefined : { scale: 1.005 }}
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.995 }}
                      transition={{ duration: 0.15, ease: [0.4, 0, 0.2, 1] }}
                      className={`group flex h-full w-full flex-col p-4 text-left outline-none transition-colors duration-150 hover:border-ember focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper motion-reduce:transition-none sm:p-5 ${HISTORY_CARD}`}
                      aria-label={`View JSA: ${jsa.work_location || "N/A"}${jsa.circuit_number ? `, Circuit ${jsa.circuit_number}` : ""}`}
                    >
                      <HistoryFrameTicks />
                      {/* Ownership badges */}
                      {(isShared || (sharedUsersCount > 0 && isOwner)) && (
                        <div className="flex items-center gap-2 mb-3 flex-wrap">
                          {isShared && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-paper border border-line-light rounded-none font-mono text-[11px] text-ink-2 font-medium">
                              <Users className="w-3 h-3" aria-hidden />
                              Shared with you
                            </span>
                          )}
                          {sharedUsersCount > 0 && isOwner && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-paper border border-line-light rounded-none font-mono text-[11px] text-ink-2 font-medium">
                              <UserPlus className="w-3 h-3" aria-hidden />
                              Shared ({sharedUsersCount})
                            </span>
                          )}
                        </div>
                      )}

                      {/* Top row: location + status */}
                      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="shrink-0 border border-line-light bg-paper-2 p-2">
                            <ClipboardList className="h-4 w-4 text-ink-2" aria-hidden />
                          </div>
                          <div className="min-w-0">
                            <p className="text-base sm:text-lg font-semibold text-ink truncate">
                              {jsa.work_location || "N/A"}
                            </p>
                            <p className="font-mono text-[11px] leading-relaxed text-ink-2">
                              {formatDistanceToNow(new Date(jsa.created_at || ""), {
                                addSuffix: true,
                              })}
                              {jsa.circuit_number && (
                                <span className="text-ink-2"> · Circuit {jsa.circuit_number}</span>
                              )}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-none border px-2.5 py-1 font-mono text-[11px] font-medium flex-shrink-0 ${
                            status === "draft"
                              ? "border-dashed border-line-light text-ink-2"
                              : "border-line-light text-ink"
                          }`}
                        >
                          {status === "completed" && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />}
                          {status === "draft" ? "Draft" : "Complete"}
                        </span>
                      </div>

                      {/* Info chips */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2 flex-1">
                        {hazardsCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-none border border-danger/50 bg-paper px-2 py-1 font-mono text-[11px] text-ink">
                            <AlertTriangle className="w-3 h-3 text-danger" aria-hidden />
                            {hazardsCount} Hazard{hazardsCount !== 1 ? "s" : ""}
                          </span>
                        )}
                        {ppeCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-none border border-line-light bg-paper px-2 py-1 font-mono text-[11px] text-ink-2">
                            <HardHat className="w-3 h-3" aria-hidden />
                            {ppeCount} PPE
                          </span>
                        )}
                        {observerCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-none border border-line-light bg-paper px-2 py-1 font-mono text-[11px] text-ink-2">
                            <Users className="w-3 h-3" aria-hidden />
                            {observerCount} Observer{observerCount !== 1 ? "s" : ""}
                          </span>
                        )}
                        {hazardsCount === 0 && ppeCount === 0 && observerCount === 0 && (
                          <span className="text-ink-2">No hazards flagged</span>
                        )}
                      </div>

                      {/* Notes preview */}
                      {jsa.notes && (
                        <p className="mt-3 pt-3 border-t border-line-light text-xs text-ink-2 line-clamp-2 italic">
                          {jsa.notes}
                        </p>
                      )}
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>

            <HistoryPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalJsas ?? 0}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              label="JSAs"
              variant="emerald"
              compact
            />
          </>
        )}
      </div>

      <AnimatePresence>
        {selectedJsa && (
          <JsaDetailModal
            key={selectedJsa.id}
            jsa={selectedJsa}
            onClose={closeDetail}
            onEdit={handleEdit}
            onDuplicate={() => selectedJsa && handleDuplicate(selectedJsa)}
          />
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
