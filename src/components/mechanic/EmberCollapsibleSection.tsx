import { useState, useCallback, ReactNode, memo, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { getPersistedBool, setPersistedBool } from '../../lib/persistence';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface EmberCollapsibleSectionProps {
  /** Unique ID for ARIA attributes */
  id: string;
  /** Section heading */
  title: string;
  /** Optional subtitle/description */
  subtitle?: string;
  /** localStorage key for persistence */
  storageKey?: string;
  /** Initial open state (used if no persisted state) */
  defaultOpen?: boolean;
  /** Section content */
  children: ReactNode;
  /** Additional container classes */
  className?: string;
  /** Optional icon to display next to title */
  icon?: ReactNode;
  /** Header action button/element */
  headerAction?: ReactNode;
}

// Stable animation configs - defined outside component to prevent recreations
const chevronTransition = { duration: 0.2, ease: 'easeOut' as const };

const expandAnimation = {
  initial: { height: 0, opacity: 0 },
  animate: { 
    height: 'auto', 
    opacity: 1,
    transition: {
      height: { duration: 0.25, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] },
      opacity: { duration: 0.15, delay: 0.05 }
    }
  },
  exit: { 
    height: 0, 
    opacity: 0,
    transition: {
      height: { duration: 0.2, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] },
      opacity: { duration: 0.1 }
    }
  }
};

// Reduced motion variants - instant transitions
const reducedMotionExpand = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
};

function EmberCollapsibleSectionComponent({
  id,
  title,
  subtitle,
  storageKey,
  defaultOpen = true,
  children,
  className,
  icon,
  headerAction,
}: EmberCollapsibleSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  // Use lazy initializer to read persisted state without useEffect setState
  const [isOpen, setIsOpen] = useState(() => {
    if (storageKey) {
      return getPersistedBool(storageKey, defaultOpen);
    }
    return defaultOpen;
  });
  // Always true since we initialize synchronously now
  const hasHydrated = true;

  // Toggle handler with persistence
  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      const newValue = !prev;
      if (storageKey) {
        setPersistedBool(storageKey, newValue);
      }
      return newValue;
    });
  }, [storageKey]);

  // Keyboard handler
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    },
    [toggle]
  );

  const toggleId = `${id}-toggle`;
  const contentId = `${id}-content`;

  // Select animation variant based on reduced motion preference
  const animationVariant = useMemo(
    () => prefersReducedMotion ? reducedMotionExpand : expandAnimation,
    [prefersReducedMotion]
  );

  return (
    <section
      className={cn(
        'relative min-w-0 border border-line-dark bg-surface-1 text-bone',
        className
      )}
    >
      <FrameTicks />

      {/* Header - clickable toggle area */}
      <div className="relative p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            id={toggleId}
            type="button"
            onClick={toggle}
            onKeyDown={handleKeyDown}
            aria-expanded={isOpen ? "true" : "false"}
            aria-controls={contentId}
            aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
            className={cn(
              'flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
              '-m-2 p-2 transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none'
            )}
          >
            {/* Icon container */}
            {icon && (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2 [&_svg]:text-bone-2">
                {icon}
              </div>
            )}

            {/* Title and subtitle */}
            <div className="flex-1 min-w-0">
              <h3 className="type-novel break-words text-xl text-bone md:text-2xl">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-2 text-xs leading-relaxed text-bone-2 md:text-sm">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Chevron with CSS transform for better performance */}
            <motion.div
              animate={{ rotate: prefersReducedMotion ? 0 : isOpen ? 180 : 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : chevronTransition}
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2"
            >
              <ChevronDown
                className="w-5 h-5 text-bone-2"
                aria-hidden="true"
              />
            </motion.div>
          </button>

          {/* Optional header action */}
          {headerAction && (
            <div className="max-w-full shrink-0 [&_button]:min-h-11">{headerAction}</div>
          )}
        </div>
      </div>

      {/* Collapsible content */}
      <AnimatePresence initial={false} mode="sync">
        {isOpen && (
          <motion.div
            id={contentId}
            role="region"
            aria-labelledby={toggleId}
            {...animationVariant}
            className="overflow-hidden"
          >
            {/* Content divider line */}
            <div className="mx-5 h-px bg-line-dark md:mx-6" />
            
            <div className="p-5 md:p-6 pt-4">
              {hasHydrated && children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export const EmberCollapsibleSection = memo(EmberCollapsibleSectionComponent);
export default EmberCollapsibleSection;
