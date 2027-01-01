import { useState, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Pencil, Archive, Award, X, ChevronDown } from 'lucide-react';
import {
  useExternalCertificationTypes,
  useCreateExternalCertificationType,
  useUpdateExternalCertificationType,
  useWorkerExternalCertifications,
} from '../../../hooks/queries/useExternalCertifications';
import type {
  ExternalCertificationType,
  ExternalCertCategory,
} from '../../../types/externalCertification';
import { EXTERNAL_CERT_CATEGORY_LABELS } from '../../../types/externalCertification';
import { glass } from '../../../lib/glass';
import { toast } from '../../../lib/toast';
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

interface FormState {
  name: string;
  description: string;
  category: ExternalCertCategory;
  validity_months: string;
  is_required: boolean;
  slug: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  description: '',
  category: 'external',
  validity_months: '',
  is_required: false,
  slug: '',
};

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const CATEGORY_ENTRIES = Object.entries(EXTERNAL_CERT_CATEGORY_LABELS) as [
  ExternalCertCategory,
  string,
][];

function TypeFormModal({
  editing,
  form,
  onChange,
  onSubmit,
  onClose,
  isPending,
}: {
  editing: ExternalCertificationType | null;
  form: FormState;
  onChange: (patch: Partial<FormState>) => void;
  onSubmit: () => void;
  onClose: () => void;
  isPending: boolean;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-void/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-cert-type-modal-title"
      onClick={onClose}
      data-testid="ext-cert-type-modal"
    >
      <div
        className={`${surfaces.elevated} flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col`}
        onKeyDownCapture={containDialogFocus}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <CornerTicks />
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line-dark bg-surface-1 px-5 py-4 text-bone sm:px-6">
          <h3
            id="ext-cert-type-modal-title"
            className="min-w-0 font-display text-xl font-semibold leading-tight tracking-tight text-bone"
          >
            {editing ? 'Edit Certification Type' : 'Add Certification Type'}
          </h3>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-dark text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <form
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <div>
            <label
              htmlFor="ect-name"
              className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
            >
              Name
            </label>
            <input
              id="ect-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => onChange({ name: e.target.value })}
              onBlur={() => {
                if (!editing) onChange({ slug: slugify(form.name) });
              }}
              className="w-full min-w-0 min-h-[44px] rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              placeholder="e.g. CDL Class A"
            />
          </div>

          {!editing && (
            <div>
              <label
                htmlFor="ect-slug"
                className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
              >
                Slug
              </label>
              <input
                id="ect-slug"
                type="text"
                required
                value={form.slug}
                onChange={(e) => onChange({ slug: slugify(e.target.value) })}
                className="w-full min-w-0 min-h-[44px] rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink-2 placeholder:text-ink-2 focus-visible:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                placeholder="auto-generated-from-name"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="ect-description"
              className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
            >
              Description
            </label>
            <textarea
              id="ect-description"
              rows={3}
              value={form.description}
              onChange={(e) => onChange({ description: e.target.value })}
              className="min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              placeholder="Optional description…"
            />
          </div>

          <div>
            <label
              htmlFor="ect-category"
              className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
            >
              Category
            </label>
            <div className="relative">
              <select
                id="ect-category"
                value={form.category}
                onChange={(e) =>
                  onChange({ category: e.target.value as ExternalCertCategory })
                }
                className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-2 pl-3 pr-9 text-sm text-ink focus-visible:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              >
                {CATEGORY_ENTRIES.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
            </div>
          </div>

          <div>
            <label
              htmlFor="ect-validity"
              className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
            >
              Validity (months)
            </label>
            <input
              id="ect-validity"
              type="number"
              min={1}
              value={form.validity_months}
              onChange={(e) => onChange({ validity_months: e.target.value })}
              className="w-full min-w-0 min-h-[44px] rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:border-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
              placeholder="Leave blank for no expiry"
            />
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
            <span className="relative inline-flex h-5 w-5 shrink-0">
              <input
                type="checkbox"
                checked={form.is_required}
                onChange={(e) => onChange({ is_required: e.target.checked })}
                className="h-5 w-5 appearance-none rounded-none border border-ink/30 bg-paper checked:border-ember checked:bg-ember/10 focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              />
              {form.is_required && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm leading-none text-ember">✓</span>}
            </span>
            <span className="text-sm text-ink">
              Required for all workers
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line-light pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-none border border-line-light px-4 py-2 text-sm font-medium text-ink-2 hover:text-ink hover:bg-paper-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !form.name.trim() || (!editing && !form.slug.trim())}
              className="min-h-11 cta-shape-leaf border border-ember bg-ember px-5 py-2 text-sm font-semibold text-void hover:bg-[#E63700] disabled:border-dashed disabled:[--line-dark:rgba(39,38,37,0.32)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            >
              {isPending ? 'Saving…' : editing ? 'Save Changes' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ExternalCertTypesManager() {
  const { data: certTypes, isLoading, error } = useExternalCertificationTypes();
  const { data: allWorkerCerts } = useWorkerExternalCertifications();
  const createType = useCreateExternalCertificationType();
  const updateType = useUpdateExternalCertificationType();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExternalCertificationType | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showArchived, setShowArchived] = useState(false);

  const holderCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const cert of allWorkerCerts ?? []) {
      map.set(
        cert.external_certification_type_id,
        (map.get(cert.external_certification_type_id) ?? 0) + 1,
      );
    }
    return map;
  }, [allWorkerCerts]);

  const activeTypes = useMemo(
    () => (certTypes ?? []).filter((t) => t.is_active),
    [certTypes],
  );
  const archivedTypes = useMemo(
    () => (certTypes ?? []).filter((t) => !t.is_active),
    [certTypes],
  );

  const patchForm = useCallback(
    (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch })),
    [],
  );

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }, []);

  const openEdit = useCallback((t: ExternalCertificationType) => {
    setEditing(t);
    setForm({
      name: t.name,
      description: t.description ?? '',
      category: t.category,
      validity_months: t.validity_months != null ? String(t.validity_months) : '',
      is_required: t.is_required,
      slug: t.slug,
    });
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditing(null);
  }, []);

  const handleSubmit = useCallback(() => {
    const validityNum = form.validity_months.trim()
      ? parseInt(form.validity_months, 10)
      : null;

    if (editing) {
      updateType.mutate(
        {
          id: editing.id,
          updates: {
            name: form.name.trim(),
            description: form.description.trim() || undefined,
            category: form.category,
            validity_months: validityNum,
            is_required: form.is_required,
          } as Parameters<typeof updateType.mutate>[0]['updates'],
        },
        {
          onSuccess: () => {
            toast.success('Certification type updated');
            closeModal();
          },
          onError: (err: Error) =>
            toast.error(err?.message ?? 'Failed to update certification type'),
        },
      );
    } else {
      createType.mutate(
        {
          name: form.name.trim(),
          slug: form.slug.trim(),
          description: form.description.trim() || undefined,
          category: form.category,
          validity_months: validityNum,
          is_required: form.is_required,
        },
        {
          onSuccess: () => {
            toast.success('Certification type created');
            closeModal();
          },
          onError: (err: Error) =>
            toast.error(err?.message ?? 'Failed to create certification type'),
        },
      );
    }
  }, [form, editing, createType, updateType, closeModal]);

  const handleArchive = useCallback(
    (t: ExternalCertificationType) => {
      updateType.mutate(
        { id: t.id, updates: { is_active: false } },
        {
          onSuccess: () => toast.success(`"${t.name}" archived`),
          onError: (err: Error) =>
            toast.error(err?.message ?? 'Failed to archive'),
        },
      );
    },
    [updateType],
  );

  if (error) {
    return (
      <div
        className={`${surfaces.danger} p-6 text-sm`}
        role="alert"
      >
        <CornerTicks />
        Failed to load certification types.
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="relative flex flex-col items-start justify-between gap-4 border border-line-dark bg-surface-1 p-5 text-bone sm:flex-row sm:items-center sm:p-6">
        <CornerTicks />
        <h3 className="font-display text-xl font-semibold leading-tight tracking-tight text-bone sm:text-2xl">
          External Certification Types
        </h3>
        <button
          type="button"
          onClick={openCreate}
          data-testid="ext-cert-types-add"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 cta-shape-leaf border border-ember bg-ember px-4 py-2 text-sm font-semibold text-void hover:bg-[#E63700] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember sm:w-auto"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add Certification Type
        </button>
      </div>

      {isLoading ? (
        <div className={`${surfaces.subtle} space-y-3 p-6 text-bone-2`} role="status">
          <CornerTicks />
          Loading…
          {[0, 1, 2].map((row) => <div key={row} aria-hidden className="h-16 border border-line-dark bg-paper/20 motion-safe:animate-pulse" />)}
        </div>
      ) : activeTypes.length === 0 ? (
        <div className={`${surfaces.subtle} p-6 text-sm text-bone-2`}>
          <CornerTicks />
          No external certification types configured yet.
        </div>
      ) : (
        <ul className="space-y-2 sm:space-y-3" data-testid="ext-cert-types-list">
          {activeTypes.map((t) => {
            const holders = holderCountMap.get(t.id) ?? 0;
            return (
              <li
                key={t.id}
                className={`${surfaces.card} flex min-h-[44px] flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4`}
              >
                <CornerTicks />
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-light">
                    <Award className="h-5 w-5 text-ink-2" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words font-medium text-ink">{t.name}</p>
                      <span className="inline-flex items-center border border-line-light px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-ink-2">
                        {EXTERNAL_CERT_CATEGORY_LABELS[t.category]}
                      </span>
                      {t.is_required && (
                        <span className="inline-flex items-center border border-line-light px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-ink">
                          Required
                        </span>
                      )}
                      {holders > 0 && (
                        <span className="inline-flex items-center border border-line-light px-2 py-1 font-mono text-[11px] tabular-nums text-ink-2">
                          <span aria-hidden className="mr-1.5 h-1.5 w-1.5 bg-verdant-500" />
                          {holders} holder{holders !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-2">
                      {t.validity_months
                        ? `Valid for ${t.validity_months} month${t.validity_months !== 1 ? 's' : ''}`
                        : 'No expiry'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-none border border-line-light text-ink-2 hover:bg-paper-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    aria-label={`Edit ${t.name}`}
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchive(t)}
                    disabled={updateType.isPending}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-line-light text-ink-2 hover:bg-paper-3 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember disabled:border-dashed disabled:[--line-dark:rgba(39,38,37,0.32)]"
                    aria-label={`Archive ${t.name}`}
                  >
                    <Archive className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {archivedTypes.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((p) => !p)}
            className="min-h-11 border border-line-dark px-3 py-2 text-sm font-medium text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
          >
            {showArchived ? 'Hide' : 'Show'} archived ({archivedTypes.length})
          </button>
          {showArchived && (
            <ul className="mt-2 space-y-2">
              {archivedTypes.map((t) => (
                <li
                  key={t.id}
                  className={`${surfaces.card} flex min-h-[44px] items-center gap-3 p-4`}
                >
                  <Award
                    className="h-4 w-4 shrink-0 text-ink-2"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink line-through">
                      {t.name}
                    </p>
                    <p className="text-xs text-ink-2">
                      {EXTERNAL_CERT_CATEGORY_LABELS[t.category]}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {modalOpen &&
        createPortal(
          <TypeFormModal
            editing={editing}
            form={form}
            onChange={patchForm}
            onSubmit={handleSubmit}
            onClose={closeModal}
            isPending={createType.isPending || updateType.isPending}
          />,
          document.body,
        )}
    </div>
  );
}
