import { forwardRef, memo, useEffect, useState, type ForwardedRef } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { getRoleDashboard } from "@/lib/navigation";
import { useNetworkStore } from "@/lib/networkStatus";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/canopy/BrandMark";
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
function InstrumentBarComponent({ title, hideTitle, className }: InstrumentBarProps, ref: ForwardedRef<HTMLElement>) {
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
    <header ref={ref} className={cn("sticky top-0 z-50 w-full border-b border-line-dark bg-void", className)}>
      <div className="mx-auto flex min-h-[55px] w-full min-w-0 max-w-[1320px] items-center justify-between gap-2 px-5 sm:min-h-[63px] sm:gap-4 sm:px-8">
        <div className="flex min-w-0 items-center">
          <Link
            to={home}
            className="group relative flex min-h-11 min-w-11 items-center gap-2 rounded-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ember sm:gap-3 sm:justify-start"
            aria-label="Go to dashboard"
          >
            <BrandMark size={36} />
            <span className="flex min-w-0 flex-col leading-none">
              <span className="type-novel text-[13px] uppercase tracking-[-0.01em] text-bone transition-colors duration-150 group-hover:text-paper motion-reduce:transition-none sm:text-[clamp(1.15rem,2vw,1.35rem)]">
                ATTS
              </span>
              <span className="type-instrument mt-1 hidden text-bone-2 sm:block">All Terrain Tree Service</span>
            </span>
          </Link>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <div className="type-instrument flex shrink-0 flex-col gap-1 text-bone-2" role="group" aria-label={`${time} Central time, ${date}`}>
            <span className="flex items-baseline gap-2"><span className="text-bone">{time}</span><span>CT</span></span>
            <span className="sr-only sm:not-sr-only">{date}</span>
          </div>

          <span
            className="type-instrument inline-flex min-h-11 shrink-0 items-center gap-2 rounded-none text-bone-2 sm:border sm:border-line-dark sm:bg-surface-2 sm:px-3"
            role="status"
            aria-label={online ? "Link online" : "Offline"}
            aria-live="polite"
            aria-atomic="true"
          >
            <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", online ? "bg-verdant-500" : "bg-ember")} />
            <span className="sr-only sm:not-sr-only">{online ? "Link" : "Offline"}</span>
          </span>

          <span role="group" aria-label={`${fullName || initials || "User"}, ${(role && ROLE_LABEL[role]) ?? role ?? "Guest"}`} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-2 py-1 sm:pl-1 sm:pr-3">
            <span aria-hidden="true" className="type-instrument hidden h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-3 text-bone sm:flex">
              {initials || "—"}
            </span>
            <span className="type-instrument max-w-[6.5em] truncate whitespace-nowrap text-bone-2 sm:max-w-[9em]">{(role && ROLE_LABEL[role]) ?? role ?? "Guest"}</span>
          </span>
        </div>
      </div>

      {title && !hideTitle && (
        <motion.p
          aria-hidden="true"
          className="type-display sr-only text-bone sm:not-sr-only sm:mx-auto sm:w-full sm:max-w-[1320px] sm:break-words sm:px-8 sm:pb-3 sm:text-[clamp(2rem,4.5vw,3rem)]"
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

export const InstrumentBar = memo(forwardRef(InstrumentBarComponent));
export default InstrumentBar;
