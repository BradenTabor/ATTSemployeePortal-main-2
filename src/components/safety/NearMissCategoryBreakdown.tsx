/**
 * NearMissCategoryBreakdown — Near-miss count by category (horizontal bar chart)
 */

import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Loader2, AlertTriangle, Layers } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useDashboardCardTheme } from '../../contexts/dashboardCardTheme';
import { startOfQuarter, endOfQuarter } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const TZ = 'America/Chicago';

const CATEGORY_LABELS: Record<string, string> = {
  fall_hazard: 'Fall Hazard',
  struck_by: 'Struck By',
  electrical: 'Electrical',
  caught_in: 'Caught In',
  vehicle: 'Vehicle',
  environmental: 'Environmental',
  ergonomic: 'Ergonomic',
  other: 'Other',
};

const CATEGORY_COLORS: Record<string, string> = {
  fall_hazard: '#00A1FF',
  struck_by: '#00A1FF',
  electrical: '#00A1FF',
  caught_in: '#00A1FF',
  vehicle: '#00A1FF',
  environmental: '#00A1FF',
  ergonomic: '#00A1FF',
  other: '#00A1FF',
};

interface IncidentRow {
  near_miss_data: { category?: string } | null;
}

export default function NearMissCategoryBreakdown() {
  const { cardClass } = useDashboardCardTheme();
  const { start, end } = useMemo(() => {
    const now = toZonedTime(new Date(), TZ);
    const qStart = startOfQuarter(now);
    const qEnd = endOfQuarter(now);
    return {
      start: qStart.toISOString().slice(0, 10),
      end: qEnd.toISOString().slice(0, 10),
    };
  }, []);

  const { data: incidents, isLoading, error } = useQuery({
    queryKey: ['near_miss_category', start, end],
    queryFn: async () => {
      const { data, error: e } = await supabase
        .from('safety_incidents')
        .select('near_miss_data')
        .eq('severity', 'near_miss')
        .gte('incident_date', start)
        .lte('incident_date', end);
      if (e) throw new Error(e.message);
      return (data ?? []) as IncidentRow[];
    },
    staleTime: 1000 * 60 * 5,
  });

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of incidents ?? []) {
      const cat = (i.near_miss_data?.category ?? 'other') as string;
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return map;
  }, [incidents]);

  const maxCount = useMemo(() => {
    if (byCategory.size === 0) return 1;
    return Math.max(...Array.from(byCategory.values()));
  }, [byCategory]);

  const sorted = useMemo(() => {
    return Array.from(byCategory.entries()).sort((a, b) => b[1] - a[1]);
  }, [byCategory]);

  if (isLoading) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`}>
        <FrameTicks />
        <header className="mb-5 border-b border-line-dark pb-4"><p className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2"><Layers aria-hidden className="h-4 w-4" />This quarter</p><h3 className="type-novel text-2xl text-bone">Near-Miss by <span className="type-editorial-alt">Category</span></h3></header>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none text-bone" aria-hidden />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`}>
        <FrameTicks />
        <header className="mb-5 border-b border-line-dark pb-4"><p className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2"><Layers aria-hidden className="h-4 w-4" />This quarter</p><h3 className="type-novel text-2xl text-bone">Near-Miss by <span className="type-editorial-alt">Category</span></h3></header>
        <div role="alert" className="flex items-center gap-2 py-4 text-danger text-sm break-words">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{error.message}</span>
        </div>
      </div>
    );
  }

  if (sorted.length === 0) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`}>
        <FrameTicks />
        <header className="mb-5 border-b border-line-dark pb-4"><p className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2"><Layers aria-hidden className="h-4 w-4" />This quarter</p><h3 className="type-novel text-2xl text-bone">Near-Miss by <span className="type-editorial-alt">Category</span></h3></header>
        <p className="text-sm text-bone-2 py-4">No near-misses reported this quarter.</p>
      </div>
    );
  }

  return (
    <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`}>
        <FrameTicks />
      <header className="mb-5 border-b border-line-dark pb-4"><p className="mb-2 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2"><Layers aria-hidden className="h-4 w-4" />This quarter</p><h3 className="type-novel text-2xl text-bone">Near-Miss by <span className="type-editorial-alt">Category</span></h3></header>
      <div className="flex flex-col gap-2">
        {sorted.map(([cat, count]) => {
          const widthPct = maxCount > 0 ? (count / maxCount) * 100 : 0;
          return (
            <div key={cat} className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-bone-2 w-24 flex-shrink-0">
                {CATEGORY_LABELS[cat] ?? cat}
              </span>
              <div
                className="flex h-6 min-w-0 rounded-none overflow-hidden border border-line-dark bg-void flex-1 max-w-[140px]"
                style={{ minWidth: 20 }}
                role="img"
                aria-label={`${CATEGORY_LABELS[cat] ?? cat}: ${count}`}
              >
                <div
                  style={{
                    width: `${widthPct}%`,
                    minWidth: count > 0 ? 4 : 0,
                    height: '100%',
                    backgroundColor: CATEGORY_COLORS[cat] ?? '#00A1FF',
                  }}
                  title={`${count}`}
                />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-bone w-6 text-right">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
