import { memo, useCallback, useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface SegmentTab {
  id: string;
  label: string;
  icon: ReactNode;
  /** Short label for mobile view */
  shortLabel?: string;
  /** Optional badge count to display */
  badgeCount?: number;
  /** Show notification dot instead of count */
  hasNotification?: boolean;
}


interface AdminSegmentedControlProps {
  tabs: SegmentTab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
  /** Storage key for localStorage persistence */
  storageKey?: string;
  /** Size variant */
  size?: 'default' | 'large';
}

const badgeVariants = {
  initial: { scale: 0, opacity: 0 },
  animate: { scale: 1, opacity: 1, transition: { duration: 0.14 } },
  exit: { scale: 0, opacity: 0, transition: { duration: 0.12 } },
};

/**
 * AdminSegmentedControl — CANOPY / ORBITAL tab strip.
 *
 * Mobile: equal-width grid so every tab (e.g. Jobs / Sites / Crews) is fully
 * visible inside the card at 390px — no clipping, no horizontal scroll.
 * Desktop: inline row with hairline frame. Selected = ember outline + tint.
 */
function AdminSegmentedControlComponent({
  tabs,
  activeTab,
  onChange,
  className,
  size = 'default',
}: AdminSegmentedControlProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const isLarge = size === 'large';

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, currentIndex: number) => {
      let newIndex = currentIndex;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        newIndex = currentIndex === 0 ? tabs.length - 1 : currentIndex - 1;
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        newIndex = currentIndex === tabs.length - 1 ? 0 : currentIndex + 1;
      } else if (e.key === 'Home') {
        e.preventDefault();
        newIndex = 0;
      } else if (e.key === 'End') {
        e.preventDefault();
        newIndex = tabs.length - 1;
      }
      if (newIndex !== currentIndex) {
        onChange(tabs[newIndex].id);
        const newButton = containerRef.current?.querySelector(
          `[data-tab-id="${tabs[newIndex].id}"]`
        ) as HTMLButtonElement | null;
        newButton?.focus();
      }
    },
    [tabs, onChange]
  );

  return (
    <div className={cn('relative w-full', className)}>
      <div
        ref={containerRef}
        role="tablist"
        aria-label="Dashboard sections"
        className={cn(
          'relative grid w-full gap-1 border border-line-dark bg-surface-1',
          isLarge ? 'p-1.5' : 'p-1.5 sm:inline-flex sm:w-auto sm:items-center',
        )}
        style={{
          gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, minmax(0, 1fr))`,
        }}
      >
        {tabs.map((tab, index) => {
          const isActive = activeTab === tab.id;
          const isHovered = hoveredTab === tab.id;
          const showBadge = tab.badgeCount && tab.badgeCount > 0;
          const showDot = tab.hasNotification && !showBadge;
          const ariaProps = { 'aria-selected': isActive ? ('true' as const) : ('false' as const) };

          return (
            <motion.button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              data-tab-id={tab.id}
              {...ariaProps}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              onMouseEnter={() => setHoveredTab(tab.id)}
              onMouseLeave={() => setHoveredTab(null)}
              whileTap={prefersReducedMotion ? undefined : { opacity: 0.85 }}
              className={cn(
                'relative flex min-h-11 min-w-0 items-center justify-center gap-1.5 border px-1.5 py-2 text-xs font-medium transition-colors duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
                isLarge ? 'sm:px-4 sm:text-sm' : 'sm:px-3',
                isActive
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone',
              )}
            >
              <span
                className={cn(
                  'relative hidden shrink-0 transition-colors sm:flex',
                  isActive ? 'text-ember' : isHovered ? 'text-bone' : 'text-bone-2',
                )}
              >
                {tab.icon}
              </span>
              <span
                className={cn(
                  'min-w-0 truncate whitespace-nowrap text-[12px] sm:text-[13px]',
                  isActive ? 'font-semibold' : 'font-medium',
                )}
              >
                <span className="sm:hidden">{tab.shortLabel || tab.label}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </span>

              <AnimatePresence mode="wait">
                {showBadge && (
                  <motion.span
                    key={`badge-${tab.id}`}
                    variants={badgeVariants}
                    initial={prefersReducedMotion ? false : 'initial'}
                    animate="animate"
                    exit="exit"
                    className={cn(
                      'shrink-0 border px-1 py-0.5 font-mono text-[9px] leading-none',
                      isActive
                        ? 'border-ember text-ember'
                        : 'border-line-dark text-bone-2',
                    )}
                  >
                    {(tab.badgeCount ?? 0) > 99 ? '99+' : tab.badgeCount}
                  </motion.span>
                )}
                {showDot && (
                  <motion.span
                    key={`dot-${tab.id}`}
                    variants={badgeVariants}
                    initial={prefersReducedMotion ? false : 'initial'}
                    animate="animate"
                    exit="exit"
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 bg-ember"
                  />
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export const AdminSegmentedControl = memo(AdminSegmentedControlComponent);
export default AdminSegmentedControl;
