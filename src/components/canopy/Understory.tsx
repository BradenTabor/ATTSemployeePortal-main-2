import { lazy, memo, Suspense, useCallback, useMemo, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { getDeviceCapabilities } from "@/lib/mobilePerf";

/**
 * Understory — the CANOPY / ORBITAL atmosphere.
 *
 * Paints layered CSS gradients immediately, then (on capable devices) lazy-
 * loads the WebGL2 shader chunk and fades it in on top. Low-end devices,
 * reduced-motion users, and browsers without WebGL2 keep the CSS layer.
 */

const UnderstoryGL = lazy(() => import("./UnderstoryGL"));

interface UnderstoryProps {
  /** 0–1 overall glow intensity */
  intensity?: number;
  /** Pin to the viewport instead of the nearest positioned ancestor */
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
  const useGL = !caps.isLowEnd && !(reduceMotion ?? caps.prefersReducedMotion) && !glFailed;
  const onUnsupported = useCallback(() => setGlFailed(true), []);
  // Only the viewport layer owns an opaque base. Section-local instances must
  // blend into it at every edge, including beneath short lists. Apply the same
  // generous feather to CSS, linework and WebGL so fallback modes cannot expose
  // the content column's rectangular bounds either.
  const edgeMask = fixed
    ? undefined
    : "radial-gradient(ellipse closest-side at 50% 50%, #000 0%, rgba(0,0,0,0.8) 35%, transparent 100%)";

  return (
    <div
      className={`pointer-events-none ${fixed ? "fixed bg-void" : "absolute"} inset-0 overflow-hidden ${className}`}
      style={{ maskImage: edgeMask, WebkitMaskImage: edgeMask }}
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
