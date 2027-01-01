import { useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Upload, Loader2, ChevronDown } from 'lucide-react';
import { addMonths, format } from 'date-fns';
import { glass } from '../../../lib/glass';
import { toast } from '../../../lib/toast';
import {
  useExternalCertificationTypes,
  useAssignExternalCertification,
  useUpdateExternalCertification,
  useUploadCertDocument,
} from '../../../hooks/queries/useExternalCertifications';
import type {
  WorkerExternalCertification,
  ExternalCertificationType,
} from '../../../types/externalCertification';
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

interface ExternalCertModalProps {
  mode: 'assign' | 'edit';
  workerId: string;
  workerName: string;
  existingCert?: WorkerExternalCertification;
  onClose: () => void;
}

const inputClass =
  'min-h-11 min-w-0 w-full max-w-full rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink ' +
  'placeholder:text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:[--line-dark:rgba(39,38,37,0.32)]';

const labelClass = 'mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2';

export function ExternalCertModal({
  mode,
  workerId,
  workerName,
  existingCert,
  onClose,
}: ExternalCertModalProps) {
  const { data: certTypes = [] } = useExternalCertificationTypes();
  const assignMutation = useAssignExternalCertification();
  const updateMutation = useUpdateExternalCertification();
  const uploadMutation = useUploadCertDocument();

  const [certTypeId, setCertTypeId] = useState(existingCert?.external_certification_type_id ?? '');
  const [issuedDate, setIssuedDate] = useState(existingCert?.issued_date ?? '');
  const [expirationDate, setExpirationDate] = useState(existingCert?.expiration_date ?? '');
  const [issuingAuthority, setIssuingAuthority] = useState(existingCert?.issuing_authority ?? '');
  const [credentialNumber, setCredentialNumber] = useState(existingCert?.credential_number ?? '');
  const [notes, setNotes] = useState(existingCert?.notes ?? '');
  const [file, setFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedType: ExternalCertificationType | undefined = certTypes.find(
    (t) => t.id === certTypeId,
  );

  function autoFillExpiration(issued: string, typeId: string) {
    if (mode === 'edit') return;
    const ct = certTypes.find((t) => t.id === typeId);
    if (!issued || !ct?.validity_months) return;
    const [y, m, d] = issued.split('-').map(Number);
    const exp = addMonths(new Date(y, m - 1, d), ct.validity_months);
    setExpirationDate(format(exp, 'yyyy-MM-dd'));
  }

  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    },
    [onClose],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [handleEscape]);

  const isPending =
    assignMutation.isPending || updateMutation.isPending || uploadMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'assign' && !certTypeId) {
      toast.error('Please select a certification type.');
      return;
    }

    try {
      let documentUrl: string | undefined;

      if (file) {
        // For assign mode we won't have a cert id yet — upload after insert using a temp id,
        // then update the record. For edit mode we have the cert id.
        const tempCertId = existingCert?.id ?? crypto.randomUUID();
        documentUrl = await uploadMutation.mutateAsync({
          workerUserId: workerId,
          certId: tempCertId,
          file,
        });
      }

      if (mode === 'assign') {
        await assignMutation.mutateAsync({
          userId: workerId,
          externalCertificationTypeId: certTypeId,
          issuedDate: issuedDate || undefined,
          expirationDate: expirationDate || undefined,
          issuingAuthority: issuingAuthority || undefined,
          credentialNumber: credentialNumber || undefined,
          documentUrl,
          notes: notes || undefined,
        });
        toast.success('Certification assigned', `Added for ${workerName}.`);
      } else if (existingCert) {
        await updateMutation.mutateAsync({
          id: existingCert.id,
          userId: workerId,
          updates: {
            issued_date: issuedDate || null,
            expiration_date: expirationDate || null,
            issuing_authority: issuingAuthority || null,
            credential_number: credentialNumber || null,
            document_url: documentUrl ?? existingCert.document_url,
            notes: notes || null,
          },
        });
        toast.success('Certification updated', `Updated for ${workerName}.`);
      }

      onClose();
    } catch (err) {
      toast.error(
        mode === 'assign' ? 'Failed to assign certification' : 'Failed to update certification',
        err instanceof Error ? err.message : 'Unknown error',
      );
    }
  }

  const modal = (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`${surfaces.elevated} max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain p-5 sm:p-6`} onKeyDownCapture={containDialogFocus} role="dialog" aria-modal="true" aria-labelledby="external-cert-modal-title">
        <CornerTicks />
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-line-light pb-4">
          <h2 id="external-cert-modal-title" className="min-w-0 font-display text-2xl font-semibold leading-tight tracking-tight text-ink">
            {mode === 'assign' ? 'Assign Certification' : 'Edit Certification'}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-light text-ink-2 transition-colors duration-150 motion-reduce:transition-none hover:bg-paper-3 hover:text-ink focus-visible:outline focus-visible:outline-ember"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <p className="mb-4 text-sm text-ink-2">
          {mode === 'assign' ? 'Assign to' : 'Editing for'}{' '}
          <span className="font-medium text-ink">{workerName}</span>
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Cert type */}
          <div>
            <label className={labelClass}>Certification Type</label>
            {mode === 'assign' ? (
              <div className="relative">
                <select
                  value={certTypeId}
                  onChange={(e) => {
                    setCertTypeId(e.target.value);
                    autoFillExpiration(issuedDate, e.target.value);
                  }}
                  className={`${inputClass} appearance-none pr-9`}
                  required
                >
                  <option value="">Select type…</option>
                  {certTypes
                    .filter((t) => t.is_active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
              </div>
            ) : (
              <input
                type="text"
                value={existingCert?.cert_type_name ?? ''}
                disabled
                className={`${inputClass} cursor-not-allowed opacity-60`}
              />
            )}
          </div>

          {/* Issued date */}
          <div>
            <label className={labelClass}>Issued Date</label>
            <div className="relative">
              <input
                type="date"
                value={issuedDate}
                onChange={(e) => {
                  setIssuedDate(e.target.value);
                  autoFillExpiration(e.target.value, certTypeId);
                }}
                className={`${inputClass} pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-11 [&::-webkit-calendar-picker-indicator]:opacity-0`}
              />
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
            </div>
          </div>

          {/* Expiration date */}
          <div>
            <label className={labelClass}>
              Expiration Date
              {selectedType?.validity_months && mode === 'assign' && (
                <span className="ml-1 text-xs text-ink-2">
                  (auto: {selectedType.validity_months} months)
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type="date"
                value={expirationDate}
                onChange={(e) => setExpirationDate(e.target.value)}
                className={`${inputClass} pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-11 [&::-webkit-calendar-picker-indicator]:opacity-0`}
              />
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
            </div>
          </div>

          {/* Issuing authority */}
          <div>
            <label className={labelClass}>Issuing Authority</label>
            <input
              type="text"
              value={issuingAuthority}
              onChange={(e) => setIssuingAuthority(e.target.value)}
              placeholder="e.g. PowerSafe, American Red Cross"
              className={inputClass}
            />
          </div>

          {/* Credential number */}
          <div>
            <label className={labelClass}>Credential Number</label>
            <input
              type="text"
              value={credentialNumber}
              onChange={(e) => setCredentialNumber(e.target.value)}
              placeholder="Certificate or license number"
              className={inputClass}
            />
          </div>

          {/* Document upload */}
          <div>
            <label className={labelClass}>
              {mode === 'edit' && existingCert?.document_url ? 'Replace Document' : 'Document'}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={
                'flex min-h-[44px] min-w-0 w-full items-center justify-center gap-2 rounded-none border border-dashed ' +
                'border-line-light bg-paper px-3 py-2 text-sm text-ink-2 transition-colors duration-150 motion-reduce:transition-none ' +
                'hover:border-ink/30 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember'
              }
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-all">{file ? file.name : 'Choose file (image or PDF)'}</span>
            </button>
          </div>

          {/* Notes */}
          <div>
            <label className={labelClass}>Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional notes…"
              className={`${inputClass} resize-none`}
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3 border-t border-line-light pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className={
                'min-h-[44px] flex-1 rounded-none border border-line-light px-4 py-2 text-sm font-medium text-ink ' +
                'transition-colors duration-150 motion-reduce:transition-none hover:bg-paper-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember ' +
                'disabled:border-dashed disabled:[--line-dark:rgba(39,38,37,0.32)]'
              }
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className={
                'flex min-h-[44px] flex-1 items-center justify-center gap-2 ' +
                'cta-shape-leaf border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void ' +
                'transition-colors duration-150 motion-reduce:transition-none hover:bg-[#E63700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember ' +
                'disabled:border-dashed disabled:[--line-dark:rgba(39,38,37,0.32)]'
              }
            >
              {isPending && <Loader2 className="h-4 w-4 motion-safe:animate-spin" />}
              {mode === 'assign' ? 'Assign' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
