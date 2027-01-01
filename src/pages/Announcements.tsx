import { useEffect, useState, useMemo, useId, forwardRef, type ReactNode } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { PaginationControls } from "../components/PaginationControls";
import { RefreshCcw, ChevronRight, Megaphone, Search, Calendar, Expand, WifiOff } from "lucide-react";
import DashboardLayout from "../layouts/DashboardLayout";
import { ExpandableSection } from "../components/dashboard/ExpandableSection";
import { DashboardAvatar } from "../components/dashboard/DashboardAvatar";
import { cn } from "../lib/utils";
import { getDeviceCapabilities } from "../lib/mobilePerf";
import { CollectPointsButton } from "../components/CollectPointsButton";
import { AnnouncementDetailModal } from "../components/AnnouncementDetailModal";
import { useAnnouncementTracking } from "../hooks/useAnnouncementTracking";
import { useAnnouncements, type Announcement } from "../hooks/useAnnouncements";
import { useNetworkStore } from "../lib/networkStatus";
import { formToast } from "../lib/formToast";
import { logger } from "../lib/logger";

const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const FRAME = "relative rounded-none border border-bone/25 border-t-bone/35 bg-surface-1 text-bone";
const SKELETON_BLOCK = "border border-bone/20 bg-bone/10";
const FEATURED_FRAME = "bg-surface-2 p-4 sm:p-8";
const FEATURED_GRID = "grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.38fr)] lg:gap-8";
const FEATURED_META = "flex min-w-0 flex-col gap-5 border-t border-line-dark pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0";
const FEATURED_TITLE = "type-novel mt-3 h-[calc(clamp(1.625rem,3.5vw,2.75rem)*1.96)] line-clamp-2 break-words text-balance text-[clamp(1.625rem,3.5vw,2.75rem)] text-bone [overflow-wrap:anywhere] sm:mt-5";
const FEATURED_DATE = "mt-2 flex min-h-[22px] items-start gap-2 font-mono text-[13px] leading-relaxed tabular-nums text-bone-2";
const FEATURED_MESSAGE = "mt-3 h-[78px] max-w-[68ch] whitespace-pre-wrap break-words text-base leading-relaxed text-bone-2 line-clamp-3 sm:mt-4 sm:h-[130px] sm:line-clamp-5";
const ARCHIVE_FRAME = "flex h-full min-h-[304px] min-w-0 flex-col p-5 sm:min-h-[276px]";
const ARCHIVE_HEADING = "flex min-h-12 min-w-0 flex-col items-start gap-2 sm:min-h-5 sm:flex-row sm:flex-wrap sm:justify-between";
const ARCHIVE_TITLE = "type-novel mt-3 h-10 line-clamp-2 break-words text-balance text-xl text-bone [overflow-wrap:anywhere]";
const ARCHIVE_MESSAGE = "mb-5 mt-3 h-[69px] line-clamp-3 break-words text-sm leading-relaxed text-bone-2";
const CANOPY_OUTLINE = "M120 24 94 66h14l-28 41h27l-22 30h70l-22-30h27l-28-41h14L120 24ZM116 137v17h8v-17";
const EYEBROW = "type-instrument text-[13px] text-bone-2";
const DISABLED_CONTROL = "disabled:cursor-not-allowed disabled:!border-dashed disabled:!border-line-dark disabled:!bg-transparent disabled:!text-bone-2";
const LOADING_CONTROL = "disabled:!cursor-wait disabled:!border-solid disabled:!border-ink disabled:!bg-ink disabled:!text-paper";
const CONTROL = cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm text-bone transition-colors enabled:hover:border-ember enabled:hover:bg-ember/5 motion-reduce:transition-none", DISABLED_CONTROL);
const PAPER_CONTROL = cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-transparent px-4 py-2 text-sm text-ink transition-colors enabled:hover:border-ink enabled:hover:bg-ink/5 enabled:active:bg-ink/10 motion-reduce:transition-none", DISABLED_CONTROL, "disabled:!border-ink/40 disabled:!text-ink/75");

