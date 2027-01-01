import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface RailSection {
  id: string;
  label: string;
  /** Optional live count shown as a chip */
  count?: number;
}

interface SectionRailProps {
  sections: RailSection[];
  active: string;
  onJump: (id: string) => void;
  mobileResources?: readonly { label: string; to: string }[];
  className?: string;
}

/**
 * SectionRail — the instrument index for a long page.
 * Desktop: a hairline numbered index with an ember selection bar.
 * Phone: an active label and a disclosure listing every section in full.
 * Tablet: a masked horizontal strip that keeps the selected chip in view.
 * Sticky hosts use top-[var(--app-header-h)] on mobile and
 * lg:top-[calc(var(--app-header-h)+16px)] on desktop. DashboardLayout also
 * exposes --app-section-rail-top and --app-section-rail-desktop-top aliases.
 * Apply offsets to the tall page-owned host, rather than nesting sticky rails.
 */
export function SectionRail({ sections, active, onJump, mobileResources, className }: SectionRailProps) {
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const mobileStripRef = useRef<HTMLDivElement>(null);
  const sectionsButtonRef = useRef<HTMLButtonElement>(null);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const disclosureRef = useRef<HTMLDivElement>(null);
  const sectionsMenuRef = useRef<HTMLUListElement>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 24, width: 0, maxHeight: 0 });
  const [hasMoreBelow, setHasMoreBelow] = useState(false);
  const sectionsMenuId = useId();
  const reducedMotion = useReducedMotion();
  const activeIndex = sections.findIndex((section) => section.id === active);

  useEffect(() => {
    const el = activeTabRef.current;
    const strip = mobileStripRef.current;
    if (!el || !strip || el.getClientRects().length === 0) return;
    const tabRect = el.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    // Scroll only the chip strip: scrollIntoView can also move the page's
    // vertical scroll container and pull the sticky navigation under its header.
    strip.scrollTo({
      left: strip.scrollLeft + tabRect.left - stripRect.left - (strip.clientWidth - tabRect.width) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [active, reducedMotion]);

  useLayoutEffect(() => {
    if (!sectionsOpen) return;
    const menu = sectionsMenuRef.current;
    const host = disclosureRef.current;
    if (!menu || !host) return;
    const updateEdges = () => {
      setHasMoreBelow(menu.scrollHeight - menu.clientHeight - menu.scrollTop > 1);
    };
    const updatePosition = () => {
      const rect = host.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
      // The portal sits above the dimmed dock. Use up to 82% of the visible
      // viewport and lift the panel if its trigger is too low to fit below it.
      const maxHeight = Math.max(0, Math.min(viewportHeight * 0.82, 640, viewportHeight - 16));
      const width = Math.max(0, Math.min(rect.width, viewportWidth - 16));
      setMenuPosition({
        top: Math.max(viewportTop + 8, Math.min(rect.bottom + 8, viewportTop + viewportHeight - maxHeight - 8)),
        left: Math.max(viewportLeft + 8, Math.min(rect.left, viewportLeft + viewportWidth - width - 8)),
        width,
        maxHeight,
      });
    };
    const handlePageScroll = (event: Event) => {
      if (event.target instanceof Node && menu.contains(event.target)) return;
      updatePosition();
    };
    updatePosition();
    updateEdges();
    const observer = new ResizeObserver(() => {
      updatePosition();
      updateEdges();
    });
    observer.observe(host);
    observer.observe(menu);
    for (const item of menu.children) observer.observe(item);
    menu.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", handlePageScroll, true);
    window.visualViewport?.addEventListener("resize", updatePosition);
    window.visualViewport?.addEventListener("scroll", updatePosition);
    return () => {
      observer.disconnect();
      menu.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", handlePageScroll, true);
      window.visualViewport?.removeEventListener("resize", updatePosition);
      window.visualViewport?.removeEventListener("scroll", updatePosition);
    };
  }, [sectionsOpen, sections, mobileResources]);

  useLayoutEffect(() => {
    if (!sectionsOpen) return;
    const menu = sectionsMenuRef.current;
    const selected = menu?.querySelector<HTMLButtonElement>('[aria-current="true"]');
    if (!menu || !selected) return;
    // Scroll only the menu, never the underlying page or its sticky host.
    const menuRect = menu.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    menu.scrollTo({
      top: menu.scrollTop + selectedRect.top - menuRect.top - (menu.clientHeight - selectedRect.height) / 2,
      behavior: "auto",
    });
    setHasMoreBelow(menu.scrollHeight - menu.clientHeight - menu.scrollTop > 1);
  }, [sectionsOpen, menuPosition.maxHeight]);

  const closeSections = () => {
    setSectionsOpen(false);
    sectionsButtonRef.current?.focus({ preventScroll: true });
  };

  return (
    <nav aria-label="Page sections" className={cn("relative isolate bg-void", className)}>
      {/* desktop vertical */}
      <ul className="hidden border-t border-line-dark lg:flex lg:flex-col">
        {sections.map((s, i) => {
          const isActive = s.id === active;
          return (
            <li key={s.id} className="relative border-b border-line-dark">
              <button
                type="button"
                onClick={() => onJump(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "group relative flex min-h-11 w-full items-center gap-3 rounded-none py-3 pl-4 pr-3 text-left transition-colors duration-150 ease-canopy focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none",
                  isActive ? "bg-surface-2 text-bone" : "text-bone-2 hover:bg-surface-1 hover:text-bone"
                )}
              >
                {isActive && (
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-ember" />
                )}
                <span className={cn("type-instrument w-5 shrink-0", isActive ? "text-ember" : "text-bone-2")}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug tracking-[-0.01em]">{s.label}</span>
                {s.count !== undefined && s.count > 0 && (
                  <span className={cn("type-instrument shrink-0 rounded-none border bg-void px-1.5 py-0.5", isActive ? "border-ember text-ember" : "border-line-dark text-bone-2")}>
                    {s.count}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {/* Phone disclosure: full titles remain reachable without horizontal clipping. */}
      <div
        className="px-6 sm:hidden"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && !sectionsMenuRef.current?.contains(event.relatedTarget)) {
            setSectionsOpen(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !sectionsOpen) return;
          event.preventDefault();
          event.stopPropagation();
          setSectionsOpen(false);
          sectionsButtonRef.current?.focus({ preventScroll: true });
        }}
      >
        <div ref={disclosureRef} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <p className="min-w-0 break-words text-sm leading-snug text-bone">
            {activeIndex >= 0 ? <><span className="font-mono text-ember">{String(activeIndex + 1).padStart(2, "0")} / </span>{sections[activeIndex].label}</> : "Page sections"}
          </p>
          <button
            ref={sectionsButtonRef}
            type="button"
            aria-expanded={sectionsOpen}
            aria-controls={sectionsMenuId}
            onClick={() => setSectionsOpen((open) => !open)}
            onKeyDown={(event) => {
              if (!sectionsOpen || !["ArrowDown", "ArrowUp", "Tab"].includes(event.key) || event.shiftKey) return;
              const items = sectionsMenuRef.current?.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>("button, a[href]");
              if (!items?.length) return;
              event.preventDefault();
              items[event.key === "ArrowUp" ? items.length - 1 : 0].focus();
            }}
            className="cta-shape-tab flex min-h-11 items-center gap-2 border border-ember bg-void px-3 py-2 text-sm text-ember transition-colors duration-150 hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            Sections
            <ChevronDown aria-hidden="true" className={cn("h-4 w-4 motion-reduce:transform-none", sectionsOpen && "rotate-180")} />
          </button>
          {sectionsOpen && createPortal(
            <div className="fixed inset-0 z-[80] sm:hidden">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Close page sections"
                className="absolute inset-0 h-full w-full touch-none cursor-default bg-void/60"
                onPointerDown={(event) => event.preventDefault()}
                onClick={closeSections}
              />
              <div
                className="absolute border border-line-dark bg-surface-1"
                style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width }}
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 text-bone-2">
                  <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
                  <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
                  <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
                  <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
                </span>
                <ul
                  ref={sectionsMenuRef}
                  id={sectionsMenuId}
                  className="overflow-y-auto overscroll-contain rounded-none bg-surface-1 p-1 pb-[calc(48px+env(safe-area-inset-bottom,0px))] [scroll-padding-top:12px] [scroll-padding-bottom:calc(48px+env(safe-area-inset-bottom,0px))]"
                  style={{ maxHeight: Math.max(0, menuPosition.maxHeight - 2) }}
                  onKeyDown={(event) => {
                    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement | HTMLAnchorElement>("button, a[href]"));
                    if (!items.length) return;
                    const index = items.findIndex((item) => item === document.activeElement);
                    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
                      (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                    event.preventDefault();
                    items[next].focus();
                  }}
                >
                  {sections.map((section, index) => {
                    const isActive = section.id === active;
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          aria-current={isActive ? "true" : undefined}
                          onClick={() => {
                            setSectionsOpen(false);
                            sectionsButtonRef.current?.focus({ preventScroll: true });
                            onJump(section.id);
                          }}
                          className={cn(
                            "flex min-h-11 w-full items-center gap-3 rounded-none border px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none",
                            isActive ? "border-ember bg-ember/10 text-ember" : "border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone"
                          )}
                        >
                          <span className="shrink-0 font-mono">{String(index + 1).padStart(2, "0")}</span>
                          <span className="min-w-0 flex-1 break-words">{section.label}</span>
                          {section.count !== undefined && section.count > 0 && (
                            <span className={cn("shrink-0 border px-1.5 py-0.5 font-mono", isActive ? "border-ember" : "border-line-dark")}>{section.count}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                  {mobileResources && mobileResources.length > 0 && (
                    <li className="mt-1 border-t border-line-dark pt-2">
                      <p id={`${sectionsMenuId}-resources`} className="px-3 pb-1 text-xs font-medium text-bone-2">Field resources</p>
                      <ul aria-labelledby={`${sectionsMenuId}-resources`} className="space-y-1">
                        {mobileResources.map((resource) => (
                          <li key={resource.to}>
                            <Link
                              to={resource.to}
                              onClick={() => {
                                setSectionsOpen(false);
                                sectionsButtonRef.current?.focus({ preventScroll: true });
                              }}
                              className="cta-blueprint cta-shape-tab flex min-h-11 w-full items-center justify-between gap-3 border px-3 py-2 text-sm text-bone transition-colors duration-150 focus-visible:relative focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                            >
                              <span className="min-w-0 break-words">{resource.label}</span>
                              <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                </ul>
                {hasMoreBelow && (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-px bottom-px flex h-12 items-end justify-center bg-gradient-to-t from-surface-1 via-surface-1/95 to-transparent pb-2 text-bone-2">
                    <span className="flex items-center gap-2 bg-surface-1 px-2 text-xs font-medium">
                      Scroll for more
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </span>
                )}
              </div>
            </div>,
            document.body
          )}
        </div>
      </div>

      {/* tablet horizontal */}
      <div
        ref={mobileStripRef}
        className="hidden max-w-full scroll-px-6 gap-2 overflow-x-auto px-6 py-1 sm:flex lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{
          maskImage: "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, black 24px, black calc(100% - 24px), transparent)",
        }}
      >
        {sections.map((s, i) => {
          const isActive = s.id === active;
          return (
            <button
              key={s.id}
              ref={isActive ? activeTabRef : undefined}
              type="button"
              onClick={() => onJump(s.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "type-instrument relative flex min-h-11 shrink-0 items-center gap-2 rounded-none border px-3 py-2 transition-colors duration-150 ease-canopy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none",
                isActive ? "border-ember bg-surface-3 text-ember" : "border-line-dark bg-surface-2 text-bone-2 hover:bg-surface-3 hover:text-bone"
              )}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {s.label}
              {s.count !== undefined && s.count > 0 && (
                <span className={cn("rounded-none border bg-void px-1.5 py-0.5", isActive ? "border-ember text-ember" : "border-line-dark text-bone-2")}>{s.count}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default SectionRail;
