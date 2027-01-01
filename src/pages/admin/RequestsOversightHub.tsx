/**
 * Requests & Oversight Hub — RTO Requests, Daily JSA Oversight, and Parts & Fixes in one place.
 * Role-aware: admins see all three tabs; safety_officer sees only JSA. Sections are lazy-loaded.
 */

import { Suspense, lazy, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Calendar, ClipboardList, Package } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import AdminSegmentedControl, { type SegmentTab } from "../../components/admin/AdminSegmentedControl";

const RTOSection = lazy(() =>
  import("./requests-oversight/RTOSection").then((m) => ({ default: m.default }))
);
const JSASection = lazy(() =>
  import("./requests-oversight/JSASection").then((m) => ({ default: m.default }))
);
const PartsFixesSection = lazy(() =>
  import("./requests-oversight/PartsFixesSection").then((m) => ({ default: m.default }))
);

const SECTION_RTO = "rto";
const SECTION_JSA = "jsa";
const SECTION_PARTS = "parts-fixes";
type SectionId = typeof SECTION_RTO | typeof SECTION_JSA | typeof SECTION_PARTS;

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const SECTION_FALLBACK = (
  <div role="status" className="relative min-h-[280px] space-y-4 rounded-none border border-line-dark bg-surface-1 p-5 sm:p-8">
    <FrameTicks />
    <div aria-hidden="true" className="space-y-4">
      <div className="h-4 w-2/5 bg-bone/20" />
      <div className="h-11 w-full bg-bone/10" />
      <div className="h-11 w-full bg-bone/10" />
      <div className="h-11 w-3/4 bg-bone/10" />
    </div>
    <span className="sr-only">Loading section…</span>
  </div>
);

export default function RequestsOversightHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();

  const isAdmin = role === "admin";
  const rawSection = searchParams.get("section") as SectionId | null;

  // Role-aware default: admin → rto, safety_officer → jsa
  const defaultSection: SectionId = isAdmin ? SECTION_RTO : SECTION_JSA;
  const sectionFromUrl: SectionId | null =
    rawSection === SECTION_RTO || rawSection === SECTION_JSA || rawSection === SECTION_PARTS
      ? rawSection
      : null;

  // Safety officer cannot access RTO or Parts & Fixes; redirect to JSA and merge params
  useEffect(() => {
    if (!isAdmin && (sectionFromUrl === SECTION_RTO || sectionFromUrl === SECTION_PARTS)) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("section", SECTION_JSA);
          return next;
        },
        { replace: true }
      );
    }
  }, [isAdmin, sectionFromUrl, setSearchParams]);

  // Effective section for rendering: after redirect, safety_officer only ever sees jsa
  const validSection: SectionId = useMemo(() => {
    if (isAdmin) {
      return sectionFromUrl ?? defaultSection;
    }
    if (sectionFromUrl === SECTION_RTO || sectionFromUrl === SECTION_PARTS) {
      return SECTION_JSA; // will redirect; show JSA until next render
    }
    return sectionFromUrl ?? defaultSection;
  }, [isAdmin, sectionFromUrl, defaultSection]);

  // Tabs: admin sees all three; safety_officer sees only JSA
  const tabs: SegmentTab[] = useMemo(() => {
    const allTabs: SegmentTab[] = [
      { id: SECTION_RTO, label: "RTO Requests", shortLabel: "RTO", icon: <Calendar className="w-4 h-4" /> },
      { id: SECTION_JSA, label: "Daily JSA", shortLabel: "JSA", icon: <ClipboardList className="w-4 h-4" /> },
      { id: SECTION_PARTS, label: "Parts & Fixes", shortLabel: "Parts", icon: <Package className="w-4 h-4" /> },
    ];
    if (isAdmin) return allTabs;
    return allTabs.filter((t) => t.id === SECTION_JSA);
  }, [isAdmin]);

  const setSection = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("section", id);
        return next;
      },
      { replace: true }
    );
  };

  return (
    <DashboardLayout title="Requests & Oversight" pageHeading>
      <div className="min-h-screen w-full min-w-0 bg-void text-bone">
        <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 py-6 pb-24 sm:px-8 sm:py-8 sm:pb-24">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">01 / Requests &amp; Oversight</p>
            <h1 className="type-novel break-words text-[clamp(2rem,5vw,4rem)] text-bone">Requests &amp; <span className="type-editorial italic">Oversight</span></h1>
            <p className="mt-4 max-w-[68ch] text-sm text-bone-2">
              RTO · JSA oversight · Parts &amp; Fixes
            </p>
          </header>

          <AdminSegmentedControl
            tabs={tabs}
            activeTab={validSection}
            onChange={setSection}
          />

          <Suspense fallback={SECTION_FALLBACK}>
            {validSection === SECTION_RTO && <RTOSection />}
            {validSection === SECTION_JSA && <JSASection />}
            {validSection === SECTION_PARTS && <PartsFixesSection />}
          </Suspense>
        </div>
      </div>
    </DashboardLayout>
  );
}
