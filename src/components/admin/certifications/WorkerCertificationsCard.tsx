import {
  Plus,
  Pencil,
  FileText,
  AlertTriangle,
  Shield,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { useWorkerExternalCertifications } from "../../../hooks/queries/useExternalCertifications";
import type { WorkerExternalCertification } from "../../../types/externalCertification";
import { EXTERNAL_CERT_STATUS_LABELS } from "../../../types/externalCertification";
import { calculateDaysUntilExpiration, formatCertDate } from "../../../lib/certStatus";

interface WorkerCertificationsCardProps {
  userId: string;
  workerName: string;
  onAssign: () => void;
  onEdit: (cert: WorkerExternalCertification) => void;
}

const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; icon: typeof Shield }
> = {
  active: { bg: "bg-paper-2", text: "text-ink", icon: ShieldCheck },
  expiring_soon: { bg: "bg-paper-2", text: "text-ink", icon: AlertTriangle },
  expired: { bg: "bg-paper-2", text: "text-ink", icon: ShieldX },
  revoked: { bg: "bg-paper-2", text: "text-ink", icon: ShieldX },
  pending_verification: { bg: "bg-paper-2", text: "text-ink", icon: Shield },
};

function isExpiringSoon(expirationDate: string | null): boolean {
  const days = calculateDaysUntilExpiration(expirationDate);
  return days !== null && days >= 0 && days <= 30;
}

function resolveStatus(cert: WorkerExternalCertification): string {
  if (
    cert.effective_status === "active" &&
    isExpiringSoon(cert.expiration_date)
  ) {
    return "expiring_soon";
  }
  return cert.effective_status;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return formatCertDate(iso);
}

export function WorkerCertificationsCard({
  userId,
  workerName,
  onAssign,
  onEdit,
}: WorkerCertificationsCardProps) {
  const { data: certs, isLoading, error } = useWorkerExternalCertifications(userId);

  return (
    <div data-testid="worker-certs-card" className={`relative min-w-0 border border-line-light bg-paper text-ink p-4`}>
      <span aria-hidden className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -left-px -bottom-px h-2 w-2 border-l border-b border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -right-px -bottom-px h-2 w-2 border-r border-b border-ink/50" />
      <div className="flex flex-col items-start justify-between gap-3 mb-4 sm:flex-row sm:items-center">
        <h4 className="min-w-0 break-words text-base font-semibold text-ink">
          External Certifications
          <span className="ml-1.5 text-xs font-normal text-ink-2">
            — {workerName}
          </span>
        </h4>
        <button
          type="button"
          onClick={onAssign}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 border border-ember bg-ember px-3 py-2 text-xs font-semibold text-void hover:brightness-110 transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Assign New
        </button>
      </div>

      {isLoading && (
        <div role="status" className="space-y-2 py-4">
          <span className="sr-only">Loading certifications…</span>
          {[0, 1].map((row) => (
            <div key={row} aria-hidden className="h-16 border border-line-light bg-ink/10 motion-safe:animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="border-l-2 border-ember pl-3 py-2 text-sm text-ink">
          Unable to load external certifications.
        </p>
      )}

      {!isLoading && !error && (!certs || certs.length === 0) && (
        <p className="text-sm text-ink-2 py-4 text-center">
          No external certifications assigned yet.
        </p>
      )}

      {!isLoading && !error && certs && certs.length > 0 && (
        <div className="space-y-2">
          {certs.map((cert) => {
            const status = resolveStatus(cert);
            const style = STATUS_STYLES[status] ?? STATUS_STYLES.active;
            const StatusIcon = style.icon;
            const label =
              status === "expiring_soon"
                ? "Expiring Soon"
                : EXTERNAL_CERT_STATUS_LABELS[
                    cert.effective_status
                  ] ?? cert.effective_status;

            return (
              <div
                key={cert.id}
                className={`relative min-w-0 border border-line-light bg-paper-2 p-3 flex flex-col gap-2`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-medium text-ink">
                      {cert.cert_type_name ?? "Unknown Type"}
                    </p>
                    <div className="flex flex-col items-start gap-2 mt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
                      <span
                        className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap border border-line-light rounded-none ${style.bg} px-2 py-1 font-mono text-[10px] font-medium ${style.text}`}
                      >
                        <StatusIcon className="h-3 w-3" aria-hidden />
                        {label}
                      </span>
                      {cert.issuing_authority && (
                        <span className="max-w-full break-words text-xs text-ink-2 [overflow-wrap:anywhere]">
                          {cert.issuing_authority}
                        </span>
                      )}
                      {cert.credential_number && (
                        <span className="text-xs text-ink-2 [overflow-wrap:anywhere]">
                          #{cert.credential_number}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEdit(cert)}
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-light p-2 text-ink hover:bg-paper-3 hover:text-ink transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
                    aria-label={`Edit ${cert.cert_type_name ?? "certification"}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 text-xs text-ink-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4">
                  <span>Issued: {formatDate(cert.issued_date)}</span>
                  <span>Expires: {formatDate(cert.expiration_date)}</span>
                  {cert.document_url && (
                    <a
                      href={cert.document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 text-ink underline underline-offset-4 hover:text-ink transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                    >
                      <FileText className="h-3 w-3" aria-hidden />
                      View Document
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
