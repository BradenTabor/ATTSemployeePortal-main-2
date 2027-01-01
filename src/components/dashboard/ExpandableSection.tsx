import { useState, useEffect, useCallback, ReactNode, memo, cloneElement, isValidElement, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { getPersistedBool, setPersistedBool } from '../../lib/persistence';
import {
  getDeviceCapabilities,
  getQualitySettings,
  perfMark,
  perfMeasure,
  withWillChange,
} from '../../lib/mobilePerf';

// ============================================================================
// THEME
// ============================================================================

export type ExpandableSectionTheme = 'emerald' | 'blue';

interface ThemeConfig {
  eyebrow: string;
  accentWord: string;
  chevron: string;
  chevronOpen: string;
  vein: string;
  focusRing: string;
}

const orbitalTheme: ThemeConfig = {
  eyebrow: 'text-bone-2',
  accentWord: 'text-bone',
  chevron: 'border-line-dark bg-surface-1 text-bone-2',
  chevronOpen: 'border-ember bg-ember/10 text-ember',
  vein: 'bg-line-dark',
  focusRing: 'focus-visible:ring-ember',
};

const themeConfig: Record<ExpandableSectionTheme, ThemeConfig> = {
  emerald: orbitalTheme,
  blue: orbitalTheme,
};

// Props that will be passed to icon components (like DashboardAvatar)
export interface IconInteractionProps {
  /** Whether the section is currently expanded */
  isExpanded?: boolean;
  /** Whether the section header is being hovered */
  isHovered?: boolean;
  /** Triggers when section was just toggled - resets after animation */
  wasJustToggled?: boolean;
  /** Direction of the last toggle: 'expand' or 'collapse' */
  toggleDirection?: 'expand' | 'collapse' | null;
}

interface ExpandableSectionProps {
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
  /** Accessible label for the toggle button (provides additional context for screen readers) */
  ariaLabel?: string;
  /** Color theme - defaults to emerald */
  theme?: ExpandableSectionTheme;
  /** Kept for API compatibility — the Canopy slot never draws its own chrome. */
  transparentIconContainer?: boolean;
  /** Optional two-digit index rendered as the instrument counter. */
  index?: number | string;
}

/**
 * ExpandableSection — Canopy instrument slab with a collapsible body.
 *
 * Performance notes:
 * - CSS grid-template-rows drives the height animation (GPU friendly, no measurement)
 * - Respects prefers-reduced-motion
 * - will-change only during the transition
 */
function ExpandableSectionComponent({
  id,
  title,
  subtitle,
  storageKey,
  defaultOpen = true,
  children,
  className,
  icon,
  headerAction,
  ariaLabel,
  theme = 'emerald',
  index,
}: ExpandableSectionProps) {
  const themeStyles = themeConfig[theme];

  const [isOpen, setIsOpen] = useState(() => {
    if (storageKey) return getPersistedBool(storageKey, defaultOpen);
    return defaultOpen;
  });

  const [isHovered, setIsHovered] = useState(false);
  const [wasJustToggled, setWasJustToggled] = useState(false);
  const [toggleDirection, setToggleDirection] = useState<'expand' | 'collapse' | null>(null);
  const toggleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const caps = getDeviceCapabilities();
  const quality = getQualitySettings();

  useEffect(() => {
    return () => {
      if (toggleTimeoutRef.current) clearTimeout(toggleTimeoutRef.current);
    };
  }, []);

  const toggle = useCallback(() => {
    perfMark(`expand-section-${id}`);
    setIsOpen((prev) => {
      const newValue = !prev;
      if (storageKey) setPersistedBool(storageKey, newValue);
      setToggleDirection(newValue ? 'expand' : 'collapse');
      setWasJustToggled(true);
      if (quality.enableAnimations) {
        withWillChange(contentRef.current, 'grid-template-rows, opacity', 450);
      }
      if (toggleTimeoutRef.current) clearTimeout(toggleTimeoutRef.current);
      const animDuration = quality.enableAnimations ? 500 : 0;
      toggleTimeoutRef.current = setTimeout(() => {
        setWasJustToggled(false);
        setToggleDirection(null);
        perfMeasure(`expand-section-${id}`);
      }, animDuration);
      return newValue;
    });
  }, [storageKey, id, quality.enableAnimations]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    },
    [toggle]
  );

  const handleMouseEnter = useCallback(() => {
    if (!caps.isMobile) setIsHovered(true);
  }, [caps.isMobile]);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);

  const toggleId = `${id}-toggle`;
  const contentId = `${id}-content`;

  const enhancedIcon = icon && isValidElement(icon)
    ? cloneElement(icon as React.ReactElement<IconInteractionProps>, {
        isExpanded: isOpen,
        isHovered,
        wasJustToggled,
        toggleDirection,
      })
    : icon;

  const shouldAnimate = quality.enableAnimations && !caps.prefersReducedMotion;

  const gridStyle: React.CSSProperties = shouldAnimate
    ? {
        display: 'grid',
        gridTemplateRows: isOpen ? '1fr' : '0fr',
        transition: 'grid-template-rows 450ms cubic-bezier(0.16, 1, 0.3, 1)',
      }
    : { display: isOpen ? 'block' : 'none' };

  return (
    <section
      className={cn('relative border border-line-dark bg-surface-1 text-bone contain-layout', className)}
      style={{ contain: 'layout style' }}
      data-expanded={isOpen ? 'true' : 'false'}
    >
      <span aria-hidden="true" className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone" />
      {/* Header */}
      <div className="relative px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center justify-between gap-3">
          <button
            id={toggleId}
            type="button"
            onClick={toggle}
            onKeyDown={handleKeyDown}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            aria-expanded={isOpen ? 'true' : 'false'}
            aria-controls={contentId}
            aria-label={ariaLabel}
            className={cn(
              'group -m-2 flex min-h-[44px] flex-1 items-center gap-3.5 min-w-0 p-2 text-left',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1',
              themeStyles.focusRing
            )}
          >
            {enhancedIcon && (
              <span
                className={cn(
                  'relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden sm:h-12 sm:w-12',
                  '[&_img]:h-full [&_img]:w-full [&_img]:object-contain [&_img]:transform-none'
                )}
              >
                {enhancedIcon}
              </span>
            )}

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2.5">
                {index !== undefined && (
                  <span className={cn('type-instrument tabular-nums', themeStyles.eyebrow)}>
                    {String(index).padStart(2, '0')}
                  </span>
                )}
                <span className="font-display text-sm font-semibold leading-snug text-bone">
                  {title}
                </span>
              </span>
              {subtitle && (
                <span className="mt-1.5 block text-sm leading-relaxed text-bone-2">
                  {subtitle}
                </span>
              )}
            </span>

            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center border transition-colors duration-150 motion-reduce:transition-none',
                isOpen ? themeStyles.chevronOpen : themeStyles.chevron
              )}
            >
              <ChevronDown
                className="h-4 w-4"
                aria-hidden="true"
                style={{
                  transform: caps.prefersReducedMotion ? undefined : `rotate(${isOpen ? 180 : 0}deg)`,
                  transition: shouldAnimate ? 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)' : 'none',
                }}
              />
            </span>
          </button>

          {headerAction && <div className="ml-1 shrink-0">{headerAction}</div>}
        </div>

        {/* Hairline that draws when open */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-x-4 bottom-0 h-px sm:inset-x-6',
            themeStyles.vein,
            isOpen ? 'opacity-100' : 'opacity-0'
          )}
        />
      </div>

      {/* Collapsible content */}
      <div ref={contentRef} id={contentId} role="region" aria-labelledby={toggleId} style={gridStyle}>
        <div className="overflow-hidden">
          <div className={cn(shouldAnimate && 'transition-opacity duration-300', isOpen ? 'opacity-100' : 'opacity-0')}>
            <div className="px-4 pb-4 pt-4 sm:px-6 sm:pb-6">{children}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

export const ExpandableSection = memo(ExpandableSectionComponent);
export default ExpandableSection;
