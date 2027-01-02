/**
 * QuickActionsBar Component
 *
 * Framed quick-action rail with completion and job-count indicators.
 *
 * UX Philosophy:
 * - Continuous smooth motion draws attention
 * - Pause on hover for easy selection
 * - High contrast for instant readability
 * - Touch-friendly with momentum scrolling
 */

import { memo, useMemo, useRef, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Truck,
  Wrench,
  ClipboardCheck,
  Briefcase,
  FileText,
  Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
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
  roles?: string[];
}

interface QuickActionsBarProps {
  dvirComplete?: boolean;
  equipmentComplete?: boolean;
  jsaComplete?: boolean;
  activeJobsCount?: number;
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
  },
  {
    id: 'equipment',
    label: 'Equipment',
    icon: Wrench,
    path: '/dashboard/forms/equipment-inspection',
  },
  {
    id: 'jsa',
    label: 'JSA',
    icon: ClipboardCheck,
    path: '/forms/jsa',
  },
  {
    id: 'jobs',
    label: 'Jobs',
    icon: Briefcase,
    path: '/assigned-jobs',
  },
  {
    id: 'forms',
    label: 'All Forms',
    icon: FileText,
    path: '/forms',
  },
];

// ============================================================================
// ANIMATED QUICK ACTION CARD
// ============================================================================

interface QuickActionCardProps {
  action: QuickAction;
  isComplete?: boolean;
  badge?: number;
  index: number;
  isHovered: boolean;
  onHover: (hovered: boolean) => void;
  shouldReduceMotion: boolean;
}

const QuickActionCard = memo(function QuickActionCard({
  action,
  isComplete,
  badge,
  index,
  isHovered,
  onHover,
  shouldReduceMotion,
}: QuickActionCardProps) {
  const Icon = action.icon;
  const [isPressed, setIsPressed] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.25, delay: shouldReduceMotion ? 0 : index * 0.05 }}
      className="min-w-0 shrink-0"
    >
      <Link
        to={action.path}
        className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
      >
        <motion.div
          onHoverStart={() => onHover(true)}
          onHoverEnd={() => onHover(false)}
          onTapStart={() => setIsPressed(true)}
          onTap={() => setIsPressed(false)}
          onTapCancel={() => setIsPressed(false)}
          animate={{ opacity: isPressed ? 0.8 : 1 }}
          transition={{ duration: 0.1 }}
          className={'relative flex min-h-14 items-center gap-3 border px-4 py-3 transition-colors ' +
            (isHovered ? 'border-ember bg-ember/10 text-ember' : 'border-line-dark bg-surface-1 text-bone')}
        >
          <FrameTicks />
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2">
            <Icon className="h-4 w-4" aria-hidden />
            <AnimatePresence>
              {isComplete && (
                <motion.span
                  key="complete"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.1 }}
                  className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center border border-line-dark bg-surface-1 text-bone"
                >
                  <Check className="h-3 w-3" strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {badge !== undefined && badge > 0 && !isComplete && (
                <motion.span
                  key="count"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.1 }}
                  className="absolute -right-2 -top-2 border border-line-light bg-paper px-1 font-mono text-[11px] text-ink"
                >
                  {badge > 9 ? '9+' : badge}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className="whitespace-nowrap text-sm font-medium">{action.label}</span>
        </motion.div>
      </Link>
    </motion.div>
  );
});

// ============================================================================
// MAIN COMPONENT WITH AUTO-SCROLL CAROUSEL
// ============================================================================

