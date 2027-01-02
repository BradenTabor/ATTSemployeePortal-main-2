/**
 * HeatIllnessAlert — Tiered alerts from heat index (OSHA thresholds).
 * Accepts temperature_f and humidity_pct; computes heat index and shows Caution/Warning/Danger.
 */

import { useMemo } from "react";
import { Thermometer } from "lucide-react";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

/**
 * Heat index approximation (°F) from temperature and relative humidity (Rothfusz).
 * Simplified for 80–120°F and 40–100% humidity.
 */
function heatIndexF(tempF: number, humidityPct: number): number {
  if (tempF < 80) return tempF;
  const T = tempF;
  const R = humidityPct;
  const hi =
    -42.379 +
    2.04901523 * T +
    10.1433127 * R -
    0.22475541 * T * R -
    6.83783e-3 * T * T -
    5.481717e-2 * R * R +
    1.22874e-3 * T * T * R +
    8.5282e-4 * T * R * R -
    1.99e-6 * T * T * R * R;
  return Math.round(hi);
}

export interface HeatIllnessAlertProps {
  temperature_f: number;
  humidity_pct: number;
  className?: string;
}

type Tier = "caution" | "warning" | "danger" | null;

export default function HeatIllnessAlert({
  temperature_f,
  humidity_pct,
  className = "",
}: HeatIllnessAlertProps) {
  const { heatIndex, tier, message, title } = useMemo(() => {
    const hi = heatIndexF(temperature_f, humidity_pct);
    let tier: Tier = null;
    let title = "";
    let message = "";
    if (hi >= 105) {
      tier = "danger";
      title = "Danger — High heat index";
      message =
        "Consider postponing non-essential outdoor work. Mandatory buddy system. Hydration and shade every 15 minutes.";
    } else if (hi >= 90) {
      tier = "warning";
      title = "Warning — Elevated heat index";
      message =
        "Mandatory 15-minute shade break every hour. Hydration every 15 minutes. Monitor for signs of heat illness.";
    } else if (hi >= 80) {
      tier = "caution";
      title = "Caution — Moderate heat index";
      message = "Increase water intake. Rest in shade every 30 minutes. Watch for symptoms.";
    }
    return { heatIndex: hi, tier, message, title };
  }, [temperature_f, humidity_pct]);

  if (tier === null) {
    return (
      <div className={`relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone p-4 text-sm ${className}`}>
        <FrameTicks />
        <span className="flex items-center gap-2">
          <Thermometer className="w-4 h-4" aria-hidden />
          Heat index: {heatIndex}°F — No alert
        </span>
      </div>
    );
  }

  const bg =
    tier === "danger"
      ? "bg-danger/10 border-danger/40"
      : tier === "warning"
        ? "bg-surface-1 border-ember/50"
        : "bg-surface-1 border-line-dark";
  const text =
    tier === "danger"
      ? "text-danger"
      : tier === "warning"
        ? "text-bone"
        : "text-bone";

  return (
    <div
      className={`relative min-w-0 rounded-none border p-5 ${bg} ${text} ${className}`}
      role="alert"
      aria-live="polite"
    >
      <FrameTicks />
      <div className="flex flex-wrap items-center gap-2 font-semibold mb-2">
        <Thermometer className="w-5 h-5 flex-shrink-0" aria-hidden />
        <span>{title}</span>
        <span className="text-bone-2 font-normal">({heatIndex}°F heat index)</span>
      </div>
      <p className="text-sm opacity-95">{message}</p>
      <p className="font-mono text-[11px] mt-3 leading-relaxed text-bone-2">
        Based on {temperature_f}°F, {humidity_pct}% humidity. OSHA heat illness prevention guidance.
      </p>
    </div>
  );
}
