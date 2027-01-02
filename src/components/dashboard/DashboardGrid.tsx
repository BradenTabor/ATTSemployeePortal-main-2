/**
 * DashboardGrid Component
 * 
 * Responsive grid wrapper that provides efficient horizontal layouts
 * for dashboard content while maintaining mobile-first design.
 * 
 * UX Philosophy:
 * - Mobile: Single column, vertically stacked
 * - Tablet+: Two-column grid for efficient space usage
 * - Flexible slots for different content combinations
 */

import { memo, ReactNode, useMemo } from 'react';
import { motion } from 'framer-motion';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

// ============================================================================
// THEME CONFIGURATION
// ============================================================================

export type DashboardCardTheme = 'emerald' | 'blue';

interface CardThemeConfig {
  default: {
    bg: string;
    border: string;
    hoverBorder: string;
    hoverBg: string;
  };
  elevated: {
    gradient: string;
    border: string;
    shadow: string;
    hoverShadow: string;
    hoverBorder: string;
  };
  glass: {
    bg: string;
    border: string;
    shadow: string;
    hoverBg: string;
    hoverBorder: string;
  };
}

const orbitalCardTheme: CardThemeConfig = {
  default: {
    bg: 'bg-surface-1',
    border: 'border-line-dark',
    hoverBorder: 'hover:border-bone/40',
    hoverBg: 'hover:bg-surface-2',
  },
  elevated: {
    gradient: 'bg-surface-2',
    border: 'border-line-dark',
    shadow: '',
    hoverShadow: '',
    hoverBorder: 'hover:border-bone/40',
  },
  glass: {
    bg: 'bg-surface-1',
    border: 'border-line-dark',
    shadow: '',
    hoverBg: 'hover:bg-surface-2',
    hoverBorder: 'hover:border-bone/40',
  },
};

const cardThemeConfig: Record<DashboardCardTheme, CardThemeConfig> = {
  emerald: orbitalCardTheme,
  blue: orbitalCardTheme,
};

/** Four static registration ticks for dashboard instrument panels. */
export const DashboardFrameTicks = memo(function DashboardFrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 !m-0 text-bone/70">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
});

// ============================================================================
// TYPES
// ============================================================================

interface DashboardGridProps {
  /** Content for the left/primary column */
  primary: ReactNode;
  /** Content for the right/secondary column */
  secondary: ReactNode;
  /** Whether to reverse column order on desktop (secondary first) */
  reverseOnDesktop?: boolean;
  /** Gap between columns - 'sm' | 'md' | 'lg' */
  gap?: 'sm' | 'md' | 'lg';
  /** Whether the primary column should be wider */
  primaryWider?: boolean;
  /** Additional className for the grid container */
  className?: string;
}

interface DashboardSectionProps {
  children: ReactNode;
  /** Optional title for the section */
  title?: string;
  /** Optional subtitle */
  subtitle?: string;
  /** Whether to add inner padding */
  padded?: boolean;
  /** Additional className */
  className?: string;
}

// ============================================================================
// DASHBOARD SECTION COMPONENT
// ============================================================================

export const DashboardSection = memo(function DashboardSection({
  children,
  title,
  subtitle,
  padded = false,
  className = '',
}: DashboardSectionProps) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldAnimate = !caps.prefersReducedMotion;

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0, y: 10 } : undefined}
      animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1 }}
      transition={{ duration: shouldAnimate ? 0.45 : 0, ease: 'easeOut' }}
      className={`min-w-0 ${padded ? 'p-4 sm:p-6' : ''} ${className}`}
    >
      {(title || subtitle) && (
        <div className="mb-2.5 sm:mb-3">
          {title && (
            <h3 className="type-novel break-words text-lg text-bone">
              {title.split(' ').slice(0, -1).join(' ')}{' '}
              <em className="type-editorial-alt">{title.split(' ').slice(-1).join(' ')}</em>
            </h3>
          )}
          {subtitle && (
            <p className="mt-2 text-sm leading-relaxed text-bone-2">{subtitle}</p>
          )}
        </div>
      )}
      {children}
    </motion.div>
  );
});

// ============================================================================
// DASHBOARD GRID COMPONENT
// ============================================================================

