/**
 * ReviewSubmitPanel — the close-out step that was never built.
 *
 * Sits under the subjects tray on a draft and answers "can this audit leave my
 * hands?" from the pure readiness module: a verdict band, a pass/fail scorecard,
 * the blocker + warning list (each a fix-it instruction), the ad-hoc items the
 * auditor added, closing notes (autosaved on blur), an explicit sign-off, and
 * the Submit action. Submit is disabled by blockers or a missing sign-off;
 * warnings route through a confirm so nothing ships by accident.
 *
 * The RPC re-checks the blocker subset server-side; if it refuses (stale tab,
 * concurrent edit) the returned HINT is mapped back to a readiness code and
 * highlighted here instead of a generic toast.
 */

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  PenLine,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import FieldAuditConfirmDialog from "./FieldAuditConfirmDialog";
import { buildSubjectNameMap } from "./subjectDisplay";
import { formToast } from "../../../lib/formToast";
import { isOnline } from "../../../lib/offlineQueue";
import { useAuth } from "../../../contexts/AuthContext";
import { useCrewMembers } from "../../../hooks/jobs/useCrewMembers";
import {
  isFieldAuditSubmitError,
  useAuditChecklistItems,
  useFieldAuditItems,
  useFieldAuditSubjects,
  useSubmitFieldAudit,
  useUpdateFieldAuditNotes,
  type FieldAuditSubmitSummary,
} from "../../../hooks/fieldAudit";
import {
  computeFieldAuditReadiness,
  listCustomItems,
  type ReadinessCode,
  type ReadinessGrade,
  type ReadinessIssue,
} from "../fieldAuditReadiness";
import type { FieldAuditResult } from "../fieldAuditConstants";

interface ReviewSubmitPanelProps {
  auditId: string;
  /** Notes already on the draft (resume). */
  initialNotes: string | null;
  onSubmitted: (summary: FieldAuditSubmitSummary) => void;
}

const GRADE_META: Record<
  ReadinessGrade,
  { label: string; blurb: string; band: string; icon: typeof CheckCircle2 }
> = {
  empty: {
    label: "Nothing recorded yet",
    blurb: "Run at least one check before this audit can be submitted.",
    band: "border-line-dark bg-void text-bone-2",
    icon: ClipboardList,
  },
  incomplete: {
    label: "Not ready",
    blurb: "Fix the blockers below, then submit.",
    band: "border-danger/50 bg-surface-2 text-bone",
    icon: AlertOctagon,
  },
  findings: {
    label: "Ready — with findings",
    blurb: "Every Fail has a note. Escalate what needs a corrective action, then submit.",
    band: "border-danger/50 bg-surface-2 text-bone",
    icon: ShieldAlert,
  },
  clean: {
    label: "Ready to submit",
    blurb: "All checks recorded, no findings. Nice work.",
    band: "border-line-dark bg-surface-2 text-bone",
    icon: Sparkles,
  },
};

// "incomplete" with no blockers: submittable, but checks were left blank.
const GAPS_META: (typeof GRADE_META)[ReadinessGrade] = {
  label: "Ready — with gaps",
  blurb: "You can submit now. Unanswered checks will be recorded as not assessed.",
  band: "border-ember/50 bg-surface-2 text-bone",
  icon: AlertTriangle,
};

