import { useMemo, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabaseClient";
import { SAFETY_CRITICAL_ITEM_IDS } from "./dvir/types";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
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
  Loader2,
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

const focusRing = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ember";
const chipClass = "text-sm font-medium text-ink/80";

function CornerTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn("pointer-events-none absolute inset-0", paper ? "text-ink" : "text-bone-2")}>
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface FormCardProps {
  form: FormDefinition;
  index: number;
  horizontal?: boolean;
  onJsaPickerOpen?: () => void;
  complianceStatus?: { dvir: boolean; equipment: boolean; jsa: boolean };
}

const FormCard = ({ form, index, horizontal = false, onJsaPickerOpen, complianceStatus }: FormCardProps) => {
  const Icon = form.icon;
  const isExternal = form.type === "external";
  const useJsaPicker = form.id === "daily-jsa" && onJsaPickerOpen;
  const requiresCompliance = ["dvir", "equipment-inspection", "daily-jsa"].includes(form.id);
  const isComplete = complianceStatus && (
    (form.id === "dvir" && complianceStatus.dvir) ||
    (form.id === "equipment-inspection" && complianceStatus.equipment) ||
    (form.id === "daily-jsa" && complianceStatus.jsa)
  );
  const cardClass = cn(
    "group relative flex h-full min-h-[240px] w-full scroll-mb-4 flex-col rounded-none border border-line-light bg-paper p-4 text-left text-ink transition-colors duration-150 ease-[var(--ease-swift)] hover:border-ember hover:bg-paper-2 focus-visible:border-ember active:bg-paper-3 motion-reduce:transition-none sm:min-h-[264px] sm:p-5",
    horizontal && "sm:grid sm:min-h-[180px] sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6",
    focusRing
  );
  const cardContent = (
    <>
      <CornerTicks paper />
      <div className={cn("mb-4 flex items-center justify-between gap-3", horizontal && "sm:col-span-2")}>
        <span className="type-instrument text-ink/80">{String(index + 1).padStart(2, "0")} / FORM</span>
        <span className={chipClass}>{isExternal ? "Ext" : "Int"}</span>
      </div>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-2 text-ink" aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[22px] font-semibold leading-tight tracking-[-0.03em]">{form.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">{form.category}</p>
        </div>
      </div>
      <p className={cn("mb-5 flex-1 text-sm leading-relaxed text-ink/80", horizontal && "sm:col-start-1 sm:ml-14")}>{form.description}</p>
      <div className={cn("mb-4 flex min-h-7 flex-wrap items-center gap-2", horizontal && "sm:col-start-1 sm:mb-0 sm:ml-14")}>
        {form.tag && <span className={chipClass}>{form.tag}</span>}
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
      <div className={cn("flex items-center justify-between gap-3 border-t border-line-light pt-4 text-sm text-ink/80", horizontal && "sm:col-start-2 sm:row-start-2 sm:row-span-3 sm:flex-col sm:items-end sm:justify-center sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0")}>
        <span className="inline-flex items-center gap-2">
          {isExternal && <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
          {isExternal ? "New tab" : "In-portal"}
        </span>
        <span className="inline-flex items-center gap-2 font-semibold text-ink">
          Open
          <ArrowRight className="h-4 w-4 text-ember transition-transform duration-150 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
        </span>
      </div>
    </>
  );

  return (
    <AdaptiveCardWrapper className="h-full" revealDelay={Math.min(index * 0.04, 0.16)}>
      {isExternal ? (
        <a href={form.url} target="_blank" rel="noopener noreferrer" className={cardClass}>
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
  onJsaPickerOpen?: () => void;
  complianceStatus?: FormCardProps["complianceStatus"];
}

const FormCategorySection = ({ category, forms, onJsaPickerOpen, complianceStatus }: FormCategorySectionProps) => (
  <section className="min-w-0 space-y-3 border-t border-line-dark pt-2 sm:space-y-5 sm:pt-6" aria-label={category}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-3 font-display text-xl font-semibold leading-tight tracking-[-0.03em] text-bone sm:text-2xl">
          <span className="h-2 w-2 shrink-0 border border-bone-2" aria-hidden="true" />
          {category}
        </h2>
        <p className="mt-2 hidden text-sm leading-relaxed text-bone-2 sm:block">{CATEGORY_META[category].description}</p>
      </div>
      <span className="type-instrument shrink-0 py-1 text-bone-2">{forms.length} form{forms.length !== 1 ? "s" : ""}</span>
    </div>
    <div className={cn("grid grid-cols-1 gap-4", forms.length === 2 ? "sm:grid-cols-2" : forms.length > 2 && "sm:grid-cols-2 xl:grid-cols-3")}>
      {forms.map((form) => (
        <FormCard
          key={form.id}
          form={form}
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
  <div className="min-w-0">
    <label htmlFor={searchInputId} className="type-instrument mb-2 block text-bone-2">01 / Find a form</label>
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden="true" />
      <input
        id={searchInputId}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search forms..."
        aria-label="Search forms"
        className={cn("min-h-11 w-full min-w-0 rounded-none border border-line-dark bg-void py-2 pl-11 pr-14 text-base text-bone placeholder:text-bone-2 sm:min-h-12 sm:py-3", focusRing)}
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
    const updateEdges = () => {
      const left = rail.scrollLeft > 1;
      const right = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1;
      setEdges((previous) => previous.left === left && previous.right === right ? previous : { left, right });
    };
    updateEdges();
    rail.addEventListener("scroll", updateEdges, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateEdges);
    observer?.observe(rail);
    Array.from(rail.children).forEach((chip) => observer?.observe(chip));
    window.addEventListener("resize", updateEdges);
    return () => {
      rail.removeEventListener("scroll", updateEdges);
      observer?.disconnect();
      window.removeEventListener("resize", updateEdges);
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

  const scrollCategories = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({ left: direction * Math.max(rail.clientWidth * 0.8, 160), behavior: "instant" });
  };

  return (
  <div className="flex min-w-0 items-center gap-2">
  <div className="relative min-w-0 flex-1">
  <div id="forms-category-rail" ref={railRef} className="relative flex min-w-0 snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Form categories">
    {CATEGORY_OPTIONS.map((category) => {
      const isActive = category === activeCategory;
      const mobileLabel = category === "Finance & Procurement" ? "Finance"
        : category === "Maintenance & Repairs" ? "Maintenance"
        : category === "Daily Operations" ? "Daily Ops"
        : category;
      const count = category === "All" ? formsCatalog.length : formsCatalog.filter((form) => form.category === category).length;
      return (
        <button
          key={category}
          type="button"
          onClick={() => onChange(category)}
          aria-label={category === "All" ? "Show all forms" : `Filter by ${category}`}
          aria-pressed={isActive}
          className={cn(
            "flex min-h-11 min-w-11 shrink-0 snap-start items-center gap-3 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 ease-[var(--ease-swift)] active:bg-surface-3 motion-reduce:transition-none",
            focusRing,
            "focus-visible:outline-offset-[-3px]",
            isActive ? "border-ember bg-ember/10 text-ember active:bg-ember/10" : "border-line-dark bg-surface-1 text-bone-2 hover:border-ember hover:text-bone"
          )}
        >
          <span className={cn("h-1.5 w-1.5 shrink-0", isActive ? "bg-ember" : "border border-bone-2")} aria-hidden="true" />
          <span className="sm:hidden">{mobileLabel}</span>
          <span className="hidden sm:inline">{category === "All" ? "All Forms" : category}</span>
          <span className={cn("tabular-nums", !isActive && "text-bone-2")}>{count}</span>
        </button>
      );
    })}
  </div>
  {edges.left && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-5 bg-gradient-to-r from-void to-transparent" />}
  {edges.right && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-void to-transparent" />}
  </div>
  {(edges.left || edges.right) && (
    <div className="flex shrink-0 gap-1" role="group" aria-label="Scroll categories">
      <button type="button" onClick={() => scrollCategories(-1)} disabled={!edges.left} aria-label="Previous categories" aria-controls="forms-category-rail" className={cn("flex h-11 w-11 items-center justify-center border border-line-dark bg-surface-1 text-bone hover:border-ember active:bg-surface-3 disabled:cursor-not-allowed disabled:bg-void disabled:text-bone-2", focusRing, "focus-visible:outline-offset-[-3px]")}>
        <ChevronLeft aria-hidden="true" className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => scrollCategories(1)} disabled={!edges.right} aria-label="More categories" aria-controls="forms-category-rail" className={cn("flex h-11 w-11 items-center justify-center border border-line-dark bg-surface-1 text-bone hover:border-ember active:bg-surface-3 disabled:cursor-not-allowed disabled:bg-void disabled:text-bone-2", focusRing, "focus-visible:outline-offset-[-3px]")}>
        <ChevronRight aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  )}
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
      <button type="button" onClick={onReset} className={cn("mt-5 min-h-11 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void hover:bg-paper active:bg-paper-2", focusRing)}>
        Reset search
      </button>
    </div>
    <nav aria-label="Suggested forms" className="min-w-0 border-t border-line-dark pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
      <p className="type-instrument mb-3 text-bone-2">Suggested forms</p>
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
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<CategoryFilterOption>("All");
  const [jsaPickerOpen, setJsaPickerOpen] = useState(false);
  const [openCriticalTrucks, setOpenCriticalTrucks] = useState<string[]>([]);
  const filterBarRef = useRef<HTMLDivElement>(null);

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
  const completedRequiredCount = compliance
    ? [compliance.jsa, compliance.dvir, compliance.equipment].filter(Boolean).length
    : null;
  const resetFilters = () => {
    setSearchQuery("");
    setActiveCategory("All");
    document.getElementById(searchInputId)?.focus();
  };

  return (
    <DashboardLayout title="Company Forms" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void pb-28 text-bone sm:pt-2">
        {openCriticalTrucks.length > 0 && (
          <div className="mb-3 flex items-start gap-3 rounded-none border border-danger bg-surface-2 px-4 py-4" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-bone">
              Vehicle {openCriticalTrucks.join(", ")} {openCriticalTrucks.length === 1 ? "has" : "have"} open safety-critical defects. Do not operate until resolved.
            </p>
          </div>
        )}
        <header className="relative isolate grid rounded-none border border-line-dark bg-surface-1 motion-safe:animate-reveal-rise">
          <CornerTicks />
          <div className="relative isolate grid min-w-0 items-center gap-4 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:px-6 lg:grid-cols-[minmax(0,1fr)_15rem] lg:px-8">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-bone-2">
                <p className="type-instrument">Company Forms</p>
                <span className="type-instrument" role="status">{filteredForms.length} of {formsCatalog.length} forms</span>
              </div>
              <h1 className="type-display text-[clamp(1.75rem,5vw,3rem)] text-bone">
                <span className="inline-block sm:block">Pick the <em className="type-editorial">Form</em></span>{" "}
                <span className="inline-block whitespace-nowrap sm:block">you need</span>
              </h1>
              <p className="mt-3 hidden max-w-xl text-[15px] leading-relaxed text-bone-2 sm:block">Organized categories, instant search, and easy access</p>
            </div>
          <figure aria-hidden="true" className="pointer-events-none hidden w-full justify-self-end sm:block">
          <svg focusable="false" viewBox="0 0 320 280" className="h-36 w-full text-blueprint lg:h-40" fill="none">
            <defs>
              <pattern id="forms-orbital-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="currentColor" fillOpacity="0.25" />
              </pattern>
              <radialGradient id="forms-canopy-depth">
                <stop stopColor="currentColor" stopOpacity="0.16" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </radialGradient>
              <filter id="forms-canopy-glow" x="-30%" y="-20%" width="160%" height="140%">
                <feGaussianBlur stdDeviation="3" result="glow" />
                <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <path id="forms-canopy-outline" d="M160 40L132 88H144L112 140H132L96 192H224L188 140H208L176 88H188ZM160 192V220" />
            </defs>
            <ellipse cx="160" cy="140" rx="138" ry="128" fill="url(#forms-canopy-depth)" />
            <path d="M0 0H320V280H0Z" fill="url(#forms-orbital-grid)" />
            <g stroke="currentColor" strokeWidth="1">
              <path d="M40 24H280V232H40ZM40 80H280M40 184H280M88 24V232M232 24V232" strokeOpacity="0.3" />
              <use href="#forms-canopy-outline" x="8" y="6" strokeOpacity="0.2" strokeWidth="0.75" />
              <use href="#forms-canopy-outline" strokeWidth="1.8" strokeOpacity="0.95" filter="url(#forms-canopy-glow)" />
              <path d="M72 220H248M96 228H224" strokeOpacity="0.6" />
              <path d="M140 88H180M128 140H192M112 184H208" strokeDasharray="1 5" strokeOpacity="0.5" />
              <path d="M160 24V220M56 48V192M50 48H62M50 192H62M160 104L140 124M160 140L184 164M160 176L140 192" strokeDasharray="3 5" strokeOpacity="0.6" />
              <path d="M224 192H256V208M32 24H48M40 16V32M272 232H288M280 224V240" strokeOpacity="0.85" />
            </g>
          </svg>
          <figcaption className="type-instrument text-right text-bone-2">Field / 01</figcaption>
          </figure>
          </div>
          <div className="relative min-w-0 border-t border-line-dark bg-surface-1 px-4 py-3 sm:px-6 lg:px-8">
            <SearchBar value={searchQuery} onChange={setSearchQuery} />
          </div>
        </header>

        {/* The shell measures InstrumentBar, including safe-area padding. */}
        <div ref={filterBarRef} className="sticky top-[var(--app-header-h)] z-40 isolate mt-2 min-w-0 border-y border-line-dark bg-void sm:mt-4 sm:py-1">
          <CategoryFilter activeCategory={activeCategory} onChange={setActiveCategory} />
        </div>

        <div className={cn("relative mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-none border bg-paper px-4 py-2 text-sm leading-relaxed text-ink/80", error ? "border-danger" : "border-line-light")} aria-busy={isLoading}>
          <CornerTicks paper />
          {isLoading ? (
            <div role="status" className="w-full">
              <p className="flex items-center gap-3"><Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />Checking today’s required forms…</p>
              <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-3">
                {["jsa", "dvir", "equipment"].map((key) => <div key={key} className="h-7 rounded-none border border-line-light bg-paper-3" />)}
              </div>
            </div>
          ) : error ? (
            <>
              <div role="alert" className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-semibold text-ink"><AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />Compliance status unavailable</p>
                <p className="mt-1">Forms are still accessible. Retry to check today’s completion status.</p>
              </div>
              <button type="button" onClick={() => void refetch()} className={cn("min-h-11 shrink-0 rounded-none border border-ember px-4 text-ink hover:bg-paper-2 active:bg-paper-3", focusRing)}>Retry status</button>
            </>
          ) : (
            <>
              <p role="status" className="min-w-0">
                <span className="text-ink">Today’s required forms</span>
                <span className="mx-2" aria-hidden="true">/</span>
                {completedRequiredCount === null ? 'Completion status unavailable' : (
                  <><span className="font-medium tabular-nums text-ink">{completedRequiredCount} / 3</span> completed · {completedRequiredCount === 3 ? 'All complete' : `${3 - completedRequiredCount} remaining`}</>
                )}
              </p>
              <button type="button" onClick={() => { setSearchQuery(""); setActiveCategory("Daily Operations"); }} className={cn("inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink hover:underline", focusRing)}>
                View daily forms <ArrowRight aria-hidden="true" className="h-4 w-4 text-ember" />
              </button>
            </>
          )}
        </div>

        <div className="mt-2 min-h-[360px] min-w-0 space-y-8 pt-0 sm:mt-4 sm:space-y-10">
          {sections.length > 0 ? sections.map(({ category, forms }) => (
            <FormCategorySection
              key={category}
              category={category}
              forms={forms}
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
