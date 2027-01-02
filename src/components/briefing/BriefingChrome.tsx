import { useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Loader2, Shield } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Z } from '@/lib/zIndex';
import { cn } from '@/lib/utils';
import {
  BRIEFING_COPY,
  BRIEFING_STEPS,
  STEP_COPY,
  type BriefingStepId,
  type KnowledgeScore,
} from '@/lib/briefing';

const STEP_TRANS = { duration: 0.15, ease: [0.2, 0.7, 0.2, 1] as [number, number, number, number] };
const CTA = 'inline-flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-none border px-4 py-3 text-sm font-semibold leading-snug transition-colors motion-reduce:transition-none disabled:border-dashed disabled:bg-transparent disabled:text-bone-2';

function subscribeToConnection(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}
const getConnection = () => navigator.onLine;
const getServerConnection = () => true;

export function BriefingFrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span className={cn('pointer-events-none absolute inset-1', paper ? 'text-ink' : 'text-bone')} aria-hidden="true">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function BriefingStepTitle({ children }: { children: string }) {
  const words = children.trim().split(/\s+/);
  const accent = words.pop();
  return (
    <h2 className="type-display text-[clamp(2rem,5vw,3.5rem)] text-bone">
      {words.length > 0 ? words.join(' ') + ' ' : ''}<span className="type-editorial-alt">{accent}</span>
    </h2>
  );
}

export function BriefingAtmosphere() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      <svg className="absolute right-0 top-0 h-80 w-80 text-blueprint/15 sm:h-[32rem] sm:w-[32rem]" viewBox="0 0 320 320" fill="none">
        <path d="M0 40H320M0 120H320M0 200H320M0 280H320M40 0V320M120 0V320M200 0V320M280 0V320" stroke="currentColor" />
        <path d="M40 280 120 200 200 200 280 40M40 272V288M32 280H48M272 40H288M280 32V48" stroke="currentColor" />
      </svg>
    </div>
  );
}

