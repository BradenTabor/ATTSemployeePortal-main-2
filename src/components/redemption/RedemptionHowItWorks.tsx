import { memo } from 'react';
import { REDEMPTION_HOW_IT_WORKS } from '@/lib/redemptionCopy';

export const RedemptionHowItWorks = memo(function RedemptionHowItWorks() {
  return (
    <section
      className={`relative rounded-none border border-line-dark bg-surface-1 text-bone mx-auto w-full min-w-0 max-w-[1320px] px-5 py-5 sm:px-8`}
      aria-labelledby="how-it-works-heading"
      data-testid="redemption-how-it-works"
    >
      <FrameTicks />
      <h2 id="how-it-works-heading" className="type-novel mb-5 text-2xl text-bone">
        How it <span className="type-editorial-alt">works</span>
      </h2>
      <ol className="space-y-4">
        {REDEMPTION_HOW_IT_WORKS.map((step) => (
          <li key={step.step} className="flex gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-void font-mono text-[11px] text-bone-2"
              aria-hidden
            >
              {step.step}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-medium text-bone">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-bone-2">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
});

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}
