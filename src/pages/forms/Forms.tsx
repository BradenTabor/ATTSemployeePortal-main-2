import { isChicagoWeekend } from '@/lib/chicagoWeekend';
import { useMemo, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { SAFETY_CRITICAL_ITEM_IDS } from "./dvir/types";
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  DollarSign,
  ExternalLink,
  FileText,
  HardHat,
  Search,
  ShoppingCart,
  X,
  Wrench,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import AdaptiveCardWrapper from "../../components/AdaptiveCardWrapper";
import { cn } from "../../lib/utils";
import { JsaTypePicker } from "../../components/forms/JsaTypePicker";
import { useComplianceQuery } from "../../hooks/queries/useComplianceQuery";

const CATEGORY_META = {
  "Finance & Procurement": {
    description: "Expense tracking, purchasing, and approvals.",
  },
  "HR": {
    description: "Employee requests, scheduling, and communication.",
  },
  "Daily Operations": {
    description: "Crew safety, inspections, and daily readiness workflows.",
  },
  "Maintenance & Repairs": {
    description: "Fleet upkeep, shop coordination, and repair requests.",
  },
} as const;

type FormCategory = keyof typeof CATEGORY_META;
type CategoryFilterOption = "All" | FormCategory;

interface FormDefinition {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  category: FormCategory;
  type: "internal" | "external";
  to?: string;
  url?: string;
  tag?: string;
}

const formsCatalog: FormDefinition[] = [
  {
    id: "daily-jsa",
    title: "Daily JSA",
    description: "Create, update, and review daily job safety analysis forms.",
    icon: HardHat,
    category: "Daily Operations",
    type: "internal",
    to: "/forms/jsa",
    tag: "Daily",
  },
  {
    id: "dvir",
    title: "Daily Vehicle Inspection (DVIR)",
    description: "Complete required truck and trailer inspections before rolling out.",
    icon: ClipboardList,
    category: "Daily Operations",
    type: "internal",
    to: "/dashboard/forms/dvir",
    tag: "Compliance",
  },
  {
    id: "dvir-post-trip",
    title: "Post-Trip Inspection",
    description: "End-of-day vehicle inspection (same checklist as DVIR).",
    icon: ClipboardList,
    category: "Daily Operations",
    type: "internal",
    to: "/dashboard/forms/dvir?inspection_type=post_trip",
    tag: "Compliance",
  },
  {
    id: "equipment-inspection",
    title: "Daily Equipment Inspection",
    description: "Document checks for bucket trucks, chippers, and field equipment.",
    icon: Wrench,
    category: "Daily Operations",
    type: "internal",
    to: "/dashboard/forms/equipment-inspection",
    tag: "Field Ops",
  },
  {
    id: "request-time-off",
    title: "Request Time Off",
    description: "Submit your time-off request for review and approval.",
    icon: CalendarDays,
    category: "HR",
    type: "internal",
    to: "/dashboard/forms/request-time-off",
    tag: "HR",
  },
  {
    id: "payroll-form",
    title: "Payroll Form",
    description: "Send payroll updates and adjustments securely.",
    icon: DollarSign,
    category: "Finance & Procurement",
    type: "external",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSd-ARB8qZwJQ44mp1d9v6wWakXaP9FvKtvY1U6n2ZzZPu8ETw/viewform",
    tag: "Finance",
  },
  {
    id: "receipts-form",
    title: "Receipts Form",
    description: "Upload expense receipts.",
    icon: FileText,
    category: "Finance & Procurement",
    type: "external",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSeTwVhz3z3dOLE65MZ7_klz_W_R5da2gJo0JwEdkbZqspz5SQ/viewform",
    tag: "Receipts",
  },
  {
    id: "purchase-orders",
    title: "Purchase Orders (POs)",
    description: "Request purchase order approvals for materials or services.",
    icon: ShoppingCart,
    category: "Finance & Procurement",
    type: "external",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSe2GHpif_3F5NvekttjiAMR37Y9HvWchbnDDlj5VAoH1EqlzQ/viewform",
    tag: "Procurement",
  },
  {
    id: "near-miss-report",
    title: "Near-Miss Report",
    description: "Report a near-miss incident to help prevent future injuries.",
    icon: AlertCircle,
    category: "Daily Operations",
    type: "internal",
    to: "/dashboard/forms/near-miss",
    tag: "Safety",
  },
  {
    id: "mechanic-work-order",
    title: "Mechanic Work Order",
    description: "Request shop maintenance or repair follow-ups.",
    icon: Wrench,
    category: "Maintenance & Repairs",
    type: "external",
    url: "https://docs.google.com/forms/d/e/1FAIpQLSczU3KNU4P3bO4zyfEqSfs6OWg7WPNbrYrmdyUMxvtLmrvVIw/viewform",
    tag: "Fleet",
  },
];

const CATEGORY_OPTIONS: CategoryFilterOption[] = [
  "All",
  ...(Object.keys(CATEGORY_META) as FormCategory[]),
];

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const eyebrowStyle = "type-instrument text-[13px] tracking-[0.12em] uppercase";
const chipClass = "text-sm font-medium text-ink";
const skeletonBlock = "rounded-none border border-bone/20 bg-surface-2";

function CornerTicks({ paper = false, className }: { paper?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-px", paper ? "text-ink" : "text-bone", className)}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface FormCardProps {
  form: FormDefinition;
  index: number;
  isOnline: boolean;
  horizontal?: boolean;
  onJsaPickerOpen?: () => void;
  complianceStatus?: { dvir: boolean; equipment: boolean; jsa: boolean };
}

const FormCard = ({ form, index, isOnline, horizontal = false, onJsaPickerOpen, complianceStatus }: FormCardProps) => {
  const Icon = form.icon;
  const isExternal = form.type === "external";
  const isUnavailable = isExternal && !isOnline;
  const secondaryText = isUnavailable ? "text-bone-2" : "text-ink";
  const dividerClass = isUnavailable ? "border-line-dark" : "border-line-light";
  const externalNoticeId = `form-${form.id}-external-notice`;
  const useJsaPicker = form.id === "daily-jsa" && onJsaPickerOpen;
  const requiresCompliance = ["dvir", "equipment-inspection", "daily-jsa"].includes(form.id);
  const isComplete = complianceStatus && (
    (form.id === "dvir" && complianceStatus.dvir) ||
    (form.id === "equipment-inspection" && complianceStatus.equipment) ||
    (form.id === "daily-jsa" && complianceStatus.jsa)
  );
  const cardClass = cn(
    "anim-lift group relative flex h-full min-h-[196px] w-full scroll-mb-[var(--canopy-dock-clearance)] flex-col rounded-none border border-line-light bg-paper p-3 text-left text-ink duration-150 ease-[var(--ease-swift)] hover:border-ember focus-visible:border-ember motion-reduce:transform-none motion-reduce:transition-none sm:min-h-[232px] sm:p-4",
    horizontal && "sm:grid sm:min-h-[172px] sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6",
    isUnavailable && "canopy-disabled [--canopy-disabled-text:rgba(224,222,215,0.82)]",
    focusRing
  );
  const cardContent = (
    <>
      <CornerTicks paper={!isUnavailable} />
      <div className={cn("mb-2 flex items-center justify-between gap-3", horizontal && "sm:col-span-2")}>
        <span className={cn(eyebrowStyle, isUnavailable ? "text-bone-2/70" : "text-ink")}>{String(index + 1).padStart(2, "0")} / FORM</span>
      </div>
      <div className="mb-2 flex items-start gap-3">
        <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center border", dividerClass, isUnavailable ? "text-bone-2" : "bg-paper text-ink")} aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[22px] font-semibold leading-tight tracking-[-0.03em]">{form.title}</h3>
        </div>
      </div>
      <p className={cn("mb-2 flex-1 text-sm leading-relaxed", secondaryText, horizontal && "sm:col-start-1 sm:ml-14")}>{form.description}</p>
      <div className={cn("mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-relaxed", secondaryText, horizontal && "sm:col-start-1 sm:mb-0 sm:ml-14")}>
        <span>{form.category}{isExternal && " · External"}</span>
        {complianceStatus && requiresCompliance && (
          <span
            className={cn(chipClass, "inline-flex items-center gap-1.5 border-l border-line-light pl-2")}
            title={isComplete ? "Completed today" : "Required - not completed today"}
            aria-label={isComplete ? "Form completed today" : "Form required but not completed today"}
          >
            {isComplete ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            {isComplete ? "Done" : "Due"}
          </span>
        )}
      </div>
      <div className={cn("mt-auto flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t pt-2 text-sm", dividerClass, secondaryText, horizontal && "sm:col-start-2 sm:row-start-2 sm:row-span-3 sm:mt-0 sm:max-w-56 sm:flex-col sm:items-start sm:justify-center sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0")}>
        {isExternal && (
          <span id={externalNoticeId} className="min-w-0 flex-1 text-sm leading-relaxed">
            <span className={isUnavailable ? "sr-only" : undefined}>Google Forms · sign-in may be required.</span>
            <span className="sr-only"> Opens in a new tab.</span>
            {isUnavailable && <span>Internet required. Google Forms won’t open offline. Reconnect to open.</span>}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <span className={cn("inline-flex items-center gap-2 font-semibold", isUnavailable ? "text-bone-2" : "text-ink")}>
            {isUnavailable ? "Unavailable" : "Open"}
            {!isUnavailable && (isExternal
              ? <ExternalLink className="h-4 w-4 text-ember" aria-hidden="true" />
              : <ArrowRight className="h-4 w-4 text-ember transition-transform duration-150 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />)}
          </span>
        </div>
      </div>
    </>
  );

  return (
    <AdaptiveCardWrapper className="h-full" enablePulse={false}>
      {isExternal ? (
        <a
          href={isUnavailable ? undefined : form.url}
          target="_blank"
          rel="noopener noreferrer"
          className={cardClass}
          role={isUnavailable ? "link" : undefined}
          tabIndex={isUnavailable ? 0 : undefined}
          aria-disabled={isUnavailable || undefined}
          aria-describedby={externalNoticeId}
        >
          {cardContent}
        </a>
      ) : useJsaPicker ? (
        <button type="button" onClick={onJsaPickerOpen} className={cardClass} aria-label={`Open ${form.title} form`}>
          {cardContent}
        </button>
      ) : (
        <Link to={form.to ?? "/"} className={cardClass} aria-label={`Open ${form.title} form`}>
          {cardContent}
        </Link>
      )}
    </AdaptiveCardWrapper>
  );
};

interface FormCategorySectionProps {
  category: FormCategory;
  forms: FormDefinition[];
  isOnline: boolean;
  onJsaPickerOpen?: () => void;
  complianceStatus?: FormCardProps["complianceStatus"];
}

const FormCategorySection = ({ category, forms, isOnline, onJsaPickerOpen, complianceStatus }: FormCategorySectionProps) => (
  <section className="min-w-0 space-y-2 sm:space-y-4 sm:border-t sm:border-line-dark sm:pt-4" aria-label={category}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-3 font-display text-xl font-semibold leading-tight tracking-[-0.03em] text-bone sm:text-2xl">
          <span className="h-2 w-2 shrink-0 border border-bone-2" aria-hidden="true" />
          {category}
        </h2>
        <p className="mt-1 hidden text-sm leading-relaxed text-bone-2 sm:block">{CATEGORY_META[category].description}</p>
      </div>
      <span className={cn(eyebrowStyle, "shrink-0 py-1 text-bone-2/70")}>{forms.length} form{forms.length !== 1 ? "s" : ""}</span>
    </div>
    <div className={cn("anim-stagger grid grid-cols-1 gap-3 sm:gap-4", forms.length === 2 ? "sm:grid-cols-2" : forms.length > 2 && "sm:grid-cols-2 xl:grid-cols-3")}>
      {forms.map((form) => (
        <FormCard
          key={form.id}
          form={form}
          isOnline={isOnline}
          index={formsCatalog.indexOf(form)}
          horizontal={forms.length === 1}
          onJsaPickerOpen={onJsaPickerOpen}
          complianceStatus={complianceStatus}
        />
      ))}
    </div>
  </section>
);

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

const searchInputId = "forms-search";

const SearchBar = ({ value, onChange }: SearchBarProps) => (
  <div className="min-w-0 sm:flex sm:items-center sm:gap-4">
    <label htmlFor={searchInputId} className={cn(eyebrowStyle, "sr-only shrink-0 text-bone-2 sm:not-sr-only")}>01 / Find a form</label>
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden="true" />
      <input
        id={searchInputId}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search forms..."
        aria-label="Search forms"
        className={cn("min-h-11 w-full min-w-0 rounded-none border border-line-dark bg-void py-2 pl-11 pr-14 text-base text-bone placeholder:text-bone-2", focusRing)}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange("");
            document.getElementById(searchInputId)?.focus();
          }}
          aria-label="Clear search"
          className={cn("absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-none text-bone-2 hover:bg-surface-2 hover:text-bone active:bg-surface-3", focusRing)}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  </div>
);

interface CategoryFilterProps {
  activeCategory: CategoryFilterOption;
  onChange: (category: CategoryFilterOption) => void;
}

const CategoryFilter = ({ activeCategory, onChange }: CategoryFilterProps) => {
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    let frame: number | null = null;
    const updateEdges = () => {
      frame = null;
      const left = rail.scrollLeft > 2;
      const right = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2;
      setEdges((previous) => previous.left === left && previous.right === right ? previous : { left, right });
    };
    const scheduleUpdate = () => {
      if (frame === null) frame = window.requestAnimationFrame(updateEdges);
    };
    updateEdges();
    rail.addEventListener("scroll", scheduleUpdate, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleUpdate);
    observer?.observe(rail);
    Array.from(rail.children).forEach((chip) => observer?.observe(chip));
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      rail.removeEventListener("scroll", scheduleUpdate);
      observer?.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    const selected = rail?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!rail || !selected) return;
    const left = selected.offsetLeft;
    const right = selected.offsetLeft + selected.offsetWidth;
    if (left < rail.scrollLeft) rail.scrollLeft = left;
    else if (right > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = right - rail.clientWidth;
  }, [activeCategory]);

  return (
  <div className="min-w-0">
  <div className="flex min-w-0 items-center gap-3 py-1 sm:hidden">
    <label htmlFor="forms-category-select" className="shrink-0 text-sm text-bone-2">Categories</label>
    <div className="relative min-w-0 flex-1">
    <select
      id="forms-category-select"
      value={activeCategory}
      onChange={(event) => onChange(event.target.value as CategoryFilterOption)}
      aria-describedby="forms-category-help"
      className={cn("h-11 w-full min-w-0 appearance-none rounded-none border border-ember bg-ember/10 py-2 pl-3 pr-10 text-base text-ember", focusRing)}
    >
      {CATEGORY_OPTIONS.map((category) => (
        <option key={category} value={category} className="bg-void text-bone">
          {category === "All" ? "All Forms" : category} ({category === "All" ? formsCatalog.length : formsCatalog.filter((form) => form.category === category).length})
        </option>
      ))}
    </select>
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ember">
      <path d="M3.75 3.75H20.25V20.25H3.75Z" />
      <path d="M8 10L12 14L16 10" />
    </svg>
    </div>
  </div>
  <div className="relative hidden min-w-0 sm:block">
  <div id="forms-category-rail" ref={railRef} className="relative flex min-w-0 flex-nowrap snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Form categories" aria-describedby="forms-category-help">
    {CATEGORY_OPTIONS.map((category) => {
      const isActive = category === activeCategory;
      const count = category === "All" ? formsCatalog.length : formsCatalog.filter((form) => form.category === category).length;
      return (
        <button
          key={category}
          type="button"
          onClick={() => onChange(category)}
          aria-label={category === "All" ? "Show all forms" : `Filter by ${category}`}
          aria-pressed={isActive}
          className={cn(
            "flex min-h-11 min-w-max shrink-0 snap-start snap-always items-center justify-center gap-3 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 ease-[var(--ease-swift)] active:bg-surface-3 motion-reduce:transition-none",
            focusRing,
            isActive ? "border-ember bg-ember/10 text-ember active:bg-ember/10" : "border-line-dark bg-surface-1 text-bone-2 hover:border-ember hover:text-bone"
          )}
        >
          <span className={cn("h-1.5 w-1.5 shrink-0", isActive ? "bg-ember" : "border border-bone-2")} aria-hidden="true" />
          <span className="whitespace-nowrap">{category === "All" ? "All Forms" : category}</span>
          <span className={cn("shrink-0 tabular-nums", !isActive && "text-bone-2")}>{count}</span>
        </button>
      );
    })}
  </div>
  {edges.left && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-void to-transparent" />}
  {edges.right && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-void to-transparent" />}
  </div>
  <p id="forms-category-help" className="sr-only">
    Choose a category to filter forms. On wider screens, use Tab to reach each filter, or swipe or scroll for more categories.
  </p>
  </div>
  );
};

const EmptyState = ({ query, onReset, onJsaPickerOpen }: { query: string; onReset: () => void; onJsaPickerOpen: () => void }) => (
  <div role="status" aria-live="polite" aria-atomic="true" className="relative grid min-h-[320px] gap-8 rounded-none border border-line-dark bg-surface-2 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
    <CornerTicks />
    <div className="min-w-0 self-center">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 180 80" className="mb-5 h-20 w-44 max-w-full text-blueprint" fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M16 64V8H64L80 24V64ZM64 8V24H80M8 16H0V72H64M28 24H52M28 36H64M28 48H52M100 64H172M136 8L122 28H128L114 46H122L108 60H164L150 46H158L144 28H150ZM136 60V72" />
        <path d="M96 8H104M100 4V12M168 72H176M172 68V76M92 72H80" strokeOpacity="0.5" />
      </svg>
      <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-bone">No forms found</h2>
      <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2 [overflow-wrap:anywhere]">
        {query ? `No results for "${query}". Try a different search.` : "Try a different category or clear filters."}
      </p>
      <button type="button" onClick={onReset} className={cn("cta-ember cta-shape-leaf mt-5 min-h-11 border px-5 py-3 text-sm font-semibold", focusRing)}>
        Reset search
      </button>
    </div>
    <nav aria-label="Suggested forms" className="min-w-0 border-t border-line-dark pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <p className={cn(eyebrowStyle, "mb-3 text-bone-2/70")}>Suggested forms</p>
      <p className="mb-4 text-sm leading-relaxed text-bone-2">Start with a common field or employee form.</p>
      {formsCatalog.filter((form) => ["daily-jsa", "dvir", "request-time-off"].includes(form.id)).map((form) => {
        const Icon = form.icon;
        const className = cn("flex min-h-11 w-full items-center gap-3 border-b border-line-dark py-4 text-left text-sm text-bone transition-colors duration-150 hover:text-ember active:bg-surface-3 motion-reduce:transition-none", focusRing);
        const content = <><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-bone-2" /><span className="min-w-0 flex-1">{form.title}</span><ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ember" /></>;
        return form.id === "daily-jsa" ? (
          <button key={form.id} type="button" onClick={onJsaPickerOpen} className={className} aria-label={`Open ${form.title} form`}>{content}</button>
        ) : (
          <Link key={form.id} to={form.to ?? "/"} className={className} aria-label={`Open ${form.title} form`}>{content}</Link>
        );
      })}
    </nav>
  </div>
);

/** Today's date in America/Chicago YYYY-MM-DD for DVIR queries. */
function getTodayChicago(): string {
  const now = new Date();
  const chicago = new Date(now.toLocaleString("en-US", { timeZone: "America/Chicago" }));
  return chicago.toISOString().slice(0, 10);
}

export default function Forms() {
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilterOption>("All");
  const [jsaPickerOpen, setJsaPickerOpen] = useState(false);
  const [openCriticalTrucks, setOpenCriticalTrucks] = useState<string[]>([]);
  const filterBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    updateConnection();
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  // The shell owns scrolling. Reserve the measured filter height for anchor
  // navigation and keyboard focus, and restore the shell's padding on exit.
  useEffect(() => {
    const filterBar = filterBarRef.current;
    const scrollArea = filterBar?.closest<HTMLElement>("[data-scroll-container]");
    if (!filterBar || !scrollArea) return;
    const previousPadding = scrollArea.style.scrollPaddingTop;
    const updatePadding = () => {
      scrollArea.style.scrollPaddingTop = `calc(var(--app-header-h, 0px) + ${filterBar.getBoundingClientRect().height + 16}px)`;
    };
    updatePadding();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updatePadding);
    observer?.observe(filterBar);
    const header = scrollArea.querySelector("header");
    if (header) observer?.observe(header);
    window.addEventListener("resize", updatePadding);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updatePadding);
      scrollArea.style.scrollPaddingTop = previousPadding;
    };
  }, []);

  // Get compliance status to show indicators on required forms
  const { compliance, isLoading, error, refetch } = useComplianceQuery();

  // Today's DVIRs with open safety-critical defects (Fail, not corrected) — show dispatch warning
  useEffect(() => {
    const today = getTodayChicago();
    const start = `${today}T00:00:00.000Z`;
    const end = `${today}T23:59:59.999Z`;
    supabase
      .from("dvir_reports")
      .select("truck_number, vehicle_trailer_checklist")
      .gte("created_at", start)
      .lt("created_at", end)
      .then(({ data, error }) => {
        if (error) return;
        const trucks: string[] = [];
        for (const row of data ?? []) {
          const checklist = (row.vehicle_trailer_checklist as Record<string, string>) ?? {};
          const hasOpenCritical = SAFETY_CRITICAL_ITEM_IDS.some((id) => checklist[id] === "F");
          if (hasOpenCritical && row.truck_number) {
            trucks.push(String(row.truck_number));
          }
        }
        setOpenCriticalTrucks([...new Set(trucks)]);
      });
  }, []);

  const filteredForms = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return formsCatalog.filter((form) => {
      const matchesCategory = activeCategory === "All" || form.category === activeCategory;
      const text = `${form.title} ${form.description} ${form.tag ?? ""}`.toLowerCase();
      const matchesSearch = !normalizedQuery || text.includes(normalizedQuery);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  const sections = useMemo(() => {
    const targetCategories: FormCategory[] =
      activeCategory === "All"
        ? (Object.keys(CATEGORY_META) as FormCategory[])
        : [activeCategory];

    return targetCategories
      .map((category) => ({
        category,
        forms: filteredForms.filter((form) => form.category === category),
      }))
      .filter((section) => section.forms.length > 0);
  }, [activeCategory, filteredForms]);

  const trimmedQuery = searchQuery.trim();
  const weekend = isChicagoWeekend();
  const requiredForms = [
    { id: "daily-jsa", label: "Daily JSA", completed: compliance?.jsa },
    { id: "dvir", label: "DVIR", completed: compliance?.dvir },
    { id: "equipment-inspection", label: "Equipment inspection", completed: compliance?.equipment },
  ];
  const completedRequiredCount = compliance
    ? requiredForms.filter((form) => form.completed).length
    : null;
  const resetFilters = () => {
    setSearchQuery("");
    setActiveCategory("All");
    document.getElementById(searchInputId)?.focus();
  };

  return (
    <DashboardLayout title="Company Forms" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] text-bone sm:pt-2">
        {openCriticalTrucks.length > 0 && (
          <div className="relative mb-3 flex items-start gap-3 rounded-none border border-danger bg-surface-2 px-4 py-4" role="alert">
            <CornerTicks />
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-bone">
              Vehicle {openCriticalTrucks.join(", ")} {openCriticalTrucks.length === 1 ? "has" : "have"} open safety-critical defects. Do not operate until resolved.
            </p>
          </div>
        )}
        <header className="relative isolate grid rounded-none border border-line-dark bg-void">
          <CornerTicks className="z-10" />
          <div className="relative isolate grid min-w-0 items-center gap-3 px-3 py-3 sm:grid-cols-2 sm:items-start sm:gap-x-4 sm:gap-y-2 sm:px-5 sm:py-5 xl:grid-cols-12">
            <div className="min-w-0 pr-[88px] sm:pr-0 xl:col-span-6">
              <div className="mb-2 text-bone-2 sm:mb-3">
                <p className={cn(eyebrowStyle, "text-bone-2")}>Company Forms</p>
              </div>
              <h1 className="type-novel anim-ink-in text-[clamp(1.75rem,7.5vw,1.875rem)] text-bone sm:text-[clamp(2.25rem,5vw,3rem)] lg:text-[clamp(3.5rem,5vw,4rem)]">
                <span className="block">Pick the <em className="type-editorial-alt">Form</em></span>{" "}
                <span className="block whitespace-nowrap">you need</span>
              </h1>
              <p className="mt-2 hidden max-w-xl text-sm leading-relaxed text-bone-2 sm:block">Organized categories, instant search, and easy access</p>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-2 text-bone-2 sm:col-start-1 sm:row-start-2 xl:col-span-6">
              <p className={cn(eyebrowStyle, "tabular-nums")} role="status">{filteredForms.length} of {formsCatalog.length} forms</p>
              <span className={cn(eyebrowStyle, "shrink-0 whitespace-nowrap xl:hidden")}>Field / 01</span>
            </div>
            <div className={cn("relative flex min-h-16 min-w-0 items-center justify-between gap-2 rounded-none border px-3 py-2 text-[13px] leading-tight sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:flex-col sm:items-start sm:self-stretch sm:gap-2 sm:p-4 sm:text-sm sm:leading-relaxed xl:col-span-4 xl:col-start-9", isLoading ? "border-bone/25 bg-surface-1 text-bone" : "bg-paper text-ink", error ? "border-danger" : !isLoading && "border-line-light")} aria-busy={isLoading}>
              <CornerTicks paper={!isLoading} />
              {isLoading ? (
                <div role="status" aria-live="polite" className="w-full">
                  <p className="text-sm text-bone-2">Checking today’s required forms…</p>
                  <div aria-hidden="true" className="mt-3 hidden flex-wrap items-center justify-between gap-3 sm:flex">
                    <div className="min-w-0 flex-1 basis-36 space-y-2">
                      <div className={cn(skeletonBlock, "h-5 w-full max-w-48")} />
                      <div className={cn(skeletonBlock, "h-4 w-3/4 max-w-36")} />
                    </div>
                    <div className={cn(skeletonBlock, "h-11 w-36")} />
                  </div>
                </div>
              ) : error ? (
                <>
                  <div role="alert" className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-semibold text-ink"><AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />Compliance status unavailable</p>
                    <p className="mt-1">Forms are still accessible. Retry to check today’s completion status.</p>
                  </div>
                  <button type="button" onClick={() => void refetch()} className={cn("min-h-11 shrink-0 rounded-none border border-ember px-4 text-ink hover:bg-ink/5 active:bg-ink/10", focusRing)}>Retry status</button>
                </>
              ) : (
                <>
                  <p role="status" className="min-w-0">
                    <span className="block font-semibold text-ink">{weekend ? "No forms required today" : "Today’s required forms"}</span>
                    <span className="sr-only" aria-hidden="true">/</span>
                    {weekend ? 'Weekend · log one if you’re working' : completedRequiredCount === null ? 'Completion status unavailable' : (
                      <><span className="font-medium tabular-nums text-ink">{completedRequiredCount} / {requiredForms.length}</span><span className="hidden sm:inline"> completed</span> · {completedRequiredCount === requiredForms.length ? 'All complete' : `${requiredForms.length - completedRequiredCount} remaining`}</>
                    )}
                  </p>
                  {!weekend && completedRequiredCount !== null && (
                    <div className="hidden w-full sm:block">
                      <div
                        role="progressbar"
                        aria-label="Today's required forms completed"
                        aria-valuemin={0}
                        aria-valuemax={requiredForms.length}
                        aria-valuenow={completedRequiredCount}
                        className="mb-2 h-0.5 w-full bg-ink/15"
                      >
                        <div aria-hidden="true" className="h-full bg-ink" style={{ width: `${(completedRequiredCount / requiredForms.length) * 100}%` }} />
                      </div>
                      <ul aria-label="Required form completion" className="divide-y divide-line-light">
                        {requiredForms.map((form) => (
                          <li key={form.id} className="flex min-w-0 items-center justify-between gap-3 py-0.5 text-sm leading-5">
                            <span className="min-w-0">{form.label}</span>
                            <span className="flex shrink-0 items-center gap-1.5 font-medium">
                              {form.completed
                                ? <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                                : <span aria-hidden="true" className="h-3.5 w-3.5 border border-ink/40" />}
                              {form.completed ? "Done" : "Pending"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button type="button" onClick={() => { setSearchQuery(""); setActiveCategory("Daily Operations"); }} className={cn("cta-ink cta-shape-tab anim-glint inline-flex min-h-11 shrink-0 items-center justify-center gap-1 border px-2 text-[13px] font-semibold sm:gap-2 sm:px-3 sm:text-sm", focusRing)}>
                    View daily forms <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </button>
                </>
              )}
            </div>
          <figure aria-hidden="true" className="anim-float-slow pointer-events-none absolute right-3 top-2 w-20 sm:hidden xl:static xl:col-span-2 xl:col-start-7 xl:row-span-2 xl:row-start-1 xl:block xl:w-full xl:self-center">
          <svg focusable="false" viewBox="0 0 320 280" className="h-24 w-full text-bone xl:h-44" fill="none">
            <defs>
              <radialGradient id="forms-blueprint-halo">
                <stop stopColor="var(--bone)" stopOpacity="0.3" />
                <stop offset="1" stopColor="var(--bone)" stopOpacity="0" />
              </radialGradient>
              <pattern id="forms-orbital-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="currentColor" fillOpacity="0.25" />
              </pattern>
              <pattern id="forms-canopy-depth" width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M0 8L8 0" stroke="currentColor" strokeWidth="0.5" strokeOpacity="0.18" />
              </pattern>
              <path id="forms-canopy-outline" d="M80 158C51 149 56 112 82 103C75 76 104 54 129 64C140 33 181 32 196 60C228 49 253 73 247 100C279 112 273 149 246 158C225 184 192 170 163 181C134 168 101 185 80 158Z" />
            </defs>
            <path d="M0 0H320V280H0Z" fill="url(#forms-orbital-grid)" />
            <g stroke="currentColor" strokeWidth="1">
              <path d="M40 24H280V232H40ZM40 80H280M40 184H280M88 24V232M232 24V232" strokeOpacity="0.3" />
              <use href="#forms-canopy-outline" x="9" y="10" strokeOpacity="0.3" strokeWidth="0.75" />
              <use href="#forms-canopy-outline" fill="var(--surface-2)" strokeWidth="2.4" strokeOpacity="0.95" />
              <use href="#forms-canopy-outline" fill="url(#forms-canopy-depth)" stroke="none" />
              <path d="M83 143C69 123 91 107 108 110C96 86 125 73 142 86C147 58 182 57 189 84C215 70 238 94 223 115C248 119 250 144 229 151C209 167 186 150 162 165C139 151 108 168 95 149" strokeWidth="0.75" strokeOpacity="0.6" />
              <g fill="currentColor" stroke="none">
                {Array.from({ length: 48 }, (_, index) => (
                  <circle key={index} cx={86 + (index * 37) % 154} cy={74 + (index * 23) % 78} r={index % 4 === 0 ? 1.7 : 0.8} opacity={index % 4 === 0 ? 0.75 : 0.35} />
                ))}
              </g>
              <path d="M148 218L152 147L131 125M172 218L168 145L195 117M160 170V101M152 150L107 135M168 148L219 132M160 122L143 104M160 113L179 96" strokeWidth="1.8" strokeOpacity="0.85" />
              <path d="M72 220H248M96 228H224" strokeOpacity="0.6" />
              <path d="M88 96H232M72 144H248M160 24V232M56 48V192M50 48H62M50 192H62" strokeDasharray="2 5" strokeOpacity="0.4" />
              <path d="M224 168H264V208M32 24H48M40 16V32M272 232H288M280 224V240" strokeOpacity="0.85" />
              <g fill="var(--surface-1)" strokeWidth="1.25">
                <circle cx="131" cy="125" r="3" /><circle cx="195" cy="117" r="3" /><circle cx="160" cy="101" r="3" />
              </g>
            </g>
          </svg>
          <figcaption className={cn(eyebrowStyle, "hidden whitespace-nowrap text-right text-bone-2 xl:block")}>Field / 01</figcaption>
          </figure>
          </div>
          <div className="relative min-w-0 border-t border-line-dark bg-void px-3 py-2 sm:px-5">
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>
        </header>

        {/* The shell measures InstrumentBar, including safe-area padding. */}
        <div ref={filterBarRef} className="sticky top-[var(--app-header-h)] z-40 isolate mt-2 min-w-0 bg-void py-1">
          <CategoryFilter activeCategory={activeCategory} onChange={setActiveCategory} />
        </div>

        <div className="anim-stagger mt-2 min-h-[360px] min-w-0 space-y-6 sm:mt-3 sm:space-y-10">
          {sections.length > 0 ? sections.map(({ category, forms }) => (
            <FormCategorySection
              key={category}
              category={category}
              forms={forms}
              isOnline={isOnline}
              onJsaPickerOpen={() => setJsaPickerOpen(true)}
              complianceStatus={isLoading || error ? undefined : compliance}
            />
          )) : <EmptyState query={trimmedQuery} onReset={resetFilters} onJsaPickerOpen={() => setJsaPickerOpen(true)} />}
        </div>
      </div>
      <JsaTypePicker open={jsaPickerOpen} onClose={() => setJsaPickerOpen(false)} />
    </DashboardLayout>
  );
}