export function BriefingLoadingState() {
  return (
    <div className="relative isolate min-h-dvh-safe overflow-hidden bg-void font-body text-bone">
      <BriefingAtmosphere />
      <main className="relative z-10 mx-auto w-full max-w-3xl px-5 py-12 pb-[var(--canopy-dock-clearance)] sm:px-12" aria-busy="true">
        <h1 className="sr-only">{BRIEFING_COPY.pageTitle}</h1>
        <div className="relative border border-line-dark bg-surface-1 p-6 sm:p-8">
          <BriefingFrameTicks />
          <div className="mb-6 flex items-center gap-3 border-b border-line-dark pb-5">
            <Shield className="h-6 w-6 text-bone" aria-hidden />
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2">ATTS / Morning muster</p>
          </div>
          <p className="type-display text-2xl text-bone">{BRIEFING_COPY.loadingTitle}</p>
          <p className="mt-3 text-sm leading-relaxed text-bone-2">{BRIEFING_COPY.loadingBody}</p>
          <div className="mt-8 space-y-3" role="status" aria-label="Loading">
            <div className="h-6 w-3/5 border border-line-dark bg-surface-2" />
            <div className="h-24 w-full border border-line-dark bg-surface-2" />
            <div className="grid grid-cols-4 gap-2">
              {BRIEFING_STEPS.map((id) => <div key={id} className="h-11 border border-line-dark bg-surface-2" />)}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function BriefingHeader({ step, progress }: { step: BriefingStepId; progress: number }) {
  const stepIndex = BRIEFING_STEPS.indexOf(step);
  const online = useSyncExternalStore(subscribeToConnection, getConnection, getServerConnection);

  return (
    <header className="sticky top-0 border-b border-line-dark bg-void pt-[env(safe-area-inset-top)]" style={{ zIndex: Z.sticky }}>
      <a href="#briefing-main" className="sr-only focus:not-sr-only focus:absolute focus:left-5 focus:top-4 focus:z-10 focus:min-h-11 focus:bg-surface-2 focus:px-4 focus:py-3 focus:text-sm focus:text-bone">
        {BRIEFING_COPY.skipToContent}
      </a>
      <div className="mx-auto flex max-w-3xl items-start gap-3 px-5 pb-5 pt-6 sm:items-center sm:px-12">
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-1">
          <Shield className="h-5 w-5 text-bone" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="mb-1 font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2">ATTS / Field operations</p>
          <h1 className="font-display text-[clamp(1.5rem,4vw,2rem)] font-semibold leading-tight tracking-[-0.03em] text-bone">{BRIEFING_COPY.pageTitle}</h1>
          <p className="mt-1 text-sm leading-relaxed text-bone-2">{BRIEFING_COPY.pageSubtitle}</p>
        </div>
        <p className="shrink-0 pt-1 font-mono text-[11px] tabular-nums text-bone-2">
          {String(stepIndex + 1).padStart(2, '0')}/04
        </p>
      </div>
      <nav aria-label="Briefing steps" className="mx-auto grid max-w-3xl grid-cols-4 gap-2 px-5 pb-5 sm:px-12">
        {BRIEFING_STEPS.map((id, i) => {
          const active = i === stepIndex;
          const done = i < stepIndex;
          return (
            <div key={id} aria-current={active ? 'step' : undefined} className={cn('min-w-0 border px-2 py-2.5', active ? 'border-ember bg-ember/10 text-ember' : 'border-line-dark bg-surface-1 text-bone-2')}>
              <div className="mb-2 flex h-4 items-center font-mono text-[11px] tabular-nums" aria-hidden>
                {done ? <Check className="h-3.5 w-3.5" /> : String(i + 1).padStart(2, '0')}
              </div>
              <p className="break-words text-sm font-medium leading-tight">{STEP_COPY[id].label}</p>
            </div>
          );
        })}
      </nav>
      <div className="h-px bg-line-dark" aria-hidden>
        <div className="h-full bg-ember transition-[width] duration-150 motion-reduce:transition-none" style={{ width: Math.min(100, Math.max(0, progress * 100)) + '%' }} />
      </div>
      {!online && (
        <div className="border-t border-line-dark bg-surface-1" role="status">
          <div className="mx-auto flex max-w-3xl items-start gap-3 px-5 py-3 sm:px-12">
            <span className="mt-1.5 h-2 w-2 shrink-0 bg-ember" aria-hidden />
            <p className="text-sm leading-relaxed text-bone-2"><strong className="text-bone">Offline.</strong> You can review loaded briefing content. Audio, completion and reward claims need a connection.</p>
          </div>
        </div>
      )}
    </header>
  );
}

export function BriefingSuccessOverlay({ claimed, rememberLine, score, countdown, onGo }: {
  claimed: boolean;
  rememberLine: string;
  score: KnowledgeScore;
  countdown: number;
  onGo: () => void;
}) {
  const reduce = useReducedMotion();
  return createPortal(
    <motion.div style={{ zIndex: Z.modal }} initial={false} animate={{ opacity: 1 }} className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/95 px-5 py-8 font-body text-bone" role="alertdialog" aria-labelledby="briefing-success-title" aria-modal="true">
      <motion.div initial={false} animate={{ opacity: 1 }} transition={reduce ? { duration: 0 } : STEP_TRANS} className="relative my-auto w-full max-w-lg border border-line-dark bg-surface-1 p-6 sm:p-8">
        <BriefingFrameTicks />
        <p className="mb-6 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2"><span className="h-2 w-2 rounded-full bg-verdant-500" aria-hidden />ATTS / Muster complete</p>
        <div className="mb-5 flex h-12 w-12 items-center justify-center border border-line-dark bg-surface-2"><Check className="h-6 w-6 text-bone" aria-hidden /></div>
        <h2 id="briefing-success-title" className="type-display text-[clamp(2rem,5vw,3rem)] text-bone">{claimed ? BRIEFING_COPY.successClaimed : BRIEFING_COPY.successTitle}</h2>
        {score.total > 0 && <p className="mt-5 border-y border-line-dark py-4 font-mono text-sm tabular-nums text-bone-2">{score.correct}/{score.total} knowledge checks</p>}
        <p className="mt-5 text-sm leading-relaxed text-bone-2"><strong className="font-semibold text-bone">{BRIEFING_COPY.successRemember}:</strong> {rememberLine}</p>
        {countdown > 0 && <p className="mt-5 text-sm tabular-nums text-bone-2">{BRIEFING_COPY.dashboardIn} {countdown}…</p>}
        <button type="button" onClick={onGo} className={cn(CTA, 'mt-6 border-ember bg-ember text-void hover:bg-ember/90')}>{BRIEFING_COPY.goDashboard}</button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function BriefingFooterCta({ label, disabled, pending, onClick, variant = 'primary' }: {
  label: string;
  disabled?: boolean;
  pending?: boolean;
  onClick: () => void;
  variant?: 'primary' | 'ghost';
}) {
  return (
    <button type="button" disabled={disabled || pending} onClick={onClick} className={cn(CTA, variant === 'primary' ? 'border-ember bg-ember text-void hover:bg-ember/90' : 'border-line-dark bg-surface-1 text-bone-2 hover:border-ember hover:text-ember')}>
      {pending ? <Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
      {pending ? BRIEFING_COPY.submitting : label}
    </button>
  );
}
