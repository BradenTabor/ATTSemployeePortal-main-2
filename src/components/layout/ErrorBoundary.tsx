import { forwardRef } from 'react';
import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { queryClient } from '../../lib/queryClient';
import { logger } from '../../lib/logger';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface ErrorFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

function ErrorFallback({ error, resetErrorBoundary }: ErrorFallbackProps) {
  return (
    <div className="mx-auto flex min-h-[400px] w-full max-w-[1320px] items-center justify-center px-5 py-8 sm:px-8">
      <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-5 text-left text-bone sm:p-8 space-y-6">
        <FrameTicks />
        <div className="flex h-12 w-12 items-center justify-center border border-danger/40 bg-surface-2">
          <AlertTriangle className="w-8 h-8 text-danger" />
        </div>

        <div className="space-y-2">
          <h2 className="type-novel text-2xl text-bone">Something went <span className="type-editorial-alt">wrong</span></h2>
          <p className="text-sm text-bone-2">
            An unexpected error occurred. Please try again.
          </p>
        </div>

        {import.meta.env.DEV && (
          <pre className="max-h-32 overflow-auto border border-line-light bg-paper p-4 text-left font-mono text-xs text-ink">
            {error.message}
          </pre>
        )}

        <button
          onClick={resetErrorBoundary}
          className="inline-flex min-h-11 items-center gap-2 border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-ember/90 motion-reduce:transition-none"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    </div>
  );
}

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
}

export const AppErrorBoundary = forwardRef<HTMLDivElement, AppErrorBoundaryProps>(
  function AppErrorBoundary({ children, onReset }, ref) {
    return (
      <div ref={ref}>
        <ReactErrorBoundary
          FallbackComponent={ErrorFallback}
          onError={(error, info) => {
            logger.error('React Error Boundary caught error:', error);
            logger.error('Component stack:', info.componentStack);
          }}
          onReset={() => {
            queryClient.clear();
            onReset?.();
          }}
        >
          {children}
        </ReactErrorBoundary>
      </div>
    );
  }
);

// Page-level error boundary with smaller UI
export function PageErrorBoundary({ children }: { children: React.ReactNode }) {
  return (
    <ReactErrorBoundary
      fallback={
        <div className="relative border border-line-dark bg-surface-1 p-5 text-left text-bone sm:p-8">
          <FrameTicks />
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center border border-danger/40 bg-surface-2">
            <AlertTriangle className="w-6 h-6 text-danger" />
          </div>
          <p className="text-danger font-medium">Failed to load this section.</p>
          <p className="mt-2 text-sm text-bone-2">Please refresh the page to try again.</p>
        </div>
      }
      onError={(error) => logger.error('Page error:', error)}
    >
      {children}
    </ReactErrorBoundary>
  );
}

// Legacy export for backwards compatibility with main.tsx
// This wraps the new AppErrorBoundary
export function ErrorBoundary({ children }: { children: React.ReactNode }) {
  return <AppErrorBoundary>{children}</AppErrorBoundary>;
}
