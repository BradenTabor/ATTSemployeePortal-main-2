/**
 * CANOPY primary action with a restrained, single-pass border highlight.
 * The public styling props remain available for existing callers.
 */

import React, { CSSProperties, memo, forwardRef } from 'react';
import { cn } from '../../lib/utils';

export interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  shimmerSize?: string;
  borderRadius?: string;
  shimmerDuration?: string;
  background?: string;
  className?: string;
  children?: React.ReactNode;
}

export const ShimmerButton = memo(forwardRef<HTMLButtonElement, ShimmerButtonProps>(
  function ShimmerButton(
    {
      shimmerColor = '#040605',
      shimmerSize = '1px',
      shimmerDuration = '450ms',
      borderRadius = '16px 4px 16px 4px',
      background = '#FF3D00',
      className,
      children,
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        style={
          {
            '--shimmer-color': shimmerColor,
            '--radius': borderRadius,
            '--speed': shimmerDuration,
            '--cut': shimmerSize,
            '--bg': background,
          } as CSSProperties
        }
        className={cn(
          'canopy-shimmer-button group relative isolate flex min-h-11 min-w-11 max-w-full cursor-pointer items-center justify-center gap-2 overflow-hidden',
          '[border-radius:var(--radius)] border border-ember px-6 py-3',
          'break-words text-center text-void font-semibold [background:var(--bg)]',
          'transition-colors duration-150 hover:!bg-[#FF5A1F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember',
          'disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-dark disabled:!bg-surface-1 disabled:text-bone-3 disabled:hover:!bg-surface-1 motion-reduce:transition-none',
          className
        )}
        {...props}
      >
        {children}
        <span aria-hidden="true" className="canopy-shimmer-highlight pointer-events-none absolute inset-x-4 bottom-1 h-px bg-[var(--shimmer-color)] opacity-0" />
      </button>
    );
  }
));

const shimmerStyles = `
.canopy-shimmer-highlight {
  height: var(--cut);
  transform-origin: left;
}
.canopy-shimmer-button:not(:disabled):hover .canopy-shimmer-highlight,
.canopy-shimmer-button:focus-visible .canopy-shimmer-highlight {
  animation: canopy-button-line var(--speed) cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
@keyframes canopy-button-line {
  from { opacity: 0; transform: scaleX(0); }
  to { opacity: 0.5; transform: scaleX(1); }
}
@media (prefers-reduced-motion: reduce) {
  .canopy-shimmer-button .canopy-shimmer-highlight {
    animation: none !important;
    transform: none !important;
  }
}
`;

// Inject styles if not already present
if (typeof document !== 'undefined') {
  const styleId = 'shimmer-button-styles';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = shimmerStyles;
    document.head.appendChild(style);
  }
}

export default ShimmerButton;