const RESULT_CHIP: Record<FieldAuditResult, string> = {
  pass: "bg-paper text-ink border-line-light",
  fail: "bg-paper text-[#A32126] border-danger/50",
  na: "bg-paper text-ink-2 border-line-light",
};
const RESULT_LABEL: Record<FieldAuditResult, string> = {
  pass: "Pass",
  fail: "Fail",
  na: "N/A",
};

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export default function ReviewSubmitPanel({
  auditId,
  initialNotes,
  onSubmitted,
}: ReviewSubmitPanelProps) {
  const { fullName, user } = useAuth();
  const { data: configItems = [] } = useAuditChecklistItems();
  const { subjects } = useFieldAuditSubjects(auditId);
  const { items, isLoading: itemsLoading } = useFieldAuditItems(auditId);
  const { crewMembers } = useCrewMembers();
  const { submit, isSubmitting } = useSubmitFieldAudit();
  const { saveNotes, isSavingNotes } = useUpdateFieldAuditNotes();

  const [notes, setNotes] = useState(initialNotes ?? "");
  const [lastSavedNotes, setLastSavedNotes] = useState((initialNotes ?? "").trim());
  const [notesSaved, setNotesSaved] = useState(false);
  const [signedOff, setSignedOff] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // A server refusal is pinned to the items snapshot it was raised against, so
  // it clears itself the moment the auditor changes anything.
  const [serverRefusal, setServerRefusal] = useState<{
    code: ReadinessCode;
    items: unknown;
  } | null>(null);
  const [customOpen, setCustomOpen] = useState(false);

  const profileById = useMemo(
    () => new Map(crewMembers.map((p) => [p.id, p])),
    [crewMembers],
  );
  const subjectNames = useMemo(
    () => buildSubjectNameMap(subjects, profileById),
    [subjects, profileById],
  );

  const readiness = useMemo(
    () => computeFieldAuditReadiness({ subjects, items, configItems, subjectNames }),
    [subjects, items, configItems, subjectNames],
  );
  const customItems = useMemo(() => listCustomItems(items), [items]);
  const serverCode = serverRefusal && serverRefusal.items === items ? serverRefusal.code : null;

  const meta =
    readiness.grade === "incomplete" && readiness.canSubmit
      ? GAPS_META
      : GRADE_META[readiness.grade];
  const GradeIcon = meta.icon;
  const { counts } = readiness;
  const canSubmit = readiness.canSubmit && signedOff && !isSubmitting && !itemsLoading;

  const submitDisabledReason = !readiness.canSubmit
    ? "Fix the blockers above to submit."
    : !signedOff
      ? "Confirm the sign-off to submit."
      : null;

  const handleNotesBlur = async () => {
    const trimmed = notes.trim();
    if (trimmed === lastSavedNotes) return;
    try {
      await saveNotes({ auditId, notes: trimmed || null });
      setLastSavedNotes(trimmed);
      setNotesSaved(true);
    } catch (e) {
      formToast.error(
        "Notes not saved",
        e instanceof Error ? e.message : "Your notes will still be sent with the submit.",
      );
    }
  };

  const doSubmit = async () => {
    setConfirmOpen(false);
    formToast.submitting("Submitting audit…");
    try {
      const summary = await submit({ auditId, notes });
      formToast.success(
        summary.already_submitted ? "Audit already submitted" : "Audit submitted",
        summary.notified_foreman
          ? "The crew foreman has been notified."
          : "Your audit is on record.",
      );
      onSubmitted(summary);
    } catch (e) {
      if (isFieldAuditSubmitError(e) && e.readinessCode) {
        setServerRefusal({ code: e.readinessCode, items });
        formToast.error("Not ready to submit", e.message);
        return;
      }
      formToast.error(
        "Could not submit audit",
        e instanceof Error ? e.message : "Please try again.",
        { onRetry: () => void doSubmit() },
      );
    }
  };

  const handleSubmitClick = () => {
    if (!canSubmit) return;
    // Online-first by design: checks are already on the server, so nothing is
    // lost — the auditor just needs signal for the final flip.
    if (!isOnline()) {
      formToast.error(
        "No connection",
        "Your checks are saved. Reconnect to submit the audit.",
      );
      return;
    }
    if (readiness.warnings.length > 0) {
      setConfirmOpen(true);
      return;
    }
    void doSubmit();
  };

  const signoffName = fullName || user?.email || "Auditor";

  return (
    <section
      className="relative mx-auto w-full min-w-0 max-w-[1320px] space-y-5 rounded-none border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8 sm:py-6"
      aria-labelledby="fa-review-heading"
      data-testid="field-audit-review"
    >
      <FrameTicks />
      <div className="flex items-center gap-3 border-b border-line-dark pb-4">
        <ClipboardList className="h-5 w-5 shrink-0 text-bone-2" aria-hidden />
        <h3 id="fa-review-heading" className="type-novel text-[clamp(1.4rem,4vw,2rem)] text-bone">
          Review &amp; <em className="type-editorial-alt">submit</em>
        </h3>
      </div>

      {/* Verdict band */}
      <div
        className={`flex flex-wrap items-start gap-3 rounded-none border px-4 py-4 ${meta.band}`}
        data-testid="field-audit-verdict"
        data-grade={readiness.grade}
        role="status"
      >
        <GradeIcon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden />
        <div className="min-w-0 flex-[1_1_150px]">
          <p className="text-sm font-semibold">{meta.label}</p>
          <p className="mt-1 text-sm leading-relaxed text-bone-2">{meta.blurb}</p>
        </div>
        {readiness.passRate !== null && (
          <div className="text-right shrink-0">
            <p className="type-novel text-2xl tabular-nums">
              {pct(readiness.passRate)}
            </p>
            <p className="type-instrument mt-1 text-bone-2">
              pass rate
            </p>
          </div>
        )}
      </div>

      {/* Scorecard */}
      <dl className="grid grid-cols-2 gap-px border border-line-light bg-line-light sm:grid-cols-4" data-testid="field-audit-scorecard">
        <ScoreCell label="Checks" value={counts.total} />
        <ScoreCell label="Pass" value={counts.pass} tone="emerald" />
        <ScoreCell
          label="Fail"
          value={counts.fail}
          tone={counts.fail > 0 ? "rose" : undefined}
          hint={counts.openFail > 0 ? `${counts.openFail} open` : undefined}
        />
        <ScoreCell label="N/A" value={counts.na} />
      </dl>
      <p className="font-mono text-[11px] leading-relaxed tracking-wide text-bone-2">
        {counts.people} {counts.people === 1 ? "person" : "people"} · {counts.equipment}{" "}
        {counts.equipment === 1 ? "unit" : "units"} · site {counts.siteAnswered}/
        {counts.siteTotal}
        {counts.custom > 0 && ` · ${counts.custom} custom`}
        {counts.fail > 0 && ` · ${counts.failWithPhoto}/${counts.fail} fails with photo`}
      </p>

      {/* Readiness list */}
      {(readiness.blockers.length > 0 || readiness.warnings.length > 0) && (
        <ul className="space-y-1.5" data-testid="field-audit-readiness-list">
          {readiness.blockers.map((issue, i) => (
            <IssueRow
              key={`b-${issue.code}-${issue.subjectId ?? "site"}-${i}`}
              issue={issue}
              highlighted={serverCode === issue.code}
            />
          ))}
          {readiness.warnings.map((issue, i) => (
            <IssueRow
              key={`w-${issue.code}-${issue.subjectId ?? "site"}-${i}`}
              issue={issue}
            />
          ))}
        </ul>
      )}

      {/* Custom items */}
      {customItems.length > 0 && (
        <div className="rounded-none border border-line-light bg-paper text-ink">
          <button
            type="button"
            onClick={() => setCustomOpen((v) => !v)}
            aria-expanded={customOpen}
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-none px-4 py-3 text-left transition-colors hover:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <span className="type-instrument text-ink">
              Custom items you added
            </span>
            <span className="font-mono text-[11px] tabular-nums text-ink-2">
              {customItems.length}
            </span>
          </button>
          {customOpen && (
            <ul className="border-t border-line-light px-4 pb-2">
              {customItems.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start justify-between gap-3 border-b border-line-light py-3 text-sm last:border-b-0"
                >
                  <span className="min-w-0 break-words text-ink [overflow-wrap:anywhere]">
                    {c.label}
                    <span className="text-ink-2">
                      {" "}
                      · {c.subjectId ? subjectNames.get(c.subjectId) ?? "Subject" : "Site"}
                    </span>
                  </span>
                  <span
                    className={`type-instrument shrink-0 rounded-none border px-2 py-1 ${RESULT_CHIP[c.result]}`}
                  >
                    {RESULT_LABEL[c.result]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Closing notes */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor="fa-closing-notes"
            className="type-instrument text-bone-2"
          >
            Closing notes
          </label>
          <span className="font-mono text-[11px] text-bone-2" aria-live="polite">
            {isSavingNotes ? "Saving…" : notesSaved ? "Saved" : "Optional"}
          </span>
        </div>
        <textarea
          id="fa-closing-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => void handleNotesBlur()}
          rows={3}
          maxLength={2000}
          placeholder="Overall impression, conditions, anything the foreman should know…"
          data-testid="field-audit-closing-notes"
          className="min-h-28 w-full resize-y rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
        />
      </div>

      {/* Sign-off */}
      <label
        className={`flex min-h-11 cursor-pointer select-none items-start gap-3 rounded-none border px-4 py-4 transition-colors motion-reduce:transition-none ${
          signedOff
            ? "border-ember bg-ember/10"
            : "border-line-dark bg-void hover:bg-surface-2"
        }`}
      >
        <span className="relative mt-0.5 shrink-0">
          <input
            type="checkbox"
            checked={signedOff}
            onChange={(e) => setSignedOff(e.target.checked)}
            data-testid="field-audit-signoff"
            className="peer absolute inset-0 z-10 h-5 w-5 cursor-pointer opacity-0"
          />
          <span
            className="flex h-5 w-5 items-center justify-center rounded-none border border-bone-3 bg-void peer-checked:border-ember peer-checked:bg-ember/10 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ember"
            aria-hidden
          >
            {signedOff && <Check className="h-3.5 w-3.5 text-ember" strokeWidth={3} />}
          </span>
        </span>
        <span className="min-w-0">
          <span className="flex items-start gap-1.5 text-sm leading-relaxed text-bone">
            <PenLine className="mt-1 h-3.5 w-3.5 shrink-0 text-bone-2" aria-hidden />
            I confirm these findings reflect what I observed on site.
          </span>
          <span className="mt-1 block break-words text-xs leading-relaxed text-bone-2 [overflow-wrap:anywhere]">
            Signed as {signoffName}. Submitted audits are locked; only an admin can
            reopen one.
          </span>
        </span>
      </label>

      {/* Submit */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 pt-1">
        {submitDisabledReason && (
          <p className="text-xs text-bone-2 sm:mr-auto" data-testid="field-audit-submit-reason">
            {submitDisabledReason}
          </p>
        )}
        <button
          type="button"
          onClick={handleSubmitClick}
          disabled={!canSubmit}
          data-testid="field-audit-submit-btn"
          className="cta-ember cta-shape-leaf inline-flex min-h-11 w-full items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transform-none motion-reduce:transition-none sm:w-auto"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <Send className="w-4 h-4" aria-hidden />
          )}
          Submit audit
        </button>
      </div>

      <FieldAuditConfirmDialog
        isOpen={confirmOpen}
        tone="warning"
        title={`Submit with ${readiness.warnings.length} ${
          readiness.warnings.length === 1 ? "warning" : "warnings"
        }?`}
        description={
          <ul className="list-disc pl-4 space-y-1">
            {readiness.warnings.slice(0, 5).map((w, i) => (
              <li key={`${w.code}-${i}`}>{w.message}</li>
            ))}
            {readiness.warnings.length > 5 && (
              <li>…and {readiness.warnings.length - 5} more.</li>
            )}
          </ul>
        }
        confirmLabel="Submit anyway"
        cancelLabel="Keep editing"
        confirmLoading={isSubmitting}
        testId="field-audit-submit-confirm"
        onConfirm={() => void doSubmit()}
        onCancel={() => setConfirmOpen(false)}
      />
    </section>
  );
}

function ScoreCell({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: number;
  tone?: "emerald" | "rose";
  hint?: string;
}) {
  const valueClass =
    tone === "emerald"
      ? "text-ink"
      : tone === "rose"
        ? "text-[#A32126]"
        : "text-ink";
  return (
    <div className="min-w-0 bg-paper px-4 py-4">
      <dd className={`type-novel text-2xl tabular-nums ${valueClass}`}>
        {value}
      </dd>
      <dt className="type-instrument mt-2 flex items-center gap-2 text-ink-2">
        {tone === "emerald" && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
        {label}
      </dt>
      {hint && <p className="mt-1 font-mono text-[11px] text-[#A32126]">{hint}</p>}
    </div>
  );
}

function IssueRow({
  issue,
  highlighted = false,
}: {
  issue: ReadinessIssue;
  highlighted?: boolean;
}) {
  const isBlocker = issue.severity === "blocker";
  const Icon = isBlocker ? AlertOctagon : AlertTriangle;
  return (
    <li
      className={[
        "flex items-start gap-2.5 rounded-none border px-4 py-3 text-sm",
        isBlocker
          ? "border-danger/50 bg-void text-bone"
          : "border-ember/40 bg-void text-bone-2",
        highlighted ? "outline outline-2 outline-danger" : "",
      ].join(" ")}
      data-testid={`field-audit-issue-${issue.code}`}
      data-severity={issue.severity}
    >
      <Icon
        className={`mt-0.5 h-4 w-4 shrink-0 ${isBlocker ? "text-danger" : "text-ember"}`}
        aria-hidden
      />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="type-instrument mr-1.5">
          {isBlocker ? "Blocker" : "Warning"}
        </span>
        {issue.message}
      </span>
    </li>
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}
