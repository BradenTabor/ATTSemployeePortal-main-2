import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, Plus, Shield, Store } from 'lucide-react';
import DashboardLayout from '@/layouts/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import {
  useAdminRewardCatalog,
  useToggleCatalogActive,
  useDeleteCatalogItem,
} from '@/hooks/redemption';
import { CatalogItemFormModal } from '@/components/admin/reward-catalog/CatalogItemFormModal';
import { AdminCatalogTable } from '@/components/admin/reward-catalog/AdminCatalogTable';
import type { AdminCatalogItem } from '@/types/redemption';

export default function AdminRewardCatalog() {
  const { isAdmin } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminCatalogItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const { data: items = [], isLoading, error } = useAdminRewardCatalog(isAdmin);
  const toggleMutation = useToggleCatalogActive();
  const deleteMutation = useDeleteCatalogItem();

  const openCreate = useCallback(() => {
    setEditingItem(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((item: AdminCatalogItem) => {
    setEditingItem(item);
    setFormOpen(true);
  }, []);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditingItem(null);
  }, []);

  const handleToggleActive = useCallback(
    async (item: AdminCatalogItem) => {
      setActionError(null);
      setActionLoadingId(item.id);
      try {
        await toggleMutation.mutateAsync({ id: item.id, is_active: !item.is_active });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to update item status.');
      } finally {
        setActionLoadingId(null);
      }
    },
    [toggleMutation],
  );

  const handleDelete = useCallback(
    async (item: AdminCatalogItem) => {
      if (item.redemption_count > 0) return;

      setActionError(null);
      setActionLoadingId(item.id);
      try {
        await deleteMutation.mutateAsync(item.id);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Unable to delete item.');
      } finally {
        setActionLoadingId(null);
      }
    },
    [deleteMutation],
  );

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-void flex items-center justify-center p-5">
        <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-6 text-center" data-testid="admin-access-denied">
          <FrameTicks />
          <Shield className="w-12 h-12 text-danger mx-auto mb-4" aria-hidden />
          <h2 className="type-novel text-2xl text-bone mb-2">Access Denied</h2>
          <p className="text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout title="Reward Catalog" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-8 pt-3 sm:px-6 sm:pt-5 lg:px-12">
        <header className="relative mb-4 border border-line-dark bg-surface-1 p-4 sm:mb-6 sm:p-6">
          <FrameTicks />
          <p className="type-instrument mb-3 flex items-center gap-2 text-bone-2">
            <Store className="h-4 w-4 shrink-0" aria-hidden />
            Admin / Store management
          </p>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
              <div className="min-w-0">
                <h1 className="type-novel text-[clamp(2rem,6vw,3.5rem)] text-bone">Reward <span className="type-editorial-alt">Catalog</span></h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-bone-2">
                  Manage store items, prices, and images. Deactivate items to retire them from the
                  storefront without losing redemption history.
                </p>
              </div>
            <button
              type="button"
              onClick={openCreate}
              className="cta-ember cta-shape-leaf inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border px-5 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              data-testid="add-catalog-item"
            >
              <Plus className="w-4 h-4" aria-hidden />
              Add item
            </button>
          </div>
          <nav className="mt-4 grid gap-2 border-t border-line-dark pt-3 text-sm sm:flex sm:flex-wrap" aria-label="Reward management">
            <Link
              to="/admin/redemption-fulfillment"
              className="inline-flex min-h-11 min-w-0 items-center gap-2 border border-line-dark bg-surface-2 px-3 py-2 text-bone transition-colors hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <Gift className="w-4 h-4 shrink-0" aria-hidden />
              Redemption fulfillment queue
            </Link>
            <Link
              to="/rewards-store"
              className="inline-flex min-h-11 items-center border border-line-dark px-3 py-2 text-bone-2 transition-colors hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              View employee storefront
            </Link>
          </nav>
        </header>

        {actionError ? (
          <p className="mb-4 border border-danger/40 bg-surface-1 p-4 text-sm text-danger" role="alert">
            {actionError}
          </p>
        ) : null}

        {error ? (
          <p className="border border-danger/40 bg-surface-1 p-4 text-sm text-danger" role="alert">
            Unable to load catalog. Please try again.
          </p>
        ) : isLoading ? (
          <div className="border border-line-light bg-paper text-ink [color-scheme:light]" data-testid="admin-catalog-loading" role="status" aria-label="Loading catalog">
            <div className="hidden h-12 items-center gap-6 border-b border-line-light bg-paper-2 px-4 md:flex" aria-hidden="true">
              <div className="h-3 w-1/3 bg-ink/15" />
              <div className="h-3 w-16 bg-ink/15" />
              <div className="h-3 flex-1 bg-ink/15" />
            </div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="border-b border-line-light p-4 last:border-0 motion-safe:animate-pulse" aria-hidden="true">
                <div className="flex min-h-11 items-center gap-3">
                  <div className="h-14 w-14 shrink-0 bg-ink/15 md:h-10 md:w-10" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 bg-ink/15 md:w-1/3" />
                    <div className="h-3 w-full bg-ink/10 md:w-2/3" />
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 md:hidden">
                  {[1, 2, 3].map((button) => <div key={button} className="h-11 border border-line-light bg-ink/5" />)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <AdminCatalogTable
            items={items}
            onEdit={openEdit}
            onToggleActive={handleToggleActive}
            onDelete={handleDelete}
            actionLoadingId={actionLoadingId}
          />
        )}

        <CatalogItemFormModal isOpen={formOpen} item={editingItem} onClose={closeForm} />
      </div>
    </DashboardLayout>
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}
