/**
 * Field Safety Audit (Safety Officer) — Gate 2 / Chunk 2 scaffold.
 *
 * Online-first, server-incremental draft model (D1, ratified 2026-06-27):
 *  - "Start audit" creates the `field_audits` row server-side immediately
 *    (status `draft`). Network is required to start — field sites have signal.
 *  - The server is the source of truth. localStorage holds ONLY the active
 *    `auditId` pointer (crash / reload recovery) so reopening RESUMES the same
 *    server draft and never creates a duplicate. On resume we re-fetch the draft
 *    by id; localStorage is the pointer, not the data store.
 *  - No offline queue, no sync engine. A failed server write surfaces a retry
 *    via `parseFormError`; a failed local pointer write flips the D6
 *    "draft not saved" indicator (wired off the persistence save's `false`
 *    return).
 *
 * Lifecycle on this page: Start (server insert) → draft card (site checks,
 * subjects tray, Review & Submit) → receipt. Resume comes from the local pointer
 * or a `?resume=<auditId>` deep link (history "Resume draft"). Discard is behind
 * a confirm. Submission goes through `submit_field_audit` and lands on a receipt
 * rendered from the server's rollup.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { toZonedTime } from "date-fns-tz";
import {
  ChevronDown,
  ClipboardCheck,
  CalendarDays,
  MapPin,
  Users,
  Loader2,
  Trash2,
  AlertTriangle,
  WifiOff,
  ArrowRight,
  History,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { queryKeys } from "../../lib/queryKeys";
import { parseFormError } from "../../lib/errorHandling";
import { formToast } from "../../lib/formToast";
import { logger } from "../../lib/logger";
import { isOnline } from "../../lib/offlineQueue";
import { useAuth } from "../../contexts/AuthContext";
import { useFormPersistence } from "../../hooks/useFormPersistence";
import { useWorkSitesQuery } from "../../hooks/queries/useWorkSites";
import { useCrews } from "../../hooks/useCrews";
import type { FieldAuditSubmitSummary } from "../../hooks/fieldAudit";
import {
  SubjectsTray,
  StandaloneFieldNotes,
  ReviewSubmitPanel,
  SubmissionReceipt,
  FieldAuditConfirmDialog,
} from "./field-audit";

const TZ = "America/Chicago";

/** localStorage payload — pointer only, NOT a data store (D1). */
interface FieldAuditDraftPointer {
  auditId: string | null;
}

interface FieldAuditRow {
  id: string;
  audit_date: string;
  work_site_id: string | null;
  location_text: string | null;
  crew_id: string | null;
  crew_name: string | null;
  status: "draft" | "submitted";
  notes: string | null;
  created_at: string;
}

const AUDIT_COLUMNS =
  "id, audit_date, work_site_id, location_text, crew_id, crew_name, status, notes, created_at";

/** Persistence primitive expects step/completed args; the pointer model uses neither. */
const EMPTY_COMPLETED_STEPS: Set<number> = new Set();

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

function getTodayChicago(): string {
  return toZonedTime(new Date(), TZ).toISOString().slice(0, 10);
}

