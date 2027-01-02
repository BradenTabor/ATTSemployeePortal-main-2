/**
 * EscalationControl — escalate a saved FAIL finding to a corrective action (Chunk 4).
 *
 * Rendered inside a Fail row once the finding is saved (has an item id). A
 * recorded fail is "record only" by default; this control escalates it to a
 * corrective action via `escalate_field_audit_item` — optionally with a points
 * deduction for a person subject (the amount is server-read + clamped; the
 * client only expresses intent). Once issued it collapses to a static
 * "Corrective action issued" badge. The RPC is idempotent, so a stray re-tap is
 * a no-op that returns the same corrective action.
 */

import { useState } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  Loader2,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { useEscalateFieldAuditItem } from "../../../hooks/fieldAudit";
import {
  FIELD_AUDIT_ACTION_TYPES,
  defaultCorrectiveDueDate,
  type FieldAuditActionType,
  type FindingSubjectType,
} from "../fieldAuditConstants";

interface EscalationControlProps {
  auditId: string;
  itemId: string;
  subjectType: FindingSubjectType;
  correctiveActionId: string | null;
  /** Non-null when the required note/photo is still missing (blocks escalation). */
  disabledReason: string | null;
  onEscalated: (correctiveActionId: string) => void;
}

export default function EscalationControl({
  auditId,
  itemId,
  subjectType,
  correctiveActionId,
  disabledReason,
  onEscalated,
}: EscalationControlProps) {
  const { escalate, isEscalating } = useEscalateFieldAuditItem(auditId);
  const [open, setOpen] = useState(false);
  const [actionType, setActionType] = useState<FieldAuditActionType>("immediate");
  const [dueDate, setDueDate] = useState<string>(() => defaultCorrectiveDueDate());
  const [deductPoints, setDeductPoints] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already escalated → static badge (the RPC is idempotent regardless).
  if (correctiveActionId) {
    return (
      <div
        className="mt-1 inline-flex items-center gap-2 rounded-none border border-line-light bg-paper px-3 py-2 font-mono text-[11px] text-ink"
        data-testid="field-audit-escalation-issued"
      >
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
        Corrective action issued
      </div>
    );
  }

  const handleIssue = async () => {
    setError(null);
    try {
      const caId = await escalate({
        itemId,
        // Person + "deduct" => null (RPC reads/clamps config); else no points.
        deduction: deductPoints && subjectType === "person" ? null : 0,
        actionType,
        dueDate: dueDate || null,
        assignedTo: null,
      });
      onEscalated(caId);
      setOpen(false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not issue the corrective action.",
      );
    }
  };

  if (!open) {
    return (
      <div className="mt-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={Boolean(disabledReason)}
          data-testid="field-audit-escalate-toggle"
          className="inline-flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-xs font-medium text-bone transition-colors hover:bg-surface-3 disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden />
          Issue corrective action
          <ChevronRight className="w-3.5 h-3.5" aria-hidden />
        </button>
        {disabledReason && (
          <p className="mt-2 text-xs leading-relaxed text-bone-2">{disabledReason}</p>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative mt-3 min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink space-y-4 sm:p-5"
      data-testid="field-audit-escalation-form"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="type-novel flex items-center gap-2 text-xl leading-tight">
        <ShieldAlert className="w-3.5 h-3.5" aria-hidden />
        Corrective <span className="type-editorial-alt">action</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label
            className="type-instrument mb-2 block text-ink-2"
            htmlFor={`esc-type-${itemId}`}
          >
            Action type
          </label>
          <div className="relative">
          <select
            id={`esc-type-${itemId}`}
            value={actionType}
            onChange={(e) =>
              setActionType(e.target.value as FieldAuditActionType)
            }
            data-testid="field-audit-escalate-action-type"
            className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-2 pr-9 text-base text-ink focus:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember sm:text-sm"
          >
            {FIELD_AUDIT_ACTION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
          </div>
        </div>
        <div>
          <label
            className="type-instrument mb-2 block text-ink-2"
            htmlFor={`esc-due-${itemId}`}
          >
            Due date
          </label>
          <div className="relative group">
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden="true" />
          <input
            id={`esc-due-${itemId}`}
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            data-testid="field-audit-escalate-due-date"
            className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-2 pr-9 text-base text-ink [color-scheme:light] focus:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-3 sm:text-sm"
          />
          </div>
        </div>
      </div>

      {subjectType !== "person" && (
        <p className="text-xs leading-relaxed text-ink-2">
          {subjectType === "site"
            ? "Site findings are assigned to the crew foreman."
            : "Equipment findings are assigned to the crew foreman."}
        </p>
      )}

      {subjectType === "person" && (
        <label className="flex min-h-11 items-center gap-3 text-sm text-ink cursor-pointer select-none">
          <input
            type="checkbox"
            checked={deductPoints}
            onChange={(e) => setDeductPoints(e.target.checked)}
            data-testid="field-audit-escalate-deduct-points"
            className="h-5 w-5 shrink-0 rounded-none border border-line-light bg-paper accent-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          />
          Also deduct safety reward points (amount set by admin)
        </label>
      )}

      {error && (
        <p className="border border-danger bg-paper p-3 text-sm text-ink" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 border-t border-line-light pt-4 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          onClick={() => void handleIssue()}
          disabled={isEscalating}
          data-testid="field-audit-escalate-submit"
          className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-light disabled:bg-paper disabled:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          {isEscalating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden />
          )}
          Issue corrective action
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          disabled={isEscalating}
          data-testid="field-audit-escalate-cancel"
          className="min-h-11 rounded-none border border-line-light bg-paper px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-paper-2 disabled:cursor-not-allowed disabled:border-dashed disabled:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
