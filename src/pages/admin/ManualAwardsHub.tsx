import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Shield,
  Users,
  ScrollText,
  Plus,
  Pencil,
  Ban,
  Download,
  Loader2,
  ChevronDown,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import {
  useAwarderGrants,
  useGrantAwarder,
  useUpdateAwarderGrant,
  useRevokeAwarderGrant,
  useManualAwardsAuditLog,
} from '../../hooks/queries/useManualAwards';
import { useUsersQuery } from '../../hooks/queries/useUsersQuery';
import {
  MANUAL_AWARD_CATEGORIES,
  MANUAL_AWARD_CATEGORY_LABELS,
  type ManualAwardCategory,
  type PointAwarderGrantWithNames,
} from '../../types/manualAwards';
import { DataExporter, generateFilename } from '../../lib/exportUtils';
import type { ManualAwardAuditRow } from '../../types/manualAwards';

type HubTab = 'grants' | 'audit';

const DEFAULT_CAP = 25;
const DEFAULT_BUDGET = 500;

const FIELD = 'min-h-11 w-full min-w-0 [color-scheme:light] border border-line-light bg-paper px-3 py-2.5 text-base text-ink focus-visible:outline focus-visible:outline-ember disabled:border-dashed';
const LABEL = 'font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2';
const PRIMARY = 'cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-ember motion-reduce:transition-none disabled:border-dashed';
const SECONDARY = 'inline-flex min-h-11 items-center justify-center gap-2 border border-line-light bg-transparent px-4 py-2.5 text-sm font-semibold text-ink hover:border-ink/40 hover:bg-paper-2 focus-visible:outline focus-visible:outline-ember motion-reduce:transition-none disabled:border-dashed';
const PAPER = 'relative min-w-0 border border-line-light bg-paper p-4 text-ink sm:p-5 [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]';
const TABLE = 'block w-full table-fixed text-sm text-ink md:table [&_thead]:sr-only md:[&_thead]:not-sr-only [&_tbody]:block md:[&_tbody]:table-row-group [&_tbody>tr]:grid [&_tbody>tr]:grid-cols-2 md:[&_tbody>tr]:table-row [&_td]:block [&_td]:min-w-0 [&_td]:break-words md:[&_td]:table-cell [&_td]:before:mb-1 [&_td]:before:block [&_td]:before:font-mono [&_td]:before:text-[11px] [&_td]:before:uppercase [&_td]:before:tracking-[0.12em] [&_td]:before:text-ink-2 [&_td]:before:content-[attr(data-label)] md:[&_td]:before:hidden';

function FrameTicks() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-px !m-0 text-current">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Chicago',
  });
}

