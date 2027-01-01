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
 * BrandMark — All Terrain Tree Service emblem.
 *
 * Drawn as a vector so it stays crisp from 32px to 512px and needs no white
 * tile on the dark CANOPY surfaces: a bone geometric conifer over a blueprint
 * terrain ridge, an ember sun and trunk, framed by a hairline tile with
 * corner ticks. Works on void, paper and modal surfaces alike.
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
        viewBox="0 0 64 64"
        width={size}
        height={size}
        role="img"
        aria-label="All Terrain Tree Service"
        className="block h-full w-full"
      >
        <rect
          x="0.75"
          y="0.75"
          width="62.5"
          height="62.5"
          fill="#0B100D"
          stroke="rgba(224,222,215,0.26)"
          strokeWidth="1.5"
        />
        {/* corner ticks */}
        <path
          d="M4 12V4h8M52 4h8v8M60 52v8h-8M12 60H4v-8"
          fill="none"
          stroke="#E4EAE1"
          strokeWidth="1.6"
          strokeOpacity="0.85"
        />
        {/* blueprint terrain ridge */}
        <path
          d="M10 54 L19 49.5 L27 52.5 L36 47.5 L54 53.5"
          fill="none"
          stroke="#00A1FF"
          strokeWidth="1.7"
          strokeLinejoin="miter"
          strokeOpacity="0.9"
        />
        {/* ember sun */}
        <circle cx="46.5" cy="15" r="3.7" fill="#FF3D00" />
        {/* geometric conifer — three bone tiers separated by dark cuts */}
        <path
          d="M32 8 L22 21 H42 Z"
          fill="#E4EAE1"
          stroke="#0B100D"
          strokeWidth="2.2"
          strokeLinejoin="miter"
        />
        <path
          d="M32 16 L18 33 H46 Z"
          fill="#E4EAE1"
          stroke="#0B100D"
          strokeWidth="2.2"
          strokeLinejoin="miter"
        />
        <path
          d="M32 25 L14 46 H50 Z"
          fill="#E4EAE1"
          stroke="#0B100D"
          strokeWidth="2.2"
          strokeLinejoin="miter"
        />
        {/* ember trunk */}
        <path d="M32 46 V56" stroke="#FF3D00" strokeWidth="2.8" />
      </svg>
    </span>
  );
}

export const BrandMark = memo(BrandMarkComponent);
export default BrandMark;
