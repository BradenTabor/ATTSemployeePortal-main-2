/**
 * FieldAuditDetailModal — read-only detail for one audit (Chunk 6).
 *
 * Mirrors JsaDetailModal: portals to document.body, uses the shared
 * useModalOverlay (scroll-lock + focus-trap + Escape), and renders a sticky
 * header over scrollable content. Shows the audit's meta, each subject with its
 * checklist responses and a read-time pass/fail rollup, plus any audit-wide
 * (site-scoped) checks. Each subject can open the per-subject timeline
 * (SubjectTimelineModal) stacked above this one.
 *
 * Footer actions: a draft offers "Resume draft" (deep link back to the audit
 * page); a submitted audit offers an admin-only "Reopen" (RPC, confirm-gated)
 * that flips it back to draft and lands the admin on the resumed audit.
 */

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  History,
  ImageIcon,
  Loader2,
  MapPin,
  MinusCircle,
  PlayCircle,
  Unlock,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useModalOverlay } from "../../../hooks/useModalOverlay";
import { formToast } from "../../../lib/formToast";
import { useAuth } from "../../../contexts/AuthContext";
import {
  useAuditChecklistItems,
  useFieldAuditDetail,
  useReopenFieldAudit,
} from "../../../hooks/fieldAudit";
import { useCrewMembers } from "../../../hooks/jobs/useCrewMembers";
import { useCrews } from "../../../hooks/useCrews";
import { useWorkSitesQuery } from "../../../hooks/queries/useWorkSites";
import SubjectTimelineModal from "./SubjectTimelineModal";
import FieldAuditConfirmDialog from "./FieldAuditConfirmDialog";
import { describeSubject } from "./subjectDisplay";
import {
  summarizeItems,
  type FieldAuditItem,
  type FieldAuditResult,
  type RollupCounts,
  type TimelineSubjectIdentity,
} from "../fieldAuditConstants";

const RESUME_PATH = "/safety-officer/field-audit";

const PAPER_PANEL = "min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-20 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface FieldAuditDetailModalProps {
  auditId: string;
  onClose: () => void;
}

interface TimelineTarget {
  identity: TimelineSubjectIdentity;
  displayName: string;
  subtitle: string;
}

const RESULT_CHIP: Record<FieldAuditResult, string> = {
  pass: "border-line-light bg-paper text-ink",
  fail: "border-danger bg-paper text-ink",
  na: "border-line-light bg-paper text-ink-2",
};

const RESULT_LABEL: Record<FieldAuditResult, string> = {
  pass: "Pass",
  fail: "Fail",
  na: "N/A",
};

const RESULT_RANK: Record<FieldAuditResult, number> = { fail: 0, na: 1, pass: 2 };