function ManageAwardersSection() {
  const { user } = useAuth();
  const { data: grants = [], isLoading, isError } = useAwarderGrants();
  const { data: users = [] } = useUsersQuery();
  const grantMutation = useGrantAwarder();
  const updateMutation = useUpdateAwarderGrant();
  const revokeMutation = useRevokeAwarderGrant();

  const [showGrantForm, setShowGrantForm] = useState(false);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantCap, setGrantCap] = useState(String(DEFAULT_CAP));
  const [grantBudget, setGrantBudget] = useState(String(DEFAULT_BUDGET));
  const [editingGrant, setEditingGrant] = useState<PointAwarderGrantWithNames | null>(null);
  const [editCap, setEditCap] = useState('');
  const [editBudget, setEditBudget] = useState('');

  const activeGrantUserIds = useMemo(
    () => new Set(grants.filter((g) => !g.revoked_at).map((g) => g.user_id)),
    [grants]
  );

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !grantUserId) return;

    if (activeGrantUserIds.has(grantUserId)) {
      const existing = grants.find((g) => g.user_id === grantUserId && !g.revoked_at);
      if (existing) {
        setEditingGrant(existing);
        setEditCap(String(existing.per_award_cap));
        setEditBudget(String(existing.monthly_budget));
        setShowGrantForm(false);
      }
      return;
    }

    await grantMutation.mutateAsync({
      userId: grantUserId,
      perAwardCap: parseInt(grantCap, 10),
      monthlyBudget: parseInt(grantBudget, 10),
      grantedBy: user.id,
    });
    setShowGrantForm(false);
    setGrantUserId('');
    setGrantCap(String(DEFAULT_CAP));
    setGrantBudget(String(DEFAULT_BUDGET));
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGrant) return;
    await updateMutation.mutateAsync({
      grantId: editingGrant.id,
      perAwardCap: parseInt(editCap, 10),
      monthlyBudget: parseInt(editBudget, 10),
    });
    setEditingGrant(null);
  };

  const handleRevoke = async (grant: PointAwarderGrantWithNames) => {
    if (!user?.id || grant.revoked_at) return;
    if (!window.confirm(`Revoke award authority for ${grant.awarder_name || grant.awarder_email}?`)) {
      return;
    }
    await revokeMutation.mutateAsync({ grantId: grant.id, revokedBy: user.id });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[68ch] text-sm text-bone-2">
          Grant manual award authority with per-award caps and monthly budgets.
        </p>
        <button
          type="button"
          onClick={() => setShowGrantForm((v) => !v)}
          className="inline-flex min-h-11 items-center justify-center gap-2 border border-line-dark bg-surface-1 px-4 py-2.5 text-sm font-semibold text-bone hover:bg-surface-2 hover:border-bone/40 focus-visible:outline focus-visible:outline-ember motion-reduce:transition-none"
        >
          <Plus className="w-4 h-4" aria-hidden />
          Grant awarder
        </button>
      </div>

      {showGrantForm && (
        <form
          onSubmit={handleGrant}
          className={PAPER + ' space-y-4'}
        >
          <FrameTicks />
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label htmlFor="grant-user" className={LABEL}>User</label>
              <div className="relative mt-1">
                <select
                  id="grant-user"
                  value={grantUserId}
                  onChange={(e) => setGrantUserId(e.target.value)}
                  required
                  className={FIELD + ' appearance-none pl-3 pr-9'}
                >
                  <option value="">Select user…</option>
                  {users.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.full_name || u.email}
                      {activeGrantUserIds.has(u.user_id) ? ' (active grant)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
              </div>
            </div>
            <div>
              <label htmlFor="grant-cap" className={LABEL}>Per-award cap</label>
              <input
                type="number"
                min={1}
                id="grant-cap"
                value={grantCap}
                onChange={(e) => setGrantCap(e.target.value)}
                required
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="grant-budget" className={LABEL}>Monthly budget</label>
              <input
                type="number"
                min={1}
                id="grant-budget"
                value={grantBudget}
                onChange={(e) => setGrantBudget(e.target.value)}
                required
                className={FIELD}
              />
            </div>
          </div>
          {grantUserId && activeGrantUserIds.has(grantUserId) && (
            <p role="alert" className="border-l-2 border-blueprint pl-3 text-sm text-ink-2">
              This user already has an active grant — submit will open edit instead.
            </p>
          )}
          <button
            type="submit"
            disabled={grantMutation.isPending}
            className={PRIMARY}
          >
            {grantMutation.isPending ? 'Saving…' : 'Create grant'}
          </button>
        </form>
      )}

      {editingGrant && (
        <form
          onSubmit={handleUpdate}
          className={PAPER + ' space-y-4'}
        >
          <FrameTicks />
          <p className="text-sm font-semibold text-ink">
            Edit grant: {editingGrant.awarder_name || editingGrant.awarder_email}
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-cap" className={LABEL}>Per-award cap</label>
              <input
                type="number"
                min={1}
                id="edit-cap"
                value={editCap}
                onChange={(e) => setEditCap(e.target.value)}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="edit-budget" className={LABEL}>Monthly budget</label>
              <input
                type="number"
                min={1}
                id="edit-budget"
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
                className={FIELD}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className={PRIMARY}
            >
              Save changes
            </button>
            <button
              type="button"
              onClick={() => setEditingGrant(null)}
              className={SECONDARY}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div role="status" aria-label="Loading" className="relative flex min-h-40 flex-col items-center justify-center gap-4 border border-line-dark bg-surface-2 p-5">
          <FrameTicks />
          <Loader2 className="w-6 h-6 text-bone" aria-hidden />
          <div aria-hidden className="w-full space-y-3"><div className="h-3 w-2/3 bg-bone/20" /><div className="h-3 w-full bg-bone/10" /><div className="h-3 w-5/6 bg-bone/10" /></div>
        </div>
      ) : isError ? (
        <p role="alert" className="border border-danger/50 bg-surface-1 p-4 text-sm text-danger">Failed to load grants.</p>
      ) : (
        <div className="relative min-w-0 border border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]">
          <FrameTicks />
          <table role="table" className={TABLE}>
            <thead role="rowgroup">
              <tr role="row" className="border-b border-line-light bg-paper-2 text-left font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
                <th scope="col" className="px-4 py-3">Awarder</th>
                <th scope="col" className="px-4 py-3">Cap</th>
                <th scope="col" className="px-4 py-3">Budget</th>
                <th scope="col" className="px-4 py-3">Granted</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-line-light">
              {grants.map((grant) => (
                <tr key={grant.id} role="row" className="border-b border-line-light last:border-b-0 hover:bg-paper-2">
                  <td role="cell" data-label="Awarder" className="px-4 py-3">
                    <p className="text-ink font-medium">{grant.awarder_name || 'Unknown'}</p>
                    <p className="text-xs text-ink-2">{grant.awarder_email}</p>
                  </td>
                  <td role="cell" data-label="Cap" className="px-4 py-3 text-ink tabular-nums">{grant.per_award_cap}</td>
                  <td role="cell" data-label="Budget" className="px-4 py-3 text-ink tabular-nums">{grant.monthly_budget}</td>
                  <td role="cell" data-label="Granted" className="px-4 py-3 text-ink-2 text-xs">
                    {formatDateTime(grant.granted_at)}
                    {grant.granted_by_name && (
                      <span className="block">by {grant.granted_by_name}</span>
                    )}
                  </td>
                  <td role="cell" data-label="Status" className="px-4 py-3">
                    {grant.revoked_at ? (
                      <span className="inline-flex border border-danger/40 px-2 py-1 font-mono text-[11px] text-ink">
                        Revoked {formatDateTime(grant.revoked_at)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 border border-line-light px-2 py-1 font-mono text-[11px] text-ink"><span aria-hidden className="h-1.5 w-1.5 bg-verdant-500" />Active</span>
                    )}
                  </td>
                  <td role="cell" data-label="Actions" className="px-4 py-3">
                    {!grant.revoked_at && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGrant(grant);
                            setEditCap(String(grant.per_award_cap));
                            setEditBudget(String(grant.monthly_budget));
                          }}
                          className="flex min-h-11 min-w-11 items-center justify-center border border-line-light text-ink hover:bg-paper-2 focus-visible:outline focus-visible:outline-ember"
                          aria-label="Edit grant"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevoke(grant)}
                          disabled={revokeMutation.isPending}
                          className="flex min-h-11 min-w-11 items-center justify-center border border-danger/40 text-danger hover:bg-danger/10 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                          aria-label="Revoke grant"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {grants.length === 0 && (
                <tr role="row">
                  <td colSpan={6} role="cell" className="col-span-2 px-4 py-8 text-center text-ink-2">
                    No awarder grants yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AuditLogSection() {
  const { user, fullName } = useAuth();
  const { data: users = [] } = useUsersQuery();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [category, setCategory] = useState<ManualAwardCategory | ''>('');
  const [awarderId, setAwarderId] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const { data, isLoading, isError } = useManualAwardsAuditLog({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    category: category || undefined,
    awarderId: awarderId || undefined,
    recipientId: recipientId || undefined,
    page,
    pageSize,
  });

  const rows = data?.rows ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const handleExportCsv = () => {
    const exporter = new DataExporter<ManualAwardAuditRow>();
    exporter.exportCSV({
      data: rows,
      columns: [
        { header: 'Date', key: 'created_at', format: (v) => formatDateTime(String(v)) },
        { header: 'Awarded By', key: 'awarded_by_name', format: (v, r) => String(v || r.awarded_by_email || '—') },
        { header: 'Recipient', key: 'recipient_name', format: (v, r) => String(v || r.recipient_email || '—') },
        { header: 'Amount', key: 'amount' },
        { header: 'Category', key: 'category', format: (v) => String(v || '—') },
        { header: 'Reason', key: 'reason', format: (v) => String(v || '—') },
      ],
      filename: generateFilename('manual-awards-audit'),
      metadata: {
        reportType: 'Manual Awards Audit Log',
        generatedAt: new Date(),
        exportedBy: fullName || user?.email || 'Admin',
        totalRecords: rows.length,
        filters: {
          dateFrom: dateFrom || 'all',
          dateTo: dateTo || 'all',
          category: category || 'all',
          awarderId: awarderId || 'all',
          recipientId: recipientId || 'all',
        },
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className={PAPER + ' grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
        <FrameTicks />
        <div>
          <label htmlFor="audit-from" className={LABEL}>From</label>
          <div className="relative mt-1">
            <input
              type="date"
              style={{ colorScheme: 'light' }}
              id="audit-from"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className={FIELD + ' pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0'}
            />
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
        <div>
          <label htmlFor="audit-to" className={LABEL}>To</label>
          <div className="relative mt-1">
            <input
              type="date"
              style={{ colorScheme: 'light' }}
              id="audit-to"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className={FIELD + ' pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0'}
            />
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
        <div>
          <label htmlFor="audit-category" className={LABEL}>Category</label>
          <div className="relative mt-1">
            <select
              id="audit-category"
              value={category}
              onChange={(e) => { setCategory(e.target.value as ManualAwardCategory | ''); setPage(1); }}
              className={FIELD + ' appearance-none pl-3 pr-9'}
            >
              <option value="">All categories</option>
              {MANUAL_AWARD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{MANUAL_AWARD_CATEGORY_LABELS[cat]}</option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
        <div>
          <label htmlFor="audit-awarder" className={LABEL}>Awarder</label>
          <div className="relative mt-1">
            <select
              id="audit-awarder"
              value={awarderId}
              onChange={(e) => { setAwarderId(e.target.value); setPage(1); }}
              className={FIELD + ' appearance-none pl-3 pr-9'}
            >
              <option value="">All awarders</option>
              {users.map((u) => (
                <option key={u.user_id} value={u.user_id}>{u.full_name || u.email}</option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
        <div>
          <label htmlFor="audit-recipient" className={LABEL}>Recipient</label>
          <div className="relative mt-1">
            <select
              id="audit-recipient"
              value={recipientId}
              onChange={(e) => { setRecipientId(e.target.value); setPage(1); }}
              className={FIELD + ' appearance-none pl-3 pr-9'}
            >
              <option value="">All recipients</option>
              {users.map((u) => (
                <option key={u.user_id} value={u.user_id}>{u.full_name || u.email}</option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className={SECONDARY}
          >
            <Download className="w-4 h-4" aria-hidden />
            Export CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-label="Loading" className="relative flex min-h-40 flex-col items-center justify-center gap-4 border border-line-dark bg-surface-2 p-5">
          <FrameTicks />
          <Loader2 className="w-6 h-6 text-bone" aria-hidden />
          <div aria-hidden className="w-full space-y-3"><div className="h-3 w-2/3 bg-bone/20" /><div className="h-3 w-full bg-bone/10" /><div className="h-3 w-5/6 bg-bone/10" /></div>
        </div>
      ) : isError ? (
        <p role="alert" className="border border-danger/50 bg-surface-1 p-4 text-sm text-danger">Failed to load audit log.</p>
      ) : (
        <>
          <div className="relative min-w-0 border border-line-light bg-paper text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]">
            <FrameTicks />
            <table role="table" className={TABLE}>
              <thead role="rowgroup">
                <tr role="row" className="border-b border-line-light bg-paper-2 text-left font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
                  <th scope="col" className="px-4 py-3">When</th>
                  <th scope="col" className="px-4 py-3">Awarded by</th>
                  <th scope="col" className="px-4 py-3">Recipient</th>
                  <th scope="col" className="px-4 py-3">Amt</th>
                  <th scope="col" className="px-4 py-3">Category</th>
                  <th scope="col" className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-line-light">
                {rows.map((row) => (
                  <tr key={row.id} role="row" className="border-b border-line-light last:border-b-0 hover:bg-paper-2">
                    <td role="cell" data-label="When" className="px-4 py-3 text-ink-2 text-xs">
                      {formatDateTime(row.created_at)}
                    </td>
                    <td role="cell" data-label="Awarded by" className="px-4 py-3">
                      <p className="text-ink">{row.awarded_by_name || '—'}</p>
                      <p className="text-xs text-ink-2">{row.awarded_by_email}</p>
                    </td>
                    <td role="cell" data-label="Recipient" className="px-4 py-3">
                      <p className="text-ink">{row.recipient_name || '—'}</p>
                      <p className="text-xs text-ink-2">{row.recipient_email}</p>
                    </td>
                    <td role="cell" data-label="Amt" className="px-4 py-3 font-mono font-semibold text-ink tabular-nums">+{row.amount}</td>
                    <td role="cell" data-label="Category" className="px-4 py-3 text-ink tabular-nums">
                      {row.category
                        ? MANUAL_AWARD_CATEGORY_LABELS[row.category as ManualAwardCategory] ?? row.category
                        : '—'}
                    </td>
                    <td role="cell" data-label="Reason" className="px-4 py-3 text-ink-2 col-span-2 md:max-w-xs md:truncate" title={row.reason ?? ''}>
                      {row.reason || '—'}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr role="row">
                    <td colSpan={6} role="cell" className="col-span-2 px-4 py-8 text-center text-ink-2">
                      No manual awards match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-bone-2">
              <span>
                Page {page} of {totalPages} ({totalCount} total)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex min-h-11 items-center justify-center border border-line-dark px-3 py-2 text-bone-2 hover:bg-surface-2 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex min-h-11 items-center justify-center border border-line-dark px-3 py-2 text-bone-2 hover:bg-surface-2 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ManualAwardsHub() {
  const { role } = useAuth();
  const [tab, setTab] = useState<HubTab>('grants');
  const reduceMotion = useReducedMotion();

  if (role !== 'admin') {
    return (
      <DashboardLayout title="Manual Awards">
        <div className="relative mx-auto flex min-h-[50vh] w-full max-w-[1320px] flex-col items-start justify-center px-5 py-8 sm:px-8">
          <Shield className="w-12 h-12 text-danger mb-4" aria-hidden />
          <h2 className="type-novel text-3xl text-bone mb-2">Access Denied</h2>
          <p className="text-bone-2">Admin access required.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Manual Awards">
      <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-8 pt-4 text-bone sm:px-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 1, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative mb-6 border border-line-dark bg-surface-1 p-5 sm:p-8"
        >
          <FrameTicks />
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Recognition / Administration</p>
          <h1 className="type-novel text-[clamp(2rem,6vw,3.75rem)] text-bone">Manual Point <span className="type-editorial-alt">Awards</span></h1>
          <p className="mt-4 max-w-[68ch] text-sm leading-relaxed text-bone-2">
            Manage awarder grants and review the manual award audit trail.
          </p>
        </motion.div>

        <div className="mb-6 grid grid-cols-2 gap-2 border border-line-dark bg-surface-1 p-1.5">
          <button
            type="button"
            onClick={() => setTab('grants')}
            className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 border px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-ember sm:px-4 sm:text-sm motion-reduce:transition-none ${tab === 'grants'
                ? 'border-ember bg-ember/10 text-ember'
                : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone'
              }`}
          >
            <Users className="w-4 h-4" aria-hidden />
            Manage Awarders
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 border px-2 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-ember sm:px-4 sm:text-sm motion-reduce:transition-none ${tab === 'audit'
                ? 'border-ember bg-ember/10 text-ember'
                : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone'
              }`}
          >
            <ScrollText className="w-4 h-4" aria-hidden />
            Audit Log
          </button>
        </div>

        {tab === 'grants' ? <ManageAwardersSection /> : <AuditLogSection />}
      </div>
    </DashboardLayout>
  );
}
