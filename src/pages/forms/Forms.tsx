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
const chipClass = "border border-line-dark px-2 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-bone-2";

function CornerTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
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
  onJsaPickerOpen?: () => void;
  complianceStatus?: { dvir: boolean; equipment: boolean; jsa: boolean };
}

const FormCard = ({ form, index, onJsaPickerOpen, complianceStatus }: FormCardProps) => {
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
    "group flex h-full min-h-[264px] w-full flex-col rounded-none border border-line-dark bg-surface-1 p-5 text-left text-bone transition-colors duration-150 ease-[var(--ease-swift)] hover:border-ember hover:bg-surface-2 focus-visible:border-ember active:bg-surface-3 motion-reduce:transition-none",
    focusRing
  );
  const cardContent = (
    <>
      <div className="mb-5 flex items-center justify-between gap-3">
        <span className="type-instrument text-bone-2">{String(index + 1).padStart(2, "0")} / FORM</span>
        <span className={chipClass}>{isExternal ? "Ext" : "Int"}</span>
      </div>
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2" aria-hidden="true">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[22px] font-semibold leading-tight tracking-[-0.03em]">{form.title}</h3>
          <p className="mt-2 font-mono text-[11px] uppercase leading-relaxed tracking-[0.08em] text-bone-2">{form.category}</p>
        </div>
      </div>
      <p className="mb-5 flex-1 text-[13px] leading-relaxed text-bone-2">{form.description}</p>
      <div className="mb-4 flex min-h-7 flex-wrap items-center gap-2">
        {form.tag && <span className={chipClass}>{form.tag}</span>}
        {complianceStatus && requiresCompliance && (
          <span
            className={cn(chipClass, "inline-flex items-center gap-1.5", isComplete && "text-[#3DDC84]")}
            title={isComplete ? "Completed today" : "Required - not completed today"}
            aria-label={isComplete ? "Form completed today" : "Form required but not completed today"}
          >
            {isComplete ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            {isComplete ? "Done" : "Due"}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line-dark pt-4 text-[13px] text-bone-2">
        <span className="inline-flex items-center gap-2">
          {isExternal && <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
          {isExternal ? "New tab" : "In-portal"}
        </span>
        <span className="inline-flex items-center gap-2 font-semibold text-bone transition-colors duration-150 group-hover:text-ember group-focus-visible:text-ember motion-reduce:transition-none">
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
  <section className="min-w-0 space-y-5 border-t border-line-dark pt-6" aria-label={category}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-3 font-display text-2xl font-semibold tracking-[-0.03em] text-bone">
          <span className="h-2 w-2 shrink-0 border border-bone-2" aria-hidden="true" />
          {category}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-bone-2">{CATEGORY_META[category].description}</p>
      </div>
      <span className="type-instrument shrink-0 py-1 text-bone-2">{forms.length} form{forms.length !== 1 ? "s" : ""}</span>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {forms.map((form) => (
        <FormCard
          key={form.id}
          form={form}
          index={formsCatalog.indexOf(form)}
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
  totalCount: number;
  filteredCount: number;
}

const searchInputId = "forms-search";

const SearchBar = ({ value, onChange, totalCount, filteredCount }: SearchBarProps) => (
  <div className="min-w-0">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <label htmlFor={searchInputId} className="type-instrument text-bone-2">01 / Find a form</label>
      <span className="type-instrument text-bone-2" role="status">{filteredCount} of {totalCount} forms</span>
    </div>
    <div className="relative">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" aria-hidden="true" />
      <input
        id={searchInputId}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search forms..."
        aria-label="Search forms"
        className={cn("min-h-12 w-full min-w-0 rounded-none border border-line-dark bg-void py-3 pl-11 pr-14 text-base text-bone placeholder:text-bone-3", focusRing)}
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
    <p className="mt-3 text-[13px] text-bone-2">Live filters</p>
  </div>
);

interface CategoryFilterProps {
  activeCategory: CategoryFilterOption;
  onChange: (category: CategoryFilterOption) => void;
}

const CategoryFilter = ({ activeCategory, onChange }: CategoryFilterProps) => {
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const selected = rail?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (!rail || !selected) return;
    const left = selected.offsetLeft - 4;
    const right = selected.offsetLeft + selected.offsetWidth + 4;
    if (left < rail.scrollLeft) rail.scrollLeft = left;
    else if (right > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = right - rail.clientWidth;
  }, [activeCategory]);

  return (
  <div ref={railRef} className="relative flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Form categories">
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
            "flex min-h-11 min-w-11 shrink-0 items-center gap-3 rounded-none border px-3 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.05em] transition-colors duration-150 ease-[var(--ease-swift)] active:bg-surface-3 motion-reduce:transition-none",
            focusRing,
            isActive ? "border-ember bg-surface-2 text-bone" : "border-line-dark bg-surface-1 text-bone-2 hover:border-ember hover:text-bone"
          )}
        >
          <span className={cn("h-1.5 w-1.5 shrink-0", isActive ? "bg-ember" : "border border-bone-2")} aria-hidden="true" />
          <span className="sm:hidden">{mobileLabel}</span>
          <span className="hidden sm:inline">{category === "All" ? "All Forms" : category}</span>
          <span className="tabular-nums text-bone-2">{count}</span>
        </button>
      );
    })}
  </div>
  );
};

