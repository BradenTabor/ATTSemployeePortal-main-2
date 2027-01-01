import { useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkerQualifications, useUpdateQualification } from '../../hooks/queries/useWorkerQualifications';
import type { ElectricalQualificationLevel } from '../../types/electricalQualification';
import { QUALIFICATION_LABELS } from '../../types/electricalQualification';
import { toast } from '../../lib/toast';
import { logger } from '../../lib/logger';
import { ChevronDown, Loader2 } from 'lucide-react';

const LEVELS: ElectricalQualificationLevel[] = [
  'unqualified',
  'line_clearance_tree_trimmer',
  'qualified_269',
];

const SELECT = 'min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-3 pl-3 pr-9 text-base text-ink [color-scheme:light] focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember';

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px ${paper ? 'text-ink/50' : 'text-bone-2'}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function WorkerQualifications() {
  const { user, role } = useAuth();
  const [filterLevel, setFilterLevel] = useState<ElectricalQualificationLevel | undefined>();
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const canAccess = role === 'admin' || role === 'safety_officer';
  const { data: workers, isLoading, error } = useWorkerQualifications(filterLevel, {
    enabled: canAccess,
  });
  const updateQual = useUpdateQualification();

  if (role !== 'admin' && role !== 'safety_officer') {
    return (
      <DashboardLayout title="Worker Qualifications" pageHeading>
        <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 py-6 sm:px-8 sm:py-8">
          <div role="alert" className="relative flex min-h-[50vh] items-center border border-danger/50 bg-void p-5 sm:p-8">
            <FrameTicks />
            <p className="text-danger">Access Denied — admin or safety officer role required.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const handleChange = async (userId: string, newLevel: ElectricalQualificationLevel) => {
    if (!user?.id) {
      toast.error('You must be signed in to update qualifications.');
      return;
    }
    setEditingUserId(userId);
    try {
      await updateQual.mutateAsync({
        userId,
        level: newLevel,
        adminAuthUserId: user.id,
      });
      toast.success('Qualification updated.');
      setEditingUserId(null);
    } catch (e) {
      logger.error('Failed to update qualification', { error: e, userId });
      toast.error('Failed to update qualification.');
      setEditingUserId(null);
    }
  };

  return (
    <DashboardLayout title="Worker Qualifications" pageHeading>
      <div className="min-h-screen min-w-0 bg-void text-bone">
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 py-6 pb-24 sm:px-8 sm:py-8 sm:pb-24">
        <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
          <FrameTicks />
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">01 / Worker Qualifications</p>
          <h1 className="type-novel break-words text-[clamp(2rem,5vw,4rem)] text-bone">
            Worker <span className="type-editorial italic">Qualifications</span>
          </h1>
          <p className="mt-4 max-w-[68ch] text-sm text-bone-2">
            OSHA 1910.269(r) electrical qualification levels. Filter and edit inline.
          </p>
        </header>

        <label className="flex min-w-0 flex-col gap-3 border-y border-line-dark py-4 sm:flex-row sm:items-center">
          <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Filter:</span>
          <span className="relative block w-full min-w-0 sm:max-w-md">
          <select
            value={filterLevel ?? ''}
            onChange={(e) =>
              setFilterLevel((e.target.value || undefined) as ElectricalQualificationLevel | undefined)
            }
            className={SELECT}
          >
            <option value="">All levels</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {QUALIFICATION_LABELS[l]}
              </option>
            ))}
          </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="relative break-words border border-danger/50 bg-surface-1 px-5 py-4 text-sm text-danger"
            data-testid="worker-qualifications-error"
          >
            <FrameTicks />
            {(error as Error)?.message ?? 'Failed to load workers.'}
          </div>
        )}

        {isLoading ? (
          <div role="status" className="relative space-y-4 border border-line-dark bg-surface-1 p-5 sm:p-6" data-testid="worker-qualifications-skeleton">
            <FrameTicks />
            <span className="sr-only">Loading worker qualifications…</span>
            <div aria-hidden="true" className="space-y-3">
              {Array.from({ length: 10 }, (_, row) => (
                <div key={row} className="grid grid-cols-2 gap-4 border-b border-line-dark pb-3 lg:grid-cols-5">
                  {Array.from({ length: 5 }, (_, column) => (
                    <div key={column} className={`h-6 bg-bone/15 ${column > 1 ? 'hidden lg:block' : ''}`} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : !workers?.length && !error ? (
          <div
            className="relative border border-line-dark bg-surface-1 px-5 py-10 text-bone-2 sm:p-8"
            data-testid="worker-qualifications-empty"
          >
            <FrameTicks />
            <p className="type-novel text-xl text-bone">No workers match the current filter.</p>
            <p className="mt-3 text-sm">Change the filter or ensure users exist in the system.</p>
          </div>
        ) : (
          <>
            <div
              className="relative hidden min-w-0 rounded-none border border-line-light bg-paper text-ink lg:block"
              data-testid="worker-qualifications-table"
            >
              <FrameTicks paper />
              <div className="min-w-0">
                <table className="w-full table-fixed text-left text-sm">
                  <thead>
                    <tr className="border-b border-line-light font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                      <th scope="col" className="w-[18%] px-4 py-4 font-medium">Name</th>
                      <th scope="col" className="w-[12%] px-4 py-4 font-medium">Role</th>
                      <th scope="col" className="w-[34%] px-4 py-4 font-medium">Electrical Qualification</th>
                      <th scope="col" className="w-[18%] px-4 py-4 font-medium">Qualification Date</th>
                      <th scope="col" className="w-[18%] px-4 py-4 font-medium">Verified By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(workers ?? []).map((w) => (
                      <tr key={w.user_id} className="border-b border-line-light bg-paper hover:bg-ink/5">
                        <td className="break-words px-4 py-3 font-medium text-ink [overflow-wrap:anywhere]">{w.full_name ?? '—'}</td>
                        <td className="break-words px-4 py-3 text-ink-2 [overflow-wrap:anywhere]">{w.role ?? '—'}</td>
                        <td className="px-4 py-3">
                          {editingUserId === w.user_id ? (
                            <span role="status" className="flex min-h-11 items-center gap-2 text-ink-2">
                              <Loader2 className="h-4 w-4 animate-spin text-ink-2 motion-reduce:animate-none" aria-hidden />
                              Saving…
                            </span>
                          ) : (
                            <div className="relative min-w-0">
                            <select
                              value={w.electrical_qualification_level}
                              onChange={(e) =>
                                handleChange(
                                  w.user_id,
                                  e.target.value as ElectricalQualificationLevel
                                )
                              }
                              aria-label={`Update qualification for ${w.full_name ?? 'worker'}`}
                              className={SELECT}
                            >
                              {LEVELS.map((l) => (
                                <option key={l} value={l}>
                                  {QUALIFICATION_LABELS[l]}
                                </option>
                              ))}
                            </select>
                              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                            </div>
                          )}
                        </td>
                        <td className="break-words px-4 py-3 font-mono text-[11px] tabular-nums text-ink-2">
                          {w.electrical_qualification_date ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-ink-2">
                          <span className="inline-flex min-h-7 items-center border border-line-light px-2 py-1 font-mono text-[11px]">
                            {w.electrical_qualification_verified_by ? 'Recorded' : '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="space-y-4 lg:hidden" data-testid="worker-qualifications-cards">
              {(workers ?? []).map((w) => (
                <div
                  key={w.user_id}
                  className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5"
                >
                  <FrameTicks paper />
                  <p className="break-words text-lg font-medium text-ink [overflow-wrap:anywhere]">{w.full_name ?? '—'}</p>
                  <p className="mt-1 break-words font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2 [overflow-wrap:anywhere]">{w.role ?? '—'}</p>
                  <div className="mt-4 border-t border-line-light pt-4">
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Qualification: </span>
                    {editingUserId === w.user_id ? (
                      <span role="status" className="flex min-h-11 items-center gap-2 text-sm text-ink-2">
                        <Loader2 className="h-4 w-4 animate-spin text-ink-2 motion-reduce:animate-none" aria-hidden />
                        Saving…
                      </span>
                    ) : (
                      <div className="relative mt-2 min-w-0">
                      <select
                        value={w.electrical_qualification_level}
                        onChange={(e) =>
                          handleChange(w.user_id, e.target.value as ElectricalQualificationLevel)
                        }
                        aria-label={`Update qualification for ${w.full_name ?? 'worker'}`}
                        className={SELECT}
                      >
                        {LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {QUALIFICATION_LABELS[l]}
                          </option>
                        ))}
                      </select>
                        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                      </div>
                    )}
                  </div>
                  <p className="mt-4 flex flex-wrap items-center gap-1 border-t border-line-light pt-4 font-mono text-[11px] tabular-nums text-ink-2">
                    Date: {w.electrical_qualification_date ?? '—'} ·{' '}
                    <span className="border border-line-light px-2 py-1">{w.electrical_qualification_verified_by ? 'Verified' : 'Not verified'}</span>
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      </div>
    </DashboardLayout>
  );
}
