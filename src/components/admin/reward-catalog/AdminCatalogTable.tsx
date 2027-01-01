import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalOverlay } from '@/hooks/useModalOverlay';
import { Edit2, Package, Power, Trash2 } from 'lucide-react';
import {
  CATALOG_CATEGORY_LABELS,
  type AdminCatalogItem,
  type CatalogCategory,
} from '@/types/redemption';
import { Z } from "@/lib/zIndex";

interface AdminCatalogTableProps {
  items: AdminCatalogItem[];
  onEdit: (item: AdminCatalogItem) => void;
  onToggleActive: (item: AdminCatalogItem) => void;
  onDelete: (item: AdminCatalogItem) => void;
  actionLoadingId: string | null;
}

function stockLabel(stock: number | null): string {
  if (stock === null) return 'Unlimited';
  return String(stock);
}

export function AdminCatalogTable({
  items,
  onEdit,
  onToggleActive,
  onDelete,
  actionLoadingId,
}: AdminCatalogTableProps) {
  const [deleteTarget, setDeleteTarget] = useState<AdminCatalogItem | null>(null);

  if (items.length === 0) {
    return (
      <div
        className="relative border border-line-light bg-paper p-8 text-center text-ink-2"
        data-testid="admin-catalog-empty"
      >
        <FrameTicks />
        <Package className="mx-auto mb-3 h-8 w-8 text-ink-2" aria-hidden />
        No catalog items yet. Add your first reward.
      </div>
    );
  }

  return (
    <>
      <div className="relative hidden border border-line-light bg-paper text-ink [color-scheme:light] [--line-dark:var(--line-light)] [--canopy-disabled-text:var(--ink-2)] md:block">
        <FrameTicks />
        <table className="w-full table-fixed text-sm" data-testid="admin-catalog-table">
          <thead className="bg-paper-2">
            <tr className="type-instrument border-b border-line-light text-left text-ink-2">
              <th className="w-[30%] px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium">Cost</th>
              <th className="px-4 py-3 font-medium">Stock</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="w-[164px] px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="anim-stagger">
            {items.map((item) => {
              const categoryLabel =
                CATALOG_CATEGORY_LABELS[item.category as CatalogCategory] ?? item.category ?? '—';
              const busy = actionLoadingId === item.id;

              return (
                <tr
                  key={item.id}
                  className="border-b border-line-light last:border-b-0 hover:bg-paper-2"
                  data-testid={`catalog-row-${item.id}`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 overflow-hidden border border-line-light bg-paper-2">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt=""
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className="w-4 h-4 text-ink-2" aria-hidden />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="break-words font-medium text-ink">{item.name}</p>
                        {item.redemption_count > 0 ? (
                          <p className="text-xs text-ink-2">
                            {item.redemption_count} redemption
                            {item.redemption_count === 1 ? '' : 's'}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink">{item.point_cost} pts</td>
                  <td className="px-4 py-3 break-words text-ink">{stockLabel(item.stock_qty)}</td>
                  <td className="px-4 py-3 break-words text-ink">{categoryLabel}</td>
                  <td className="px-4 py-3">
                    <span
                      className="type-instrument inline-flex items-center gap-1.5 border border-line-light px-2 py-1 text-ink"
                    >
                      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.is_active ? 'bg-verdant-500' : 'bg-ink-3'}`} />
                      {item.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="inline-flex h-11 w-11 items-center justify-center border border-line-light text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                        aria-label={`Edit ${item.name}`}
                      >
                        <Edit2 className="w-4 h-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleActive(item)}
                        disabled={busy}
                        className="inline-flex h-11 w-11 items-center justify-center border border-line-light text-ink hover:bg-paper-3 disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                        aria-label={item.is_active ? `Deactivate ${item.name}` : `Activate ${item.name}`}
                      >
                        <Power className="w-4 h-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        disabled={busy}
                        className="inline-flex h-11 w-11 items-center justify-center border border-line-light text-ink-2 hover:border-danger hover:text-danger disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="anim-stagger space-y-3 md:hidden" data-testid="admin-catalog-cards">
        {items.map((item) => {
          const categoryLabel =
            CATALOG_CATEGORY_LABELS[item.category as CatalogCategory] ?? item.category ?? '—';
          const busy = actionLoadingId === item.id;

          return (
            <div
              key={item.id}
              className="anim-lift relative min-w-0 border border-line-light bg-paper p-4 text-ink [color-scheme:light] [--line-dark:var(--line-light)] [--canopy-disabled-text:var(--ink-2)]"
              data-testid={`catalog-card-${item.id}`}
            >
              <FrameTicks />
              <div className="flex gap-3">
                <div className="w-14 h-14 border border-line-light bg-paper-2 overflow-hidden shrink-0">
                  {item.image_url ? (
                    <img src={item.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-paper-2">
                      <Package className="w-5 h-5 text-ink-2" aria-hidden />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 break-words font-medium text-ink">{item.name}</p>
                    <span
                      className="type-instrument inline-flex shrink-0 items-center gap-1.5 border border-line-light px-2 py-1 text-ink"
                    >
                      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.is_active ? 'bg-verdant-500' : 'bg-ink-3'}`} />
                      {item.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-2 break-words text-sm text-ink-2">
                    {item.point_cost} pts · {stockLabel(item.stock_qty)} · {categoryLabel}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-[1fr_1.3fr_1fr] gap-2 border-t border-line-light pt-3">
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="min-h-11 min-w-0 border border-line-light px-2 py-2 text-sm text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onToggleActive(item)}
                  disabled={busy}
                  className="min-h-11 min-w-0 border border-line-light px-2 py-2 text-sm text-ink hover:bg-paper-3 disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  {item.is_active ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  disabled={busy}
                  className="min-h-11 min-w-0 border border-line-light px-2 py-2 text-sm text-ink-2 hover:border-danger hover:text-danger disabled:border-dashed disabled:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {deleteTarget ? (
        <DeleteConfirmDialog
          item={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            onDelete(deleteTarget);
            setDeleteTarget(null);
          }}
        />
      ) : null}
    </>
  );
}

function DeleteConfirmDialog({
  item,
  onCancel,
  onConfirm,
}: {
  item: AdminCatalogItem;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const blocked = item.redemption_count > 0;
  const { modalRef } = useModalOverlay({ isOpen: true, onClose: onCancel, zIndex: Z.modal });

  return createPortal(
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center bg-void/70 p-5"
      role="presentation"
      data-testid="catalog-delete-dialog"
    >
      <div
        ref={modalRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto border border-line-light bg-paper p-5 text-ink [color-scheme:light] [--line-dark:var(--line-light)] [--canopy-disabled-text:var(--ink-2)]"
      >
        <FrameTicks />
        <h3 id="delete-dialog-title" className="type-novel mb-3 break-words text-xl text-ink">
          {blocked ? 'Cannot delete item' : `Delete ${item.name}?`}
        </h3>
        {blocked ? (
          <p className="text-sm text-ink-2 mb-4">
            This item has {item.redemption_count} redemption
            {item.redemption_count === 1 ? '' : 's'} on record. Deactivate it instead to remove it
            from the store while preserving history.
          </p>
        ) : (
          <p className="text-sm text-ink-2 mb-4">
            This permanently removes the catalog item. Only use delete for items that were never
            redeemed.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 border border-line-light px-4 py-2 text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
          >
            {blocked ? 'Close' : 'Cancel'}
          </button>
          {!blocked ? (
            <button
              type="button"
              onClick={onConfirm}
              className="min-h-11 border border-danger px-4 py-2 text-ink hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              data-testid="confirm-delete-catalog-item"
            >
              Delete permanently
            </button>
          ) : null}
        </div>
      </div>
    </div>,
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
