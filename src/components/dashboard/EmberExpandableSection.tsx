import { useState, useCallback, ReactNode, memo, cloneElement, isValidElement, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { getPersistedBool, setPersistedBool } from '../../lib/persistence';
import type { IconInteractionProps } from './ExpandableSection';
import { getGridExpandStyles, getGridContentStyles, springSnappy, instant } from '../../motion';

import { DashboardFrameTicks } from './DashboardGrid';

interface EmberExpandableSectionProps {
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
  /** Header action button/element (e.g., "View all" link) */
  headerAction?: ReactNode;
}

function EmberExpandableSectionComponent({
  id,
  title,
  subtitle,
  storageKey,
  defaultOpen = true,
  children,
  className,
  icon,
  headerAction,
}: EmberExpandableSectionProps) {
  // Check reduced motion preference
  const prefersReducedMotion = useReducedMotion();
  const shouldAnimate = !prefersReducedMotion;

  // Use lazy initializer to read persisted state without useEffect setState
  const [isOpen, setIsOpen] = useState(() => {
    if (storageKey) {
      return getPersistedBool(storageKey, defaultOpen);
    }
    return defaultOpen;
  });
  
  // Interactive states for avatar animations
  const [isHovered, setIsHovered] = useState(false);
  const [wasJustToggled, setWasJustToggled] = useState(false);
  const [toggleDirection, setToggleDirection] = useState<'expand' | 'collapse' | null>(null);
  const toggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup toggle timeout on unmount
  useEffect(() => {
    return () => {
      if (toggleTimeoutRef.current) {
        clearTimeout(toggleTimeoutRef.current);
      }
    };
  }, []);

  // Toggle handler with persistence and animation trigger
  const toggle = useCallback(() => {
    setIsOpen((prev) => {
      const newValue = !prev;
      if (storageKey) {
        setPersistedBool(storageKey, newValue);
      }
      
      // Set toggle direction and trigger animation
      setToggleDirection(newValue ? 'expand' : 'collapse');
      setWasJustToggled(true);
      
      // Clear any existing timeout
      if (toggleTimeoutRef.current) {
        clearTimeout(toggleTimeoutRef.current);
      }
      
      // Reset wasJustToggled after animation completes (800ms for full gesture)
      toggleTimeoutRef.current = setTimeout(() => {
        setWasJustToggled(false);
        setToggleDirection(null);
      }, 800);
      
      return newValue;
    });
  }, [storageKey]);

  // Keyboard handler for Enter/Space
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    },
    [toggle]
  );

  // Hover handlers
  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const toggleId = `${id}-toggle`;
  const contentId = `${id}-content`;

  // Clone icon element with interaction props if it's a valid React element
  const enhancedIcon = icon && isValidElement(icon)
    ? cloneElement(icon as React.ReactElement<IconInteractionProps>, {
        isExpanded: isOpen,
        isHovered,
        wasJustToggled,
        toggleDirection,
      })
    : icon;

  // Get CSS Grid styles for performant height animation (no JS measurement needed)
  const gridStyles = getGridExpandStyles(isOpen, shouldAnimate);
  const contentOpacityStyles = getGridContentStyles(isOpen, shouldAnimate);

  // Transition for motion elements
  const chevronTransition = shouldAnimate ? springSnappy : instant;

  return (
    <section className={cn('relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone', className)}>
      <DashboardFrameTicks />
      <div className="relative p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            id={toggleId}
            type="button"
            onClick={toggle}
            onKeyDown={handleKeyDown}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            aria-expanded={isOpen ? "true" : "false"}
            aria-controls={contentId}
            aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
            className={cn(
              '-m-2 flex min-h-11 min-w-0 flex-1 items-center gap-3 p-2 text-left',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
              'transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none'
            )}
          >
            {enhancedIcon && (
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center border border-line-dark bg-void [&>svg]:h-8 [&>svg]:w-8">
                {enhancedIcon}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="type-novel break-words text-xl text-bone">
                <span className="type-editorial-alt">{title}</span>
              </h3>
              {subtitle && (
                <p className="mt-1.5 text-sm leading-relaxed text-bone-2">{subtitle}</p>
              )}
            </div>
            <span className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center border',
              isOpen ? 'border-ember bg-ember/10 text-ember' : 'border-line-dark bg-void text-bone-2'
            )}>
              <motion.span
                animate={shouldAnimate ? { rotate: isOpen ? 180 : 0 } : undefined}
                transition={chevronTransition}
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </motion.span>
            </span>
          </button>
          {headerAction && <div className="ml-auto shrink-0">{headerAction}</div>}
        </div>
      </div>
      <div id={contentId} role="region" aria-labelledby={toggleId} style={gridStyles}>
        <div className="overflow-hidden">
          <div style={contentOpacityStyles}>
            <div className="mx-4 h-px bg-line-dark md:mx-6" />
            <div className="px-4 pb-4 pt-4 md:px-6 md:pb-6">
              <motion.div
                initial={shouldAnimate ? "hidden" : false}
                animate={isOpen ? "visible" : "hidden"}
                variants={{
                  hidden: { opacity: 0 },
                  visible: {
                    opacity: 1,
                    transition: shouldAnimate ? { staggerChildren: 0.05, delayChildren: 0.1 } : { duration: 0 },
                  },
                }}
              >
                {children}
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export const EmberExpandableSection = memo(EmberExpandableSectionComponent);
export default EmberExpandableSection;
