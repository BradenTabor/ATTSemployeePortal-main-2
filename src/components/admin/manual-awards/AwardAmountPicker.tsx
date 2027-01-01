import { useMemo } from 'react';
import { cn } from '../../../lib/utils';
import { getAvailableAwardPresets } from '../../../lib/manualAwards';
import type { AwarderBudgetHint } from '../../../types/manualAwards';

interface AwardAmountPickerProps {
  value: number | null;
  onChange: (amount: number) => void;
  isAdmin: boolean;
  budgetHint?: AwarderBudgetHint;
  disabled?: boolean;
}

export function AwardAmountPicker({
  value,
  onChange,
  isAdmin,
  budgetHint,
  disabled,
}: AwardAmountPickerProps) {
  const { positive, negative } = useMemo(
    () => getAvailableAwardPresets(isAdmin, budgetHint),
    [isAdmin, budgetHint]
  );

  const hasPresets = positive.length > 0 || negative.length > 0;

  return (
    <div>
      <span
        id="award-amount-label"
        className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
      >
        Amount
      </span>

      {!hasPresets ? (
        <p
          role="status"
          className="mt-1.5 border border-line-light bg-paper-2 px-3 py-3 text-sm text-ink-2"
        >
          No preset amounts available with your remaining budget this month.
        </p>
      ) : (
        <div
          role="listbox"
          aria-labelledby="award-amount-label"
          aria-required="true"
          className="mt-1.5 max-h-[176px] overflow-y-auto overscroll-contain border border-line-light bg-paper p-1.5 space-y-1.5 scrollbar-thin [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]"
        >
          {positive.map((preset) => (
            <PresetOption
              key={preset}
              preset={preset}
              selected={value === preset}
              disabled={disabled}
              onSelect={onChange}
              tone="positive"
            />
          ))}

          {negative.length > 0 && (
            <>
              <p className="px-1 pt-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
                Deduct
              </p>
              {negative.map((preset) => (
                <PresetOption
                  key={preset}
                  preset={preset}
                  selected={value === preset}
                  disabled={disabled}
                  onSelect={onChange}
                  tone="negative"
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface PresetOptionProps {
  preset: number;
  selected: boolean;
  disabled?: boolean;
  onSelect: (amount: number) => void;
  tone: 'positive' | 'negative';
}

function PresetOption({ preset, selected, disabled, onSelect, tone }: PresetOptionProps) {
  const isPositive = tone === 'positive';
  const label = preset > 0 ? `+${preset}` : `${preset}`;

  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      disabled={disabled}
      onClick={() => onSelect(preset)}
      className={cn(
        'min-h-11 w-full border px-3 py-2 text-left font-mono text-sm font-semibold tabular-nums transition-colors motion-reduce:transition-none',
        'focus-visible:outline focus-visible:outline-ember',
        'disabled:cursor-not-allowed disabled:border-dashed',
        selected
          ? 'border-ember bg-ember/10 text-ember'
          : isPositive
            ? 'border-line-light bg-paper text-ink hover:border-ink/40 hover:bg-paper-2'
            : 'border-line-light bg-paper text-ink-2 hover:border-ink/40 hover:bg-paper-2'
      )}
    >
      {label} pts
    </button>
  );
}
