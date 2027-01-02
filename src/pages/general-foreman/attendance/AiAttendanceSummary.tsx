import { useState, useEffect } from 'react';
import { Sparkles, Copy, RefreshCcw, Check, AlertCircle } from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { logger } from '../../../lib/logger';
import { cn } from '../../../lib/utils';
import type { AiSummaryState } from './types';

export interface AttendanceSummaryApiResponse {
  success?: boolean;
  summary?: string;
  cached?: boolean;
  generated_at?: string;
  error?: string;
  retryable?: boolean;
}

async function generateAttendanceSummary(
  startDate: string,
  endDate: string,
  forceRegenerate = false
): Promise<AttendanceSummaryApiResponse> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) {
    throw new Error('Not authenticated. Please log in to generate summaries.');
  }
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('Supabase URL not configured');
  }
  const response = await fetch(`${supabaseUrl}/functions/v1/generate-attendance-summary`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      start_date: startDate,
      end_date: endDate,
      force_regenerate: forceRegenerate,
    }),
  });
  const result = (await response.json()) as AttendanceSummaryApiResponse;
  if (!response.ok) {
    const msg = result.error ?? `Failed to generate summary (${response.status})`;
    const err = new Error(msg) as Error & { retryable?: boolean };
    err.retryable = result.retryable ?? true;
    throw err;
  }
  return result;
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

interface AiAttendanceSummaryProps {
  startDate: string;
  endDate: string;
}

export default function AiAttendanceSummary({ startDate, endDate }: AiAttendanceSummaryProps) {
  const [state, setState] = useState<AiSummaryState>({
    status: 'idle',
    summary: null,
    generatedAt: null,
    cached: false,
    error: null,
    retryable: false,
  });
  const [copied, setCopied] = useState(false);

  const handleGenerate = async (forceRegenerate = false) => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const result = await generateAttendanceSummary(startDate, endDate, forceRegenerate);
      setState({
        status: 'success',
        summary: result.summary ?? null,
        generatedAt: result.generated_at ?? null,
        cached: result.cached ?? false,
        error: null,
        retryable: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate summary';
      const retryable = err instanceof Error && 'retryable' in err ? (err as Error & { retryable: boolean }).retryable : true;
      logger.error('Attendance AI summary failed:', err);
      setState((s) => ({
        ...s,
        status: 'error',
        error: message,
        retryable,
      }));
    }
  };

  const handleCopy = async () => {
    if (!state.summary) return;
    const text = `Attendance Summary (${startDate} – ${endDate})\nGenerated: ${state.generatedAt ?? '—'}\n\n${state.summary}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      logger.error('Failed to copy to clipboard');
    }
  };

  const [isStale, setIsStale] = useState(false);
  useEffect(() => {
    if (!state.generatedAt) return;
    const generated = new Date(state.generatedAt).getTime();
    const check = () =>
      setIsStale((Date.now() - generated) > 24 * 60 * 60 * 1000);
    const t = setTimeout(check, 0);
    const id = setInterval(check, 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(id);
    };
  }, [state.generatedAt]);

  return (
    <div
      className={cn(
        'relative min-w-0 border bg-surface-1 text-bone',
        state.status === 'error'
          ? 'border-danger/50'
          : 'border-line-dark'
      )}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line-dark sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-8 h-8 shrink-0 border border-line-dark flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-blueprint" aria-hidden="true" />
          </div>
          <h2 className="type-novel text-lg text-bone">AI Attendance Summary</h2>
        </div>
        {state.status === 'success' && state.summary && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-bone-2">
              {state.cached && 'Cached · '}
              {state.generatedAt ? formatTimeAgo(state.generatedAt) : ''}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? 'Copied' : 'Copy summary'}
              className="flex min-h-11 min-w-11 items-center justify-center border border-line-dark bg-surface-2 text-bone-2 hover:text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            >
              {copied ? <Check className="w-4 h-4 text-bone" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => handleGenerate(true)}
              aria-label="Regenerate summary"
              className="flex min-h-11 min-w-11 items-center justify-center border border-line-dark bg-surface-2 text-bone-2 hover:text-bone hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            >
              <RefreshCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="px-4 py-4 sm:px-5" aria-live="polite" aria-busy={state.status === 'loading'}>
        {state.status === 'idle' && (
          <div className="py-2">
            <p className="max-w-[68ch] text-sm text-bone-2 mb-4">
              Get a brief AI-generated summary of attendance trends for the selected range.
            </p>
            <button
              type="button"
              onClick={() => handleGenerate(false)}
              className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Generate Summary
            </button>
          </div>
        )}

        {state.status === 'loading' && (
          <div className="py-4 space-y-3" role="status">
            <div className="h-3 w-full border border-line-dark bg-void overflow-hidden" aria-hidden="true">
              <div className="h-full w-1/3 bg-bone/40 motion-safe:animate-pulse" />
            </div>
            <p className="font-mono text-[11px] text-bone-2">Analyzing attendance data...</p>
          </div>
        )}

        {state.status === 'success' && state.summary && (
          <div className="py-2">
            <p className="max-w-[68ch] text-sm leading-relaxed text-bone whitespace-pre-wrap break-words">{state.summary}</p>
            {isStale && (
              <p className="mt-4 border-l border-blueprint pl-3 text-sm text-bone-2">
                Summary may be outdated (over 24h). Use refresh to regenerate.
              </p>
            )}
          </div>
        )}

        {state.status === 'error' && (
          <div className="py-2" role="alert">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-danger flex-shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-danger">Failed to generate summary</p>
                <p className="text-sm text-bone-2 mt-1 break-words">{state.error}</p>
                {state.retryable && (
                  <button
                    type="button"
                    onClick={() => handleGenerate(true)}
                    className="mt-3 min-h-11 border border-line-dark bg-surface-2 px-4 text-sm font-medium text-bone hover:border-bone-2 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