function formatAuditDate(d: string): string {
  try {
    return new Date(`${d}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

export default function FieldAuditPage() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  // --- localStorage pointer (crash/reload recovery only) -------------------
  const {
    draftData: pointerDraft,
    flushPendingSave: savePointer,
    clearDraft: clearPointer,
  } = useFormPersistence<FieldAuditDraftPointer>({
    formType: "field_audit",
    userId,
    createInitialState: () => ({ auditId: null }),
    isEditMode: false,
  });

  // `?resume=<auditId>` deep link (history → "Resume draft") wins over the
  // stored pointer; it is consumed once and stripped from the URL.
  const [searchParams, setSearchParams] = useSearchParams();
  const resumeParam = searchParams.get("resume");

  const [activeAuditId, setActiveAuditId] = useState<string | null>(
    () => resumeParam ?? pointerDraft?.form?.auditId ?? null,
  );
  const [receipt, setReceipt] = useState<FieldAuditSubmitSummary | null>(null);

  // Adopt a stored pointer once (covers the case where userId resolves after mount).
  const pointerAdoptedRef = useRef(activeAuditId !== null);
  useEffect(() => {
    if (pointerAdoptedRef.current) return;
    const stored = pointerDraft?.form?.auditId ?? null;
    if (stored) {
      pointerAdoptedRef.current = true;
      setActiveAuditId(stored);
    }
  }, [pointerDraft]);

  useEffect(() => {
    if (!resumeParam) return;
    pointerAdoptedRef.current = true;
    setActiveAuditId(resumeParam);
    setReceipt(null);
    // Re-point local recovery at the deep-linked draft so a reload keeps it.
    savePointer({ auditId: resumeParam }, 1, EMPTY_COMPLETED_STEPS);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("resume");
        return next;
      },
      { replace: true },
    );
  }, [resumeParam, savePointer, setSearchParams]);

  // --- resume: re-fetch the server draft by id -----------------------------
  const auditQuery = useQuery({
    queryKey: queryKeys.fieldAudit.detail(activeAuditId ?? "none"),
    enabled: Boolean(activeAuditId && userId),
    staleTime: 0,
    queryFn: async (): Promise<FieldAuditRow | null> => {
      const { data, error } = await supabase
        .from("field_audits")
        .select(AUDIT_COLUMNS)
        .eq("id", activeAuditId as string)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data as FieldAuditRow | null) ?? null;
    },
  });

  // Drop a stale pointer when the server draft is gone or already submitted.
  // Skipped while a receipt is showing: the submit path already cleared state
  // and the detail cache legitimately reads "submitted".
  useEffect(() => {
    if (!activeAuditId || receipt) return;
    if (auditQuery.isLoading || auditQuery.isFetching) return;
    const row = auditQuery.data;
    if (auditQuery.isError || !row || row.status !== "draft") {
      clearPointer();
      setActiveAuditId(null);
      if (row?.status === "submitted") {
        formToast.info(
          "Audit already submitted",
          "That field audit is already on record. Open it from History, or start a new one below.",
        );
      } else if (auditQuery.isError) {
        logger.warn("field_audit_resume_failed", { hasAudit: Boolean(activeAuditId) });
      }
    }
  }, [
    receipt,
    activeAuditId,
    auditQuery.isLoading,
    auditQuery.isFetching,
    auditQuery.isError,
    auditQuery.data,
    clearPointer,
  ]);

  const resumedAudit =
    activeAuditId && auditQuery.data?.status === "draft" ? auditQuery.data : null;

  // --- pickers -------------------------------------------------------------
  const { data: workSites } = useWorkSitesQuery();
  const { crews } = useCrews();
  const activeWorkSites = useMemo(
    () => (workSites ?? []).filter((s) => s.is_active),
    [workSites],
  );
  const activeCrews = useMemo(() => crews.filter((c) => c.is_active), [crews]);
  const siteNameById = useMemo(
    () => new Map((workSites ?? []).map((s) => [s.id, s.name])),
    [workSites],
  );
  const crewNameById = useMemo(
    () => new Map(crews.map((c) => [c.id, c.name])),
    [crews],
  );

  // --- start form state ----------------------------------------------------
  const [auditDate, setAuditDate] = useState<string>(() => getTodayChicago());
  const [workSiteId, setWorkSiteId] = useState<string>("");
  const [crewId, setCrewId] = useState<string>("");
  const [locationText, setLocationText] = useState<string>("");
  const [showValidation, setShowValidation] = useState(false);
  const [starting, setStarting] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [draftNotSaved, setDraftNotSaved] = useState(false);
  const [online, setOnline] = useState<boolean>(() => isOnline());

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const hasLocationOrSite = Boolean(workSiteId) || locationText.trim().length > 0;

  const handleStart = useCallback(async () => {
    if (!userId) return;
    if (!isOnline()) {
      setOnline(false);
      formToast.error(
        "No connection",
        "You need a network connection to start a field audit.",
      );
      return;
    }
    if (!hasLocationOrSite) {
      setShowValidation(true);
      return;
    }

    setStarting(true);
    formToast.submitting("Starting audit…");
    try {
      const { data, error } = await supabase
        .from("field_audits")
        .insert({
          auditor_id: userId,
          audit_date: auditDate,
          work_site_id: workSiteId || null,
          location_text: locationText.trim() || null,
          crew_id: crewId || null,
          status: "draft",
        })
        .select(AUDIT_COLUMNS)
        .single();
      if (error) throw error;

      const row = data as FieldAuditRow;
      setReceipt(null);
      // Seed the resume cache so the in-progress view renders without a refetch.
      queryClient.setQueryData(queryKeys.fieldAudit.detail(row.id), row);
      queryClient.invalidateQueries({ queryKey: queryKeys.fieldAudit.all });

      // Persist the pointer (crash/reload recovery). false => localStorage write
      // failed: surface the D6 "draft not saved" indicator.
      const pointerSaved = savePointer({ auditId: row.id }, 1, EMPTY_COMPLETED_STEPS);
      setDraftNotSaved(!pointerSaved);
      setActiveAuditId(row.id);
      pointerAdoptedRef.current = true;

      formToast.success(
        "Audit started",
        "Your field audit draft has been created. Add equipment and crew next.",
      );
    } catch (err) {
      const parsed = parseFormError(err, "field_audit");
      formToast.error("Could not start audit", parsed.userMessage, {
        onRetry: () => handleStart(),
      });
    } finally {
      setStarting(false);
    }
  }, [
    userId,
    hasLocationOrSite,
    auditDate,
    workSiteId,
    locationText,
    crewId,
    queryClient,
    savePointer,
  ]);

  const handleDiscard = useCallback(async () => {
    if (!activeAuditId) return;
    setDiscardConfirmOpen(false);
    setDiscarding(true);
    formToast.submitting("Discarding draft…");
    try {
      const { error } = await supabase
        .from("field_audits")
        .delete()
        .eq("id", activeAuditId);
      if (error) throw error;

      queryClient.removeQueries({ queryKey: queryKeys.fieldAudit.detail(activeAuditId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.fieldAudit.all });
      clearPointer();
      setActiveAuditId(null);
      setDraftNotSaved(false);
      formToast.success("Draft discarded", "The audit draft was removed.");
    } catch (err) {
      const parsed = parseFormError(err, "field_audit");
      formToast.error("Could not discard draft", parsed.userMessage, {
        onRetry: () => handleDiscard(),
      });
    } finally {
      setDiscarding(false);
    }
  }, [activeAuditId, queryClient, clearPointer]);

  const handleSubmitted = useCallback(
    (summary: FieldAuditSubmitSummary) => {
      // Receipt first so the stale-pointer effect stays quiet, then release the draft.
      setReceipt(summary);
      clearPointer();
      setActiveAuditId(null);
      setDraftNotSaved(false);
    },
    [clearPointer],
  );

  const handleStartAnother = useCallback(() => {
    setReceipt(null);
    setAuditDate(getTodayChicago());
    setWorkSiteId("");
    setCrewId("");
    setLocationText("");
    setShowValidation(false);
  }, []);

  const showResuming =
    Boolean(activeAuditId) &&
    !resumedAudit &&
    (auditQuery.isLoading || auditQuery.isFetching);

  const motionProps = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 1, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.25, ease: [0.25, 0.1, 0.25, 1] as const },
      };

  return (
    <DashboardLayout title="Field Safety Audit" pageHeading>
      <div className="relative mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-12 pt-4 text-bone sm:px-8">
        <div className="relative z-10 space-y-5">
          {/* Header */}
          <header className={`${PANEL} p-5 sm:p-6`}>
            <FrameTicks />
            <div className="flex flex-wrap items-start gap-4">
              <div className="w-12 h-12 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-6 h-6 text-bone-2" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 basis-[180px]">
                <h1 className="type-novel text-bone text-[clamp(1.6rem,3.8vw,2.6rem)]">
                  Field Safety <span className="type-editorial-alt">Audit</span>
                </h1>
                <p className="text-sm text-bone-2 mt-1">
                  Audit one site visit — equipment and crew Pass / Fail checks
                  with OSHA-referenced findings.
                </p>
              </div>
              <Link
                to="/safety-officer/field-audit/history"
                data-testid="field-audit-history-link"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-xs font-medium text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              >
                <History className="w-4 h-4" aria-hidden />
                <span className="hidden sm:inline">History</span>
              </Link>
            </div>
          </header>

          {showResuming ? (
            <div
              className={`${PANEL} p-8 flex flex-col items-center justify-center gap-3`}
              data-testid="field-audit-resuming"
            >
              <div className="grid w-full grid-cols-2 gap-3" aria-hidden><span className="h-14 bg-bone/15" /><span className="h-14 bg-bone/15" /></div>
              <span className="text-sm text-bone-2">Resuming your audit…</span>
            </div>
          ) : resumedAudit ? (
            <motion.section
              {...motionProps}
              className={`${PANEL} p-5 sm:p-6 space-y-5`}
              data-testid="field-audit-resume"
              aria-label="Audit in progress"
            >
              <FrameTicks />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-none bg-surface-2 border border-line-dark px-2.5 py-1 text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">
                    <span className="w-1.5 h-1.5 rounded-full bg-ember" aria-hidden />
                    Draft in progress
                  </span>
                  <p className="mt-2 text-xs text-bone-2 font-mono">
                    #{resumedAudit.id.slice(0, 8)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`${PAPER} p-3.5`}>
                  <dt className="flex items-center gap-2 text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                    <CalendarDays className="w-3.5 h-3.5 text-ink-2" aria-hidden />
                    Audit date
                  </dt>
                  <dd className="mt-1 text-sm text-ink">
                    {formatAuditDate(resumedAudit.audit_date)}
                  </dd>
                </div>
                <div className={`${PAPER} p-3.5`}>
                  <dt className="flex items-center gap-2 text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                    <MapPin className="w-3.5 h-3.5 text-ink-2" aria-hidden />
                    Location
                  </dt>
                  <dd className="mt-1 text-sm text-ink truncate">
                    {resumedAudit.work_site_id
                      ? siteNameById.get(resumedAudit.work_site_id) ?? "Work site"
                      : resumedAudit.location_text || "—"}
                  </dd>
                </div>
                <div className={`${PAPER} p-3.5`}>
                  <dt className="flex items-center gap-2 text-[11px] uppercase text-ink-2 font-mono font-medium tracking-[0.14em]">
                    <Users className="w-3.5 h-3.5 text-ink-2" aria-hidden />
                    Crew
                  </dt>
                  <dd className="mt-1 text-sm text-ink truncate">
                    {resumedAudit.crew_id
                      ? crewNameById.get(resumedAudit.crew_id) ?? "Crew"
                      : resumedAudit.crew_name || "—"}
                  </dd>
                </div>
              </dl>

              {draftNotSaved && (
                <div
                  className="flex items-start gap-2.5 rounded-none border border-danger/40 bg-danger/10 px-3.5 py-3"
                  role="alert"
                  data-testid="field-audit-draft-not-saved"
                >
                  <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" aria-hidden />
                  <p className="text-xs text-bone">
                    Draft pointer not saved on this device. The audit is safe on
                    the server, but if you reload you may need to reopen it from
                    history.
                  </p>
                </div>
              )}

              {/* Site checks + subjects tray + per-subject checklists. */}
              <SubjectsTray
                auditId={resumedAudit.id}
                crewId={resumedAudit.crew_id}
              />

              {/* Review & submit — readiness, notes, sign-off, submit. */}
              <ReviewSubmitPanel
                key={resumedAudit.id}
                auditId={resumedAudit.id}
                initialNotes={resumedAudit.notes}
                onSubmitted={handleSubmitted}
              />

              <div className="flex items-center justify-start gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setDiscardConfirmOpen(true)}
                  disabled={discarding}
                  data-testid="field-audit-discard-btn"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2.5 text-sm font-medium text-bone-2 hover:text-danger hover:border-danger/40 hover:bg-danger/10 transition-colors motion-reduce:transition-none disabled:border-dashed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                >
                  {discarding ? (
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden />
                  ) : (
                    <Trash2 className="w-4 h-4" aria-hidden />
                  )}
                  Discard draft
                </button>
              </div>

              <FieldAuditConfirmDialog
                isOpen={discardConfirmOpen}
                tone="danger"
                title="Discard this draft?"
                description="Every check, note and photo recorded in this audit will be deleted. Corrective actions already issued are kept."
                confirmLabel="Discard draft"
                cancelLabel="Keep draft"
                confirmLoading={discarding}
                testId="field-audit-discard-confirm"
                onConfirm={() => void handleDiscard()}
                onCancel={() => setDiscardConfirmOpen(false)}
              />
            </motion.section>
          ) : receipt ? (
            <SubmissionReceipt
              key={receipt.audit_id}
              summary={receipt}
              onStartAnother={handleStartAnother}
            />
          ) : (
            <motion.section
              {...motionProps}
              className={`${PAPER} p-5 sm:p-6 space-y-4`}
              data-testid="field-audit-start-form"
              aria-label="Start a field audit"
            >
              <FrameTicks />
              <div>
                <h2 className="type-novel text-2xl text-ink">Start an audit</h2>
                <p className="text-xs text-ink-2 mt-1">
                  Pick the date and the site or crew you&apos;re auditing. The
                  draft is created on the server immediately so it survives a
                  reload.
                </p>
              </div>

              {!online && (
                <div
                  className="flex items-start gap-2.5 rounded-none border border-danger/40 bg-danger/10 px-3.5 py-3"
                  role="alert"
                  data-testid="field-audit-offline-notice"
                >
                  <WifiOff className="w-4 h-4 text-danger shrink-0 mt-0.5" aria-hidden />
                  <p className="text-xs text-ink">
                    You&apos;re offline. A connection is required to start a field
                    audit.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="fa-date">
                    Audit date
                  </label>
                  <div className="relative">
                    <input
                      id="fa-date"
                      type="date"
                      value={auditDate}
                      onChange={(e) => setAuditDate(e.target.value)}
                      data-testid="field-audit-date"
                      className={`${INPUT_CLASS} pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0`}
                    />
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="fa-site">
                    Work site
                  </label>
                  <div className="relative">
                    <select
                    id="fa-site"
                    value={workSiteId}
                    onChange={(e) => {
                      setWorkSiteId(e.target.value);
                      if (showValidation) setShowValidation(false);
                    }}
                    data-testid="field-audit-work-site"
                    className={`${INPUT_CLASS} appearance-none pr-9`}
                  >
                    <option value="">— None —</option>
                    {activeWorkSites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor="fa-crew">
                    Crew
                  </label>
                  <div className="relative">
                    <select
                    id="fa-crew"
                    value={crewId}
                    onChange={(e) => setCrewId(e.target.value)}
                    data-testid="field-audit-crew"
                    className={`${INPUT_CLASS} appearance-none pr-9`}
                  >
                    <option value="">— None —</option>
                    {activeCrews.map((crew) => (
                      <option key={crew.id} value={crew.id}>
                        {crew.name}
                      </option>
                    ))}
                  </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="fa-location">
                    Location (if no work site)
                  </label>
                  <input
                    id="fa-location"
                    type="text"
                    value={locationText}
                    onChange={(e) => {
                      setLocationText(e.target.value);
                      if (showValidation) setShowValidation(false);
                    }}
                    placeholder="e.g. Hwy 50 &amp; Oak, north ROW"
                    data-testid="field-audit-location"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {showValidation && !hasLocationOrSite && (
                <p className="text-sm text-danger" role="alert">
                  Choose a work site or enter a location to start the audit.
                </p>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={starting || !online}
                  data-testid="field-audit-start-btn"
                  className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-void transition-colors duration-150 motion-reduce:transition-none disabled:!transform-none disabled:!bg-surface-2 disabled:!border-line-dark disabled:border-dashed disabled:!text-bone-2 disabled:cursor-not-allowed w-full sm:w-auto"
                >
                  {starting ? (
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden />
                  ) : (
                    <ArrowRight className="w-4 h-4" aria-hidden />
                  )}
                  Start audit
                </button>
              </div>
            </motion.section>
          )}

          {/* Standalone quick notes — no audit session required (Chunk 5). */}
          {!resumedAudit && !showResuming && !receipt && <StandaloneFieldNotes />}
        </div>
      </div>
    </DashboardLayout>
  );
}
