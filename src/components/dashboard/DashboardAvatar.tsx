import { memo, useRef, useEffect, useState } from 'react';
import type { IconInteractionProps } from './ExpandableSection';
import { getDeviceCapabilities, getQualitySettings, observeIntersection } from '../../lib/mobilePerf';

export type AvatarVariant = 'announcements' | 'jobs' | 'tools';

interface DashboardAvatarProps extends IconInteractionProps {
  variant: AvatarVariant;
  className?: string;
}

/** Lazy-mounted field equipment illustration; all variants share blueprint linework. */
function DashboardAvatarComponent({
  variant,
  className = '',
}: DashboardAvatarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [hasRendered, setHasRendered] = useState(false);
  const caps = getDeviceCapabilities();
  const quality = getQualitySettings();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      queueMicrotask(() => setIsVisible(true));
      return;
    }
    if (hasRendered) {
      queueMicrotask(() => setIsVisible(true));
      return;
    }
    return observeIntersection(container, (intersecting) => {
      if (intersecting) {
        setIsVisible(true);
        setHasRendered(true);
      }
    }, { rootMargin: '50px' });
  }, [hasRendered]);

  const useSimplifiedAvatar = !quality.enableComplexSVG || caps.isLowEnd || caps.prefersReducedMotion;

  return (
    <div
      ref={containerRef}
      className={`relative shrink-0 text-blueprint ${className}`}
      aria-hidden="true"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '64px 80px' }}
    >
      {isVisible ? (
        <FieldIllustration variant={variant} detailed={!useSimplifiedAvatar} />
      ) : (
        <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" className="h-full w-full opacity-70">
          <path d="M16 24V16h8m32 0h8v8m0 32v8h-8m-32 0h-8v-8M24 40h32M40 24v32" />
        </svg>
      )}
    </div>
  );
}

function FieldIllustration({ variant, detailed }: { variant: AvatarVariant; detailed: boolean }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="1.25" className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 18V8h10m44 0h10v10m0 44v10H62m-44 0H8V62" opacity=".6" />
      {variant === 'announcements' && (
        <>
          <path d="M18 31h17l24-13v44L35 49H18V31Zm17 0v18m-11 0 4 15h10l-6-15M59 32h6v16h-6" />
          {detailed && <path d="m65 23 7-5m-6 22h8m-9 17 7 5M22 36h8m-8 7h8" opacity=".6" />}
        </>
      )}
      {variant === 'jobs' && (
        <>
          <path d="M40 12 27 31h7L23 48h11l-9 14h30l-9-14h11L46 31h7L40 12ZM40 62v10M17 72h46" />
          {detailed && <path d="M16 18h8m-4-4v8m36 34h8m-4-4v8M13 40h8m38 0h8" opacity=".6" />}
        </>
      )}
      {variant === 'tools' && (
        <>
          <path d="m51 13-8 9 2 10 10 2 10-9c2 14-6 22-19 19L25 65l-9-9 21-21c-4-12 3-22 14-22Z" />
          <path d="m22 55 3 3" />
          {detailed && <path d="M16 15h12m-6-6v12m34 40h10m-5-5v10" opacity=".6" />}
        </>
      )}
    </svg>
  );
}

export const DashboardAvatar = memo(DashboardAvatarComponent);
export default DashboardAvatar;
