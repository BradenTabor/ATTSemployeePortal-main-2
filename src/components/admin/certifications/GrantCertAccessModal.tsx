import { useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, ChevronDown } from "lucide-react";
import { glass } from "../../../lib/glass";
import { toast } from "../../../lib/toast";
import { useCertificationTypes, useGrantCertificationAccess } from "../../../hooks/useCertifications";
import { Z } from "@/lib/zIndex";

const surfaces: Record<keyof Pick<typeof glass, 'card' | 'subtle' | 'elevated' | 'danger'>, string> = {
  card: 'relative border border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966]',
  subtle: 'relative border border-line-dark bg-surface-1 text-bone',
  elevated: 'relative border border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966]',
  danger: 'relative border border-danger bg-surface-1 text-danger',
};

function containDialogFocus(event: React.KeyboardEvent<HTMLDivElement>) {
  if (event.key !== 'Tab') return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
    ),
  ).filter((control) => control.getClientRects().length > 0);
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function CornerTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-ember/70">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface GrantCertAccessModalProps {
  workerId: string;
  workerName: string;
  onClose: () => void;
}

export function GrantCertAccessModal({
  workerId,
  workerName,
  onClose,
}: GrantCertAccessModalProps) {
  const { data: certTypes = [] } = useCertificationTypes();
  const grantAccess = useGrantCertificationAccess();
  const [selectedCertTypeId, setSelectedCertTypeId] = useState("");

  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [handleEscape]);

  const handleSubmit = () => {
    if (!selectedCertTypeId) {
      toast.error("Please select a certification type.");
      return;
    }
    grantAccess.mutate(
      { userId: workerId, certificationTypeId: selectedCertTypeId },
      {
        onSuccess: () => {
          toast.success("Access granted. The worker can now take this certification.");
          onClose();
        },
        onError: (e) => {
          toast.error((e as Error)?.message ?? "Failed to grant access.");
        },
      }
    );
  };

  return createPortal(
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-void/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="grant-cert-access-title"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        className={`${surfaces.elevated} max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain p-5 sm:p-6`}
        onKeyDownCapture={containDialogFocus}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <CornerTicks />
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-line-light pb-4">
          <h2
            id="grant-cert-access-title"
            className="min-w-0 break-words font-display text-2xl font-semibold leading-tight tracking-tight text-ink"
          >
            Grant certification access — {workerName}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-light text-ink-2 hover:bg-paper-3 hover:text-ink focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <p className="text-sm text-ink-2 mb-4">
          Grant this worker access to take the selected certification. They will see it in their certifications and can start the test when ready.
        </p>
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
          Certification type
        </label>
        <div className="relative">
          <select
            value={selectedCertTypeId}
            onChange={(e) => setSelectedCertTypeId(e.target.value)}
            className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-2 pl-3 pr-9 text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            aria-label="Select certification type"
            data-testid="grant-cert-access-type-select"
          >
            <option value="">Select…</option>
            {certTypes.map((ct) => (
              <option key={ct.id} value={ct.id}>
                {ct.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line-light pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 border border-line-light px-4 py-2 text-sm font-medium text-ink hover:bg-paper-3 focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!selectedCertTypeId || grantAccess.isPending}
            data-testid="grant-cert-access-submit"
            className="min-h-11 cta-shape-leaf border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void hover:bg-[#E63700] disabled:border-dashed disabled:[--line-dark:rgba(39,38,37,0.32)] focus-visible:outline focus-visible:ring-2 focus-visible:ring-ember"
          >
            {grantAccess.isPending ? "Granting…" : "Grant access"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
