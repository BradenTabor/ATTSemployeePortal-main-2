import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Activity } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

/** Mounted only on the admin dashboard; database RLS also enforces admin access. */
export default function AdminMonitorAccess() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const passwordInput = useRef<HTMLInputElement>(null);

  // Keep the credential in component memory, outside persisted query/draft caches.
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(false);
      try {
        const { data, error: queryError } = await supabase.rpc('get_po_monitor_password');
        if (!active) return;
        if (queryError || typeof data !== 'string' || !data) throw new Error('Unavailable');
        setPassword(data);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const timeout = window.setTimeout(() => setCopyStatus('idle'), 3000);
    return () => window.clearTimeout(timeout);
  }, [copyStatus]);

  async function copyPassword() {
    try {
      await navigator.clipboard.writeText(password);
      setCopyStatus('copied');
    } catch {
      passwordInput.current?.focus();
      passwordInput.current?.select();
      setCopyStatus('failed');
    }
  }

  return (
    <section aria-labelledby="po-monitor-title" className="relative mx-auto w-full min-w-0 max-w-[1320px] space-y-5 rounded-none border border-line-dark bg-surface-1 p-5 text-bone before:pointer-events-none before:absolute before:-left-px before:-top-px before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2 after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2 sm:p-8">
      <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-bone-2" />
      <span aria-hidden className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b border-l border-bone-2" />
      <div className="flex items-start gap-3">
        <Activity className="mt-1 h-5 w-5 shrink-0 text-blueprint" aria-hidden />
        <div className="min-w-0">
          <p className="type-instrument mb-3 text-bone-2">Operations / PO# monitor</p>
          <h3 id="po-monitor-title" className="type-novel max-w-xl text-[clamp(1.75rem,3vw,2.5rem)] text-bone">PO# analytics & system <span className="type-editorial italic">monitor</span></h3>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-bone-2">View purchase order analytics and system health. Copy the password, then open the monitor to log in.</p>
        </div>
      </div>
      {loading ? <p role="status" className="border-t border-line-dark bg-bone/10 p-4 text-sm text-bone-2">Loading login password…</p> : error ? (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="border-l-2 border-danger pl-3 text-sm text-bone">Unable to load the login password. Check your connection and try again.</p>
          <button type="button" onClick={() => setAttempt(value => value + 1)} className="min-h-[44px] rounded-none border border-line-dark px-4 text-sm text-bone transition-colors duration-150 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">Retry password</button>
        </div>
      ) : (
        <div className="border border-line-light bg-paper p-4 text-ink sm:p-5">
          <label htmlFor="po-monitor-password" className="type-instrument mb-3 block text-ink">Monitor login password</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input ref={passwordInput} id="po-monitor-password" type="text" readOnly value={password} autoComplete="off" spellCheck={false}
              className="min-h-[48px] w-full min-w-0 flex-1 rounded-none border border-line-light bg-paper-2 px-3 py-3 font-mono text-base text-ink selection:bg-ink selection:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember" />
            <button type="button" onClick={() => void copyPassword()} className="flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-none border border-ink bg-transparent px-5 py-3 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none">
              {copyStatus === 'copied' ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              {copyStatus === 'copied' ? 'Copied!' : 'Copy password'}
            </button>
          </div>
          <p role="status" className="mt-2 text-sm text-ink-2">
            {copyStatus === 'failed' ? 'Automatic copy is unavailable. The password is selected; use your device’s Copy command.' : copyStatus === 'copied' ? 'Password copied. Paste it into the monitor login.' : ''}
          </p>
        </div>
      )}
      <a href="https://atts-po-monitor.vercel.app/" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[48px] w-full items-center justify-between gap-6 cta-shape-leaf border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors duration-150 hover:border-ink hover:bg-ink hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:w-auto">
        Open PO monitor <ExternalLink className="h-4 w-4" aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </section>
  );
}
