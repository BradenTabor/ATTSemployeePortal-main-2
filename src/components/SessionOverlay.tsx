import { useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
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
 * Shares the static boot shell's styles from index.html for a seamless handoff.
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
          className="boot-shell pointer-events-none w-full"
          data-loading-route={pathname}
        >
          <p className="boot-sr" role="status" aria-live="polite">
            {restoring ? "Restoring your session" : "Loading employee portal…"}
          </p>
          <div aria-busy="true" aria-hidden="true">
            <div className="boot-header">
              <div className="boot-container boot-header-inner">
                <div className="boot-brand">
                  <span className="boot-mark">ATTS</span>
                  <span className="boot-wordmark">All Terrain</span>
                </div>
                <div className="boot-loading">
                  <p className="boot-label">{restoring ? "RESTORING SESSION" : "LOADING"}</p>
                  <div className="boot-track" />
                </div>
              </div>
            </div>
            <div className="boot-container boot-main">
              <div className="boot-heading">
                <div className="boot-line boot-line-label" />
                <div className="boot-line boot-line-title" />
                <div className="boot-line boot-line-short" />
              </div>
              <div className="boot-stats">
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="boot-stat">
                    <div className="boot-line boot-line-label" />
                    <div className="boot-line boot-line-value" />
                    <div className="boot-line boot-line-short" />
                  </div>
                ))}
              </div>
              <div className="boot-panels">
                {[0, 1].map((panel) => (
                  <div key={panel} className="boot-panel">
                    {[0, 1, 2].map((row) => (
                      <div key={row} className="boot-row">
                        <div className="boot-line boot-line-label" />
                        <div className="boot-line" />
                        <div className="boot-line boot-line-short" />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
