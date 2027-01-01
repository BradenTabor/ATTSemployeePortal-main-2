import { Check, CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  BRIEFING_COPY,
  coachingForAnswer,
  type BriefingQuestion,
} from '@/lib/briefing';
import { BriefingFrameTicks } from './BriefingChrome';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

interface BriefingQuestionCardProps {
  question: BriefingQuestion;
  index: number;
  total: number;
  selectedId: string | null;
  revealed: boolean;
  onSelect: (optionId: string) => void;
}

export function BriefingQuestionCard({
  question,
  index,
  total,
  selectedId,
  revealed,
  onSelect,
}: BriefingQuestionCardProps) {
  const isKnowledge = question.kind === 'knowledge' && Boolean(question.correctOptionId);
  const isCorrect = isKnowledge && selectedId === question.correctOptionId;
  const coaching = selectedId ? coachingForAnswer(question, selectedId) : null;

  return (
    <section className="relative space-y-5 border border-line-light bg-[#F4F0E6] p-5 text-ink sm:p-6" aria-labelledby={`briefing-q-${question.id}`}>
      <BriefingFrameTicks paper />
      <div className="flex items-center justify-between gap-3 border-b border-line-light pb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#595650]">
          {isKnowledge ? BRIEFING_COPY.knowledgeLabel : BRIEFING_COPY.checkinLabel}
        </p>
        <p className="shrink-0 font-mono text-[11px] tabular-nums text-[#595650]">{index + 1}/{total}</p>
      </div>

      <h3 id={`briefing-q-${question.id}`} className="font-display text-[clamp(1.25rem,3vw,1.5rem)] font-semibold leading-snug tracking-[-0.03em] text-ink whitespace-normal">
        {question.text}
      </h3>

      <div className="space-y-3" role="radiogroup" aria-label={question.text}>
        {question.options.map((opt, optIndex) => {
          const selected = selectedId === opt.id;
          const showCorrect = revealed && isKnowledge && opt.id === question.correctOptionId;
          const showWrong = revealed && isKnowledge && selected && !isCorrect;
          const letter = OPTION_LETTERS[optIndex] ?? String(optIndex + 1);

          return (
            <div key={opt.id} className="bg-surface-1">
              <div className={cn('border p-1', selected ? 'border-ember bg-ember/10' : 'border-line-dark')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={revealed}
                  onClick={() => onSelect(opt.id)}
                  className={cn(
                    'flex min-h-14 w-full items-start gap-3 rounded-none border border-transparent px-3 py-3 text-left text-bone transition-colors motion-reduce:transition-none [--canopy-disabled-text:rgba(224,222,215,0.82)]',
                    selected ? 'text-ember [--canopy-disabled-text:#FF3D00]' : 'hover:border-ember hover:bg-ember/10',
                    revealed && 'disabled:pointer-events-none',
                  )}
                >
                  <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px]', selected ? 'border-ember text-ember' : 'border-line-dark text-bone-2')} aria-hidden>
                    {letter}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-sm leading-relaxed whitespace-normal">{opt.text}</span>
                  {showCorrect ? (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-bone" aria-hidden />
                  ) : showWrong ? (
                    <XCircle className="mt-1 h-4 w-4 shrink-0 text-danger" aria-hidden />
                  ) : selected ? (
                    <Check className="mt-1 h-4 w-4 shrink-0 text-ember" aria-hidden />
                  ) : (
                    <span className="mt-1 h-4 w-4 shrink-0 border border-line-dark" aria-hidden />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {revealed && isKnowledge && (
        <div className={cn('border bg-surface-1 px-4 py-4 text-sm leading-relaxed text-bone-2', isCorrect ? 'border-line-dark' : 'border-danger')} role="status">
          <p className="flex items-center gap-2 text-sm font-semibold text-bone">
            {isCorrect && <span className="h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden />}
            {isCorrect ? BRIEFING_COPY.correct : BRIEFING_COPY.incorrect}
          </p>
          {!isCorrect && <p className="mt-2"><span className="text-bone">{BRIEFING_COPY.correctAnswer}: </span>{question.options.find((o) => o.id === question.correctOptionId)?.text}</p>}
          {question.explanation && <p className="mt-2"><span className="text-bone">{BRIEFING_COPY.whyItMatters}: </span>{question.explanation}</p>}
          {question.standardRef && <p className="mt-4 inline-flex max-w-full border border-line-dark px-3 py-2 text-sm text-bone-2">{question.standardRef}</p>}
        </div>
      )}

      {revealed && !isKnowledge && coaching && (
        <div className="border border-line-light px-4 py-4 text-sm leading-relaxed text-[#595650]" role="status">
          <p className="text-sm font-semibold text-ink">{BRIEFING_COPY.coachingLabel}</p>
          <p className="mt-2">{coaching}</p>
        </div>
      )}
    </section>
  );
}