function QuickActionsBarComponent({
  dvirComplete = false,
  equipmentComplete = false,
  jsaComplete = false,
  activeJobsCount = 0,
}: QuickActionsBarProps) {
  const { role } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [isUserHovering, setIsUserHovering] = useState(false);
  const [hoveredCardIndex, setHoveredCardIndex] = useState<number | null>(null);
  const isAutoScrolling = true; // Auto-scrolling is always enabled
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldReduceMotion = caps.prefersReducedMotion;
  const animationRef = useRef<number | null>(null);
  const scrollSpeedRef = useRef(1.2); // pixels per frame - faster for visible motion
  const lastTimeRef = useRef(0);
  const scrollDirectionRef = useRef<'right' | 'left'>('right');

  // Filter actions based on role
  const filteredActions = useMemo(() => {
    return quickActions.filter(action => {
      if (!action.roles) return true;
      return action.roles.includes(role || '');
    });
  }, [role]);

  // Check scroll capabilities
  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setCanScrollLeft(scrollLeft > 5);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 5);
    }
  }, []);

  // Start/stop auto-scroll
  useEffect(() => {
    // Define the auto-scroll function inside useEffect to avoid ref assignment during render
    const autoScroll = (timestamp: number) => {
      if (!scrollRef.current) {
        animationRef.current = requestAnimationFrame(autoScroll);
        return;
      }

      // Pause scrolling when user is hovering or reduced motion is preferred
      if (isUserHovering || shouldReduceMotion) {
        animationRef.current = requestAnimationFrame(autoScroll);
        return;
      }

      // Throttle to ~60fps
      if (timestamp - lastTimeRef.current < 16) {
        animationRef.current = requestAnimationFrame(autoScroll);
        return;
      }
      lastTimeRef.current = timestamp;

      const el = scrollRef.current;
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const maxScroll = scrollWidth - clientWidth;

      // Only scroll if there's content to scroll
      if (maxScroll <= 0) {
        animationRef.current = requestAnimationFrame(autoScroll);
        return;
      }

      // Ping-pong scroll direction for smooth continuous motion
      if (scrollDirectionRef.current === 'right') {
        if (scrollLeft >= maxScroll - 2) {
          scrollDirectionRef.current = 'left';
        } else {
          el.scrollLeft += scrollSpeedRef.current;
        }
      } else {
        if (scrollLeft <= 2) {
          scrollDirectionRef.current = 'right';
        } else {
          el.scrollLeft -= scrollSpeedRef.current;
        }
      }

      checkScroll();
      animationRef.current = requestAnimationFrame(autoScroll);
    };

    if (isAutoScrolling && !shouldReduceMotion) {
      animationRef.current = requestAnimationFrame(autoScroll);
    }

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isAutoScrolling, isUserHovering, shouldReduceMotion, checkScroll]);

  // Initial setup
  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
      window.addEventListener('resize', checkScroll, { passive: true });
      return () => {
        el.removeEventListener('scroll', checkScroll);
        window.removeEventListener('resize', checkScroll);
      };
    }
  }, [filteredActions, checkScroll]);

  // Manual scroll
  // Handle hover state
  const handleContainerHover = useCallback((hovering: boolean) => {
    setIsUserHovering(hovering);
  }, []);

  const handleCardHover = useCallback((index: number, hovering: boolean) => {
    setHoveredCardIndex(hovering ? index : null);
    setIsUserHovering(hovering);
  }, []);

  // Get completion/badge status
  const getActionStatus = useCallback((actionId: string) => {
    switch (actionId) {
      case 'dvir':
        return { isComplete: dvirComplete };
      case 'equipment':
        return { isComplete: equipmentComplete };
      case 'jsa':
        return { isComplete: jsaComplete };
      case 'jobs':
        return { badge: activeJobsCount };
      default:
        return {};
    }
  }, [dvirComplete, equipmentComplete, jsaComplete, activeJobsCount]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldReduceMotion ? 0.1 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full min-w-0 max-w-[1320px]"
      onMouseEnter={() => handleContainerHover(true)}
      onMouseLeave={() => handleContainerHover(false)}
    >

      <div aria-hidden className="mb-2 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
        <span>{canScrollLeft ? '← More actions' : 'Quick actions'}</span>
        <span>{canScrollRight ? 'More actions →' : 'End of actions'}</span>
      </div>

      {/* Scrollable carousel container */}
      <div
        ref={scrollRef}
        className="flex max-w-full items-center gap-2 overflow-x-auto py-2 px-1 sm:gap-4"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch',
          scrollBehavior: shouldReduceMotion ? 'auto' : 'smooth',
        }}
      >
        {filteredActions.map((action, index) => {
          const status = getActionStatus(action.id);
          return (
            <QuickActionCard
              key={action.id}
              action={action}
              index={index}
              isComplete={status.isComplete}
              badge={status.badge}
              isHovered={hoveredCardIndex === index}
              onHover={(hovering) => handleCardHover(index, hovering)}
              shouldReduceMotion={shouldReduceMotion}
            />
          );
        })}
      </div>

      {/* Auto-scroll activity indicator */}
      {!shouldReduceMotion && isAutoScrolling && !isUserHovering && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1.5 py-1"
        >
          <span className="h-px w-8 bg-bone-3" />
        </motion.div>
      )}
    </motion.div>
  );
}

export const QuickActionsBar = memo(QuickActionsBarComponent);
export default QuickActionsBar;
