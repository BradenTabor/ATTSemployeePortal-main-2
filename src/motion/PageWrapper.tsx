import { memo, ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageWrapperProps {
  children: ReactNode;
  className?: string;
}

/**
 * PageWrapper - route entrance (soft dissolve, `.page-enter` in index.css).
 *
 * Deliberately CSS, not framer-motion. Pages behind a guard load their chunk
 * after this wrapper mounts; that suspends the route, React tears down the
 * wrapper's effects mid-tween, and a JS tween never resumes, which left whole
 * dashboards stuck at opacity 0. A CSS animation always ends visible.
 */
function PageWrapperComponent({ children, className }: PageWrapperProps) {
  return <div className={cn('page-enter', className)}>{children}</div>;
}

export const PageWrapper = memo(PageWrapperComponent);
export default PageWrapper;
