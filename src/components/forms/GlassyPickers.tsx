import { forwardRef, useId } from "react";
import type {
  ChangeEventHandler,
  ComponentType,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import { Calendar, Clock } from "lucide-react";
import { cn } from "../../lib/utils";

type PickerValueFormatter = (value: string) => string;
type PickerVariant = "emerald" | "ember" | "gold";

// Keep the public variant names compatible with existing forms. Every variant
// shares the paper field treatment and the global square ember focus outline.
const PAPER_FIELD_STYLES = {
  iconColor: "text-ink-2",
  focusRing: "focus-visible:ring-ember",
  helperHighlight: "text-ink",
  badge: "text-ink-2",
  border: "border-line-light",
  hoverBorder: "hover:border-ink-2",
};

const VARIANT_STYLES = {
  emerald: PAPER_FIELD_STYLES,
  ember: PAPER_FIELD_STYLES,
  gold: PAPER_FIELD_STYLES,
};

interface BasePickerProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange"> {
  label: ReactNode;
  helperText?: string;
  labelClassName?: string;
  containerClassName?: string;
  icon?: ComponentType<{ className?: string }>;
  onValueChange?: (value: string) => void;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  displayValueFormatter?: PickerValueFormatter;
  variant?: PickerVariant;
}

type PickerType = "date" | "time" | "datetime-local";

interface InternalPickerProps extends BasePickerProps {
  pickerType: PickerType;
}

const BasePicker = forwardRef<HTMLInputElement, InternalPickerProps>(
  (
    {
      label,
      helperText,
      containerClassName,
      labelClassName,
      icon: IconOverride,
      onValueChange,
      onChange,
      displayValueFormatter,
      className,
      pickerType,
      variant = "emerald",
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = rest.id ?? generatedId;
    const Icon = IconOverride || (pickerType === "time" ? Clock : Calendar);
    const value =
      typeof rest.value === "string" ? rest.value : rest.value?.toString();
    const formattedValue =
      value && displayValueFormatter ? displayValueFormatter(value) : undefined;

    // Get theme styles based on variant
    const theme = VARIANT_STYLES[variant];

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(event);
      onValueChange?.(event.target.value);
    };

    return (
      <div className={cn("min-w-0 space-y-1.5 bg-paper text-ink [--canopy-disabled-text:var(--ink-2)]", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              "block font-mono text-xs font-medium uppercase tracking-[0.12em] text-ink-2",
              labelClassName
            )}
          >
            {label}
            {rest.required && <span className="ml-0.5 text-ember">*</span>}
          </label>
        )}
        <div className="relative group">
          <div aria-hidden="true" className={cn("pointer-events-none absolute left-3 top-1/2 -translate-y-1/2", theme.iconColor)}>
            <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
          <input
            {...rest}
            id={inputId}
            ref={ref}
            type={pickerType}
            onChange={handleChange}
            className={cn(
              "min-h-11 w-full min-w-0 rounded-none border bg-paper py-2.5 pl-9 pr-3 text-base text-ink placeholder:text-ink-2 transition-colors motion-reduce:transition-none focus-visible:border-ember focus-visible:ring-2 motion-reduce:transition-none sm:text-sm [color-scheme:light]",
              pickerType === "time" && value && "pr-12",
              theme.border,
              theme.hoverBorder,
              theme.focusRing,
              className
            )}
          />
          {value && pickerType === "time" && (
            <div className={cn("pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-[0.12em]", theme.badge)}>
              24H
            </div>
          )}
        </div>
        {(helperText || formattedValue) && (
          <p className="text-sm leading-relaxed text-ink-2">
            {formattedValue ? (
              <>
                <span className={cn("font-semibold", theme.helperHighlight)}>
                  {formattedValue}
                </span>
                {helperText ? ` • ${helperText}` : ""}
              </>
            ) : (
              helperText
            )}
          </p>
        )}
      </div>
    );
  }
);

BasePicker.displayName = "BasePicker";

const defaultDateFormatter: PickerValueFormatter = (value) => {
  try {
    const [datePart] = value.split("T");
    if (!datePart) return value;
    const [yearStr, monthStr, dayStr] = datePart.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    if (
      Number.isNaN(year) ||
      Number.isNaN(month) ||
      Number.isNaN(day) ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31
    ) {
      return value;
    }
    const uiDate = new Date(year, month - 1, day, 0, 0, 0, 0);
    return new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(uiDate);
  } catch {
    return value;
  }
};

const defaultTimeFormatter: PickerValueFormatter = (value) => {
  try {
    const [hour, minute] = value.split(":").map(Number);
    if (
      Number.isNaN(hour) ||
      Number.isNaN(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      return value;
    }
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return value;
  }
};

type PickerProps = BasePickerProps & {
  displayValueFormatter?: PickerValueFormatter;
  variant?: PickerVariant;
};

export const DateField = forwardRef<HTMLInputElement, PickerProps>(
  ({ displayValueFormatter = defaultDateFormatter, variant = "emerald", ...rest }, ref) => (
    <BasePicker
      ref={ref}
      pickerType="date"
      displayValueFormatter={displayValueFormatter}
      variant={variant}
      {...rest}
    />
  )
);

DateField.displayName = "DateField";

export const TimeField = forwardRef<HTMLInputElement, PickerProps>(
  ({ displayValueFormatter = defaultTimeFormatter, variant = "emerald", ...rest }, ref) => (
    <BasePicker
      ref={ref}
      pickerType="time"
      displayValueFormatter={displayValueFormatter}
      variant={variant}
      {...rest}
    />
  )
);

TimeField.displayName = "TimeField";

