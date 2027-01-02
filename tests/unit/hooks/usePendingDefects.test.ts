/**
 * Pending defects feed the mechanic dashboard. A failed query used to be
 * swallowed and shown as an empty list, i.e. "no defects".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const results: Record<string, { data: unknown; error: unknown }> = {};
const selects: Record<string, string> = {};
vi.mock('../../../src/lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ['gte', 'order', 'limit', 'in']) q[m] = () => q;
      q.select = (cols: string) => { selects[table] = cols; return q; };
      q.then = (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(results[table]).then(ok, bad);
      return q;
    },
  },
}));

import { fetchPendingDefects } from '../../../src/hooks/mechanic/usePendingDefects';

const dvir = { id: 'd1', truck_number: 'B132', vehicle_trailer_checklist: { service_brakes: 'F', horn: 'P' }, aerial_checklist: null, created_at: '2027-01-01T12:00:00Z', user_id: 'u1' };

describe('fetchPendingDefects', () => {
  beforeEach(() => {
    results.dvir_reports = { data: [dvir], error: null };
    results.daily_equipment_inspections = { data: [], error: null };
    results.app_users = { data: [{ user_id: 'u1', full_name: 'Pat Crew' }], error: null };
  });

  it('reports a failed brake item as critical with the reporter name', async () => {
    const s = await fetchPendingDefects();
    expect(s).toMatchObject({ total: 1, critical: 1 });
    expect(s.items[0]).toMatchObject({ truck_number: 'B132', reporter_name: 'Pat Crew', severity: 'critical' });
  });

  it('does not embed app_users (no such relationship exists)', async () => {
    await fetchPendingDefects();
    expect(selects.dvir_reports).not.toContain('app_users');
    expect(selects.daily_equipment_inspections).not.toContain('app_users');
  });

  it.each(['dvir_reports', 'daily_equipment_inspections'])('surfaces a failed %s query instead of "no defects"', async (t) => {
    results[t] = { data: null, error: new Error('PGRST200') };
    await expect(fetchPendingDefects()).rejects.toThrow('PGRST200');
  });

  it('keeps the defect when names cannot be read', async () => {
    results.app_users = { data: null, error: new Error('rls') };
    const s = await fetchPendingDefects();
    expect(s.total).toBe(1);
    expect(s.items[0].reporter_name).toBe('Unknown');
  });
});