function formatAuditDate(d: string): string {
  const dt = new Date(`${d}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatSubmittedAt(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function RollupBadge({ rollup }: { rollup: RollupCounts }) {
  if (rollup.total === 0) {
    return (
      <span className="type-instrument inline-flex items-center rounded-none border border-line-light bg-paper px-2 py-1 text-ink-2">
        No checks
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 font-mono text-[11px] font-medium">
      {rollup.fail > 0 ? (
        <span className="inline-flex flex-wrap items-center gap-1 rounded-none border border-danger bg-paper px-2 py-1 text-ink">
          <AlertTriangle className="w-3 h-3" aria-hidden />
          {rollup.fail} fail
          {rollup.openFail > 0 && (
            <span className="text-ink-2">· {rollup.openFail} open</span>
          )}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-none border border-line-light bg-paper px-2 py-1 text-ink">
          <CheckCircle2 className="w-3 h-3" aria-hidden />
          All pass
        </span>
      )}
      <span className="text-ink-2">
        {rollup.pass}/{rollup.total}
      </span>
    </span>
  );
}

function ItemRow({ item, label }: { item: FieldAuditItem; label: string }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        className={`type-instrument mt-0.5 inline-flex shrink-0 items-center rounded-none border px-2 py-1 ${RESULT_CHIP[item.result]}`}
      >
        {RESULT_LABEL[item.result]}
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm text-ink leading-relaxed">{label}</p>
        {item.note && (
          <p className="mt-1 break-words text-sm text-ink-2 whitespace-pre-wrap leading-relaxed">
            {item.note}
          </p>
        )}
        {(item.photo_path || item.corrective_action_id) && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {item.photo_path && (
              <span className="inline-flex items-center gap-1 rounded-none border border-line-light bg-paper px-2 py-1 font-mono text-[11px] text-ink-2">
                <ImageIcon className="w-3 h-3" aria-hidden />
                Photo
              </span>
            )}
            {item.corrective_action_id && (
              <span className="type-instrument inline-flex items-center rounded-none border border-line-light bg-paper px-2 py-1 text-ink">
                Escalated
              </span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export default function FieldAuditDetailModal({
  auditId,
  onClose,
}: FieldAuditDetailModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { modalRef, zIndex } = useModalOverlay({ isOpen: true, onClose, zIndex: 100 });
  const [timelineTarget, setTimelineTarget] = useState<TimelineTarget | null>(null);
  const [reopenConfirmOpen, setReopenConfirmOpen] = useState(false);
  const { reopen, isReopening } = useReopenFieldAudit();

  const { data: detail, isLoading, isError } = useFieldAuditDetail(auditId);
  const { data: configItems = [] } = useAuditChecklistItems();
  const { crewMembers } = useCrewMembers();
  const { crews } = useCrews();
  const { data: workSites = [] } = useWorkSitesQuery();

  const labelById = useMemo(
    () => new Map(configItems.map((c) => [c.id, c.label])),
    [configItems],
  );
  const profileById = useMemo(
    () => new Map(crewMembers.map((p) => [p.id, p])),
    [crewMembers],
  );
  const siteNameById = useMemo(
    () => new Map(workSites.map((s) => [s.id, s.name])),
    [workSites],
  );
  const crewNameById = useMemo(
    () => new Map(crews.map((c) => [c.id, c.name])),
    [crews],
  );

  const itemLabel = (item: FieldAuditItem): string =>
    item.checklist_item_id
      ? labelById.get(item.checklist_item_id) ?? "Checklist item"
      : item.custom_label || "Ad-hoc item";

  const sortItems = (items: FieldAuditItem[]): FieldAuditItem[] =>
    [...items].sort(
      (a, b) =>
        RESULT_RANK[a.result] - RESULT_RANK[b.result] ||
        itemLabel(a).localeCompare(itemLabel(b)),
    );

  const handleReopen = async () => {
    setReopenConfirmOpen(false);
    formToast.submitting("Reopening audit…");
    try {
      const id = await reopen(auditId);
      formToast.success("Audit reopened", "It's a draft again — make your corrections and resubmit.");
      onClose();
      navigate(`${RESUME_PATH}?resume=${id}`);
    } catch (e) {
      formToast.error(
        "Could not reopen audit",
        e instanceof Error ? e.message : "Please try again.",
      );
    }
  };

  const itemsBySubject = useMemo(() => {
    const map = new Map<string, FieldAuditItem[]>();
    const siteScoped: FieldAuditItem[] = [];
    for (const it of detail?.items ?? []) {
      if (it.field_audit_subject_id) {
        const arr = map.get(it.field_audit_subject_id);
        if (arr) arr.push(it);
        else map.set(it.field_audit_subject_id, [it]);
      } else {
        siteScoped.push(it);
      }
    }
    return { map, siteScoped };
  }, [detail?.items]);

  const overallRollup = useMemo(
    () => summarizeItems(detail?.items ?? []),
    [detail?.items],
  );

  const audit = detail?.audit;
  const locationLabel = audit
    ? audit.work_site_id
      ? siteNameById.get(audit.work_site_id) ?? "Work site"
      : audit.location_text || "—"
    : "";
  const crewLabel = audit
    ? audit.crew_id
      ? crewNameById.get(audit.crew_id) ?? "Crew"
      : audit.crew_name || "—"
    : "";

  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.1 : 0.2 }}
      className="fixed inset-0 flex items-center justify-center px-5 py-5 sm:px-8"
      style={{ zIndex }}
      aria-hidden
    >
      <motion.div
        className="absolute inset-0 bg-void/75"
        onClick={onClose}
        aria-hidden
      />
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fa-detail-title"
        data-testid="field-audit-detail-modal"
        initial={{
          opacity: 0,
          y: prefersReducedMotion ? 0 : 24,
          scale: prefersReducedMotion ? 1 : 0.97,
        }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={
          prefersReducedMotion
            ? { duration: 0.1 }
            : { duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }
        }
        className="relative z-10 flex max-h-[calc(100dvh-40px)] w-full min-w-0 max-w-[1320px] flex-col overflow-hidden rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:max-h-[85dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="sticky top-0 z-10 shrink-0 border-b border-line-dark bg-surface-1 px-5 py-5 sm:px-8">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="hidden border border-line-dark bg-void p-2 sm:block">
                <ClipboardCheck className="w-4 h-4 text-bone-2" aria-hidden />
              </div>
              <div className="min-w-0">
                <h2 id="fa-detail-title" className="type-novel break-words text-2xl leading-tight text-bone sm:text-3xl">
                  {audit ? locationLabel : <>Field <span className="type-editorial-alt">audit</span></>}
                </h2>
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-bone-2" data-testid="field-audit-detail-subline">
                  {audit ? formatAuditDate(audit.audit_date) : ""}
                  {audit?.status === "submitted" && audit.submitted_at && (
                    <span className="text-bone-2">
                      {" "}
                      · submitted {formatSubmittedAt(audit.submitted_at)} CT
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {audit && (
                <span
                  className={`type-instrument inline-flex items-center gap-2 rounded-none border px-2.5 py-2 ${
                    audit.status === "draft"
                      ? "border-line-dark bg-void text-bone-2"
                      : "border-line-dark bg-surface-2 text-bone"
                  }`}
                >
                  {audit.status === "draft" ? "Draft" : "Submitted"}
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 space-y-5 sm:px-8">
          {isLoading ? (
            <div className="space-y-4 py-6 text-sm text-bone-2" role="status">
              <div aria-hidden="true" className="grid gap-3 sm:grid-cols-3">
                {[0, 1, 2].map((index) => <div key={index} className="h-20 border border-line-dark bg-bone/15" />)}
              </div>
              <Loader2 className="inline h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />{" "}
              Loading audit…
            </div>
          ) : isError || !audit ? (
            <div className="rounded-none border border-danger bg-surface-1 px-4 py-3 text-sm text-bone" role="alert">
              Could not load this audit.
            </div>
          ) : (
            <>
              {/* Meta + overall rollup */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className={PAPER_PANEL}>
                  <p className="type-instrument flex items-center gap-2 text-ink-2">
                    <CalendarDays className="w-3.5 h-3.5" aria-hidden /> Date
                  </p>
                  <p className="mt-2 text-sm font-medium text-ink">
                    {formatAuditDate(audit.audit_date)}
                  </p>
                </div>
                <div className={PAPER_PANEL}>
                  <p className="type-instrument flex items-center gap-2 text-ink-2">
                    <MapPin className="w-3.5 h-3.5" aria-hidden /> Location
                  </p>
                  <p className="mt-2 break-words text-sm font-medium text-ink">{locationLabel}</p>
                </div>
                <div className={PAPER_PANEL}>
                  <p className="type-instrument flex items-center gap-2 text-ink-2">
                    <Users className="w-3.5 h-3.5" aria-hidden /> Crew
                  </p>
                  <p className="mt-2 break-words text-sm font-medium text-ink">{crewLabel}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-none border border-line-light bg-paper px-4 py-4 text-ink">
                <span className="type-instrument text-ink-2">
                  Overall result
                </span>
                <RollupBadge rollup={overallRollup} />
              </div>

              {audit.notes?.trim() && (
                <div className={PAPER_PANEL}>
                  <p className="type-instrument mb-2 text-ink-2">Audit notes</p>
                  <p className="break-words text-sm text-ink whitespace-pre-wrap leading-relaxed">
                    {audit.notes.trim()}
                  </p>
                </div>
              )}

              {/* Subjects */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-bone-2" aria-hidden />
                  <h3 className="type-novel text-xl text-bone">Subjects</h3>
                  <span className="type-instrument text-bone-2">
                    {detail.subjects.length}
                  </span>
                </div>

                {detail.subjects.length === 0 ? (
                  <p className="rounded-none border border-dashed border-line-dark bg-void px-4 py-6 text-center text-sm text-bone-2">
                    No subjects were recorded on this audit.
                  </p>
                ) : (
                  detail.subjects.map((subject) => {
                    const { name, subtitle } = describeSubject(
                      subject,
                      subject.person_id ? profileById.get(subject.person_id) : undefined,
                    );
                    const subjectItems = sortItems(itemsBySubject.map.get(subject.id) ?? []);
                    const rollup = summarizeItems(subjectItems);
                    const Icon = subject.subject_type === "person" ? User : Wrench;
                    return (
                      <div
                        key={subject.id}
                        className={PAPER_PANEL}
                        data-testid="field-audit-detail-subject"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-light bg-paper">
                              <Icon className="w-4 h-4 text-ink-2" aria-hidden />
                            </span>
                            <div className="min-w-0">
                              <p className="break-words text-sm font-semibold text-ink">{name}</p>
                              <p className="mt-1 break-words font-mono text-[11px] text-ink-2">{subtitle}</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setTimelineTarget({
                                identity: {
                                  subjectType: subject.subject_type,
                                  personId: subject.person_id,
                                  equipmentType: subject.equipment_type,
                                  equipmentNumber: subject.equipment_number,
                                },
                                displayName: name,
                                subtitle:
                                  subject.subject_type === "person"
                                    ? "Person timeline"
                                    : `Equipment timeline · ${subtitle}`,
                              })
                            }
                            data-testid="field-audit-view-timeline"
                            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-none border border-line-light bg-paper px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                          >
                            <History className="w-3.5 h-3.5" aria-hidden />
                            History
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-light pt-3">
                          <RollupBadge rollup={rollup} />
                        </div>

                        {subjectItems.length > 0 && (
                          <ul className="mt-1 divide-y divide-line-light">
                            {subjectItems.map((item) => (
                              <ItemRow key={item.id} item={item} label={itemLabel(item)} />
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Audit-wide (site-scoped) checks */}
              {itemsBySubject.siteScoped.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <MinusCircle className="w-4 h-4 text-bone-2" aria-hidden />
                    <h3 className="type-novel text-xl text-bone">Site <span className="type-editorial-alt">conditions</span></h3>
                  </div>
                  <div className={PAPER_PANEL}>
                    <ul className="divide-y divide-line-light">
                      {sortItems(itemsBySubject.siteScoped).map((item) => (
                        <ItemRow key={item.id} item={item} label={itemLabel(item)} />
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer actions */}
        {audit && (audit.status === "draft" || isAdmin) && (
          <div className="flex shrink-0 flex-col gap-3 border-t border-line-dark bg-surface-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="text-xs leading-relaxed text-bone-2">
              {audit.status === "draft"
                ? "This audit hasn't been submitted yet."
                : "Submitted audits are locked. Reopening returns it to draft for corrections."}
            </p>
            {audit.status === "draft" ? (
              <Link
                to={`${RESUME_PATH}?resume=${audit.id}`}
                onClick={onClose}
                data-testid="field-audit-resume-draft"
                className="cta-ember cta-shape-leaf inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                <PlayCircle className="w-4 h-4" aria-hidden />
                Resume draft
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setReopenConfirmOpen(true)}
                disabled={isReopening}
                data-testid="field-audit-reopen-btn"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone transition-colors hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                {isReopening ? (
                  <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden />
                ) : (
                  <Unlock className="w-4 h-4" aria-hidden />
                )}
                Reopen for corrections
              </button>
            )}
          </div>
        )}
        <FrameTicks />
      </motion.div>

      <FieldAuditConfirmDialog
        isOpen={reopenConfirmOpen}
        tone="warning"
        title="Reopen this audit?"
        description="It goes back to draft so checks, notes and photos can be changed, then it must be submitted again. Corrective actions already issued are unaffected."
        confirmLabel="Reopen audit"
        confirmLoading={isReopening}
        testId="field-audit-reopen-confirm"
        onConfirm={() => void handleReopen()}
        onCancel={() => setReopenConfirmOpen(false)}
      />

      {timelineTarget && (
        <SubjectTimelineModal
          identity={timelineTarget.identity}
          displayName={timelineTarget.displayName}
          subtitle={timelineTarget.subtitle}
          onClose={() => setTimelineTarget(null)}
        />
      )}
    </motion.div>
  );

  return typeof document !== "undefined" ? createPortal(content, document.body) : null;
}
