/**
 * AdminKpiBand — "At a glance" instrument rail for the admin Command Canopy.
 *
 * Four instrument cells: numbers count up once on mount inside a restrained
 * cascade (reduced-motion safe). Each cell is a full-size tap target that
 * routes to the relevant admin surface.
 */

import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Users, ClipboardCheck, AlertTriangle, Inbox, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { useMotionConfig, useCountUp } from '../../motion';
import { useAdminOverviewStats } from '../../hooks/queries/useAdminOverviewStats';

interface AdminKpiBandProps {
  /** Pending contact requests — already loaded by the page. */
  pendingRequests: number;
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
  'group relative flex h-full min-h-[160px] w-full min-w-0 flex-col justify-between rounded-none border border-line-dark ' +
  'bg-surface-2 p-4 text-left transition-colors duration-[250ms] ease-canopy sm:p-5 ' +
  'hover:border-ember hover:bg-surface-3 ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ' +
  'before:pointer-events-none before:absolute before:-left-px before:-top-px before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2 ' +
  'after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2';

function CellInner({ cell, index }: { cell: KpiCell; index: number }) {
  const Icon = cell.icon;
  const hot = cell.alert && cell.display > 0;
  return (
    <>
      <div className="flex items-start justify-between">
        <span className="type-instrument text-bone-2">
          {String(index + 1).padStart(2, '0')}
          {cell.qualifier && <span> / {cell.qualifier}</span>}
        </span>
        <span className={hot ? 'text-ember' : 'text-bone-2'}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
      <div className="mt-3">
        <div className="h-[clamp(2.5rem,4vw,3.5rem)]">
          {cell.loading ? (
            <div className="h-full w-16 bg-surface-3" />
          ) : (
            <p className="font-mono text-[clamp(2.5rem,4vw,3.5rem)] font-medium leading-none tracking-[-0.06em] tabular-nums text-bone">
              {cell.display.toLocaleString()}
            </p>
          )}
        </div>
        <div className="mt-3 flex min-h-8 items-start justify-between gap-1">
          <p className="type-instrument text-bone-2 [letter-spacing:0.04em] xl:[letter-spacing:0.12em]">{cell.label}</p>
          {(cell.to || cell.onClick) && <ArrowUpRight
            className="ml-1 h-3.5 w-3.5 shrink-0 text-bone-2 transition-colors duration-150 group-hover:text-ember motion-reduce:transition-none"
            aria-hidden
          />}
        </div>
      </div>
    </>
  );
}

export default function AdminKpiBand({ pendingRequests, onShowRequests }: AdminKpiBandProps) {
  const { variants } = useMotionConfig();
  const reduce = useReducedMotion();
  const { data: stats, isLoading } = useAdminOverviewStats();

  const usersCount = useCountUp(isLoading ? null : stats?.totalUsers ?? 0, { durationMs: 900 });
  const capaCount = useCountUp(isLoading ? null : stats?.openCorrectiveActions ?? 0, { durationMs: 900 });
  const incidentsCount = useCountUp(isLoading ? null : stats?.incidentsYtd ?? 0, { durationMs: 900 });
  const requestsCount = useCountUp(pendingRequests, { durationMs: 900 });

  const cells: KpiCell[] = [
    { key: 'users', label: 'Team', display: reduce ? stats?.totalUsers ?? 0 : usersCount, loading: isLoading, icon: Users, to: '/admin/users' },
    { key: 'capa', label: 'Open actions', display: reduce ? stats?.openCorrectiveActions ?? 0 : capaCount, loading: isLoading, icon: ClipboardCheck, to: '/admin/safety-compliance', alert: true },
    { key: 'incidents', label: 'Incidents', qualifier: 'YTD', display: reduce ? stats?.incidentsYtd ?? 0 : incidentsCount, loading: isLoading, icon: AlertTriangle, to: '/admin/safety-compliance' },
    { key: 'requests', label: 'Requests', display: reduce ? pendingRequests : requestsCount, loading: false, icon: Inbox, onClick: onShowRequests, alert: true },
  ];

  return (
    <motion.div
      className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      variants={variants.staggerContainer}
      initial={reduce ? false : 'hidden'}
      animate="visible"
    >
      {cells.map((cell, i) => (
        <motion.div
          key={cell.key}
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.55, ease: [0.2, 0.7, 0.2, 1], delay: reduce ? 0 : i * 0.07 }}
        >
          {cell.to ? (
            <Link to={cell.to} className={CELL_CLASS} aria-label={`${cell.label}${cell.qualifier ? ` ${cell.qualifier}` : ''}: ${cell.display}`}>
              <CellInner cell={cell} index={i} />
            </Link>
          ) : cell.onClick ? (
            <button type="button" onClick={cell.onClick} className={CELL_CLASS} aria-label={`${cell.label}${cell.qualifier ? ` ${cell.qualifier}` : ''}: ${cell.display}`}>
              <CellInner cell={cell} index={i} />
            </button>
          ) : (
            <div className={CELL_CLASS} aria-label={`${cell.label}: ${cell.display}`}>
              <CellInner cell={cell} index={i} />
            </div>
          )}
        </motion.div>
      ))}
    </motion.div>
  );
}