function displayAnnouncementTitle(announcement: Announcement) {
  return /^(?:daily\s+)?safety\s+briefing\b/i.test(announcement.title.trim())
    ? "Safety Briefing"
    : announcement.title;
}

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px !m-0", paper ? "text-ink" : "text-bone")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function CanopyDiagram({ signature = false }: { signature?: boolean }) {
  const reduceMotion = useReducedMotion();
  const dotsId = useId();
  const canopyId = useId();
  const canopyDotsId = useId();
  const canopyClipId = useId();
  const hatchId = useId();

  return (
    <svg viewBox="0 0 240 180" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true" focusable="false" className="h-full w-full text-blueprint">
      <defs>
        <pattern id={dotsId} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.7" fill="currentColor" stroke="none" opacity="0.35" />
        </pattern>
        <pattern id={canopyDotsId} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.9" fill="currentColor" stroke="none" opacity="0.8" />
          <circle cx="6" cy="6" r="0.5" fill="currentColor" stroke="none" opacity="0.35" />
        </pattern>
        <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0v6" strokeWidth="0.6" opacity="0.35" />
        </pattern>
        <path id={canopyId} d={CANOPY_OUTLINE} />
        <clipPath id={canopyClipId}><use href={`#${canopyId}`} /></clipPath>
      </defs>
      <rect x="8" y="8" width="224" height="164" fill={`url(#${dotsId})`} stroke="none" />
      <g strokeWidth="0.65" opacity="0.45">
        <path d="M120 12v156M20 154h200M50 24v130M190 24v130M32 66h176M32 107h176" />
        <path d="M20 38h45M42 16v45M174 151h45M196 129v45M16 95h20m168 0h20" strokeDasharray="2 5" />
        <path d="M8 24V8h16m192 0h16v16M8 156v16h16m192 0h16v-16" />
      </g>
      <ellipse cx="120" cy="154" rx="62" ry="12" strokeWidth="0.75" opacity="0.5" />
      <ellipse cx="120" cy="154" rx="47" ry="7" strokeWidth="0.5" opacity="0.65" />
      <g className="anim-orbit-slow [transform-box:fill-box] [transform-origin:center]">
        <motion.ellipse
          cx="120" cy="95" rx="105" ry="36" transform="rotate(-24 120 95)" strokeWidth="1.2" opacity="0.8"
          initial={signature && reduceMotion === false ? { pathLength: 0.12 } : false}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: reduceMotion ? 0 : 0.8, ease: [0.76, 0, 0.24, 1] }}
        />
        <ellipse cx="120" cy="95" rx="90" ry="29" transform="rotate(24 120 95)" strokeDasharray="1 5" opacity="0.5" />
      </g>
      <g strokeWidth="0.6" opacity="0.45">
        <path d="m64 58-16 27h9l-18 28h16l-14 21h46m-25 0v17h5v-17M176 46l18 30h-10l21 32h-18l16 26h-41m15 0v17h-5v-17" />
        <path d="m85 137 8 7h70l-8-7m-18-30 8 6h23l-8-6m-28-41 8 6h14l-8-6m-22 88 8 5v-17" />
      </g>
      <use href={`#${canopyId}`} x="8" y="7" fill={`url(#${hatchId})`} strokeWidth="0.9" opacity="0.65" />
      <use href={`#${canopyId}`} fill="currentColor" fillOpacity="0.07" stroke="none" />
      <rect x="80" y="24" width="80" height="130" fill={`url(#${canopyDotsId})`} stroke="none" clipPath={`url(#${canopyClipId})`} />
      <use href={`#${canopyId}`} strokeWidth="1" opacity="0.45" />
      <motion.path
        d={CANOPY_OUTLINE} strokeWidth="2.2"
        initial={signature && reduceMotion === false ? { pathLength: 0.12 } : false}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: reduceMotion ? 0 : 0.8, ease: [0.2, 0.7, 0.2, 1] }}
      />
      <path d="m120 26-24 39h14m-28 41h25l-20 29h66M118 139v13" className="text-bone" strokeWidth="0.8" opacity="0.85" />
      <g strokeWidth="1" opacity="0.9">
        <path d="M120 38v111m0-82-14 19m14 6 18 21m-18 7-13 14M97 137l23-30 23 30M105 107l15-24 15 24" />
        <path d="m146 66 22-14h25m-38 85 22 9h29M44 120h20l16-13" />
      </g>
      <g fill="currentColor" stroke="none">
        <circle cx="120" cy="24" r="2.2" />
        <circle cx="120" cy="83" r="1.6" />
        <circle cx="120" cy="107" r="1.6" />
        <circle cx="193" cy="52" r="1.5" />
        <circle cx="206" cy="146" r="1.5" />
        <circle cx="44" cy="120" r="1.5" />
      </g>
    </svg>
  );
}

