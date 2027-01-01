import { memo } from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  /** Tile size in px */
  size?: number;
  className?: string;
  /** Adds the slow canopy float used on hero/auth marks */
  live?: boolean;
}

/**
 * BrandMark — the All Terrain Tree Service (ATTS) logo, redrawn as a vector.
 *
 * Faithful to the original mark: twin green canopies above the bold ATTS
 * lettering, the green terrain sweeps, and the "ALL TERRAIN TREE SERVICE"
 * tagline. Set on a warm CANOPY paper tile with hairline + ink corner ticks so
 * it reads cleanly on dark surfaces (no blown-out white bitmap).
 */
function BrandMarkComponent({ size = 40, className, live = false }: BrandMarkProps) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        live && "anim-float-slow",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 128 128"
        width={size}
        height={size}
        role="img"
        aria-label="ATTS — All Terrain Tree Service"
        className="block h-full w-full"
      >
        <defs>
          <linearGradient id="atts-sweep-a" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#12482a" />
            <stop offset="0.55" stopColor="#1f7a44" />
            <stop offset="1" stopColor="#2fa45a" />
          </linearGradient>
          <linearGradient id="atts-sweep-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2fa45a" />
            <stop offset="1" stopColor="#8df5a8" />
          </linearGradient>
        </defs>

        {/* Warm paper tile + hairline + ink corner ticks */}
        <rect x="0.75" y="0.75" width="126.5" height="126.5" fill="#EFEEEA" />
        <rect
          x="0.75"
          y="0.75"
          width="126.5"
          height="126.5"
          fill="none"
          stroke="rgba(39,38,37,0.28)"
          strokeWidth="1.5"
        />
        <path
          d="M8 22V8h14M106 8h14v14M120 106v14h-14M22 120H8v-14"
          fill="none"
          stroke="rgba(39,38,37,0.55)"
          strokeWidth="1.6"
        />

        {/* Terrain sweeps (behind lettering) */}
        <path
          d="M16 87 C31 74 46 64 61 63 C79 62 96 64 114 59"
          fill="none"
          stroke="url(#atts-sweep-a)"
          strokeWidth="5.6"
        />
        <path
          d="M18 80 C32 68 46 59 60 58 C78 57 96 59 114 54"
          fill="none"
          stroke="url(#atts-sweep-b)"
          strokeWidth="3.2"
        />
        <path
          d="M20 74 C34 63 47 55 60 54 C73 53 86 54 100 51"
          fill="none"
          stroke="#9BEB5B"
          strokeWidth="1.1"
          strokeOpacity="0.9"
        />

        {/* Twin canopies */}
        <g>
          <ellipse cx="43" cy="34" rx="13" ry="10" fill="#1F7A44" />
          <ellipse cx="35" cy="32" rx="8" ry="7" fill="#2FA45A" />
          <ellipse cx="49" cy="30" rx="10" ry="8.5" fill="#3DDC84" />
          <ellipse cx="42" cy="23" rx="8.5" ry="7.4" fill="#5EE898" />
          <ellipse cx="36" cy="24" rx="5" ry="4.4" fill="#8DF5A8" />
          <ellipse cx="47" cy="23" rx="4.2" ry="3.6" fill="#B8F5A6" />

          <ellipse cx="64" cy="38" rx="10" ry="7.6" fill="#1F7A44" />
          <ellipse cx="59" cy="36" rx="6" ry="5" fill="#2FA45A" />
          <ellipse cx="69" cy="35" rx="7" ry="6" fill="#5EE898" />
          <ellipse cx="64" cy="30" rx="6.4" ry="5" fill="#8DF5A8" />
          <ellipse cx="61" cy="29.5" rx="3.5" ry="3" fill="#B8F5A6" />

          {/* Trunks descend behind the lettering */}
          <path d="M43 40 C42 49 42 58 43 68 L46 68 C45 58 45 48 45 40 Z" fill="#1E2A23" />
          <path d="M64 43 C63.5 51 63.5 59 64 68 L66.6 68 C66 59 66 50 66.2 43 Z" fill="#1E2A23" />
        </g>

        {/* ATTS lettermark */}
        <text
          x="15"
          y="105"
          textLength="98"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="'Syne', 'Bricolage Grotesque', system-ui, sans-serif"
          fontWeight="800"
          fontStyle="italic"
          fontSize="41"
          letterSpacing="-1"
          fill="#141815"
        >
          ATTS
        </text>

        {/* Tagline */}
        <text
          x="64"
          y="119"
          textAnchor="middle"
          fontFamily="'Martian Mono', ui-monospace, monospace"
          fontWeight="600"
          fontSize="7"
          letterSpacing="0.35"
          fill="#272625"
        >
          ALL TERRAIN TREE SERVICE
        </text>
      </svg>
    </span>
  );
}

export const BrandMark = memo(BrandMarkComponent);
export default BrandMark;
