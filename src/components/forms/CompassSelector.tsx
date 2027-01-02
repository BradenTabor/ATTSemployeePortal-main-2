/**
 * CompassSelector: visual 8-direction compass rose for selecting direction.
 * Used for lean direction, fall path, and retreat path in Tree Felling JSA.
 */

import { useMemo } from "react";
import { cn } from "../../lib/utils";
import type { CompassDirection } from "../../types/treeFelling";

const DIRECTIONS: CompassDirection[] = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
];

// Position each label around the circle (N at top, then clockwise)
const ANGLE_BY_DIR: Record<CompassDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315,
};

export interface CompassSelectorProps {
  value: CompassDirection | null;
  onChange: (dir: CompassDirection) => void;
  label: string;
  className?: string;
  "aria-describedby"?: string;
}

export function CompassSelector({
  value,
  onChange,
  label,
  className,
  "aria-describedby": ariaDescribedby,
}: CompassSelectorProps) {
  const radius = 72;
  const center = 100;

  const buttons = useMemo(() => {
    return DIRECTIONS.map((dir) => {
      const angleDeg = ANGLE_BY_DIR[dir];
      const angleRad = (angleDeg * Math.PI) / 180;
      const x = center + radius * Math.sin(angleRad);
      const y = center - radius * Math.cos(angleRad);
      return { dir, x, y };
    });
  }, []);

  return (
    <fieldset className={cn("relative min-w-0 space-y-3 rounded-none border border-line-light bg-paper p-4 text-ink", className)}>
      <legend className="bg-paper px-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">{label}</legend>
      {ariaDescribedby && (
        <p id={ariaDescribedby} className="sr-only">
          Select one of eight compass directions by clicking or using keyboard.
        </p>
      )}
      <div
        className="relative inline-block h-[200px] w-[200px] max-w-full rounded-none border border-line-light bg-paper-2"
        role="group"
        aria-label={label}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
          <span className="absolute inset-x-5 top-1/2 border-t border-line-light" />
          <span className="absolute inset-y-5 left-1/2 border-l border-line-light" />
        </span>
        {buttons.map(({ dir, x, y }) => (
          <button
            key={dir}
            type="button"
            onClick={() => onChange(dir)}
            className={cn(
              "absolute flex h-11 w-11 items-center justify-center rounded-none font-mono text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none",
              "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
              value === dir
                ? "border border-ember bg-ember/10 text-ember"
                : "border border-line-light bg-paper text-ink hover:border-ink-2 hover:bg-paper-3"
            )}
            style={{
              left: `${x - 22}px`,
              top: `${y - 22}px`,
            }}
            aria-pressed={value === dir}
            aria-label={`Direction ${dir}`}
          >
            {dir}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
