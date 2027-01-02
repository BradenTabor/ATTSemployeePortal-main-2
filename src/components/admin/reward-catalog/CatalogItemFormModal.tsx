import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronDown, ImagePlus, Loader2, Package, X } from 'lucide-react';
import { useModalOverlay } from '@/hooks/useModalOverlay';
import { Z } from '@/lib/zIndex';
import {
  useCreateCatalogItem,
  useUpdateCatalogItem,
  useUploadCatalogImage,
  type CatalogItemInput,
} from '@/hooks/redemption';
import {
  CATALOG_CATEGORIES,
  CATALOG_CATEGORY_LABELS,
  type AdminCatalogItem,
  type CatalogCategory,
} from '@/types/redemption';

interface CatalogItemFormModalProps {
  isOpen: boolean;
  item?: AdminCatalogItem | null;
  onClose: () => void;
}

interface FormState {
  name: string;
  description: string;
  point_cost: string;
  stock_qty: string;
  category: CatalogCategory;
  sort_order: string;
  is_active: boolean;
  image_url: string | null;
}

function toFormState(item?: AdminCatalogItem | null): FormState {
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    point_cost: item ? String(item.point_cost) : '',
    stock_qty: item?.stock_qty != null ? String(item.stock_qty) : '',
    category: (item?.category as CatalogCategory) ?? 'gear',
    sort_order: item ? String(item.sort_order) : '0',
    is_active: item?.is_active ?? true,
    image_url: item?.image_url ?? null,
  };
}

function buildInput(form: FormState): CatalogItemInput {
  const pointCost = parseInt(form.point_cost, 10);
  const sortOrder = parseInt(form.sort_order, 10);
  const stockRaw = form.stock_qty.trim();

  return {
    name: form.name.trim(),
    description: form.description.trim() || null,
    point_cost: pointCost,
    stock_qty: stockRaw === '' ? null : parseInt(stockRaw, 10),
    category: form.category,
    sort_order: Number.isFinite(sortOrder) ? sortOrder : 0,
    is_active: form.is_active,
    image_url: form.image_url,
  };
}

