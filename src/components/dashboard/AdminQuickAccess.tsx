/**
 * AdminQuickAccess — hairline command rail of the highest-value admin
 * destinations. Three instrument links on a single slab.
 */

import { Link } from 'react-router-dom';
import { Users, ShieldCheck, Activity, ArrowUpRight, type LucideIcon } from 'lucide-react';

interface QuickLink {
  to: string;
  label: string;
  desc: string;
  icon: LucideIcon;
}

const LINKS: QuickLink[] = [
  { to: '/admin/users', label: 'Users & Activity', desc: 'Accounts & engagement', icon: Users },
  { to: '/admin/safety-compliance', label: 'Safety & Compliance', desc: 'Analytics & audits', icon: ShieldCheck },
  { to: '/admin/telemetry', label: 'Telemetry', desc: 'Metrics & system health', icon: Activity },
];

export default function AdminQuickAccess() {
  return (
    <nav className="relative grid grid-cols-1 rounded-none border border-line-dark bg-surface-1 before:pointer-events-none before:absolute before:-left-px before:-top-px before:z-10 before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2 after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2 xl:grid-cols-3" aria-label="Quick access">
      {LINKS.map((link, index) => {
        const Icon = link.icon;
        return (
          <Link
            key={link.to}
            to={link.to}
            className={
              'group relative flex min-h-[88px] items-center gap-3 rounded-none px-5 py-5 transition-colors duration-150 ease-canopy ' +
              'hover:bg-surface-2 focus:outline-none motion-reduce:transition-none ' +
              'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-verdant-500 ' +
              (index > 0 ? 'border-t border-line-dark xl:border-l xl:border-t-0' : '')
            }
          >
            <span className="type-instrument text-bone-2">{String(index + 1).padStart(2, '0')}</span>
            <Icon className="h-4 w-4 shrink-0 text-bone-2 group-hover:text-verdant-500" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-tight text-bone">{link.label}</span>
              <span className="mt-1 block text-[13px] leading-snug text-bone-2">{link.desc}</span>
            </span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-bone-2 transition-transform duration-150 ease-canopy group-hover:translate-x-1 group-hover:text-verdant-500 motion-reduce:transform-none motion-reduce:transition-none"
              aria-hidden
            />
          </Link>
        );
      })}
    </nav>
  );
}