const AnnouncementsSkeleton = ({ archiveCount }: { archiveCount: number }) => (
  <div role="status" aria-label="Loading announcements" aria-live="polite" aria-busy="true" className="w-full space-y-4 sm:space-y-6">
    <div className={cn(FRAME, FEATURED_FRAME)}>
      <FrameTicks />
      <p className="sr-only">Loading announcements…</p>
      <div aria-hidden="true" className={FEATURED_GRID}>
        <div className="min-w-0">
          <div className={cn(SKELETON_BLOCK, "h-5 w-40 max-w-full")} />
          <div className={cn(FEATURED_TITLE, "space-y-2")}>
            <div className={cn(SKELETON_BLOCK, "h-[40%] w-full max-w-lg")} />
            <div className={cn(SKELETON_BLOCK, "h-[40%] w-2/3")} />
          </div>
          <div className={FEATURED_DATE}><div className={cn(SKELETON_BLOCK, "h-5 w-52 max-w-full")} /></div>
          <div className={cn(FEATURED_MESSAGE, "space-y-2.5")}>
            {["w-full", "w-full", "w-5/6", "w-full", "w-2/3"].map((width, index) => (
              <div key={index} className={cn(SKELETON_BLOCK, "h-4", index > 2 && "hidden sm:block", width)} />
            ))}
          </div>
        </div>
        <div className={FEATURED_META}>
          <div>
            <div className={cn(SKELETON_BLOCK, "h-[18.2px] w-24")} />
            <div className={cn(SKELETON_BLOCK, "mt-2 h-5 w-40 max-w-full")} />
          </div>
          <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-4">
            <div className={cn(SKELETON_BLOCK, "h-11 w-11 shrink-0 rounded-full")} />
            <div className="min-w-0 flex-1">
              <div className={cn(SKELETON_BLOCK, "h-5 w-32 max-w-full")} />
              <div className={cn(SKELETON_BLOCK, "mt-1 h-5 w-20")} />
            </div>
            <div className="hidden h-11 sm:col-span-2 sm:block"><div className={cn(SKELETON_BLOCK, "h-5 w-24")} /></div>
          </div>
          <div className="min-h-11 sm:hidden"><div className={cn(SKELETON_BLOCK, "h-11 w-40")} /></div>
          <div className="mt-auto inline-flex min-h-11 items-center border-t border-line-dark pt-4">
            <div className={cn(SKELETON_BLOCK, "h-5 w-52 max-w-full")} />
          </div>
        </div>
      </div>
    </div>
    <ExpandableSection
      id="announcements-feed"
      title="Previous Updates"
      subtitle="Loading earlier broadcasts"
      icon={<DashboardAvatar variant="jobs" className="h-8 w-8 md:h-10 md:w-10" />}
      storageKey="announcements-feed-expanded"
      defaultOpen={true}
    >
      <div aria-hidden="true" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: archiveCount }, (_, index) => (
          <div key={index} className={cn(FRAME, ARCHIVE_FRAME)}>
            <FrameTicks />
            <div className={ARCHIVE_HEADING}>
              <div className={cn(SKELETON_BLOCK, "h-5 w-24")} />
              <div className={cn(SKELETON_BLOCK, "h-5 w-44 max-w-full")} />
            </div>
            <div className={cn(ARCHIVE_TITLE, "space-y-1")}>
              <div className={cn(SKELETON_BLOCK, "h-4 w-3/4")} />
              <div className={cn(SKELETON_BLOCK, "h-4 w-1/2")} />
            </div>
            <div className={cn(ARCHIVE_MESSAGE, "space-y-2")}>
              <div className={cn(SKELETON_BLOCK, "h-4 w-full")} />
              <div className={cn(SKELETON_BLOCK, "h-4 w-full")} />
              <div className={cn(SKELETON_BLOCK, "h-4 w-2/3")} />
            </div>
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-line-dark pt-4">
              <div className={cn(SKELETON_BLOCK, "h-5 w-24")} />
              <div className={cn(SKELETON_BLOCK, "h-11 w-16")} />
            </div>
          </div>
        ))}
      </div>
    </ExpandableSection>
  </div>
);

