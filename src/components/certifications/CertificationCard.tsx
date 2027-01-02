import { ResourceCard } from "./ResourceCard";
import type { CertificationType } from "../../types/certifications";
import type { CertificationRecord } from "../../types/certifications";

interface CertificationCardProps {
  cert: CertificationType;
  record?: CertificationRecord | null;
  visited?: boolean;
  onClick?: () => void;
}

function getStatusLabel(status: string | null): { text: string; className: string } | null {
  if (!status) return null;
  switch (status) {
    case "active":
      return { text: "Active", className: "text-bone" };
    case "expired":
      return { text: "Expired", className: "text-danger" };
    case "pending":
    case "written_passed":
      return { text: "In progress", className: "text-bone-2" };
    case "revoked":
      return { text: "Revoked", className: "text-danger" };
    case "renewed":
      return { text: "Renewed", className: "text-bone" };
    default:
      return { text: status, className: "text-bone-2" };
  }
}

export function CertificationCard({ cert, record, visited, onClick }: CertificationCardProps) {
  const status = record?.status ?? null;
  const statusLabel = getStatusLabel(status);

  const subtitle = (
    <>
      {cert.question_count ?? "—"} questions · {cert.passing_score}% to pass
      {record && statusLabel && (
        <span className={`ml-2 inline-flex items-center gap-1.5 border border-line-dark px-2 py-1 align-middle font-mono text-[11px] uppercase tracking-[0.12em] ${statusLabel.className}`}>
          {(status === "active" || status === "renewed") && (
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
          )}
          {statusLabel.text}
        </span>
      )}
    </>
  );

  return (
    <ResourceCard
      to={`/resources/certification/${cert.slug}/test`}
      title={cert.name}
      subtitle={subtitle}
      visited={visited}
      onClick={onClick}
    />
  );
}
