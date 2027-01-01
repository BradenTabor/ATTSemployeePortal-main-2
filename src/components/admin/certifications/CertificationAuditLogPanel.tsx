import { useState } from "react";
import { ChevronDown, ChevronRight, History } from "lucide-react";
import { useCertificationAuditLog, type CertificationAuditLogEntry } from "../../../hooks/useCertifications";

function formatActionLabel(action: string): string {
  switch (action) {
    case "grade_submission":
      return "graded submission";
    case "qualification_level_change":
      return "changed qualification level";
    case "cert_access_grant":
      return "granted cert access";
    case "cert_access_revoke":
      return "revoked cert access";
    case "external_cert_type_created":
      return "created external cert type";
    case "external_cert_type_updated":
      return "updated external cert type";
    case "external_cert_assigned":
      return "assigned external cert";
    case "external_cert_updated":
      return "updated external cert";
    case "external_cert_revoked":
      return "revoked external cert";
    case "external_cert_verified":
      return "verified external cert";
    default:
      return action.replace(/_/g, " ");
  }
}

function formatRecordLabel(entry: CertificationAuditLogEntry): string {
  switch (entry.action) {
    case "grade_submission":
      return "attempt";
    case "qualification_level_change":
      return "worker qualification";
    case "cert_access_grant":
    case "cert_access_revoke":
      return "cert access";
    case "external_cert_type_created":
    case "external_cert_type_updated":
      return "certification type";
    case "external_cert_assigned":
    case "external_cert_updated":
    case "external_cert_revoked":
    case "external_cert_verified":
      return "worker certification";
    default:
      return "record";
  }
}

function formatAuditLine(entry: CertificationAuditLogEntry): string {
  const actor = entry.actor_name ?? "Unknown";
  const action = formatActionLabel(entry.action);
  const record = formatRecordLabel(entry);
  const time = new Date(entry.created_at).toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });
  return `${actor} ${action} on ${record} at ${time}`;
}

export function CertificationAuditLogPanel() {
  const [open, setOpen] = useState(false);
  const { data: entries, isLoading, error } = useCertificationAuditLog({ enabled: open });

  return (
    <section
      className="relative min-w-0 border border-line-dark bg-surface-1"
      data-testid="certification-audit-log-panel"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
        <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
        <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
        <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
        <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
      </span>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-11 w-full items-center gap-2 border px-4 py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.12em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-safe:transition-colors ${open ? "border-ember bg-ember/10 text-ember" : "border-transparent text-bone hover:bg-surface-2"}`}
        aria-expanded={open}
        aria-controls="certification-audit-log-content"
      >
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
        )}
        <History className="h-4 w-4 shrink-0" aria-hidden />
        <span>Audit log</span>
      </button>
      <div
        id="certification-audit-log-content"
        role="region"
        aria-label="Certification audit log"
        hidden={!open}
        className="border-t border-line-dark"
      >
        {open && (
          <div className="max-h-[320px] min-w-0 overflow-y-auto p-4">
            {isLoading && (
              <div role="status" className="space-y-3 border border-line-light bg-paper p-4 text-ink">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em]">Loading audit log…</p>
                <div aria-hidden="true" className="h-3 w-2/3 bg-ink/15" />
                <div aria-hidden="true" className="h-3 w-1/2 bg-ink/10" />
              </div>
            )}
            {error && (
              <p className="border border-danger/50 bg-void p-4 text-sm text-danger" role="alert">
                {(error as Error)?.message ?? "Failed to load audit log."}
              </p>
            )}
            {!isLoading && !error && (!entries || entries.length === 0) && (
              <p className="border border-line-light bg-paper p-4 text-sm text-ink-2">No audit events yet.</p>
            )}
            {!isLoading && !error && entries && entries.length > 0 && (
              <ul className="space-y-2 text-sm text-ink">
                {entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="min-w-0 border border-line-light bg-paper px-3 py-3 font-mono text-[11px] leading-relaxed [overflow-wrap:anywhere]"
                  >
                    {formatAuditLine(entry)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
