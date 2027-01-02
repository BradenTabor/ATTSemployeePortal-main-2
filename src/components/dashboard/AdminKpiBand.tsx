/**
 * AdminKpiBand — "At a glance" instrument rail for the admin Command Canopy.
 *
 * Four instrument cells: authoritative numbers inside a restrained entrance
 * cascade (reduced-motion safe). Each cell is a full-size tap target that
 * routes to the relevant admin surface.
 */

import { useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Users, ClipboardCheck, AlertTriangle, Inbox, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { useAdminOverviewStats } from '../../hooks/queries/useAdminOverviewStats';

interface AdminKpiBandProps {
  /** Pending contact requests — already loaded by the page. */
  pendingRequests: number;
  pendingRequestsLoading?: boolean;
  /** Jump to the Contact Requests section. */
  onShowRequests?: () => void;
}

interface KpiCell {
  key: string;
  label: string;
  display: number;
  loading: boolean;
  icon: LucideIcon;
  to?: string;
  onClick?: () => void;
  /** Cell reads as "attention" when non-zero */
  alert?: boolean;
  /** Short time-window qualifier shown beside the index (e.g. "YTD"). */
  qualifier?: string;
}

const CELL_CLASS =
  'anim-lift group relative flex h-full min-h-[112px] w-full min-w-0 flex-col justify-between rounded-none border border-line-dark ' +
  'bg-surface-2 p-3 text-left duration-[250ms] ease-canopy sm:min-h-[160px] sm:p-5 motion-reduce:!transform-none ' +
  'hover:border-ember hover:bg-surface-3 ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ' +
  'before:pointer-events-none before:absolute before:-left-px before:-top-px before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2 ' +
  'after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2';

function CellInner({ cell, index }: { cell: KpiCell; index: number }) {
  const Icon = cell.icon;
  const hot = cell.alert && cell.display > 0;
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-bone-2" />
      <span aria-hidden className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b border-l border-bone-2" />
      <div className="flex items-start justify-between">
        <span className="type-instrument text-[11px] text-bone-2">
          {String(index + 1).padStart(2, '0')}
          {cell.qualifier && <span> / {cell.qualifier}</span>}
        </span>
        <span className={hot ? 'text-ember' : 'text-bone-2'}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
      <div className="mt-2 sm:mt-3">
        <div className="min-h-7 sm:min-h-10">
          {cell.loading ? (
            <div className="h-7 w-16 bg-bone/15 sm:h-10" />
          ) : (
            <p className={`type-numeric leading-none text-bone [overflow-wrap:anywhere] ${cell.display >= 10000 ? 'text-[1.25rem] sm:text-[2rem]' : 'text-[clamp(1.625rem,7vw,1.875rem)] sm:text-[2.5rem]'}`}>
              {cell.display.toLocaleString()}
            </p>
          )}
        </div>
        <div className="mt-2 flex items-start justify-between gap-1 sm:mt-3 sm:min-h-8">
          <p className="text-[13px] font-medium leading-5 text-bone-2">{cell.label}</p>
          {(cell.to || cell.onClick) && <ArrowUpRight
            className="ml-1 h-3.5 w-3.5 shrink-0 text-bone-2 transition-colors duration-150 group-hover:text-ember motion-reduce:transition-none"
            aria-hidden
          />}
        </div>
      </div>
    </>
  );
}

export default function AdminKpiBand({ pendingRequests, pendingRequestsLoading = false, onShowRequests }: AdminKpiBandProps) {
  const reduce = useReducedMotion();
  const { data: stats, isLoading } = useAdminOverviewStats();

  const cells: KpiCell[] = [
    { key: 'users', label: 'Team', display: stats?.totalUsers ?? 0, loading: isLoading, icon: Users, to: '/admin/users' },
    { key: 'capa', label: 'Open actions', display: stats?.openCorrectiveActions ?? 0, loading: isLoading, icon: ClipboardCheck, to: '/admin/safety-compliance', alert: true },
    { key: 'incidents', label: 'Incidents', qualifier: 'YTD', display: stats?.incidentsYtd ?? 0, loading: isLoading, icon: AlertTriangle, to: '/admin/safety-compliance' },
    { key: 'requests', label: 'Requests', display: pendingRequests, loading: pendingRequestsLoading, icon: Inbox, onClick: onShowRequests, alert: true },
  ];

  return (
    <div className={`mx-auto grid w-full min-w-0 max-w-[1320px] grid-cols-2 gap-3 xl:grid-cols-4 ${reduce ? '' : 'anim-stagger'}`}>
      {cells.map((cell, i) => (
        <div key={cell.key} className="min-w-0">
          {cell.to ? (
            <Link to={cell.to} className={CELL_CLASS} aria-busy={cell.loading} aria-label={`${cell.label}${cell.qualifier ? ` ${cell.qualifier}` : ''}: ${cell.loading ? 'loading' : cell.display}`}>
              <CellInner cell={cell} index={i} />
            </Link>
          ) : cell.onClick ? (
            <button type="button" onClick={cell.onClick} className={CELL_CLASS} aria-busy={cell.loading} aria-label={`${cell.label}${cell.qualifier ? ` ${cell.qualifier}` : ''}: ${cell.loading ? 'loading' : cell.display}`}>
              <CellInner cell={cell} index={i} />
            </button>
          ) : (
            <div className={CELL_CLASS} aria-busy={cell.loading} aria-label={`${cell.label}: ${cell.loading ? 'loading' : cell.display}`}>
              <CellInner cell={cell} index={i} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