const EmptyState = ({ searchTerm, onClearFilter }: { searchTerm: string; onClearFilter: () => void }) => (
  <section className={cn(FRAME, "grid items-center gap-6 p-6 sm:grid-cols-[1fr_180px] sm:p-10")} aria-label="No announcements">
    <FrameTicks />
    <div>
      <p className={EYEBROW}>02 / Broadcast archive</p>
      <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">All quiet for now</h2>
      <p className="mt-3 max-w-lg break-words text-sm leading-relaxed text-bone-2">
        {searchTerm
          ? `No announcements match "${searchTerm}". Try adjusting your keywords.`
          : "New broadcasts from leadership will appear here automatically."}
      </p>
      {searchTerm && (
        <button type="button" onClick={onClearFilter} aria-label="Clear search filter" className={cn(CONTROL, FOCUS_RING, "mt-5")}>
          Clear filter
        </button>
      )}
    </div>
    <div className="pointer-events-none hidden h-40 sm:block"><CanopyDiagram /></div>
  </section>
);

interface FeaturedAnnouncementProps {
  announcement: Announcement;
  formatDate: (date: string) => string;
  isOnline: boolean;
  onClick?: () => void;
}

const FeaturedAnnouncementCard = ({ announcement, formatDate, isOnline, onClick }: FeaturedAnnouncementProps) => {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const trackingRef = useAnnouncementTracking(announcement.id, announcement.author === 'Safety AI', { source: 'announcements_page' });
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <motion.article
      ref={trackingRef}
      initial={false}
      transition={{ duration: caps.prefersReducedMotion ? 0 : 0.15 }}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      data-testid="announcement-item"
      aria-label={`Read announcement: ${announcement.title}`}
      className={cn(FRAME, FOCUS_RING, FEATURED_FRAME, "anim-lift group/featured cursor-pointer hover:border-ember motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none")}
    >
      <FrameTicks />
      <div className={FEATURED_GRID}>
        <div className="min-w-0">
          <span className={cn(EYEBROW, "flex h-5 items-center gap-2")}>
            <Megaphone className="h-4 w-4" aria-hidden="true" /> 01 / Latest signal
          </span>
          <h2 className={FEATURED_TITLE}>
            {displayAnnouncementTitle(announcement)}
          </h2>
          <p className={FEATURED_DATE}>
            <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {formatDate(announcement.created_at)}
          </p>
          <p className={FEATURED_MESSAGE}>
            {announcement.message}
          </p>
        </div>
        <div className={FEATURED_META}>
          <div>
            <p className={EYEBROW}>Published</p>
            <p className="mt-2 flex min-w-0 items-center gap-2 text-sm tabular-nums text-bone-2">
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              {formatDate(announcement.created_at)}
            </p>
          </div>
          <div className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-dark bg-void font-display text-lg text-bone">
              {announcement.author ? announcement.author.charAt(0).toUpperCase() : "A"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold text-bone">{announcement.author || "ATTS Leadership"}</p>
              <p className="mt-1 text-sm text-bone-2">Originator</p>
            </div>
            <div className="hidden min-h-11 flex-wrap items-center gap-3 sm:col-span-2 sm:flex">
              <CollectPointsButton
                announcementId={announcement.id}
                author={announcement.author}
                isClaimable={true}
              />
              {isOnline && announcement.author !== "Safety AI" && (
                <span className={cn(EYEBROW, "inline-flex items-center gap-2")}>
                  <span className="h-1.5 w-1.5 bg-bone-2" /> Live
                </span>
              )}
            </div>
          </div>
          <div className="min-h-11 sm:hidden">
            <CollectPointsButton announcementId={announcement.id} author={announcement.author} isClaimable={true} />
          </div>
          <div className="mt-auto inline-flex min-h-11 items-center gap-2 border-t border-line-dark pt-4 text-sm text-bone-2 group-hover/featured:text-bone">
            <Expand className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="anim-underline-draw underline decoration-ember underline-offset-4">Tap to read full message</span>
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
        </div>
      </div>
    </motion.article>
  );
};

interface AnnouncementCardProps {
  announcement: Announcement;
  index: number;
  formatDate: (date: string) => string;
  onClick?: () => void;
}

