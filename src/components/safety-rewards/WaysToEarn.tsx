import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Sparkles, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDashboardCardTheme } from '../../contexts/dashboardCardTheme';
import {
  WAYS_TO_EARN_CATEGORY_LABELS,
  WAYS_TO_EARN_CATEGORY_ORDER,
  getRulesByCategory,
} from './waysToEarnRules';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

interface WaysToEarnProps {
  className?: string;
}

function PointsBadge({ points }: { points: number }) {
  return (
    <span className="inline-flex items-baseline gap-0.5 shrink-0 tabular-nums">
      <span className="font-mono text-base font-semibold text-ink sm:text-lg">{points}</span>
      <span className="font-mono text-[11px] uppercase text-ink-2">pt{points === 1 ? '' : 's'}</span>
    </span>
  );
}

export default function WaysToEarn({ className }: WaysToEarnProps) {
  const shouldReduce = useReducedMotion();
  useDashboardCardTheme();

  return (
    <motion.section
      aria-labelledby="ways-to-earn-heading"
      initial={shouldReduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className={cn(
        'relative mx-auto w-full min-w-0 max-w-[1320px] overflow-hidden rounded-none border border-line-dark bg-surface-1 text-bone',
        className,
      )}
    >
      <FrameTicks />
      <div className="border-b border-line-dark px-5 py-5 sm:px-8">
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-dark bg-surface-2"
            aria-hidden="true"
          >
            <Sparkles className="w-4 h-4 text-bone-2" />
          </div>
          <div className="min-w-0">
            <h2
              id="ways-to-earn-heading"
              className="type-novel text-2xl leading-snug text-bone"
            >
              Ways to <span className="type-editorial-alt">Earn</span>
            </h2>
            <p className="mt-2 text-sm text-bone-2">
              Safety points you can earn across daily work, reporting, and certifications.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-6 px-5 py-5 sm:px-8">
        {WAYS_TO_EARN_CATEGORY_ORDER.map((category) => {
          const rules = getRulesByCategory(category);

          return (
            <div key={category}>
              <h3 className="type-instrument mb-3 text-bone-2">
                {WAYS_TO_EARN_CATEGORY_LABELS[category]}
              </h3>
              <ul className="space-y-2" aria-label={WAYS_TO_EARN_CATEGORY_LABELS[category]}>
                {rules.map((rule) => (
                  <li
                    key={rule.id}
                    className="rounded-none border border-line-light bg-paper p-3 text-ink sm:p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">{rule.name}</p>
                        <p className="mt-1 text-sm leading-relaxed text-ink-2">
                          {rule.description}
                        </p>
                        {rule.caveat ? (
                          <p className="text-xs text-ink-2 mt-1.5 leading-relaxed">
                            {rule.caveat}
                          </p>
                        ) : null}
                      </div>
                      <PointsBadge points={rule.points} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="border-t border-line-dark px-5 py-2 sm:px-8">
        <Link
          to="/my-points"
          className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm text-bone-2 transition-colors hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        >
          <span>View your points balance & activity</span>
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden />
        </Link>
      </div>
    </motion.section>
  );
}
