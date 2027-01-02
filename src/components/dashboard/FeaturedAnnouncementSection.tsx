import { motion, AnimatePresence } from "framer-motion";
import { memo, useState, useCallback } from "react";
import { Megaphone, ArrowUpRight, Sparkles, ChevronDown, Bell, Clock, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useLatestAnnouncementQuery } from "../../hooks/queries/useAnnouncementsQuery";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { useAnnouncementTracking } from "../../hooks/useAnnouncementTracking";
import { AnnouncementDetailModal } from "../AnnouncementDetailModal";
import { CollectPointsButton } from "../CollectPointsButton";
import { isRewardEligible } from "../../hooks/useAnnouncementRewards";

import { EASE_CANOPY } from "../../motion/presets";

/**
 * FeaturedAnnouncementSection — framed dashboard broadcast.
 *
 * Features:
 * - Prominent placement directly below header
 * - Opaque ORBITAL panel with hairlines and corner ticks
 * - Animated entrance and micro-interactions
 * - Quick-view modal for full announcement
 * - Optimized for both mobile and desktop
 */
function FeaturedAnnouncementSectionComponent() {
  const { data: latestAnnouncement, isLoading } = useLatestAnnouncementQuery();
  const navigate = useNavigate();
  const caps = getDeviceCapabilities();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Telemetry tracking
  const trackingRef = useAnnouncementTracking(
    latestAnnouncement?.id || '',
    latestAnnouncement?.author === 'Safety AI',
    { source: 'featured_section' }
  );

  const handleViewAll = useCallback(() => {
    navigate("/announcements");
  }, [navigate]);

  const handleOpenModal = useCallback(() => {
    setIsModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const formatDate = useCallback((dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return `Today at ${date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })}`;
    }

    if (date.toDateString() === yesterday.toDateString()) {
      return `Yesterday at ${date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })}`;
    }

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  }, []);

  const enableAnimations = !caps.prefersReducedMotion;

  const header = (
    <div className="mb-3 flex items-center justify-between gap-3 px-4 sm:px-5">
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
        <span className="inline-flex items-center gap-2">
          <Megaphone className="h-3 w-3" aria-hidden />
          Broadcast · latest
        </span>
      </span>
      <button
        type="button"
        onClick={handleViewAll}
        className="tap-44 group relative inline-flex items-center gap-1 px-3 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2 transition-colors hover:text-ember focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 rounded-none"
      >
        View all
        <ArrowUpRight className="h-3 w-3 motion-reduce:transform-none motion-reduce:transition-none transition-transform duration-300 ease-canopy motion-safe:group-motion-safe:group-hover:translate-x-0.5" aria-hidden />
      </button>
    </div>
  );

  if (isLoading) {
    return (
      <div className="relative min-w-0 w-full max-w-[1320px] mx-auto">
        {header}
        <div className={`relative min-w-0 overflow-hidden rounded-none border border-line-dark bg-surface-1 motion-safe:animate-pulse p-5 sm:p-6`} aria-busy>
          <FrameTicks />
          <div className="flex items-center gap-2">
            <div className="h-5 w-14 rounded-none bg-bone/20" />
            <div className="h-3 w-28 rounded-none bg-surface-2" />
          </div>
          <div className="mt-4 h-7 w-3/4 rounded-none bg-surface-2" />
          <div className="mt-3 h-3 w-full rounded-none bg-surface-2" />
          <div className="mt-2 h-3 w-2/3 rounded-none bg-surface-2" />
        </div>
      </div>
    );
  }

  if (!latestAnnouncement) {
    return (
      <div className="relative min-w-0 w-full max-w-[1320px] mx-auto">
        {header}
        <div className={`relative min-w-0 overflow-hidden rounded-none border border-line-dark bg-surface-1 p-8 text-center`}>
          <FrameTicks />
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-none border border-line-dark bg-ink-950/70">
            <Bell className="h-5 w-5 text-bone-2" aria-hidden />
          </span>
          <p className="type-novel text-lg text-bone-2">Quiet <span className="type-editorial-alt">canopy</span></p>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2">No announcements yet</p>
        </div>
      </div>
    );
  }

  const displayDate = latestAnnouncement.date || latestAnnouncement.created_at;
  const isLong = latestAnnouncement.message.length > 160;
  const messagePreview = isLong ? `${latestAnnouncement.message.slice(0, 160)}…` : latestAnnouncement.message;
  const author = latestAnnouncement.author || 'ATTS Leadership';

  return (
    <>
      <div className="relative min-w-0 w-full max-w-[1320px] mx-auto">
        {header}

        <motion.article
          ref={trackingRef}
          initial={enableAnimations ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: enableAnimations ? 0.45 : 0.1, ease: EASE_CANOPY, delay: 0.05 }}
          onClick={handleOpenModal}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleOpenModal();
            }
          }}
          aria-label={`Open announcement: ${latestAnnouncement.title}`}
          className={`relative min-w-0 overflow-hidden rounded-none border border-line-dark bg-surface-1 group cursor-pointer transition-colors duration-150 ease-canopy hover:border-ember/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950`}
        >
          <FrameTicks />

          <div className="relative p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 border border-ember/50 bg-ember/10 px-2 py-1 text-ember">
                <Sparkles className="h-3 w-3" aria-hidden />
                <span className="font-mono text-[11px] uppercase tracking-[0.18em]">New</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2">
                <Clock className="h-3 w-3" aria-hidden />
                {formatDate(displayDate)}
              </span>
            </div>

            <h4 className="type-novel mt-4 text-balance text-[1.5rem] leading-[1.05] text-bone-2 sm:text-[1.9rem] md:text-[2.2rem]">
              {latestAnnouncement.title}
            </h4>

            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={isExpanded ? 'expanded' : 'collapsed'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: enableAnimations ? 0.25 : 0.1 }}
                className={`mt-3 max-w-2xl text-pretty text-sm leading-relaxed text-bone-2 sm:text-[15px] ${isExpanded ? '' : 'line-clamp-2'}`}
              >
                {isExpanded ? latestAnnouncement.message : messagePreview}
              </motion.p>
            </AnimatePresence>

            {isLong && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded((v) => !v);
                }}
                className="tap-44 relative mt-2 min-h-11 px-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2 transition-colors hover:text-ember"
              >
                {isExpanded ? 'Show less' : 'Read more'}
                <motion.span animate={enableAnimations ? { rotate: isExpanded ? 180 : 0 } : { opacity: 1 }} transition={{ duration: enableAnimations ? 0.15 : 0 }} className="flex">
                  <ChevronDown className="h-3 w-3" aria-hidden />
                </motion.span>
              </button>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-line-dark bg-surface-2 font-display text-xs font-semibold text-bone">
                  {author.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-medium text-bone-2">{author}</span>
                  <span className="mt-0.5 flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.18em] text-bone-2">
                    <User className="h-2.5 w-2.5" aria-hidden />
                    Originator
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {isRewardEligible(latestAnnouncement.author) ? (
                  <CollectPointsButton
                    announcementId={latestAnnouncement.id}
                    author={latestAnnouncement.author}
                    compact
                    isClaimable={true}
                  />
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2 transition-colors group-hover:text-bone-2">
                    Read
                    <ArrowUpRight className="h-3 w-3 motion-reduce:transform-none motion-reduce:transition-none transition-transform duration-300 ease-canopy motion-safe:group-motion-safe:group-hover:translate-x-0.5" aria-hidden />
                  </span>
                )}
              </div>
            </div>
          </div>

        </motion.article>
      </div>

      <AnnouncementDetailModal
        announcement={latestAnnouncement}
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        formatDate={formatDate}
      />
    </>
  );
}

export const FeaturedAnnouncementSection = memo(FeaturedAnnouncementSectionComponent);
export default FeaturedAnnouncementSection;

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

