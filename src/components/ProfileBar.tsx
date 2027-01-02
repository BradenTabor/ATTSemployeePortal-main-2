import { memo } from "react";
import { motion } from "framer-motion";
import { LogOut, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { getDeviceCapabilities } from "../lib/mobilePerf";

// Theme variants for different dashboard styles
export type ProfileBarTheme = "emerald" | "gold" | "ember" | "purple" | "redwhite" | "bluewhite";

interface ProfileBarProps {
  email: string | undefined;
  role: string | null;
  onSignOut: () => void;
  theme?: ProfileBarTheme;
}

// Theme-specific styling configurations
const neutralTheme = {
  container: "border-line-dark bg-surface-1",
  label: "text-bone-2",
  roleText: "text-bone-2",
};
const themeStyles: Record<ProfileBarTheme, typeof neutralTheme> = {
  emerald: neutralTheme,
  gold: neutralTheme,
  ember: neutralTheme,
  purple: neutralTheme,
  redwhite: neutralTheme,
  bluewhite: neutralTheme,
};

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const ProfileBar = memo(function ProfileBar({
  email,
  role,
  onSignOut,
  theme = "emerald",
}: ProfileBarProps) {
  const caps = getDeviceCapabilities();
  const styles = themeStyles[theme];

  return (
    <div className={`relative min-w-0 border p-5 text-bone sm:p-6 ${styles.container}`}>
      <FrameTicks />
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className={`font-mono text-[11px] uppercase tracking-[0.12em] ${styles.label}`}>
            Signed in as
          </p>
          <p className="mt-2 break-all text-sm font-semibold text-bone sm:text-base">
            {email}
          </p>
          <p className={`text-xs sm:text-sm capitalize ${styles.roleText}`}>
            {role?.replace(/_/g, " ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <motion.div
            whileHover={caps.prefersReducedMotion ? undefined : { opacity: 0.85 }}
            whileTap={caps.prefersReducedMotion ? undefined : { opacity: 0.7 }}
          >
            <Link
              to="/profile"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 border border-line-dark bg-surface-2 px-4 py-2.5 text-sm text-bone transition-colors hover:border-ember hover:text-ember motion-reduce:transition-none"
            >
              <Settings className="w-4 h-4" />
              <span>Profile</span>
            </Link>
          </motion.div>
          <motion.button
            whileHover={caps.prefersReducedMotion ? undefined : { opacity: 0.85 }}
            whileTap={caps.prefersReducedMotion ? undefined : { opacity: 0.7 }}
            onClick={onSignOut}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 border border-line-dark bg-surface-2 px-4 py-2.5 text-sm text-bone transition-colors hover:border-danger hover:text-danger motion-reduce:transition-none"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </motion.button>
        </div>
      </div>
    </div>
  );
});

export default ProfileBar;

