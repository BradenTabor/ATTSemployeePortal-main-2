import { Check, Cloud, CloudRain, CloudSnow, Droplets, Snowflake, Sun, Thermometer, Wind } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../../lib/utils";
import { VoiceInputButton } from "../VoiceInputButton";

const WEATHER_CONDITIONS = [
  { key: "sunny", label: "Sunny", icon: Sun },
  { key: "rain", label: "Rain", icon: CloudRain },
  { key: "overcast", label: "Overcast", icon: Cloud },
  { key: "windy", label: "Windy", icon: Wind },
];

const WEATHER_MODIFIERS = [
  { key: "hot_dry", label: "Hot / Dry", icon: Thermometer },
  { key: "wet", label: "Wet", icon: Droplets },
  { key: "cold", label: "Cold", icon: Snowflake },
  { key: "ice_snow", label: "Ice / Snow", icon: CloudSnow },
];

interface StepConditionsProps {
  form: {
    weatherConditions: Record<string, boolean>;
    weatherModifiers: Record<string, boolean>;
    weatherHazards: string;
  };
  onBooleanGroupChange: (
    group: "weatherConditions" | "weatherModifiers",
    key: string
  ) => void;
  onInputChange: (key: "weatherHazards", value: string) => void;
}

interface ToggleButtonGroupProps {
  title: string;
  items: { key: string; label: string; icon: LucideIcon }[];
  state: Record<string, boolean>;
  onToggle: (key: string) => void;
}

function ToggleButtonGroup({
  title,
  items,
  state,
  onToggle,
}: ToggleButtonGroupProps) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-ink-2 uppercase mb-2 font-mono tracking-[0.14em]">
        {title}
      </p>
      <div className="grid gap-2 grid-cols-2">
        {items.map((item) => {
          const active = state[item.key];
          const Icon = item.icon;
          return (
            <button
              type="button"
              key={item.key}
              onClick={() => onToggle(item.key)}
              aria-pressed={!!active}
              className={cn(
                "flex min-h-11 min-w-0 items-center justify-between gap-1.5 rounded-none border px-2 py-2.5 text-left text-sm transition-colors motion-reduce:transition-none touch-manipulation",
                active
                  ? "border-ember bg-ember/10 text-ember font-medium"
                  : "border-line-light bg-paper text-ink-2 hover:border-ink-2 hover:bg-paper-2 active:bg-paper-3"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Icon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={cn("h-5 w-5 shrink-0", active ? "text-ember" : "text-blueprint")}
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </span>
              <Check aria-hidden="true" strokeWidth={1.6} className={cn("h-4 w-4 shrink-0", active ? "text-ember" : "invisible")} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StepConditions({
  form,
  onBooleanGroupChange,
  onInputChange,
}: StepConditionsProps) {
  return (
    <div className="relative flex flex-col gap-5 border border-line-light bg-paper p-4 text-ink sm:p-5">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </div>
      {/* Weather */}
      <div className="grid gap-4 sm:grid-cols-2">
        <ToggleButtonGroup
          title="Weather"
          items={WEATHER_CONDITIONS}
          state={form.weatherConditions}
          onToggle={(key) => onBooleanGroupChange("weatherConditions", key)}
        />
        <ToggleButtonGroup
          title="Surface / Temperature"
          items={WEATHER_MODIFIERS}
          state={form.weatherModifiers}
          onToggle={(key) => onBooleanGroupChange("weatherModifiers", key)}
        />
      </div>

      {/* Hazards & Mitigation */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-ink-2 uppercase font-mono tracking-[0.14em]">
            Weather Hazards & Mitigation
          </p>
          <VoiceInputButton
            onTranscript={(text) => onInputChange("weatherHazards", text)}
            currentValue={form.weatherHazards}
            appendMode={true}
            size="sm"
          />
        </div>
        <textarea
          aria-label="Weather Hazards & Mitigation"
          rows={3}
          value={form.weatherHazards}
          onChange={(e) => onInputChange("weatherHazards", e.target.value)}
          className="w-full min-h-11 rounded-none border border-line-light bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-ember"
          placeholder="Describe any weather-related hazards and mitigation..."
        />
      </div>
    </div>
  );
}
