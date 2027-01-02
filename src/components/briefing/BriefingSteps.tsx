import { Cloud, Flame, Lightbulb, Target, Volume2, Loader2, Check, AlertTriangle, Users, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  BRIEFING_COPY,
  STEP_COPY,
  humanizeBriefingLabel,
  type BriefingConditions,
  type BriefingSections,
  type FocusCard,
  type KnowledgeScore,
} from '@/lib/briefing';
import { BriefingFooterCta, BriefingFrameTicks, BriefingStepTitle } from './BriefingChrome';
import { BriefingQuestionCard } from './BriefingQuestionCard';
import type { BriefingQuestion } from '@/lib/briefing';

const FOCUS_ICON = {
  cert: Award,
  hazard: AlertTriangle,
  incident: AlertTriangle,
  role: Target,
  weather: Cloud,
  crew: Users,
  standard: Lightbulb,
} as const;

const FOCUS_TONE = {
  info: 'border-line-dark bg-surface-1',
  watch: 'border-line-dark bg-surface-2',
  urgent: 'border-bone/40 bg-surface-2',
} as const;

const LABEL = 'font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2';
const PANEL = 'relative border border-line-dark bg-surface-1 text-bone';
const PAPER = 'relative border border-line-light bg-[#F4F0E6] text-ink [--line-dark:rgba(39,38,37,0.3)] [--canopy-disabled-text:#595650]';

export function TodayStep({
  dateLabel,
  message,
  conditions,
  tip,
  isListening,
  ttsLoading,
  onListen,
  onContinue,
}: {
  dateLabel: string;
  message: string;
  conditions?: BriefingConditions | null;
  tip: string;
  isListening: boolean;
  ttsLoading: boolean;
  onListen: () => void;
  onContinue: () => void;
}) {
  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <p className={LABEL}>01 / {STEP_COPY.today.kicker}</p>
        <BriefingStepTitle>{STEP_COPY.today.title}</BriefingStepTitle>
        <p className="text-sm text-bone-2">{dateLabel}</p>
      </header>

      {conditions && (
        <div className={cn(PANEL, 'p-4 space-y-3')}>
          <div className="flex flex-wrap gap-2">
            {conditions.conditions && <Readout label="Sky" value={conditions.conditions} />}
            {conditions.tempF != null && (
              <Readout label="Temp" value={`${Math.round(conditions.tempF)}°`} />
            )}
            {conditions.windSpeed != null && conditions.windSpeed > 0 && (
              <Readout label="Wind" value={`${Math.round(conditions.windSpeed)}`} unit="mph" />
            )}
          </div>
          {conditions.note && (
            <p className="text-sm text-bone-2 leading-relaxed">{conditions.note}</p>
          )}
        </div>
      )}

      <article className={cn(PAPER, 'p-5 space-y-4 sm:p-6')}>
        <BriefingFrameTicks paper />
        <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{message}</p>
        <button
          type="button"
          onClick={onListen}
          disabled={ttsLoading}
          className={cn(
            'inline-flex min-h-[44px] items-center gap-2 border border-line-light bg-transparent px-3.5 py-2 text-sm font-medium text-ink',
            'hover:border-ember hover:text-ember motion-reduce:transition-none',
          )}
        >
          {ttsLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <Volume2 className={cn('h-3.5 w-3.5', isListening && 'text-ember')} aria-hidden />
          )}
          {ttsLoading ? BRIEFING_COPY.listenLoading : isListening ? BRIEFING_COPY.listening : BRIEFING_COPY.listen}
        </button>
      </article>

      <div className={cn(PANEL, 'flex items-start gap-3 p-4')}>
        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-bone" aria-hidden />
        <p className="text-sm text-bone leading-relaxed">{tip}</p>
      </div>

      <BriefingFooterCta label={BRIEFING_COPY.heardThis} onClick={onContinue} />
    </div>
  );
}

function Readout({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="min-w-0 flex-1 border border-line-dark bg-surface-2 px-3 py-3">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2">{label}</p>
      <p className="mt-2 break-words font-mono text-sm tabular-nums text-bone">
        {value}
        {unit ? <span className="ml-1 text-sm text-bone-2">{unit}</span> : null}
      </p>
    </div>
  );
}

