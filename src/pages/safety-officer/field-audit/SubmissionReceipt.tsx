/**
 * SubmissionReceipt — what the auditor sees the moment an audit is submitted.
 *
 * Renders the server-returned rollup (never a client guess), who was notified,
 * and the two sensible next moves: open the record in history or start the
 * next audit. Replaces the draft card in-place so the page never flashes back
 * to the empty start form on success.
 */

import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, CheckCircle2, History, ShieldAlert } from "lucide-react";
import type { FieldAuditSubmitSummary } from "../../../hooks/fieldAudit";

interface SubmissionReceiptProps {
  summary: FieldAuditSubmitSummary;
  onStartAnother: () => void;
}

function formatSubmittedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      timeZone: "America/Chicago",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function SubmissionReceipt({ summary, onStartAnother }: SubmissionReceiptProps) {
  const shouldReduceMotion = useReducedMotion();
  const { checks, subjects } = summary;
  const decisive = checks.pass + checks.fail;
  const passRate = decisive > 0 ? Math.round((checks.pass / decisive) * 100) : null;
  const hasFindings = checks.fail > 0;

  const motionProps = shouldReduceMotion
    ? {}
    : {
        initial: { opacity: 1, y: 10, scale: 0.99 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] as const },
      };

  return (
    <motion.section
      {...motionProps}
      className="relative mx-auto w-full min-w-0 max-w-[1320px] space-y-5 rounded-none border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8 sm:py-6"
      data-testid="field-audit-receipt"
      aria-label="Audit submitted"
    >
      <FrameTicks />
      <div className="flex items-start gap-3 border-b border-line-dark pb-5 sm:gap-4">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-none border bg-void ${
            hasFindings
              ? "border-danger/50"
              : "border-line-dark"
          }`}
        >
          {hasFindings ? (
            <ShieldAlert className="h-5 w-5 text-danger" aria-hidden />
          ) : (
            <CheckCircle2 className="h-5 w-5 text-bone" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="type-instrument leading-relaxed text-bone-2">
            {summary.already_submitted ? "Already on record" : "Submitted"} ·{" "}
            {formatSubmittedAt(summary.submitted_at)} CT
          </p>
          <h2 className="type-novel mt-2 text-[clamp(1.4rem,3.2vw,2rem)] text-bone">
            {hasFindings
              ? <>{checks.fail} {checks.fail === 1 ? "finding" : "findings"} <em className="type-editorial-alt">recorded</em></>
              : <>Clean <em className="type-editorial-alt">audit</em></>}
          </h2>
          <p className="mt-2 font-mono text-[11px] text-bone-2">#{summary.audit_id.slice(0, 8)}</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px border border-line-light bg-line-light sm:grid-cols-4">
        <Stat label="Checks" value={checks.total} />
        <Stat label="Pass" value={checks.pass} tone="emerald" />
        <Stat
          label="Fail"
          value={checks.fail}
          tone={checks.fail > 0 ? "rose" : undefined}
          hint={checks.open_fail > 0 ? `${checks.open_fail} record-only` : undefined}
        />
        <Stat label="Pass rate" value={passRate === null ? "—" : `${passRate}%`} />
      </dl>

      <p className="font-mono text-[11px] leading-relaxed tracking-wide text-bone-2">
        {subjects.people} {subjects.people === 1 ? "person" : "people"} · {subjects.equipment}{" "}
        {subjects.equipment === 1 ? "unit" : "units"} · {checks.site} site{" "}
        {checks.site === 1 ? "check" : "checks"}
        {checks.custom > 0 && ` · ${checks.custom} custom`}
      </p>

      <div
        className="flex items-start gap-3 rounded-none border border-line-dark bg-void px-4 py-4"
        data-testid="field-audit-receipt-notify"
      >
        <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-blueprint" aria-hidden />
        <p className="text-sm leading-relaxed text-bone-2">
          {summary.notified_foreman
            ? "The crew foreman has been sent a summary of this audit."
            : "No crew foreman was linked to this audit, so no summary alert was sent. Escalated findings still reached their assignees."}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <button
          type="button"
          onClick={onStartAnother}
          data-testid="field-audit-start-another"
          className="cta-ember cta-shape-leaf inline-flex min-h-11 flex-1 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transform-none motion-reduce:transition-none"
        >
          <ArrowRight className="w-4 h-4" aria-hidden />
          Start another audit
        </button>
        <Link
          to={`/safety-officer/field-audit/history?audit=${summary.audit_id}`}
          data-testid="field-audit-receipt-history"
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-none border border-line-dark bg-void px-5 py-3 text-sm font-medium text-bone-2 transition-colors hover:border-bone-3 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <History className="w-4 h-4" aria-hidden />
          View in history
        </Link>
      </div>
    </motion.section>
  );
}

function Stat({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: number | string;
  tone?: "emerald" | "rose";
  hint?: string;
}) {
  const valueClass =
    tone === "rose" ? "text-[#A32126]" : "text-ink";
  return (
    <div className="min-w-0 bg-paper px-4 py-4">
      <dd className={`type-novel text-2xl tabular-nums ${valueClass}`}>{value}</dd>
      <dt className="type-instrument mt-2 flex items-center gap-2 text-ink-2">
        {tone === "emerald" && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
        {label}
      </dt>
      {hint && <p className="mt-1 font-mono text-[11px] text-[#A32126]">{hint}</p>}
    </div>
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