function DashboardGridComponent({
  primary,
  secondary,
  reverseOnDesktop = false,
  gap = 'md',
  primaryWider = false,
  className = '',
}: DashboardGridProps) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldAnimate = !caps.prefersReducedMotion;

  const gapClass = {
    sm: 'gap-2 sm:gap-3',
    md: 'gap-3 sm:gap-4',
    lg: 'gap-4 sm:gap-5',
  }[gap];

  // Grid column sizing
  const gridCols = primaryWider
    ? 'md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]'
    : 'md:grid-cols-2';

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0 } : undefined}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldAnimate ? 0.45 : 0 }}
      className={`
        mx-auto w-full min-w-0 max-w-[1320px] grid grid-cols-1 px-5 sm:px-8 ${gridCols} ${gapClass}
        ${className}
      `}
    >
      {/* Primary content - appears first on mobile */}
      <div className={`min-w-0 ${reverseOnDesktop ? 'md:order-2' : 'md:order-1'}`}>
        {primary}
      </div>
      
      {/* Secondary content - appears second on mobile */}
      <div className={`min-w-0 ${reverseOnDesktop ? 'md:order-1' : 'md:order-2'}`}>
        {secondary}
      </div>
    </motion.div>
  );
}

export const DashboardGrid = memo(DashboardGridComponent);

// ============================================================================
// DASHBOARD CARD WRAPPER
// ============================================================================

interface DashboardCardProps {
  children: ReactNode;
  /** Visual variant */
  variant?: 'default' | 'elevated' | 'glass';
  /** Additional className */
  className?: string;
  /** Whether card is interactive (adds hover effects) */
  interactive?: boolean;
  /** Color theme - defaults to emerald */
  theme?: DashboardCardTheme;
}

export const DashboardCard = memo(function DashboardCard({
  children,
  variant = 'default',
  className = '',
  interactive = false,
  theme = 'emerald',
}: DashboardCardProps) {
  const baseStyles = 'relative min-w-0 rounded-none text-bone';
  const themeStyles = cardThemeConfig[theme];
  
  const getVariantStyles = () => {
    switch (variant) {
      case 'elevated':
        return `
          ${themeStyles.elevated.gradient}
          border ${themeStyles.elevated.border} ${themeStyles.elevated.shadow}
          ${interactive ? `${themeStyles.elevated.hoverShadow} ${themeStyles.elevated.hoverBorder} transition-colors duration-150 motion-reduce:transition-none` : ''}
        `;
      case 'glass':
        return `
          ${themeStyles.glass.bg} border ${themeStyles.glass.border}
          ${themeStyles.glass.shadow}
          ${interactive ? `${themeStyles.glass.hoverBg} ${themeStyles.glass.hoverBorder} transition-colors duration-150 motion-reduce:transition-none` : ''}
        `;
      default:
        return `
          ${themeStyles.default.bg} border ${themeStyles.default.border}
          ${interactive ? `${themeStyles.default.hoverBorder} ${themeStyles.default.hoverBg} transition-colors duration-150 motion-reduce:transition-none` : ''}
        `;
    }
  };

  return (
    <div className={`${baseStyles} ${getVariantStyles()} ${className}`}>
      <DashboardFrameTicks />
      {children}
    </div>
  );
});

// ============================================================================
// HORIZONTAL SCROLL CONTAINER
// ============================================================================

interface HorizontalScrollProps {
  children: ReactNode;
  /** Gap between items */
  gap?: 'sm' | 'md' | 'lg';
  /** Additional className */
  className?: string;
  /** Whether to show scroll hints on edges */
  showScrollHints?: boolean;
}

export const HorizontalScroll = memo(function HorizontalScroll({
  children,
  gap = 'md',
  className = '',
  showScrollHints = false,
}: HorizontalScrollProps) {
  const gapClass = {
    sm: 'gap-2',
    md: 'gap-3',
    lg: 'gap-4',
  }[gap];

  return (
    <div className={`relative min-w-0 ${className}`}>
      {/* Scroll container */}
      <div 
        className={`
          flex ${gapClass} overflow-x-auto pb-2
          scrollbar-hide motion-safe:scroll-smooth snap-x snap-mandatory
          min-w-0 max-w-full
        `}
      >
        {children}
      </div>
      
      {/* Hairline scroll boundaries */}
      {showScrollHints && (
        <>
          <div className="absolute left-0 top-0 bottom-2 w-px bg-line-dark pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-2 w-px bg-line-dark pointer-events-none" />
        </>
      )}
    </div>
  );
});

// ============================================================================
// STACKED LAYOUT (VERTICAL WITH SPACING)
// ============================================================================

interface StackedLayoutProps {
  children: ReactNode;
  /** Gap between items */
  gap?: 'xs' | 'sm' | 'md' | 'lg';
  /** Additional className */
  className?: string;
}

export const StackedLayout = memo(function StackedLayout({
  children,
  gap = 'md',
  className = '',
}: StackedLayoutProps) {
  const gapClass = {
    xs: 'space-y-1.5',
    sm: 'space-y-2 sm:space-y-2.5',
    md: 'space-y-3 sm:space-y-4',
    lg: 'space-y-4 sm:space-y-5 md:space-y-6',
  }[gap];

  return (
    <div className={`min-w-0 ${gapClass} ${className}`}>
      {children}
    </div>
  );
});

export default DashboardGrid;
