import { lazy, memo, Suspense, useCallback, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { getDeviceCapabilities } from "@/lib/mobilePerf";

/**
 * Understory — the CANOPY / ORBITAL atmosphere.
 *
 * The fixed viewport instance paints CSS linework immediately, then (on
 * capable devices) lazy-loads the WebGL2 shader. Section-local instances stay
 * transparent so content columns never paint another atmospheric surface.
 * Low-end devices, reduced-motion users, and browsers without WebGL2 keep
 * the same viewport-wide CSS layer.
 */

const UnderstoryGL = lazy(() => import("./UnderstoryGL"));

interface UnderstoryProps {
  /** 0–1 overall glow intensity */
  intensity?: number;
  /** Own the viewport atmosphere; local instances remain transparent. */
  fixed?: boolean;
  className?: string;
}

function CssUnderstory({ intensity }: { intensity: number }) {
  return (
    <div className="absolute inset-0" style={{ opacity: intensity }}>
      <div className="absolute inset-0 bg-[radial-gradient(100%_80%_at_90%_0%,rgba(0,161,255,0.025),transparent_75%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(100%_90%_at_0%_100%,rgba(61,220,132,0.015),transparent_75%)]" />
    </div>
  );
}

function UnderstoryComponent({ intensity = 1, fixed = false, className = "" }: UnderstoryProps) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reduceMotion = useReducedMotion();
  const glowIntensity = Math.max(0, Math.min(1, intensity));
  const [glFailed, setGlFailed] = useState(false);
  // Phones never run the WebGL field: the CSS linework is identical, cheaper
  // on battery, and avoids Safari's canvas-alpha compositing quirks.
  const finePointer = typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches !== false;
  const useGL = fixed && !caps.isLowEnd && !caps.isMobile && finePointer && !(reduceMotion ?? caps.prefersReducedMotion) && !glFailed;
  const onUnsupported = useCallback(() => setGlFailed(true), []);

  // AppAtmosphere owns the single fixed background across route changes.
  // Masking a second field only softens its boundary: the extra tint and
  // independently aligned grid still expose the content column as it scrolls.
  // Keep local wrappers for existing callers, but paint all layers only once.
  if (!fixed) {
    return <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden />;
  }

  return (
    <div
      className={`pointer-events-none fixed bg-void inset-0 overflow-hidden ${className}`}
      aria-hidden
    >
      <CssUnderstory intensity={glowIntensity} />
      {useGL && (
        <div className="absolute inset-0">
          <Suspense fallback={null}>
            <UnderstoryGL intensity={glowIntensity} onUnsupported={onUnsupported} />
          </Suspense>
        </div>
      )}
      {/* Static technical linework and sparse points survive the CSS fallback. */}
      <div
        className="absolute inset-0"
        style={{
          opacity: glowIntensity,
          backgroundImage: "linear-gradient(rgba(0,161,255,0.018) 1px,transparent 1px),linear-gradient(90deg,rgba(0,161,255,0.018) 1px,transparent 1px),radial-gradient(circle,rgba(224,222,215,0.16) 0.5px,transparent 1px)",
          backgroundSize: "96px 96px,96px 96px,173px 157px",
          backgroundPosition: "center top,center top,31px 47px",
        }}
      />
    </div>
  );
}

export const Understory = memo(UnderstoryComponent);
export default Understory;