const AnnouncementCard = forwardRef<HTMLDivElement, AnnouncementCardProps>(
  ({ announcement, index, formatDate, onClick }, ref) => {
    const caps = useMemo(() => getDeviceCapabilities(), []);
    const trackingRef = useAnnouncementTracking(announcement.id, announcement.author === 'Safety AI', { source: 'announcements_page' });
    const setRefs = (element: HTMLDivElement | null) => {
      trackingRef(element);
      if (typeof ref === "function") ref(element);
      else if (ref) ref.current = element;
    };
    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick?.();
      }
    };

    return (
      <motion.article
        ref={setRefs}
        layout={false}
        initial={false}
        exit={{ opacity: 0, transition: { duration: caps.prefersReducedMotion ? 0.1 : 0.15 } }}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="button"
        data-testid="announcement-item"
        aria-label={`Read announcement: ${announcement.title}`}
        className={cn(FRAME, FOCUS_RING, ARCHIVE_FRAME, "anim-lift group cursor-pointer hover:border-ember motion-safe:hover:!-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none")}
      >
        <FrameTicks />
        <div className={ARCHIVE_HEADING}>
          <span className={EYEBROW}>{String(index + 2).padStart(2, "0")} / Update</span>
          <span className="font-mono text-[13px] tabular-nums text-bone-2">{formatDate(announcement.created_at)}</span>
        </div>
        <h3 className={ARCHIVE_TITLE}>
          {displayAnnouncementTitle(announcement)}
        </h3>
        <p className={ARCHIVE_MESSAGE}>{announcement.message}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-4">
          <p className="min-w-0 flex-1 break-words text-sm text-bone-2">{announcement.author || "ATTS"}</p>
          <div className="flex items-center gap-2">
            {announcement.author === "Safety AI" && (
              <CollectPointsButton announcementId={announcement.id} author={announcement.author} compact isClaimable={false} />
            )}
            <span className="anim-underline-draw inline-flex min-h-11 items-center gap-1 text-sm text-bone-2 group-hover:text-ember">
              View <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </div>
      </motion.article>
    );
  }
);
AnnouncementCard.displayName = "AnnouncementCard";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  visibleCount: number;
  totalCount: number;
  loading: boolean;
  syncStatus: ReactNode;
  syncControl: ReactNode;
}

const SearchBar = ({ value, onChange, onClear, visibleCount, totalCount, loading, syncStatus, syncControl }: SearchBarProps) => (
  <div className="grid min-h-[156px] min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:min-h-[85px] lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-3">
    <div className="col-span-2 flex min-w-0 items-center gap-2 lg:col-span-1">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/80" aria-hidden />
        <input
          disabled={loading}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search the brief…"
          aria-label="Search announcements"
          className={cn(FOCUS_RING, "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-transparent py-2.5 pl-10 pr-4 text-base text-ink placeholder:text-ink/80 hover:border-ink/40 focus-visible:border-ember disabled:!border-ink/40 disabled:!text-ink/75 sm:text-sm")}
        />
      </div>
      {value && (
        <button type="button" onClick={onClear} disabled={loading} aria-label="Clear search" className={cn(PAPER_CONTROL, FOCUS_RING, "shrink-0")}>Clear</button>
      )}
    </div>
    <div className="col-span-2 flex min-w-0 flex-wrap gap-2 lg:col-span-1" role="group" aria-label="Filter announcements">
      {[{ label: "All broadcasts", query: "" }, { label: "Safety AI", query: "Safety AI" }].map((filter) => (
        <span key={filter.label} className={cn("inline-flex", !loading && value === filter.query && "bg-void")}>
          <button
            type="button"
            disabled={loading}
            aria-pressed={value === filter.query}
            onClick={() => onChange(filter.query)}
            className={cn(
              FOCUS_RING,
              "min-h-11 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 ease-[var(--ease-swift)] active:bg-ink/10 disabled:!border-ink/40 disabled:!text-ink/75 motion-reduce:transition-none",
              value === filter.query ? "border-ember bg-ember/5 text-ember active:bg-ember/5" : "border-line-light text-ink/80 hover:border-ink hover:bg-ink/5 hover:text-ink"
            )}
          >{filter.label}</button>
        </span>
      ))}
    </div>
    <div className="col-start-2 row-start-3 justify-self-end lg:col-start-3 lg:row-start-1">{syncControl}</div>
    <div className="col-start-1 row-start-3 flex min-h-[52px] min-w-0 flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink/80 lg:col-span-3 lg:row-start-2 lg:min-h-[29px] lg:border-t lg:border-line-light lg:pt-2">
      <div className="h-5 whitespace-nowrap tabular-nums" aria-live="polite" aria-label={loading ? "Loading announcement counts" : `Showing ${visibleCount} of ${totalCount} announcements`}>
        <span className="text-ink">{loading ? "—" : visibleCount}</span> of {loading ? "—" : totalCount}{loading ? " broadcasts" : " loaded"}
      </div>
      {syncStatus}
    </div>
    {value && <p className="col-span-2 min-w-0 break-words border-t border-line-light pt-2 text-sm text-ink/80 lg:col-span-3">Searching loaded broadcasts. Clear the filter to browse the archive.</p>}
  </div>
);

