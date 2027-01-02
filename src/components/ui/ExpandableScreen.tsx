import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

// Context
interface ExpandableScreenContextValue {
  isExpanded: boolean;
  expand: () => void;
  collapse: () => void;
  layoutId: string;
  triggerRadius: string;
  contentRadius: string;
  animationDuration: number;
}

const ExpandableScreenContext = createContext<ExpandableScreenContextValue | null>(null);

// This hook is exported from the same module as ExpandableScreen for developer ergonomics.
// eslint-disable-next-line react-refresh/only-export-components
export function useExpandableScreen() {
  const context = useContext(ExpandableScreenContext);
  if (!context) {
    throw new Error('useExpandableScreen must be used within an ExpandableScreen');
  }
  return context;
}

// Root Component
interface ExpandableScreenProps {
  children: ReactNode;
  defaultExpanded?: boolean;
  onExpandChange?: (expanded: boolean) => void;
  layoutId?: string;
  triggerRadius?: string;
  contentRadius?: string;
  animationDuration?: number;
  lockScroll?: boolean;
}

export function ExpandableScreen({
  children,
  defaultExpanded = false,
  onExpandChange,
  layoutId = 'expandable-card',
  triggerRadius = '0px',
  contentRadius = '0px',
  animationDuration = 0.35,
  lockScroll = true,
}: ExpandableScreenProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const expand = useCallback(() => {
    setIsExpanded(true);
    onExpandChange?.(true);
  }, [onExpandChange]);

  const collapse = useCallback(() => {
    setIsExpanded(false);
    onExpandChange?.(false);
  }, [onExpandChange]);

  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        collapse();
      }
    };

    if (isExpanded) {
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isExpanded, collapse]);

  // Handle scroll lock
  useEffect(() => {
    if (lockScroll) {
      if (isExpanded) {
        document.body.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = 'unset';
      }
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isExpanded, lockScroll]);

  return (
    <ExpandableScreenContext.Provider
      value={{
        isExpanded,
        expand,
        collapse,
        layoutId,
        triggerRadius,
        contentRadius,
        animationDuration,
      }}
    >
      {children}
    </ExpandableScreenContext.Provider>
  );
}

// Trigger Component
interface ExpandableScreenTriggerProps {
  children: ReactNode;
  className?: string;
}

export function ExpandableScreenTrigger({
  children,
  className = '',
}: ExpandableScreenTriggerProps) {
  const { isExpanded, expand, layoutId, triggerRadius } = useExpandableScreen();
  const reduce = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {!isExpanded && (
        <motion.div key="trigger" className={cn('inline-block relative min-w-0 w-full', className)}>
          {/* Background layer with shared layoutId for morphing */}
          <motion.div
            style={{ borderRadius: triggerRadius === '0px' ? triggerRadius : 0 }}
            layout={!reduce}
            layoutId={reduce ? undefined : layoutId}
            className="absolute inset-0 border border-line-dark bg-surface-1"
          />
          {/* Content layer that fades out on expand */}
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            exit={{ opacity: 0 }}
            layout={false}
            onClick={expand}
            className="relative min-h-11 cursor-pointer w-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Content Component
interface ExpandableScreenContentProps {
  children: ReactNode;
  className?: string;
  showCloseButton?: boolean;
  closeButtonClassName?: string;
}

export function ExpandableScreenContent({
  children,
  className = '',
  showCloseButton = true,
  closeButtonClassName = '',
}: ExpandableScreenContentProps) {
  const { isExpanded, collapse, layoutId, contentRadius, animationDuration } =
    useExpandableScreen();
  const reduce = useReducedMotion();

  // Use portal to render outside of any parent stacking context
  // This ensures the expanded content always appears on top
  const content = (
    <AnimatePresence initial={false}>
      {isExpanded && (
        <motion.div key="expanded-screen">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.15 : animationDuration * 0.8 }}
            onClick={collapse}
            className="fixed inset-0 bg-void/80"
            style={{ zIndex: 9998 }}
          />
          
          {/* Content */}
          <div 
            className="pointer-events-none fixed inset-0 flex items-center justify-center px-5 py-5 text-bone sm:px-8"
            style={{ 
              zIndex: 9999,
            }}
          >
            {/* Morphing container with shared layoutId */}
            <motion.div
              layoutId={reduce ? undefined : layoutId}
              transition={{ duration: reduce ? 0.15 : animationDuration, ease: [0.2, 0.7, 0.2, 1] }}
              style={{ borderRadius: contentRadius === '0px' ? contentRadius : 0 }}
              layout={!reduce}
              className={cn(
                'pointer-events-auto relative flex max-h-[90dvh] min-w-0 w-full max-w-[1320px] overflow-hidden rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]',
                className
              )}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: reduce ? 0 : animationDuration * 0.5, duration: 0.15 }}
                className="relative z-20 min-w-0 w-full overflow-y-auto overscroll-contain"
              >
                {children}
              </motion.div>
              {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
                <span key={corner} aria-hidden="true" className={`pointer-events-none absolute z-30 h-2 w-2 border-bone/50 ${corner}`} />
              ))}

              {showCloseButton && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: reduce ? 0 : animationDuration * 0.7, duration: 0.15 }}
                  onClick={collapse}
                  className={cn(
                    'absolute right-4 top-4 z-30 flex h-11 w-11 items-center justify-center rounded-none border border-line-dark transition-colors motion-reduce:transition-none',
                    'bg-surface-2 hover:bg-surface-3 text-bone',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember',
                    closeButtonClassName
                  )}
                  aria-label="Close"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </motion.button>
              )}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Render via portal to document.body to escape any parent stacking contexts
  return createPortal(content, document.body);
}

export default ExpandableScreen;

