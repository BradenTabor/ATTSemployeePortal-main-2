import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import React, { ReactNode, useMemo, useState, useCallback, useRef, isValidElement } from "react";
import { ArrowUpRight, Pin, PinOff, Star } from "lucide-react";
import { cn } from "../lib/utils";
import { getDeviceCapabilities } from "../lib/mobilePerf";
import { springSnappy } from "../motion/presets";

type CardVariant = "emerald" | "gold" | "ember" | "purple" | "redwhite" | "bluewhite";

interface BrandedNavCardProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  to: string;
  variant?: CardVariant;
  /** Smaller card with no description, for dense grids */
  compact?: boolean;
  /** Mark as coming soon - disables link and shows badge */
  comingSoon?: boolean;
  /** Unique ID for pinning (required for pin functionality) */
  itemId?: string;
  /** Whether this item is currently pinned */
  isPinned?: boolean;
  /** Whether user can pin more items (not at max) */
  canPinMore?: boolean;
  /** Callback when user pins/unpins this item */
  onTogglePin?: (itemId: string) => void;
  /** When true, icon is an image (rendered raw, no glyph tile) */
  iconAsImage?: boolean;
}

/**
 * BrandedNavCard — square navigation tile with a single ember signal.
 * Legacy variant props remain available to existing route configurations.
 */
export default function BrandedNavCard({
  title,
  description,
  icon,
  to,
  variant = "emerald",
  compact = false,
  comingSoon = false,
  itemId,
  isPinned = false,
  canPinMore = true,
  onTogglePin,
  iconAsImage = false,
}: BrandedNavCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [showPinOverlay, setShowPinOverlay] = useState(false);
  const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const canAnimate = !caps.prefersReducedMotion;
  const canHover = !caps.isMobile && canAnimate && !comingSoon;
  const isMobile = caps.isMobile;
  const hasPinSupport = !!itemId && !!onTogglePin;

  const handleTouchStart = useCallback(() => {
    if (!hasPinSupport) return;
    pressTimerRef.current = setTimeout(() => {
      setShowPinOverlay(true);
      if ("vibrate" in navigator) navigator.vibrate(10);
    }, 500);
  }, [hasPinSupport]);

  const handleTouchEnd = useCallback(() => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (!hasPinSupport) return;
      e.preventDefault();
      setShowPinOverlay(true);
    },
    [hasPinSupport]
  );

  const handleTogglePin = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (itemId && onTogglePin) {
        onTogglePin(itemId);
        if ("vibrate" in navigator) navigator.vibrate(5);
      }
      setShowPinOverlay(false);
    },
    [itemId, onTogglePin]
  );

  const mouseHandlers = {
    onMouseEnter: () => canHover && setIsHovered(true),
    onMouseLeave: () => {
      setIsHovered(false);
      setShowPinOverlay(false);
    },
  };

  const iconNode = isValidElement(icon)
    ? icon
    : typeof icon === "function"
      ? React.createElement(icon as React.ComponentType)
      : null;

  const cardContent = (
    <div
      data-variant={variant}
      className={cn(
        "group relative flex h-full items-center gap-3 rounded-none border bg-surface-1 text-bone transition-colors duration-150 ease-canopy motion-reduce:transition-none",
        "before:pointer-events-none before:absolute before:-left-px before:-top-px before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2",
        "after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2",
        compact ? "min-h-[60px] px-3 py-3" : "min-h-[88px] px-4 py-4 sm:px-5",
        isPinned ? "border-ember" : "border-line-dark",
        !comingSoon && "hover:border-ember hover:bg-surface-2 active:border-ember",
        isMobile && !comingSoon && "active:bg-surface-3"
      )}
    >
      {comingSoon && (
        <span className="absolute -top-3 right-3 border border-line-dark bg-surface-2 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
          Soon
        </span>
      )}

      {icon && (
        <div
          aria-hidden
          className={cn(
            "flex shrink-0 items-center justify-center text-bone-2 group-hover:text-ember [&_svg]:!text-current",
            iconAsImage
              ? "[&>img]:h-full [&>img]:w-full [&>img]:object-contain"
              : "[&_svg]:h-5 [&_svg]:w-5",
            compact ? "h-9 w-9" : "h-12 w-12"
          )}
        >
          {iconNode}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <h3 className={cn("font-semibold leading-tight tracking-[-0.01em] text-bone", compact ? "text-[13px]" : "text-base")}>
          {title}
        </h3>
        {description && !compact && (
          <p className="mt-1 text-[13px] leading-relaxed text-bone-2">{description}</p>
        )}
      </div>

      <motion.div
        className="shrink-0 text-bone-2 group-hover:text-ember group-active:text-ember"
        animate={isHovered && canHover ? { x: 3 } : { x: 0 }}
        transition={springSnappy}
      >
        <ArrowUpRight className={compact ? "h-4 w-4" : "h-5 w-5"} strokeWidth={2} aria-hidden />
      </motion.div>
    </div>
  );

  if (comingSoon) {
    return (
      <div className="block h-full cursor-not-allowed touch-manipulation" {...mouseHandlers}>
        {cardContent}
      </div>
    );
  }

  return (
    <div
      className="relative h-full"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onContextMenu={handleContextMenu}
      {...mouseHandlers}
    >
      <Link
        to={to}
        className="block h-full touch-manipulation rounded-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
      >
        {cardContent}
      </Link>

      {hasPinSupport && isPinned && (
        <div className="absolute -right-1 -top-1 z-20 flex h-5 w-5 items-center justify-center rounded-none border border-ember bg-ember">
          <Star className="h-2.5 w-2.5 fill-ink-950 text-ink-950" aria-hidden />
        </div>
      )}

      <AnimatePresence>
        {showPinOverlay && hasPinSupport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 z-30 flex items-center justify-center rounded-none bg-void/95"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {isPinned ? (
              <button
                onClick={handleTogglePin}
                className="flex items-center gap-2 min-h-11 rounded-none border border-ember bg-surface-2 px-4 py-2.5 text-sm font-medium text-bone transition-colors hover:bg-ember hover:text-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                <PinOff className="h-4 w-4" aria-hidden />
                Remove from Quick Access
              </button>
            ) : canPinMore ? (
              <button
                onClick={handleTogglePin}
                className="flex items-center gap-2 min-h-11 rounded-none border border-ember bg-surface-2 px-4 py-2.5 text-sm font-medium text-bone transition-colors hover:bg-ember hover:text-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
              >
                <Pin className="h-4 w-4" aria-hidden />
                Add to Quick Access
              </button>
            ) : (
              <div className="flex flex-col items-center gap-1 px-4 py-3 text-center">
                <span className="text-sm text-bone">Quick Access is full (4 max)</span>
                <span className="text-[13px] text-bone-2">Remove an item first</span>
              </div>
            )}
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowPinOverlay(false);
              }}
              className="absolute right-1 top-1 flex min-h-11 min-w-11 items-center justify-center rounded-none bg-surface-2 p-1.5 transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              aria-label="Close"
            >
              <span className="text-xs text-bone-200">✕</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
