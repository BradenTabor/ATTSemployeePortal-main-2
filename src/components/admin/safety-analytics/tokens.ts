/** CANOPY / ORBITAL safety instruments and paper records. */
export const analyticsFocus =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed';

export const analytics = {
  page: 'relative min-w-0 w-full max-w-[1320px] mx-auto space-y-5 px-5 sm:px-8 text-bone font-body [&_button]:min-h-11 [&_button]:min-w-11 [&_input]:min-h-11 [&_select]:min-h-11',
  panel: 'relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone',
  paperValue: 'font-mono tabular-nums text-ink',
  paperLabel: 'font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2',
  paperHint: 'text-xs text-ink-2 leading-relaxed',
  paper: 'relative min-w-0 rounded-none border border-line-light bg-paper text-ink [&_.text-danger]:text-[#A8222B] [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.16)]',
  eyebrow: 'font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2',
  title: 'type-novel text-[clamp(1.5rem,4vw,2.5rem)] text-bone',
  subtitle: 'mt-2 max-w-[68ch] text-sm text-bone-2 leading-relaxed',
  label: 'font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2',
  value: 'font-mono tabular-nums text-bone',
  hint: 'text-xs text-bone-2 leading-relaxed',
  chip:
    'inline-flex items-center gap-1.5 rounded-none border border-line-dark bg-surface-2 px-2.5 py-1 font-mono text-[11px] text-bone-2',
} as const;

export function fillTone(value: number): string {
  if (value >= 80) return 'text-current';
  if (value >= 50) return 'text-current';
  return 'text-danger';
}

export function fillBar(value: number): string {
  if (value >= 80) return 'bg-blueprint';
  if (value >= 50) return 'bg-bone-2';
  return 'bg-danger';
}

export function scoreTone(score: number): string {
  if (score >= 80) return 'border-ink/30 bg-paper-2 text-ink';
  if (score >= 50) return 'border-ink/30 bg-paper-2 text-ink';
  return 'border-danger/40 bg-paper text-[#A8222B]';
}
