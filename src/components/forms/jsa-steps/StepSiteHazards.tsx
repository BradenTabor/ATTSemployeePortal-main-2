import { AlertTriangle, Zap, Car } from "lucide-react";
import { cn } from "../../../lib/utils";
import { ElectricalHazardSection, type CrewMember } from "../ElectricalHazardSection";
import type { ElectricalHazardData } from "../../../types/electricalHazard";

const ELECTRICAL_HAZARD_KEYS = ['lines_energized', 'secondary_voltage', 'open_wire_secondary'];

const HAZARD_ITEMS = [
  { key: "lines_energized", label: "Lines energized?" },
  { key: "secondary_voltage", label: "Secondary voltage?" },
  { key: "open_wire_secondary", label: "Open-wire secondary?" },
  { key: "guy_wire_present", label: "Guy wire present?" },
  { key: "rotten_poles", label: "Rotten poles?" },
  { key: "broken_poles", label: "Broken/damaged poles?" },
  { key: "line_clearances_signed", label: "Clearances signed?" },
  { key: "voltages_grounded", label: "Voltages grounded?" },
  { key: "voltages_verified", label: "Grounds verified?" },
];

const TRAFFIC_HAZARDS = [
  { key: "hills", label: "Hills" },
  { key: "curves", label: "Curves" },
  { key: "heavy_traffic", label: "Heavy traffic" },
  { key: "construction_zone", label: "Construction" },
  { key: "school_zone", label: "School zone" },
  { key: "closing_lane", label: "Closing lane?" },
  { key: "flagger_needed", label: "Flagger needed?" },
  { key: "flagger_trained", label: "Flagger trained?" },
  { key: "has_stop_paddles", label: "Stop paddles?" },
  { key: "has_radios", label: "Radios ready?" },
];

const TRAFFIC_SETUP = [
  { key: "warning_signs_used", label: "Equipment/hazards signs?" },
  { key: "warning_signs_distance", label: "Signs at distance?" },
  { key: "reflective_cones", label: "Cones placed?" },
  { key: "cone_separation", label: "Cone separation?" },
  { key: "buffer_zone", label: "Buffer zone?" },
];

interface StepSiteHazardsProps {
  form: {
    hazardsPresent: Record<string, boolean>;
    trafficHazards: Record<string, boolean>;
    trafficSetup: Record<string, boolean>;
    electricalHazardData?: ElectricalHazardData | null;
  };
  onBooleanGroupChange: (
    group: "hazardsPresent" | "trafficHazards" | "trafficSetup",
    key: string
  ) => void;
  onElectricalHazardChange?: (data: ElectricalHazardData | null) => void;
  crewMembers?: CrewMember[];
}

interface ToggleGroupProps {
  items: { key: string; label: string }[];
  state: Record<string, boolean>;
  onToggle: (key: string) => void;
  cols?: number;
}

function CornerTicks() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

function ToggleGroup({ items, state, onToggle, cols = 2 }: ToggleGroupProps) {
  return (
    <div className={cn("grid grid-cols-2 gap-2", cols === 3 && "sm:grid-cols-3")}>
      {items.map((item) => {
        const active = state[item.key];
        return (
          <button
            type="button"
            key={item.key}
            onClick={() => onToggle(item.key)}
            aria-pressed={!!active}
            className={cn(
              "flex min-h-11 min-w-0 flex-wrap items-center gap-2 rounded-none border px-2.5 py-3 text-left text-sm leading-snug transition-colors touch-manipulation motion-reduce:transition-none",
              active
                ? "border-ember bg-ember/10 text-ink font-medium"
                : "border-line-light bg-paper-2 text-ink hover:border-ink hover:bg-paper-3 active:border-ember"
            )}
          >
            <span aria-hidden="true" className={cn("flex h-4 w-4 shrink-0 items-center justify-center border", active ? "border-ember bg-ember text-void" : "border-ink-2")}>
              {active && <span className="h-1.5 w-1.5 bg-void" />}
            </span>
            <span className="min-w-0 flex-1 break-words">{item.label}</span>
            {active && ELECTRICAL_HAZARD_KEYS.includes(item.key) && (
              <span className="border border-danger bg-danger/10 px-1.5 py-1 font-mono text-[11px] uppercase tracking-wide text-[#9F2529]">
                High risk
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function StepSiteHazards({
  form,
  onBooleanGroupChange,
  onElectricalHazardChange,
  crewMembers = [],
}: StepSiteHazardsProps) {
  const hasElectricalHazard = ELECTRICAL_HAZARD_KEYS.some((k) => form.hazardsPresent[k]);
  const canShowElectricalSection = hasElectricalHazard && onElectricalHazardChange != null;

  return (
    <div className="min-w-0 space-y-4 text-bone">
      {/* Electrical Hazards */}
      <div className="relative space-y-3 rounded-none border border-line-light bg-paper p-3 text-ink sm:p-4">
        <CornerTicks />
        <div className="flex items-center gap-2 border-b border-line-light pb-3">
          <Zap aria-hidden="true" className="h-4 w-4 shrink-0 text-ink" />
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
            Electrical Hazards
          </p>
        </div>
        <ToggleGroup
          items={HAZARD_ITEMS}
          state={form.hazardsPresent}
          onToggle={(key) => onBooleanGroupChange("hazardsPresent", key)}
          cols={3}
        />
      </div>

      {canShowElectricalSection && (
        <ElectricalHazardSection
          value={form.electricalHazardData ?? null}
          onChange={onElectricalHazardChange}
          crewMembers={crewMembers}
        />
      )}

      {/* Traffic Hazards */}
      <div className="relative space-y-3 rounded-none border border-line-light bg-paper p-3 text-ink sm:p-4">
        <CornerTicks />
        <div className="flex items-center gap-2 border-b border-line-light pb-3">
          <Car aria-hidden="true" className="h-4 w-4 shrink-0 text-ink" />
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
            Traffic Hazards
          </p>
        </div>
        <ToggleGroup
          items={TRAFFIC_HAZARDS}
          state={form.trafficHazards}
          onToggle={(key) => onBooleanGroupChange("trafficHazards", key)}
        />
      </div>

      {/* Work Zone Setup */}
      <div className="relative space-y-3 rounded-none border border-line-light bg-paper p-3 text-ink sm:p-4">
        <CornerTicks />
        <div className="flex items-center gap-2 border-b border-line-light pb-3">
          <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0 text-ink" />
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
            Work Zone Setup
          </p>
        </div>
        <ToggleGroup
          items={TRAFFIC_SETUP}
          state={form.trafficSetup}
          onToggle={(key) => onBooleanGroupChange("trafficSetup", key)}
        />
      </div>
    </div>
  );
}
