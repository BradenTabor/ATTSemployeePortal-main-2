import type { CertificationQuestion } from "../../types/certifications";

interface TestQuestionProps {
  question: CertificationQuestion;
  questionIndex: number;
  totalQuestions: number;
  value: string;
  onChange: (answer: string) => void;
}

export function TestQuestion({
  question,
  questionIndex,
  totalQuestions,
  value,
  onChange,
}: TestQuestionProps) {
  const options = question.options ?? {};
  const keys = Object.keys(options).sort();
  const isShortAnswer = question.question_type === "short_answer";

  return (
    <div className="relative min-w-0 rounded-none border border-line-light bg-paper px-5 py-5 text-ink sm:p-8">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <p className="mb-3 break-words font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-2">
        Question {questionIndex + 1} of {totalQuestions}
        {question.category && ` · ${question.category}`}
        {isShortAnswer && (
          <span className="ml-2 inline-block rounded-none border border-line-light px-2 py-1 text-[11px] text-ink">
            Written Response
          </span>
        )}
      </p>
      <p className="type-novel mb-6 break-words text-xl leading-snug text-ink">{question.question_text}</p>

      {isShortAnswer ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your answer here..."
          rows={4}
          className="min-h-11 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 transition-colors duration-150 focus-visible:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        />
      ) : (
        <div className="space-y-2">
          {keys.map((k) => (
            <label
              key={k}
              className={`flex min-h-[44px] min-w-0 cursor-pointer items-start gap-3 rounded-none border px-4 py-3 text-sm transition-colors duration-150 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ember motion-reduce:transition-none ${
                value === k
                  ? "border-ember bg-ember/10 text-ember"
                  : "border-line-light bg-paper text-ink hover:border-ink-2 hover:bg-paper-2"
              }`}
            >
              <input
                type="radio"
                name={`q-${question.question_id}`}
                value={k}
                checked={value === k}
                onChange={() => onChange(k)}
                className="mt-0.5 h-4 w-4 shrink-0 appearance-none rounded-none border border-ink-2 bg-paper checked:border-[5px] checked:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
              />
              <span className="min-w-0 break-words font-medium text-ink">{options[k]}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