export function YouStep({
  streak,
  crewLine,
  companyLine,
  cards,
  acked,
  onAck,
  onBack,
  onContinue,
}: {
  streak: number;
  crewLine: string | null;
  companyLine: string | null;
  cards: FocusCard[];
  acked: Record<string, boolean>;
  onAck: (id: string) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const allAcked = cards.every((c) => acked[c.id]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <p className={LABEL}>02 / {STEP_COPY.you.kicker}</p>
        <BriefingStepTitle>{STEP_COPY.you.title}</BriefingStepTitle>
      </header>

      <div className={cn(PANEL, 'p-5 flex items-center gap-4')}>
        <BriefingFrameTicks />
        <Flame className="h-8 w-8 shrink-0 text-bone-2" aria-hidden />
        <div className="min-w-0">
          <p className="font-mono text-2xl font-semibold tabular-nums text-bone">{streak}</p>
          <p className="text-sm font-medium text-bone">
            {streak > 0 ? `day${streak === 1 ? '' : 's'} in a row` : BRIEFING_COPY.startStreak}
          </p>
          {streak === 0 && (
            <p className="mt-1 text-sm text-bone-2">{BRIEFING_COPY.streakBody}</p>
          )}
          {(crewLine || companyLine) && (
            <p className="mt-2 text-sm text-bone-2">
              {[crewLine, companyLine].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      </div>

      <p className="text-sm text-bone-2">{BRIEFING_COPY.tapCards}</p>

      {cards.length === 0 && (
        <div className="relative border border-line-dark bg-surface-1 p-5 text-sm leading-relaxed text-bone-2">
          <BriefingFrameTicks />
          No additional focus items today. Continue to the knowledge check.
        </div>
      )}

      <ul className="space-y-3">
        {cards.map((card) => {
          const Icon = FOCUS_ICON[card.kind];
          const done = Boolean(acked[card.id]);
          return (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => onAck(card.id)}
                className={cn(
                  'relative min-h-11 w-full border p-5 text-left transition-colors duration-150 motion-reduce:transition-none',
                  done ? 'border-ember bg-ember/10' : FOCUS_TONE[card.severity],
                  !done && 'hover:border-ember',
                )}
              >
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-bone" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm font-semibold', done ? 'text-ember' : 'text-bone')}>{card.title}</p>
                    <p className="mt-1 text-sm text-bone leading-relaxed">{card.body}</p>
                    {card.chips?.length ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {card.chips.map((chip) => (
                          <span
                            key={chip}
                            className="border border-line-dark px-2.5 py-1.5 text-sm text-bone-2"
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className={cn('mt-3 text-sm', done ? 'text-ember' : 'text-bone-2')}>
                      {done ? BRIEFING_COPY.acknowledged : BRIEFING_COPY.tapToAck}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border',
                      done
                        ? 'border-ember bg-ember/10 text-ember'
                        : 'border-line-dark',
                    )}
                    aria-hidden
                  >
                    {done ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
        <BriefingFooterCta label={BRIEFING_COPY.back} variant="ghost" onClick={onBack} />
        <BriefingFooterCta label={BRIEFING_COPY.continue} disabled={!allAcked} onClick={onContinue} />
      </div>
    </div>
  );
}

export function CheckStep({
  questions,
  currentIndex,
  selected,
  revealed,
  onSelect,
  onNext,
  onBack,
}: {
  questions: BriefingQuestion[];
  currentIndex: number;
  selected: Record<string, string>;
  revealed: Record<string, boolean>;
  onSelect: (questionId: string, optionId: string) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const question = questions[currentIndex];
  if (!question) return (
    <div className="relative space-y-5 border border-line-dark bg-surface-1 p-6 text-bone">
      <BriefingFrameTicks />
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2">03 / Knowledge check</p>
      <h2 className="type-display text-2xl">No questions available</h2>
      <p className="text-sm leading-relaxed text-bone-2">Go back to review your focus items, then try the knowledge check again.</p>
      <BriefingFooterCta label={BRIEFING_COPY.back} variant="ghost" onClick={onBack} />
    </div>
  );
  const isRevealed = Boolean(revealed[question.id]);
  const isLast = currentIndex >= questions.length - 1;

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <p className={LABEL}>03 / {STEP_COPY.check.kicker}</p>
        <BriefingStepTitle>{STEP_COPY.check.title}</BriefingStepTitle>
        <p className="text-sm leading-relaxed text-bone-2">{BRIEFING_COPY.quizProgress}</p>
      </header>

      <BriefingQuestionCard
        question={question}
        index={currentIndex}
        total={questions.length}
        selectedId={selected[question.id] ?? null}
        revealed={isRevealed}
        onSelect={(optionId) => onSelect(question.id, optionId)}
      />

      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
        <BriefingFooterCta label={BRIEFING_COPY.back} variant="ghost" onClick={onBack} />
        <BriefingFooterCta
          label={isLast ? BRIEFING_COPY.continue : BRIEFING_COPY.nextQuestion}
          disabled={!isRevealed}
          onClick={onNext}
        />
      </div>
    </div>
  );
}

const RELATED_FORM_ROUTES: Record<string, { path: string; label: string }> = {
  dvir: { path: '/dashboard/forms/dvir', label: 'DVIR' },
  equipment: { path: '/dashboard/forms/equipment-inspection', label: 'Equipment inspection' },
  jsa: { path: '/forms/jsa', label: 'Daily JSA' },
};

export function GoStep({
  score,
  sections,
  relatedForms,
  rememberLine,
  openEnded,
  onOpenEnded,
  showClaim,
  showClaimWindowNote,
  pending,
  submissionError = false,
  onBack,
  onSubmit,
}: {
  score: KnowledgeScore;
  sections?: BriefingSections | null;
  relatedForms?: string[];
  rememberLine: string;
  openEnded: string;
  onOpenEnded: (value: string) => void;
  showClaim: boolean;
  showClaimWindowNote: boolean;
  pending: boolean;
  submissionError?: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const hazards = (sections?.topHazards ?? [])
    .map((h) => humanizeBriefingLabel(h.hazard))
    .filter(Boolean)
    .slice(0, 4);
  const ppe = (sections?.ppeReminders ?? [])
    .map((p) => humanizeBriefingLabel(p))
    .filter(Boolean)
    .slice(0, 5);

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <p className={LABEL}>04 / {STEP_COPY.go.kicker}</p>
        <BriefingStepTitle>{STEP_COPY.go.title}</BriefingStepTitle>
      </header>

      {score.total > 0 && (
        <div className={cn(PANEL, 'p-5')}>
          <BriefingFrameTicks />
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className={LABEL}>{BRIEFING_COPY.scoreLabel}</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-bone">
                {score.correct}
                <span className="text-lg text-bone-2">/{score.total}</span>
              </p>
            </div>
            <p className="font-mono text-sm tabular-nums text-bone-2">
              {Math.round((score.correct / score.total) * 100)}%
            </p>
          </div>
          <div className="mt-4 h-px overflow-hidden bg-line-dark" aria-hidden>
            <div
              className="h-full bg-blueprint"
              style={{ width: `${Math.round((score.correct / score.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {score.missed.length > 0 && (
        <div className={cn('relative border border-danger bg-surface-1 text-bone', 'p-4 space-y-3')}>
          <p className="text-sm font-semibold text-bone">{BRIEFING_COPY.missedTitle}</p>
          {score.missed.map((miss) => (
            <div key={miss.questionId} className="text-sm leading-relaxed text-bone">
              <p className="font-medium text-bone">{miss.questionText}</p>
              <p className="mt-1">
                <span className="text-bone-2">{BRIEFING_COPY.correctAnswer}: </span>
                {miss.correctText}
              </p>
              {miss.explanation && <p className="mt-1 text-bone">{miss.explanation}</p>}
            </div>
          ))}
        </div>
      )}

      {(hazards.length > 0 || ppe.length > 0) && (
        <div className={cn(PANEL, 'p-4 space-y-3')}>
          {hazards.length > 0 && (
            <div>
              <p className={LABEL}>Watch for</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {hazards.map((h) => (
                  <span key={h} className="border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone-2">
                    {h}
                  </span>
                ))}
              </div>
            </div>
          )}
          {ppe.length > 0 && (
            <div>
              <p className={LABEL}>PPE</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ppe.map((p) => (
                  <span key={p} className="border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone-2">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-sm font-medium text-bone-2">{rememberLine}</p>

      {relatedForms && relatedForms.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {relatedForms.map((form) => {
            const spec = RELATED_FORM_ROUTES[form];
            if (!spec) return null;
            return (
              <Link
                key={form}
                to={spec.path}
                className="inline-flex min-h-[44px] items-center border border-line-dark bg-surface-1 px-4 py-2 text-sm font-medium text-bone-2 hover:border-ember hover:bg-ember/10 hover:text-ember"
              >
                {spec.label}
              </Link>
            );
          })}
        </div>
      )}

      <div className={cn(PAPER, 'p-5 space-y-3 sm:p-6')}>
        <BriefingFrameTicks paper />
        <label htmlFor="briefing-commit" className="text-sm font-semibold text-ink">
          {BRIEFING_COPY.commitLabel}{' '}
          <span className="text-[#595650]">({BRIEFING_COPY.optional})</span>
        </label>
        <p className="text-sm text-[#595650]">{BRIEFING_COPY.commitHint}</p>
        <textarea
          id="briefing-commit"
          value={openEnded}
          onChange={(e) => onOpenEnded(e.target.value.slice(0, 200))}
          placeholder={BRIEFING_COPY.commitPlaceholder}
          maxLength={200}
          rows={3}
          className="min-h-28 w-full resize-none rounded-none border border-line-light bg-transparent px-4 py-3 text-base text-ink placeholder:text-ink/60"
        />
        {openEnded.length > 0 && (
          <p className="font-mono text-[11px] tabular-nums text-[#595650]">{openEnded.length}/200</p>
        )}
      </div>

      {showClaimWindowNote && (
        <p className="text-center text-sm text-bone-2">{BRIEFING_COPY.claimWindow}</p>
      )}

      {submissionError && (
        <div className="border border-danger bg-surface-1 p-4 text-[13px] leading-relaxed text-bone-2 sm:text-sm" role="alert">
          <p className="font-semibold text-bone">Briefing could not be completed.</p>
          <p className="mt-1">Your answers are still here. Check your connection and try again below.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 xs:grid-cols-2">
        <BriefingFooterCta label={BRIEFING_COPY.back} variant="ghost" onClick={onBack} />
        <BriefingFooterCta
          label={submissionError ? 'Try again' : showClaim ? BRIEFING_COPY.completeAndClaim : BRIEFING_COPY.complete}
          pending={pending}
          onClick={onSubmit}
        />
      </div>
    </div>
  );
}
