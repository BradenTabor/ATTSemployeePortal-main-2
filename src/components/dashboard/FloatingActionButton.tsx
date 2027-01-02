/**
 * FloatingActionButton (FAB) Component
 *
 * A sticky floating action button that appears on scroll,
 * providing quick access to the most common action.
 *
 * UX Philosophy:
 * - Appears only when useful (after scroll)
 * - Quick access without scrolling back up
 * - Expandable for multiple quick actions
 * - Non-intrusive when not needed
 */

import { memo, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  X,
  Truck,
  Wrench,
  ClipboardCheck,
  Briefcase,
  ChevronUp,
} from 'lucide-react';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// ============================================================================
// TYPES
// ============================================================================

interface QuickAction {
  id: string;
  label: string;
  icon: typeof Truck;
  path: string;
  color: string;
  bgColor: string;
}

interface FloatingActionButtonProps {
  /** Scroll threshold before showing FAB */
  scrollThreshold?: number;
  /** Whether to show the scroll-to-top variant */
  showScrollToTop?: boolean;
  /** Primary action override */
  primaryAction?: {
    label: string;
    path: string;
    icon: typeof Plus;
  };
}

// ============================================================================
// QUICK ACTIONS CONFIG
// ============================================================================

const quickActions: QuickAction[] = [
  {
    id: 'dvir',
    label: 'DVIR',
    icon: Truck,
    path: '/dashboard/forms/dvir',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
  },
  {
    id: 'equipment',
    label: 'Equipment',
    icon: Wrench,
    path: '/dashboard/forms/equipment-inspection',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
  },
  {
    id: 'jsa',
    label: 'JSA',
    icon: ClipboardCheck,
    path: '/forms/jsa',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
  },
  {
    id: 'jobs',
    label: 'Jobs',
    icon: Briefcase,
    path: '/assigned-jobs',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
  },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function FloatingActionButtonComponent({
  scrollThreshold = 300,
  showScrollToTop = true,
}: FloatingActionButtonProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const navigate = useNavigate();
  const caps = useMemo(() => getDeviceCapabilities(), []);

  // Track scroll position
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      setIsVisible(scrollY > scrollThreshold);

      // Collapse when scrolling
      if (isExpanded && scrollY > scrollThreshold + 100) {
        setIsExpanded(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [scrollThreshold, isExpanded]);

  // Scroll to top
  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: caps.prefersReducedMotion ? 'auto' : 'smooth' });
    setIsExpanded(false);
  }, [caps.prefersReducedMotion]);

  // Toggle expanded state
  const toggleExpanded = useCallback(() => {
    setIsExpanded(prev => !prev);
  }, []);

  // Navigate to action
  const handleAction = useCallback((path: string) => {
    setIsExpanded(false);
    navigate(path);
  }, [navigate]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="floating-actions"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: caps.prefersReducedMotion ? 0.1 : 0.2 }}
          className="fixed bottom-[calc(var(--canopy-dock-height)+1.5rem)] right-5 z-50 flex flex-col items-end gap-3"
        >
          {/* Expanded actions menu */}
          <AnimatePresence>
            {isExpanded && (
              <motion.div
                key="expanded-actions"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="relative flex max-h-[65dvh] max-w-[calc(100vw-40px)] flex-col items-stretch gap-2 overflow-y-auto border border-line-dark bg-surface-1 p-3"
              >
                <FrameTicks />
                {/* Scroll to top button */}
                {showScrollToTop && (
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.1 }}
                    onClick={scrollToTop}
                    aria-label="Scroll back to top"
                    className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 rounded-none bg-surface-2 border border-line-dark   hover:bg-surface-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                  >
                    <span className="text-xs font-medium text-bone-2">Back to top</span>
                    <ChevronUp className="w-4 h-4 text-bone-2" aria-hidden />
                  </motion.button>
                )}

                {/* Quick action buttons */}
                {quickActions.map((action, index) => {
                  const Icon = action.icon;
                  return (
                    <motion.button
                      key={action.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.1, delay: caps.prefersReducedMotion ? 0 : (index + 1) * 0.05 }}
                      onClick={() => handleAction(action.path)}
                      aria-label={`Open ${action.label}`}
                      className={`
                        flex min-h-11 items-center justify-between gap-3 px-4 py-2.5 rounded-none
                        ${action.bgColor} border border-line-dark

                        hover:border-ember hover:text-ember motion-reduce:transform-none motion-reduce:transition-none transition-transform
                        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember
                      `}
                    >
                      <span className={`text-xs font-medium ${action.color}`}>{action.label}</span>
                      <Icon className={`w-4 h-4 ${action.color}`} aria-hidden />
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main FAB button */}
          <motion.button
            whileHover={caps.prefersReducedMotion ? undefined : { scale: 1.05 }}
            whileTap={caps.prefersReducedMotion ? undefined : { scale: 0.95 }}
            onClick={toggleExpanded}
            aria-label={isExpanded ? "Close quick actions menu" : "Open quick actions menu"}
            aria-expanded={isExpanded}
            className={`
              relative flex h-14 w-14 items-center justify-center
              cta-ember cta-shape-leaf border border-ember
              focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember
            `}
          >
            {/* Icon with rotation */}
            <motion.div
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            >
              {isExpanded ? (
                <X className="w-6 h-6 text-void" aria-hidden />
              ) : (
                <Plus className="w-6 h-6 text-void" aria-hidden />
              )}
            </motion.div>

          </motion.button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const FloatingActionButton = memo(FloatingActionButtonComponent);
export default FloatingActionButton;
