import { useState } from "react";
import { ShieldCheck, AlertTriangle, ShieldX, Clock, Check, X } from "lucide-react";
import {
  useWorkerInternalCertRecords,
  useAdminQuickPracticalDecision,
} from "../../../hooks/useCertifications";
import type { WorkerInternalCertRecord } from "../../../hooks/useCertifications";
import { calculateDaysUntilExpiration, formatCertDate } from "../../../lib/certStatus";
import { toast } from "../../../lib/toast";

interface WorkerInternalCertsListProps {
  userId: string;
  workerName: string;
  rightAction?: React.ReactNode;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return formatCertDate(iso);
}

function isExpiringSoon(expiresAt: string | null): boolean {
  const days = calculateDaysUntilExpiration(expiresAt);
  return days !== null && days >= 0 && days <= 30;
}

function certStatusStyle(record: WorkerInternalCertRecord): {
  bg: string;
  text: string;
  icon: typeof ShieldCheck;
  label: string;
} {
  if (record.status === "active") {
    if (isExpiringSoon(record.expires_at)) {
      return {
        bg: "bg-paper-2",
        text: "text-ink",
        icon: AlertTriangle,
        label: "Expiring soon",
      };
    }
    return {
      bg: "bg-paper-2",
      text: "text-ink",
      icon: ShieldCheck,
      label: "Active",
    };
  }
  if (record.status === "expired") {
    return {
      bg: "bg-paper-2",
      text: "text-ink",
      icon: ShieldX,
      label: "Expired",
    };
  }
  if (record.status === "pending" || record.status === "written_passed") {
    return {
      bg: "bg-paper-2",
      text: "text-ink",
      icon: Clock,
      label: record.status === "written_passed" ? "Pending practical" : "Pending",
    };
  }
  return {
    bg: "bg-paper-2",
    text: "text-ink",
    icon: ShieldX,
    label: record.status,
  };
}

function PracticalActions({
  userId,
  certificationTypeId,
  workerName,
  certName,
}: {
  userId: string;
  certificationTypeId: string;
  workerName: string;
  certName: string;
}) {
  const quickDecision = useAdminQuickPracticalDecision();
  const [confirming, setConfirming] = useState<"pass" | "fail" | null>(null);

  const handleDecision = (passed: boolean) => {
    quickDecision.mutate(
      {
        userId,
        certificationTypeId,
        passed,
        evaluatorNotes: passed
          ? `Admin approved practical for ${workerName}`
          : `Admin declined practical for ${workerName}`,
      },
      {
        onSuccess: () => {
          toast.success(
            passed
              ? `${certName} practical passed — certification is now active.`
              : `${certName} practical failed.`
          );
          setConfirming(null);
        },
        onError: (e) => {
          toast.error((e as Error)?.message ?? "Failed to submit practical decision.");
          setConfirming(null);
        },
      }
    );
  };

  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <span className="text-xs text-ink">
          {confirming === "pass" ? "Confirm pass?" : "Confirm fail?"}
        </span>
        <button
          type="button"
          onClick={() => handleDecision(confirming === "pass")}
          disabled={quickDecision.isPending}
          className={`rounded-none px-2.5 py-1 text-xs font-medium min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember ${
            confirming === "pass"
              ? "border border-ember bg-ember text-void hover:brightness-110"
              : "border border-line-light bg-paper-2 text-ink hover:bg-paper-3"
          }`}
        >
          {quickDecision.isPending ? "Submitting…" : "Yes"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(null)}
          disabled={quickDecision.isPending}
          className="rounded-none border border-line-light px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-3 min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
        >
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mt-2">
      <button
        type="button"
        onClick={() => setConfirming("pass")}
        className="inline-flex items-center gap-1 border border-ember bg-ember px-2.5 py-1 text-xs font-semibold text-void hover:brightness-110 min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
        data-testid="practical-pass-btn"
      >
        <Check className="h-3 w-3" aria-hidden />
        Pass
      </button>
      <button
        type="button"
        onClick={() => setConfirming("fail")}
        className="inline-flex items-center gap-1 border border-line-light bg-paper-2 px-2.5 py-1 text-xs font-medium text-ink hover:bg-paper-3 min-h-[44px] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
        data-testid="practical-fail-btn"
      >
        <X className="h-3 w-3" aria-hidden />
        Fail
      </button>
    </div>
  );
}

export function WorkerInternalCertsList({ userId, workerName, rightAction }: WorkerInternalCertsListProps) {
  const { data: records, isLoading, error } = useWorkerInternalCertRecords(userId);

  return (
    <div data-testid="worker-internal-certs-list" className={`relative min-w-0 border border-line-light bg-paper text-ink p-4`}>
      <span aria-hidden className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -left-px -bottom-px h-2 w-2 border-l border-b border-ink/50" />
      <span aria-hidden className="pointer-events-none absolute -right-px -bottom-px h-2 w-2 border-r border-b border-ink/50" />
      <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center mb-3 flex-wrap">
        <h4 className="min-w-0 break-words text-base font-semibold text-ink">
          Internal certifications
          <span className="ml-1.5 text-xs font-normal text-ink-2">— {workerName}</span>
        </h4>
        {rightAction}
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
        <p role="alert" className="border-l-2 border-ember pl-3 text-sm text-ink py-2">
          {(error as Error)?.message ?? "Failed to load internal certifications."}
        </p>
      )}

      {!isLoading && !error && (!records || records.length === 0) && (
        <p className="text-sm text-ink-2 py-4 text-center">
          No internal certifications yet. Grant access so the worker can take a test.
        </p>
      )}

      {!isLoading && !error && records && records.length > 0 && (
        <div className="space-y-2">
          {records.map((rec) => {
            const style = certStatusStyle(rec);
            const Icon = style.icon;
            const showPracticalActions =
              rec.status === "written_passed" && rec.has_practical_eval;
            return (
              <div
                key={rec.id}
                className={`relative min-w-0 border border-line-light bg-paper-2 p-3 flex flex-col gap-1.5`}
              >
                <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
                  <p className="min-w-0 break-words [overflow-wrap:anywhere] text-sm font-medium text-ink">
                    {rec.certification_name}
                  </p>
                  <span
                    className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap border border-line-light rounded-none ${style.bg} px-2 py-1 font-mono text-[10px] font-medium ${style.text}`}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden />
                    {style.label}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs text-ink-2 sm:flex sm:flex-wrap sm:items-center sm:gap-x-4">
                  <span>Certified: {formatDate(rec.certified_at)}</span>
                  <span>Expires: {formatDate(rec.expires_at)}</span>
                </div>
                {showPracticalActions && (
                  <PracticalActions
                    userId={userId}
                    certificationTypeId={rec.certification_type_id}
                    workerName={workerName}
                    certName={rec.certification_name}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