const EmptyState = ({ query, onReset }: { query: string; onReset: () => void }) => (
  <div className="relative flex min-h-[300px] flex-col items-start justify-center gap-4 rounded-none border border-line-dark bg-surface-1 p-6 sm:p-10">
    <CornerTicks />
    <FileText className="h-8 w-8 text-bone-2" aria-hidden="true" />
    <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-bone">No forms found</h2>
    <p className="max-w-full text-[13px] leading-relaxed text-bone-2 [overflow-wrap:anywhere] sm:max-w-xl">
      {query ? `No results for "${query}". Try a different search.` : "Try a different category or clear filters."}
    </p>
    <button type="button" onClick={onReset} className={cn("min-h-11 rounded-none border border-ember bg-ember px-5 py-3 text-[13px] font-semibold text-void hover:bg-paper active:bg-paper-2", focusRing)}>
      Reset filters
    </button>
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
  const resetFilters = () => {
    setSearchQuery("");
    setActiveCategory("All");
    document.getElementById(searchInputId)?.focus();
  };

  return (
    <DashboardLayout title="Company Forms" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 bg-void pb-28 pt-5 text-bone sm:space-y-8 sm:pt-8">
        {openCriticalTrucks.length > 0 && (
          <div className="flex items-start gap-3 rounded-none border border-danger bg-surface-1 px-4 py-4" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <p className="text-[13px] leading-relaxed text-bone">
              Vehicle {openCriticalTrucks.join(", ")} {openCriticalTrucks.length === 1 ? "has" : "have"} open safety-critical defects. Do not operate until resolved.
            </p>
          </div>
        )}
        <header className="relative isolate rounded-none border border-line-dark bg-surface-1 p-6 motion-safe:animate-reveal-rise sm:p-8 lg:p-10 [&>div]:relative [&>div]:z-10 [&>h1]:relative [&>p]:relative">
          <svg aria-hidden="true" focusable="false" viewBox="0 0 480 320" className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-full max-w-lg text-blueprint opacity-20" fill="none">
            <defs>
              <pattern id="forms-orbital-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1" cy="1" r="1" fill="currentColor" />
              </pattern>
            </defs>
            <path d="M0 0H480V320H0Z" fill="url(#forms-orbital-grid)" />
            <g stroke="currentColor" strokeWidth="1">
              <ellipse cx="352" cy="156" rx="112" ry="40" />
              <ellipse cx="352" cy="156" rx="64" ry="124" transform="rotate(35 352 156)" />
              <path d="M352 36V276M264 228H440M352 64L318 120H334L296 180H324L280 228H424L380 180H408L370 120H386Z" />
              <path d="M244 156H260M444 156H460M352 24V40M352 272V288" />
            </g>
          </svg>
          <CornerTicks />
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-line-dark pb-4">
            <p className="type-instrument text-bone-2">Company Forms</p>
            <span className="type-instrument text-bone-2">{filteredForms.length} of {formsCatalog.length} forms</span>
          </div>
          <h1 className="type-display max-w-3xl text-[clamp(2.5rem,5.5vw,4.5rem)] text-bone">
            Pick the <em className="type-editorial">Form</em> you need
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-bone-2">Organized categories, instant search, and easy access</p>
        </header>

        <div className="relative space-y-5 rounded-none border border-line-dark bg-surface-1 p-5 sm:p-6">
          <CornerTicks />
          <SearchBar value={searchQuery} onChange={setSearchQuery} totalCount={formsCatalog.length} filteredCount={filteredForms.length} />
        </div>

        {/* InstrumentBar is in normal flow in DashboardLayout: the sticky
            offset is zero once it scrolls away, with no reserved top band. */}
        <div className="sticky top-0 z-30 isolate min-w-0 border-y border-line-dark bg-void px-1 py-4">
          <CategoryFilter activeCategory={activeCategory} onChange={setActiveCategory} />
          <p className="mt-2 px-1 text-[13px] text-bone-2 lg:hidden">Scroll categories to see more <span aria-hidden="true">→</span></p>
        </div>

        <div className={cn("relative flex min-h-[104px] flex-wrap items-center justify-between gap-4 rounded-none border bg-surface-1 px-5 py-4 text-[13px] leading-relaxed text-bone-2 [&>p]:min-w-0 [&>p]:flex-1 [&>p]:basis-48 sm:min-h-[72px]", error ? "border-danger" : "border-line-dark")} aria-busy={isLoading}>
          <CornerTicks />
          {isLoading ? (
            <p role="status" className="flex items-center gap-3"><Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />Checking today’s required forms…</p>
          ) : error ? (
            <>
              <p role="alert" className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />Compliance status unavailable. Forms are still accessible.</p>
              <button type="button" onClick={() => void refetch()} className={cn("min-h-11 shrink-0 rounded-none border border-ember px-4 text-bone hover:bg-surface-2 active:bg-surface-3", focusRing)}>Retry status</button>
            </>
          ) : (
            <p>Today’s required forms <span className="mx-2" aria-hidden="true">/</span> Check each card for completion.</p>
          )}
        </div>

        <div className="min-h-[360px] min-w-0 space-y-10 pt-2">
          {sections.length > 0 ? sections.map(({ category, forms }) => (
            <FormCategorySection
              key={category}
              category={category}
              forms={forms}
              onJsaPickerOpen={() => setJsaPickerOpen(true)}
              complianceStatus={isLoading || error ? undefined : compliance}
            />
          )) : <EmptyState query={trimmedQuery} onReset={resetFilters} />}
        </div>
      </div>
      <JsaTypePicker open={jsaPickerOpen} onClose={() => setJsaPickerOpen(false)} />
    </DashboardLayout>
  );
}
