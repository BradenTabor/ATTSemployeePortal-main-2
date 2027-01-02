import { useState, useCallback, ReactNode, memo, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { getPersistedBool, setPersistedBool } from '../../lib/persistence';

interface GoldCollapsibleSectionProps {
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
const chevronTransition = { duration: 0.3, ease: 'easeInOut' as const };
const chevronTransitionReduced = { duration: 0 };

const expandAnimation = {
  initial: { height: 0, opacity: 0 },
  animate: { 
    height: 'auto', 
    opacity: 1,
    transition: {
      height: { duration: 0.35, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] },
      opacity: { duration: 0.25, delay: 0.1 }
    }
  },
  exit: { 
    height: 0, 
    opacity: 0,
    transition: {
      height: { duration: 0.25, ease: [0.4, 0, 0.2, 1] as [number, number, number, number] },
      opacity: { duration: 0.15 }
    }
  }
};

// Reduced motion variants - instant transitions
const reducedMotionExpand = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
};

function GoldCollapsibleSectionComponent({
  id,
  title,
  subtitle,
  storageKey,
  defaultOpen = true,
  children,
  className,
  icon,
  headerAction,
}: GoldCollapsibleSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = !prefersReducedMotion;

  // Use lazy initializer to read persisted state without useEffect setState
  const [isOpen, setIsOpen] = useState(() => {
    if (storageKey) {
      return getPersistedBool(storageKey, defaultOpen);
    }
    return defaultOpen;
  });
  // Always true since we initialize synchronously now
  const hasHydrated = true;
  const [isHovered, setIsHovered] = useState(false);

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

  // Compute aria attributes to satisfy linter
  const ariaProps = { 'aria-expanded': isOpen ? 'true' as const : 'false' as const };

  // Select animation variant based on reduced motion preference
  const animationVariant = useMemo(
    () => prefersReducedMotion ? reducedMotionExpand : expandAnimation,
    [prefersReducedMotion]
  );

  return (
    <section
      className={cn(
        'relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone transition-colors duration-150 motion-reduce:transition-none',
        isHovered && shouldAnimate && 'border-bone/40',
        className
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>

      {/* Header - clickable toggle area */}
      <div className="relative p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            id={toggleId}
            type="button"
            onClick={toggle}
            onKeyDown={handleKeyDown}
            {...ariaProps}
            aria-controls={contentId}
            aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
            className={cn(
              'flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
              'rounded-none -m-2 p-2 transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none'
            )}
          >
            {/* Framed section icon */}
            {icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2 [&_svg]:text-current">
                {icon}
              </div>
            )}

            {/* Title and subtitle */}
            <div className="flex-1 min-w-0">
              <h3 className="type-novel text-xl text-bone sm:text-2xl">
                {title}
              </h3>
              {subtitle && (
                <p className="mt-2 text-sm leading-relaxed text-bone-2">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Animated chevron */}
            <motion.div
              animate={{ rotate: prefersReducedMotion ? 0 : isOpen ? 180 : 0 }}
              transition={prefersReducedMotion ? chevronTransitionReduced : chevronTransition}
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2"
            >
              <ChevronDown
                className={cn('h-4 w-4 text-bone-2', prefersReducedMotion && isOpen && 'rotate-180')}
                aria-hidden="true"
              />
            </motion.div>
          </button>

          {/* Optional header action */}
          {headerAction && (
            <div className="flex-shrink-0 ml-2">{headerAction}</div>
          )}
        </div>
      </div>

      {/* Collapsible content with spring animation */}
      <AnimatePresence initial={false} mode="sync">
        {isOpen && (
          <motion.div
            id={contentId}
            role="region"
            aria-labelledby={toggleId}
            {...animationVariant}
            key={contentId}
            className="overflow-hidden"
          >
            {/* Content divider line */}
            <div className="mx-5 h-px bg-line-dark sm:mx-6" />
            
            <div className="min-w-0 p-5 pt-4 sm:p-6 sm:pt-4">
              {hasHydrated && children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </section>
  );
}

export const GoldCollapsibleSection = memo(GoldCollapsibleSectionComponent);
export default GoldCollapsibleSection;
