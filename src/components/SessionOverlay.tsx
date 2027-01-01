import { useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import LoadingScreen, { LoadingRail, RouteSkeleton } from "@/components/LoadingScreen";
import { EASE_CANOPY_IN } from "@/motion/presets";

interface SessionOverlayProps {
  isLoading: boolean;
  /** Private URLs use the restoration shell even before auth has resolved. */
  restoring?: boolean;
  pathname?: string;
  /** Play a soft chime when the overlay mounts (respects autoplay policy). */
  playSound?: boolean;
}

/**
 * Session restoration occupies the route's space without intercepting input.
 * Public first boot stays minimal; private URLs preview their content geometry.
 */
export default function SessionOverlay({ isLoading, restoring = false, pathname = "/", playSound = false }: SessionOverlayProps) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isLoading || !playSound) return;
    const audio = new Audio("/assets/login-chime.mp3");
    audio.volume = 0.2;
    audio.play().catch(() => {
      /* autoplay blocked before first interaction — silent by design */
    });
  }, [isLoading, playSound]);

  return (
    <AnimatePresence mode="popLayout">
      {isLoading && (
        <motion.div
          key="session-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit="exit"
          variants={{ exit: { opacity: 0, transition: { duration: reduceMotion ? 0 : 0.15, ease: EASE_CANOPY_IN } } }}
          className="pointer-events-none w-full bg-void text-bone"
        >
          {restoring ? (
            <div className="min-h-dvh-safe pb-[var(--canopy-dock-clearance)]" aria-busy="true">
              <div className="border-b border-line-dark pt-[env(safe-area-inset-top,0px)]">
                <div className="mx-auto flex min-h-14 max-w-[calc(1320px+2.5rem)] items-center justify-between gap-4 px-5 sm:min-h-16 lg:max-w-[calc(1320px+6rem)] lg:px-12">
                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-dark bg-surface-2 font-display text-[13px] font-extrabold tracking-tight sm:h-10 sm:w-10 sm:text-sm">ATTS</span>
                  <p className="font-mono text-sm uppercase tracking-[0.12em] text-bone-2" role="status" aria-live="polite">
                    <span className="sr-only">Restoring your session</span>
                    <span aria-hidden="true">Restoring session</span>
                  </p>
                </div>
                <LoadingRail />
              </div>
              <div className="mx-auto w-full max-w-[calc(1320px+2.5rem)] px-5 pt-2 sm:pt-6 lg:max-w-[calc(1320px+6rem)] lg:px-12">
                <RouteSkeleton pathname={pathname} />
              </div>
            </div>
          ) : <LoadingScreen message="Loading employee portal…" />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
