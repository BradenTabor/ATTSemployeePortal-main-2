import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";

const VARIANT_STYLES = {
  default: {
    accent: "border-line-dark",
    accentVisited: "border-line-dark",
    accentHover: "hover:border-ember",
    focusRing: "focus-visible:outline-ember",
  },
  danger: {
    accent: "border-danger/50",
    accentVisited: "border-danger/30",
    accentHover: "hover:border-danger",
    focusRing: "focus-visible:outline-danger",
  },
} as const;

const BASE_CLASS =
  "group relative flex min-h-[72px] min-w-0 w-full items-center justify-between gap-3 " +
  "rounded-none border bg-surface-1 px-5 py-4 text-left text-bone " +
  "hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "transition-colors duration-150 motion-reduce:transition-none";

export interface ResourceCardProps {
  to: string;
  title: string;
  subtitle?: React.ReactNode;
  /** Optional override for link aria-label; defaults to title */
  ariaLabel?: string;
  /** Controls accent color — "danger" for emergency cards */
  variant?: "default" | "danger";
  /** Dims card when user has previously visited the link */
  visited?: boolean;
  /** Callback fired on click, before navigation */
  onClick?: () => void;
}

export function ResourceCard({
  to,
  title,
  subtitle,
  ariaLabel,
  variant = "default",
  visited = false,
  onClick,
}: ResourceCardProps) {
  const styles = VARIANT_STYLES[variant];

  return (
    <Link
      to={to}
      onClick={onClick}
      className={cn(
        BASE_CLASS,
        visited ? styles.accentVisited : styles.accent,
        styles.accentHover,
        styles.focusRing,
        visited && "bg-void",
      )}
      aria-label={ariaLabel ?? title}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="type-novel break-words text-base text-bone">{title}</p>
        {subtitle != null && (
          <p className="mt-2 break-words text-sm leading-relaxed text-bone-2">
            {subtitle}
          </p>
        )}
      </div>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-bone-3 transition-colors duration-150 group-hover:text-ember motion-reduce:transition-none"
        strokeWidth={1.5}
        aria-hidden
      />
    </Link>
  );
}
