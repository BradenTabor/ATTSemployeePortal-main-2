import { Component, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { logger } from '../../lib/logger';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

/**
 * Error boundary for Job Tracker components
 * Provides graceful fallback UI if data fails to load or render
 */
export class JobTrackerErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error('[JobTrackerErrorBoundary] Caught error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div role="alert" className="relative min-w-0 border border-danger/50 bg-surface-1 p-5 text-bone sm:p-8">
          <FrameTicks />
          <div className="flex flex-col items-start space-y-4">
            <div className="w-16 h-16 bg-danger/10 border border-danger/50 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8 text-danger" />
            </div>
            <div>
              <h3 className="type-novel text-2xl text-bone mb-2">Something went <span className="type-editorial-alt">wrong</span></h3>
              <p className="text-sm text-bone-2 max-w-md">
                We encountered an error while loading the job tracker. Please try refreshing the page.
              </p>
              {this.state.error && (
                <p className="break-words text-xs text-danger mt-2 font-mono [overflow-wrap:anywhere]">
                  {this.state.error.message}
                </p>
              )}
            </div>
            <button
              onClick={this.handleRetry}
              className="inline-flex min-h-11 items-center gap-2 px-5 py-2.5 border border-line-dark bg-surface-2 text-bone text-sm font-medium hover:border-bone-2 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}


function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}
