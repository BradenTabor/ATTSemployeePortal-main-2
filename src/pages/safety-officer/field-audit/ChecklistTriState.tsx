/**
 * ChecklistTriState — NEW field-audit-only Pass / Fail / N/A segmented control.
 *
 * Built fresh from the P/F/N-A pattern for the field audit checklist. Deliberately
 * NOT shared with DailyEquipmentInspectionForm / DVIRForm — rewiring those live
 * safety forms is a behavior-preserving refactor for a separate, test-backed
 * commit. Mild duplication here beats regressing two working forms.
 *
 * Renders an accessible radiogroup; `value === ""` means unanswered.
 */

import { Check, X, Minus } from "lucide-react";
import type { TriValue } from "../fieldAuditConstants";

type TriChoice = Exclude<TriValue, "">;

interface TriOption {
  value: TriChoice;
  label: string;
  icon: typeof Check;
  /** Classes applied when this option is selected. */
  selected: string;
}

const OPTIONS: TriOption[] = [
  {
    value: "P",
    label: "Pass",
    icon: Check,
    selected:
      "border-ember bg-ember/10 text-ember",
  },
  {
    value: "F",
    label: "Fail",
    icon: X,
    selected:
      "border-ember bg-ember/10 text-ember",
  },
  {
    value: "NA",
    label: "N/A",
    icon: Minus,
    selected: "border-ember bg-ember/10 text-ember",
  },
];

interface ChecklistTriStateProps {
  value: TriValue;
  onChange: (value: TriChoice) => void;
  disabled?: boolean;
  /** Accessible label for the group (e.g. the item text). */
  ariaLabel: string;
  className?: string;
}

export default function ChecklistTriState({
  value,
  onChange,
  disabled = false,
  ariaLabel,
  className = "",
}: ChecklistTriStateProps) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex min-w-0 items-stretch gap-1.5 ${className}`}
    >
      {OPTIONS.map((opt) => {
        const isSelected = value === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={opt.label}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={[
              "inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-none border px-3 py-2 font-mono text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none",
              "min-h-11 min-w-[3.25rem] disabled:border-dashed disabled:cursor-not-allowed",
              "focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
              isSelected
                ? opt.selected
                : "border-line-light bg-paper-2 text-ink-2 hover:border-ink-2 hover:bg-paper-3 hover:text-ink",
            ].join(" ")}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden />
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