export default function Announcements() {
  const [refreshing, setRefreshing] = useState(false);
  const [newAnnouncementIndicator, setNewAnnouncementIndicator] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [refreshError, setRefreshError] = useState(false);
  const isOnline = useNetworkStore((s) => s.isOnline);

  const pageSize = 8;
  const [currentPage, setCurrentPage] = useState(1);
  const {
    announcements,
    totalCount,
    fetchedAt,
    loading,
    isOfflineData,
    hasNewAnnouncement,
    refresh: refreshQuery,
  } = useAnnouncements({
    limit: 1 + pageSize * Math.max(currentPage, 1),
    enableRealtime: isOnline,
  });

  useEffect(() => {
    if (hasNewAnnouncement) {
      const showTimer = setTimeout(() => setNewAnnouncementIndicator(true), 0);
      const hideTimer = setTimeout(() => setNewAnnouncementIndicator(false), 5000);
      return () => { clearTimeout(showTimer); clearTimeout(hideTimer); };
    }
  }, [hasNewAnnouncement]);

  const filteredAnnouncements = useMemo(() => {
    if (!searchTerm.trim()) return announcements;
    const query = searchTerm.trim().toLowerCase();
    return announcements.filter((announcement) => {
      const haystack = `${announcement.title} ${announcement.message} ${announcement.author ?? ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [announcements, searchTerm]);

  const visibleAnnouncements = searchTerm ? filteredAnnouncements.length : totalCount;
  const totalPages = Math.max(1, Math.ceil((searchTerm ? filteredAnnouncements.length - 1 : totalCount - 1) / pageSize));
  const latestAnnouncement = filteredAnnouncements[0] || null;
  const restAnnouncements = filteredAnnouncements.slice(1);
  const paginatedAnnouncements = useMemo(() => {
    if (searchTerm) {
      const start = (currentPage - 1) * pageSize;
      return restAnnouncements.slice(start, start + pageSize);
    }
    return restAnnouncements.slice(0, pageSize);
  }, [restAnnouncements, currentPage, pageSize, searchTerm]);

  const handleManualRefresh = async () => {
    if (!isOnline || refreshing) {
      return;
    }
    setRefreshing(true);
    setRefreshError(false);
    try {
      const response = await fetch("https://hook.us2.make.com/dlb3kmbn4615q14lcw6dhheif7602ph2", { method: "POST" });
      if (!response.ok) throw new Error("Announcement refresh failed");
      refreshQuery();
    } catch (err) {
      setRefreshError(true);
      logger.error("Error refreshing announcements:", err);
      formToast.error("Refresh Failed", "Failed to refresh announcements. Please try again.");
    }
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const dayOptions = { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" } as const;
    const day = date.toLocaleDateString("en-US", dayOptions);
    const today = new Date().toLocaleDateString("en-US", dayOptions);
    const time = date.toLocaleTimeString("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
    return `${day === today ? "Today" : day} at ${time}`;
  };

  const latestDateInfo = useMemo(() => {
    if (!latestAnnouncement) return { date: "—", time: "", shortDate: "—" };
    const parts = formatDate(latestAnnouncement.created_at).split(" at ");
    const shortDate = new Date(latestAnnouncement.created_at).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
    return { date: parts[0] || "—", time: parts[1] || "", shortDate };
  }, [latestAnnouncement]);

  return (
    <DashboardLayout title="Announcements" pageHeading>
      <div className="mx-auto w-full max-w-[1320px] min-w-0 bg-void pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pt-2 sm:pt-6" data-testid="announcements" aria-busy={loading}>
        <header className={cn(FRAME, "isolate mb-3 overflow-hidden p-4 sm:mb-5 sm:px-8 sm:py-5")}>
          <FrameTicks />
          <div className="grid min-h-[174px] gap-5 md:min-h-[180px] md:grid-cols-[minmax(0,1fr)_180px] md:items-center lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)_180px] lg:gap-6">
            <div className="relative z-10 min-w-0">
              <p className={EYEBROW}>01 / Announcements</p>
              <h1 className="type-novel anim-ink-in mt-2 text-[clamp(1.75rem,7.7vw,2rem)] text-bone sm:text-[clamp(2.5rem,4.5vw,3rem)]">
                The crew <span className="type-editorial-alt">brief.</span>
              </h1>
              <p className="mt-2 max-w-sm pr-24 text-sm leading-snug text-bone-2 sm:mt-3 md:pr-0">Broadcasts from leadership, safety, and operations</p>
              <div className="mt-2 flex min-h-[49px] flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line-dark pr-24 pt-2 text-[13px] text-bone-2 sm:mt-3 sm:min-h-[37px] sm:pt-3 md:pr-0">
                <span><span className="type-numeric text-lg text-bone">{loading ? "—" : totalCount}</span> broadcasts</span>
                {loading ? <span aria-hidden="true" className={cn(SKELETON_BLOCK, "inline-block h-5 w-24")} /> : latestAnnouncement && <span aria-label={`Last updated ${latestDateInfo.date}`}>Updated <span className="sm:hidden">{latestDateInfo.shortDate}</span><span className="hidden sm:inline">{latestDateInfo.date}</span></span>}
              </div>
            </div>
            <div className="relative z-10 hidden min-h-[156px] min-w-0 border-l border-line-dark pl-6 lg:block">
              <p className={EYEBROW}>{searchTerm ? "Latest match" : "Latest broadcast"}</p>
              {loading ? (
                <div aria-hidden="true" className="mt-3 space-y-2">
                  <div className={cn(SKELETON_BLOCK, "h-5 w-full")} />
                  <div className={cn(SKELETON_BLOCK, "h-5 w-3/4")} />
                  <div className={cn(SKELETON_BLOCK, "mt-2 h-11 w-36 max-w-full")} />
                </div>
              ) : latestAnnouncement ? (
                <>
                  <p className="mt-3 min-h-11 text-sm leading-relaxed text-bone-2">Newest {latestDateInfo.date}{latestDateInfo.time ? ` at ${latestDateInfo.time}` : ""}</p>
                  <p className="mt-2 min-h-5 break-words text-sm text-bone-2">From {latestAnnouncement.author || "ATTS Leadership"}</p>
                  <button type="button" onClick={() => setSelectedAnnouncement(latestAnnouncement)} className={cn(FOCUS_RING, "anim-underline-draw mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-bone underline decoration-ember underline-offset-4 hover:decoration-bone")}>
                    Read broadcast <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-bone-2">{loading ? "Loading the crew brief…" : searchTerm ? "No loaded broadcasts match this filter." : "New broadcasts will appear here."}</p>
              )}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-0 h-24 w-28 overflow-hidden opacity-60 md:relative md:bottom-auto md:right-auto md:h-40 md:w-auto md:overflow-visible md:opacity-100">
              <div className="anim-float-slow absolute -right-3 top-0 h-24 w-32 md:static md:h-full md:w-full"><CanopyDiagram signature /></div>
            </div>
          </div>
        </header>

        {(isOfflineData || !isOnline) && (
          <div role="status" className={cn(FRAME, "mb-6 flex items-start gap-3 px-4 py-4 text-sm leading-relaxed text-bone-2")}>
            <FrameTicks />
            <span aria-hidden="true" className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-none border border-ember bg-ember/10 text-ember">
              <WifiOff className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              {isOfflineData ? "Showing cached announcements" : "Only loaded announcements are available"}
              {isOfflineData && fetchedAt ? ` from ${new Date(fetchedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : ''}.
              {" "}You can search and read loaded broadcasts.
            </span>
          </div>
        )}

        <div className="relative mb-3 rounded-none border border-line-light bg-paper px-3 py-3 text-ink sm:mb-6 sm:px-6">
          <FrameTicks paper />
          <SearchBar
            value={searchTerm}
            onChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
            onClear={() => { setSearchTerm(""); setCurrentPage(1); }}
            visibleCount={searchTerm ? filteredAnnouncements.length : announcements.length}
            totalCount={totalCount}
            loading={loading}
            syncStatus={(
              <div role="status" className="inline-flex h-5 items-center gap-2 whitespace-nowrap text-sm text-ink">
                <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0", loading || refreshing ? "bg-ember" : "bg-ink")} />
                {loading ? (isOnline ? "Loading broadcasts" : "Loading cache")
                  : isOfflineData || !isOnline ? "Cached / Offline"
                  : refreshing ? "Syncing"
                  : refreshError ? "Sync failed"
                  : newAnnouncementIndicator ? "New Broadcast!" : "Live Synced"}
              </div>
            )}
            syncControl={(
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={loading || refreshing || !isOnline}
                aria-busy={refreshing}
                aria-label={refreshing ? "Syncing announcements" : "Refresh announcements"}
                className={cn("cta-blueprint cta-shape-tab inline-flex min-h-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-semibold motion-safe:transition-colors", DISABLED_CONTROL, "disabled:!border-ink/40 disabled:!text-ink/75", FOCUS_RING, refreshing && isOnline && LOADING_CONTROL)}
              >
                <RefreshCcw className={cn("h-4 w-4", refreshing && "motion-safe:animate-spin")} aria-hidden />
                {refreshing ? "Syncing..." : "Sync Feed"}
              </button>
            )}
          />
          {refreshError && (
            <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-ember bg-ember/5 px-4 py-3 text-sm text-ink">
              <p>Unable to refresh announcements. Please try again.</p>
              <button type="button" onClick={handleManualRefresh} disabled={loading || refreshing || !isOnline} aria-busy={refreshing} className={cn(PAPER_CONTROL, FOCUS_RING, refreshing && isOnline && LOADING_CONTROL)}>
                {refreshing && <RefreshCcw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
                {refreshing ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}
        </div>

        {loading ? <AnnouncementsSkeleton archiveCount={totalCount > 0 ? Math.min(pageSize, Math.max(0, totalCount - 1)) : pageSize} /> : <div className="anim-stagger w-full space-y-4 sm:space-y-6">
          {visibleAnnouncements === 0 ? (
            <EmptyState searchTerm={searchTerm} onClearFilter={() => { setSearchTerm(""); setCurrentPage(1); }} />
          ) : (
            <>
              {latestAnnouncement && <FeaturedAnnouncementCard announcement={latestAnnouncement} formatDate={formatDate} isOnline={isOnline} onClick={() => setSelectedAnnouncement(latestAnnouncement)} />}
              {restAnnouncements.length > 0 && (
                <ExpandableSection
                  id="announcements-feed"
                  title="Previous Updates"
                  subtitle={`${restAnnouncements.length} earlier broadcast${restAnnouncements.length !== 1 ? "s" : ""}`}
                  icon={<DashboardAvatar variant="jobs" className="h-8 w-8 md:h-10 md:w-10" />}
                  storageKey="announcements-feed-expanded"
                  defaultOpen={true}
                >
                  <div className="space-y-6">
                    <motion.div layout={false} className="anim-stagger grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="announcement-list">
                      <AnimatePresence mode="popLayout">
                        {paginatedAnnouncements.map((announcement, idx) => (
                          <AnnouncementCard key={announcement.id} announcement={announcement} index={idx} formatDate={formatDate} onClick={() => setSelectedAnnouncement(announcement)} />
                        ))}
                      </AnimatePresence>
                    </motion.div>
                    {totalPages > 1 && (
                      <PaginationControls
                        currentPage={currentPage}
                        totalPages={totalPages}
                        totalItems={restAnnouncements.length}
                        loading={loading}
                        pageSize={pageSize}
                        onPreviousClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        onNextClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        label="announcements"
                      />
                    )}
                  </div>
                </ExpandableSection>
              )}
            </>
          )}
        </div>}
      </div>
      <AnnouncementDetailModal announcement={selectedAnnouncement} isOpen={selectedAnnouncement !== null} onClose={() => setSelectedAnnouncement(null)} formatDate={formatDate} />
    </DashboardLayout>
  );
}
