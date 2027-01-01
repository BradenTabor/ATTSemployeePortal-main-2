import { memo, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { getRoleDashboard } from "@/lib/navigation";
import { useNetworkStore } from "@/lib/networkStatus";
import { cn } from "@/lib/utils";
import { EASE_CANOPY } from "@/motion/presets";

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  manager: "Manager",
  mechanic: "Mechanic",
  general_foreman: "General Foreman",
  safety_officer: "Safety Officer",
  foreman: "Foreman",
  employee: "Crew",
};

function useCentralClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("en-US", {
    timeZone: "America/Chicago",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const date = now
    .toLocaleDateString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "2-digit" })
    .toUpperCase();
  return { time, date };
}

interface InstrumentBarProps {
  /** Page title rendered in the display face */
  title?: string;
  /** Visually hide the title (page renders its own h1) */
  hideTitle?: boolean;
  className?: string;
}

/**
 * InstrumentBar — the CANOPY app header. A thin instrument rail: brand mark,
 * page title in the display face, and a live readout (Central time, link
 * status, role) set in the mono face. Back/return navigation is the sticky
 * <ReturnButton> dock, not the header, so it never scrolls out of reach.
 */
function InstrumentBarComponent({ title, hideTitle, className }: InstrumentBarProps) {
  const { role, fullName } = useAuth();
  const reduceMotion = useReducedMotion();
  const { time, date } = useCentralClock();
  const online = useNetworkStore((s) => s.isOnline);
  const home = getRoleDashboard(role);
  const initials = (fullName ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  return (
    <header className={cn("relative w-full bg-void", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center">
          <Link
            to={home}
            className="group relative flex min-h-11 items-center gap-3 rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ember"
            aria-label="Go to dashboard"
          >
            <span aria-hidden="true" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-1 font-display text-[15px] font-extrabold tracking-[-0.06em] text-bone">
              <span className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
              ATTS
              <span className="pointer-events-none absolute -bottom-px -right-px h-2 w-2 border-b border-r border-bone-2" />
            </span>
            <span className="flex min-w-0 flex-col leading-none">
              <span className="type-display text-[clamp(1.25rem,2vw,1.5rem)] text-bone transition-colors duration-150 group-hover:text-paper motion-reduce:transition-none">
                All Terrain
              </span>
              <span className="type-instrument mt-2 text-bone-2">Tree Service · Portal</span>
            </span>
          </Link>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:w-auto sm:justify-end">
          <div className="type-instrument flex shrink-0 flex-col gap-1 text-bone-2">
            <span className="flex items-baseline gap-2"><span className="text-bone">{time}</span><span>CT</span></span>
            <span>{date}</span>
          </div>

          <span
            className="type-instrument inline-flex min-h-11 shrink-0 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 text-bone-2"
            aria-live="polite"
            aria-atomic="true"
          >
            <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", online ? "bg-verdant-500" : "bg-ember")} />
            <span>{online ? "Link" : "Offline"}</span>
          </span>

          <span className="inline-flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-1 py-1 pl-1 pr-3">
            <span aria-hidden="true" className="type-instrument flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone">
              {initials || "—"}
            </span>
            <span className="type-instrument max-w-[7em] text-bone-2">{(role && ROLE_LABEL[role]) ?? role ?? "Guest"}</span>
          </span>
        </div>
      </div>

      <motion.div
        className="mt-4 h-px origin-left bg-line-dark"
        initial={reduceMotion ? false : { scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.6, ease: EASE_CANOPY }}
        aria-hidden
      />

      {title && !hideTitle && (
        <motion.p
          aria-hidden="true"
          className="type-display mt-6 break-words text-[clamp(2rem,4.5vw,3rem)] text-bone"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, ease: EASE_CANOPY }}
        >
          {title}
        </motion.p>
      )}
    </header>
  );
}

export const InstrumentBar = memo(InstrumentBarComponent);
export default InstrumentBar;