export function CatalogItemFormModal({ isOpen, item, onClose }: CatalogItemFormModalProps) {
  const isEdit = !!item;
  const { modalRef } = useModalOverlay({ isOpen, onClose, zIndex: Z.modal });
  const fileRef = useRef<HTMLInputElement>(null);
  const { uploadImage } = useUploadCatalogImage();
  const createMutation = useCreateCatalogItem();
  const updateMutation = useUpdateCatalogItem();

  const [form, setForm] = useState<FormState>(() => toFormState(item));
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const saving = createMutation.isPending || updateMutation.isPending;

  useEffect(() => {
    if (isOpen) {
      setForm(toFormState(item));
      setError(null);
      setImageError(null);
      createMutation.reset();
      updateMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset mutations only on open
  }, [isOpen, item]);

  const setField = useCallback(<K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setUploading(true);
      setImageError(null);
      try {
        const url = await uploadImage(file, item?.id);
        setField('image_url', url);
      } catch {
        setImageError('Image upload failed. You can save without an image and try again later.');
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = '';
      }
    },
    [item?.id, setField, uploadImage],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError('Name is required.');
      return;
    }

    const pointCost = parseInt(form.point_cost, 10);
    if (!Number.isFinite(pointCost) || pointCost <= 0) {
      setError('Point cost must be greater than zero.');
      return;
    }

    const stockRaw = form.stock_qty.trim();
    if (stockRaw !== '') {
      const stock = parseInt(stockRaw, 10);
      if (!Number.isFinite(stock) || stock < 0) {
        setError('Stock must be blank (unlimited) or a non-negative number.');
        return;
      }
    }

    const input = buildInput(form);

    try {
      if (isEdit && item) {
        await updateMutation.mutateAsync({ id: item.id, ...input });
      } else {
        await createMutation.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save catalog item.');
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen ? <motion.div
        key="catalog-item-form"
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        className="fixed inset-0 flex items-end justify-center p-3 sm:items-center sm:p-5"
        style={{ zIndex: Z.modal }}
        role="presentation"
      >
        <div className="absolute inset-0 bg-void/70" onClick={saving ? undefined : onClose} />
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-item-form-title"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="relative w-full min-w-0 max-h-[90dvh] overflow-y-auto border border-line-light bg-paper text-ink sm:max-w-lg [color-scheme:light] [--line-dark:var(--line-light)] [--canopy-disabled-text:var(--ink-2)]"
          data-testid="catalog-item-form-modal"
        >
          <FrameTicks />
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line-light bg-paper px-4 py-3">
            <div className="flex items-center gap-2">
              <Package className="w-5 h-5 shrink-0 text-ink-2" aria-hidden />
              <h2 id="catalog-item-form-title" className="type-novel text-xl text-ink">
                {isEdit ? 'Edit catalog item' : 'Add catalog item'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-line-light text-ink-2 hover:bg-paper-3 hover:text-ink disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-4">
            {isEdit ? (
              <p className="border border-blueprint/30 bg-paper-2 px-3 py-3 text-sm leading-relaxed text-ink-2">
                Changing point cost affects only future redemptions. Past requests keep the price
                they were redeemed at.
              </p>
            ) : null}

            <div>
              <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-name">
                Name
              </label>
              <input
                id="catalog-name"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                required
              />
            </div>

            <div>
              <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-description">
                Description
              </label>
              <textarea
                id="catalog-description"
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                rows={2}
                className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-ink resize-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-cost">
                  Point cost
                </label>
                <input
                  id="catalog-cost"
                  type="number"
                  min={1}
                  value={form.point_cost}
                  onChange={(e) => setField('point_cost', e.target.value)}
                  className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  required
                />
              </div>
              <div>
                <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-stock">
                  Stock (blank = unlimited)
                </label>
                <input
                  id="catalog-stock"
                  type="number"
                  min={0}
                  value={form.stock_qty}
                  onChange={(e) => setField('stock_qty', e.target.value)}
                  placeholder="Unlimited"
                  className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-category">
                  Category
                </label>
                <div className="relative">
                <select
                  id="catalog-category"
                  value={form.category}
                  onChange={(e) => setField('category', e.target.value as CatalogCategory)}
                  className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 py-2.5 pl-3 pr-9 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  {CATALOG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATALOG_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                </div>
              </div>
              <div>
                <label className="type-instrument mb-2 block text-ink-2" htmlFor="catalog-sort">
                  Sort order
                </label>
                <input
                  id="catalog-sort"
                  type="number"
                  value={form.sort_order}
                  onChange={(e) => setField('sort_order', e.target.value)}
                  className="min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                />
              </div>
            </div>

            {isEdit ? (
              <label className="relative flex min-h-11 cursor-pointer items-center gap-3 border border-line-light bg-paper-2 px-3 py-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setField('is_active', e.target.checked)}
                  className="peer h-5 w-5 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-ember checked:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                />
                <Check className="pointer-events-none absolute left-3.5 top-1/2 hidden h-4 w-4 -translate-y-1/2 text-ember peer-checked:block" aria-hidden />
                Active in store
              </label>
            ) : null}

            <div>
              <span className="type-instrument mb-2 block text-ink-2">Image (optional)</span>
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-line-light bg-paper-2">
                  {form.image_url ? (
                    <img
                      src={form.image_url}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <Package className="w-6 h-6 text-ink-2" aria-hidden />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading || saving}
                  className="inline-flex min-h-11 items-center gap-2 border border-line-light px-3 py-2 text-sm text-ink hover:bg-paper-3 disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden />
                  ) : (
                    <ImagePlus className="w-4 h-4" aria-hidden />
                  )}
                  {uploading ? 'Uploading…' : 'Upload image'}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </div>
              {imageError ? (
                <p className="mt-2 border-l border-danger pl-3 text-sm text-[#B4232B]" role="alert">
                  {imageError}
                </p>
              ) : null}
            </div>

            {error ? (
              <p className="border border-danger/40 p-3 text-sm text-[#B4232B]" role="alert">
                {error}
              </p>
            ) : null}

            <div className="flex gap-3 border-t border-line-light pb-[env(safe-area-inset-bottom)] pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-11 flex-1 border border-line-light px-3 py-2.5 text-ink hover:bg-paper-3 disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="cta-ember cta-shape-leaf inline-flex min-h-11 flex-1 items-center justify-center gap-2 border px-3 py-2.5 font-semibold disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              >
                {saving ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden /> : null}
                {isEdit ? 'Save changes' : 'Create item'}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div> : null}
    </AnimatePresence>,
    document.body,
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}
