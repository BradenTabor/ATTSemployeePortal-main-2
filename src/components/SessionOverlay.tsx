import { useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import LoadingScreen from "@/components/LoadingScreen";
import { EASE_CANOPY_IN } from "@/motion/presets";
import { Z } from "@/lib/zIndex";

interface SessionOverlayProps {
  isLoading: boolean;
  /** Play a soft chime when the overlay mounts (respects autoplay policy). */
  playSound?: boolean;
}

/**
 * SessionOverlay — shown while an existing session is being restored.
 * Reuses the CANOPY splash so cold-load and session-restore feel identical,
 * fades its content over an opaque void backing before uncovering the app.
 */
export default function SessionOverlay({ isLoading, playSound = false }: SessionOverlayProps) {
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
    <AnimatePresence>
      {isLoading && (
        <motion.div
          key="session-overlay"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit="exit"
          variants={{ exit: { opacity: 1, transition: { duration: reduceMotion ? 0 : 0.18 } } }}
          className="fixed inset-0 bg-[var(--void,#040605)]"
          style={{ zIndex: Z.modal }}
        >
          <motion.div variants={{ exit: { opacity: 0, transition: { duration: reduceMotion ? 0 : 0.18, ease: EASE_CANOPY_IN } } }}>
            <LoadingScreen message="Restoring your session" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
