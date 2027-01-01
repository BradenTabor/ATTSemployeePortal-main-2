import { useEffect, useState, useMemo, useId, forwardRef, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
const FRAME = "relative border border-line-dark bg-surface-2 text-bone";
const CONTROL = "inline-flex min-h-11 items-center justify-center gap-2 border border-line-dark bg-surface-2 px-4 py-2 text-sm text-bone transition-colors hover:border-ember hover:bg-ember/10 hover:text-ember disabled:cursor-not-allowed disabled:border-line-dark disabled:bg-surface-1 disabled:text-bone-2 disabled:opacity-60 motion-reduce:transition-none";
const PAPER_CONTROL = "inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-transparent px-4 py-2 text-sm text-ink transition-colors hover:border-ink hover:bg-ink/5 active:bg-ink/10 disabled:cursor-not-allowed disabled:border-line-light disabled:bg-ink/5 disabled:text-ink-2 motion-reduce:transition-none";

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px", paper && "text-ink")}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function CanopyDiagram() {
  const dotsId = useId();
  const canopyId = useId();
  const canopyDotsId = useId();
  const canopyClipId = useId();

  return (
    <svg viewBox="0 0 240 180" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true" focusable="false" className="h-full w-full text-blueprint">
      <defs>
        <pattern id={dotsId} width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.7" fill="currentColor" stroke="none" opacity="0.35" />
        </pattern>
        <pattern id={canopyDotsId} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" fill="currentColor" stroke="none" opacity="0.65" />
          <circle cx="6" cy="6" r="0.5" fill="currentColor" stroke="none" opacity="0.35" />
        </pattern>
        <path id={canopyId} d="M120 24 94 66h14l-28 41h27l-22 30h70l-22-30h27l-28-41h14L120 24ZM116 137v17h8v-17" />
        <clipPath id={canopyClipId}><use href={`#${canopyId}`} /></clipPath>
      </defs>
      <rect x="8" y="8" width="224" height="164" fill={`url(#${dotsId})`} stroke="none" />
      <g strokeWidth="0.65" opacity="0.45">
        <path d="M120 12v156M20 154h200M50 24v130M190 24v130M32 66h176M32 107h176" />
        <path d="M20 38h45M42 16v45M174 151h45M196 129v45M16 95h20m168 0h20" strokeDasharray="2 5" />
        <path d="M8 24V8h16m192 0h16v16M8 156v16h16m192 0h16v-16" />
      </g>
      <ellipse cx="120" cy="154" rx="62" ry="12" strokeWidth="0.75" opacity="0.5" />
      <ellipse cx="120" cy="95" rx="105" ry="36" transform="rotate(-24 120 95)" opacity="0.7" />
      <ellipse cx="120" cy="95" rx="90" ry="29" transform="rotate(24 120 95)" strokeDasharray="1 5" opacity="0.5" />
      <use href={`#${canopyId}`} x="7" y="4" strokeWidth="0.75" opacity="0.35" />
      <rect x="80" y="24" width="80" height="130" fill={`url(#${canopyDotsId})`} stroke="none" clipPath={`url(#${canopyClipId})`} />
      <use href={`#${canopyId}`} strokeWidth="1.8" />
      <g strokeWidth="0.85" opacity="0.8">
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

const AnnouncementsSkeleton = () => (
  <div role="status" aria-label="Loading announcements" className="space-y-6">
    <span className="sr-only">Loading announcements</span>
    {[0, 1, 2].map((item) => (
      <div key={item} className={cn(FRAME, "space-y-5 p-5 sm:p-8 motion-safe:animate-pulse")}>
        <FrameTicks />
        <div className="h-3 w-32 bg-surface-3" />
        <div className="h-8 w-3/4 bg-surface-3" />
        <div className="h-4 w-full bg-surface-2" />
        <div className="h-4 w-2/3 bg-surface-2" />
      </div>
    ))}
  </div>
);

const EmptyState = ({ searchTerm, onClearFilter }: { searchTerm: string; onClearFilter: () => void }) => (
  <section className={cn(FRAME, "grid items-center gap-6 p-6 sm:grid-cols-[1fr_180px] sm:p-10")} aria-label="No announcements">
    <FrameTicks />
    <div>
      <p className="type-instrument text-[13px] text-bone-2">02 / Broadcast archive</p>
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
      className={cn(FRAME, FOCUS_RING, "group/featured cursor-pointer bg-surface-2 p-5 transition-colors hover:border-ember sm:p-8 motion-reduce:transition-none")}
    >
      <FrameTicks />
      <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <span className="type-instrument inline-flex items-center gap-2 text-[13px] text-bone-2">
          <Megaphone className="h-4 w-4" aria-hidden="true" /> 01 / Latest signal
        </span>
        <span className="inline-flex min-w-0 items-center gap-2 text-sm tabular-nums text-bone-2">
          <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
          {formatDate(announcement.created_at)}
        </span>
      </div>
      <h2 className="mt-5 break-words font-display text-[clamp(1.75rem,3.5vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-bone [overflow-wrap:anywhere]">
        {announcement.title}
      </h2>
      <p className="mt-4 max-w-[68ch] whitespace-pre-wrap break-words text-base leading-relaxed text-bone-2 line-clamp-5">
        {announcement.message}
      </p>
      <div className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-bone-2 group-hover/featured:text-ember">
        <Expand className="h-4 w-4" aria-hidden="true" />
        <span>Tap to read full message</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="mt-5 border-t border-line-dark pt-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-dark bg-void font-display text-lg text-bone">
            {announcement.author ? announcement.author.charAt(0).toUpperCase() : "A"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold text-bone">{announcement.author || "ATTS Leadership"}</p>
            <p className="mt-1 text-sm text-bone-2">Originator</p>
          </div>
          <CollectPointsButton
            announcementId={announcement.id}
            author={announcement.author}
            className="hidden sm:flex"
            isClaimable={true}
          />
          {isOnline && announcement.author !== "Safety AI" && (
            <span className="type-instrument hidden items-center gap-2 text-[13px] text-bone-2 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" /> Live
            </span>
          )}
        </div>
        <div className="mt-4 sm:hidden">
          <CollectPointsButton announcementId={announcement.id} author={announcement.author} isClaimable={true} />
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
        className={cn(FRAME, FOCUS_RING, "group flex h-full min-w-0 cursor-pointer flex-col p-5 transition-colors hover:border-ember motion-reduce:transition-none")}
      >
        <FrameTicks />
        <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:justify-between">
          <span className="type-instrument text-[13px] text-bone-2">{String(index + 2).padStart(2, "0")} / Update</span>
          <span className="text-sm tabular-nums text-bone-2">{formatDate(announcement.created_at)}</span>
        </div>
        <h3 className="mt-4 break-words font-display text-xl font-semibold leading-tight tracking-tight text-bone [overflow-wrap:anywhere]">
          {announcement.title}
        </h3>
        <p className="mb-5 mt-3 line-clamp-3 break-words text-sm leading-relaxed text-bone-2">{announcement.message}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-4">
          <p className="min-w-0 flex-1 break-words text-sm text-bone-2">{announcement.author || "ATTS"}</p>
          <div className="flex items-center gap-2">
            {announcement.author === "Safety AI" && (
              <CollectPointsButton announcementId={announcement.id} author={announcement.author} compact isClaimable={false} />
            )}
            <span className="inline-flex items-center gap-1 text-sm text-bone-2 group-hover:text-ember">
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
  syncStatus: ReactNode;
  syncControl: ReactNode;
}

const SearchBar = ({ value, onChange, onClear, visibleCount, totalCount, syncStatus, syncControl }: SearchBarProps) => (
  <div className="space-y-3">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search the brief…"
          aria-label="Search announcements"
          className={cn(FOCUS_RING, "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-transparent py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-2 hover:border-ink/40 focus-visible:border-ember")}
        />
      </div>
      {value && (
        <button type="button" onClick={onClear} aria-label="Clear search" className={cn(PAPER_CONTROL, FOCUS_RING)}>Clear</button>
      )}
    </div>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-4">
      <div className="col-span-2 flex flex-wrap gap-2" role="group" aria-label="Filter announcements">
        {[{ label: "All broadcasts", query: "" }, { label: "Safety AI", query: "Safety AI" }].map((filter) => (
          <span key={filter.label} className={cn("inline-flex", value === filter.query && "bg-void")}>
            <button
              type="button"
              aria-pressed={value === filter.query}
              onClick={() => onChange(filter.query)}
              className={cn(
                FOCUS_RING,
                "min-h-11 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 ease-[var(--ease-swift)] active:bg-ink/10 motion-reduce:transition-none",
                value === filter.query ? "border-ember bg-ember/10 text-ember active:bg-ember/10" : "border-line-light text-ink-2 hover:border-ink hover:bg-ink/5 hover:text-ink"
              )}
            >{filter.label}</button>
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-1 sm:ml-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2">
        <div className="text-sm tabular-nums text-ink-2" aria-live="polite" aria-label={`Showing ${visibleCount} of ${totalCount} announcements`}>
          <span className="text-ink">{visibleCount}</span> of {totalCount} loaded
        </div>
        {syncStatus}
      </div>
      <div className="ml-auto shrink-0 justify-self-end">{syncControl}</div>
    </div>
    {value && <p className="text-sm text-ink-2">Searching loaded broadcasts. Clear the filter to browse the archive.</p>}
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
    if (!isOnline) {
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
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) {
      return `Today at ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
    } else if (date.toDateString() === yesterday.toDateString()) {
      return `Yesterday at ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
    }
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const latestDateInfo = useMemo(() => {
    if (!latestAnnouncement) return { date: "—", time: "" };
    const parts = formatDate(latestAnnouncement.created_at).split(" at ");
    return { date: parts[0] || "—", time: parts[1] || "" };
  }, [latestAnnouncement]);

  return (
    <DashboardLayout title="Announcements" pageHeading>
      <div className="mx-auto w-full max-w-[1320px] min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] pt-4 sm:pt-6" data-testid="announcements">
        <header className={cn(FRAME, "mb-5 overflow-hidden p-5 sm:px-8 sm:py-5")}>
          <FrameTicks />
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_220px] md:items-center">
            <div className="min-w-0">
              <p className="type-instrument text-[13px] text-bone-2">01 / Announcements</p>
              <h1 className="mt-3 font-display text-[clamp(2.5rem,4.5vw,3.25rem)] font-semibold leading-[0.95] tracking-[-0.03em] text-bone">
                The crew <span className="type-editorial">brief.</span>
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-bone-2">Broadcasts from leadership, safety, and operations</p>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line-dark pt-3 text-sm text-bone-2">
                <span><span className="font-mono tabular-nums text-bone">{loading ? "—" : totalCount}</span> broadcasts</span>
                {latestAnnouncement && <span aria-label={`Last updated ${latestDateInfo.date}`}>Updated {latestDateInfo.date}</span>}
              </div>
            </div>
            <div className="pointer-events-none hidden h-40 md:block"><CanopyDiagram /></div>
          </div>
        </header>

        {(isOfflineData || !isOnline) && (
          <div role="status" className={cn(FRAME, "mb-6 flex items-start gap-3 px-4 py-4 text-sm leading-relaxed text-bone-2")}>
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

        <div className="relative mb-6 rounded-none border border-line-light bg-paper px-4 py-3 text-ink sm:px-6">
          <FrameTicks paper />
          <SearchBar
            value={searchTerm}
            onChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
            onClear={() => { setSearchTerm(""); setCurrentPage(1); }}
            visibleCount={searchTerm ? filteredAnnouncements.length : announcements.length}
            totalCount={totalCount}
            syncStatus={isOnline && (
              <div role="status" className="type-instrument inline-flex items-center gap-2 text-[13px] text-ink">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
                {newAnnouncementIndicator ? "New Broadcast!" : "Live Synced"}
              </div>
            )}
            syncControl={(
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={refreshing || !isOnline}
                aria-label={refreshing ? "Syncing announcements" : "Refresh announcements"}
                className={cn(PAPER_CONTROL, FOCUS_RING)}
              >
                <RefreshCcw className={cn("h-4 w-4", refreshing && "motion-safe:animate-spin")} aria-hidden />
                {refreshing ? "Syncing..." : "Sync Feed"}
              </button>
            )}
          />
          {refreshError && (
            <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-ember bg-ember/5 px-4 py-3 text-sm text-ink">
              <p>Unable to refresh announcements. Please try again.</p>
              <button type="button" onClick={handleManualRefresh} disabled={refreshing || !isOnline} className={cn(PAPER_CONTROL, FOCUS_RING)}>
                {refreshing ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}
        </div>

        <div className="w-full space-y-6">
          {loading ? <AnnouncementsSkeleton /> : visibleAnnouncements === 0 ? (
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
                    <motion.div layout={false} className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="announcement-list">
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
        </div>
      </div>
      <AnnouncementDetailModal announcement={selectedAnnouncement} isOpen={selectedAnnouncement !== null} onClose={() => setSelectedAnnouncement(null)} formatDate={formatDate} />
    </DashboardLayout>
  );
}
