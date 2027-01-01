/**
 * Safety & Compliance Hub — single entry for Analytics, Risk Calibration, and Compliance Audit.
 * Sections are lazy-loaded; only the active section is mounted. Risk Calibration tab hidden for safety_officer.
 */

import { Suspense, lazy, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, Activity, FileCheck, ClipboardList } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import AdminSegmentedControl, { type SegmentTab } from "../../components/admin/AdminSegmentedControl";

const SafetyAnalyticsSection = lazy(() =>
  import("./safety-compliance/SafetyAnalyticsSection").then((m) => ({ default: m.default }))
);
const RiskCalibrationSection = lazy(() =>
  import("./safety-compliance/RiskCalibrationSection").then((m) => ({ default: m.default }))
);
const ComplianceAuditSection = lazy(() =>
  import("./safety-compliance/ComplianceAuditSection").then((m) => ({ default: m.default }))
);
const BriefingComplianceSection = lazy(() =>
  import("./safety-compliance/BriefingComplianceSection").then((m) => ({ default: m.default }))
);

const SECTION_ANALYTICS = "analytics";
const SECTION_RISK = "risk-calibration";
const SECTION_AUDIT = "compliance-audit";
const SECTION_BRIEFING = "briefing-compliance";
type SectionId = typeof SECTION_ANALYTICS | typeof SECTION_RISK | typeof SECTION_AUDIT | typeof SECTION_BRIEFING;

const SECTION_FALLBACK = (
  <div className="flex items-center justify-center min-h-[280px] border border-line-dark bg-surface-1">
    <div className="h-2 w-24 border border-line-dark bg-surface-3 motion-safe:animate-pulse" aria-hidden />
    <span className="sr-only">Loading section…</span>
  </div>
);

export default function SafetyComplianceHub() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();

  const isAdmin = role === "admin";
  const showRiskCalibration = isAdmin;

  // Risk Calibration is admin-only. Enforce it here, in the render-deciding
  // derivation, so BOTH entry doors close at one chokepoint: the legacy
  // /admin/risk-calibration redirect and a direct ?section=risk-calibration URL
  // both set section=SECTION_RISK, and a non-admin requesting it is treated as
  // an invalid section → analytics (same fallback as unknown sections). Hiding
  // the tab (showRiskCalibration) is cosmetic; this is the access enforcement.
  const section = (searchParams.get("section") as SectionId) || SECTION_ANALYTICS;
  const validSection: SectionId =
    section === SECTION_RISK
      ? isAdmin
        ? SECTION_RISK
        : SECTION_ANALYTICS
      : section === SECTION_AUDIT || section === SECTION_BRIEFING
        ? section
        : SECTION_ANALYTICS;

  const tabs: SegmentTab[] = useMemo(() => {
    const base = [
      { id: SECTION_ANALYTICS, label: "Analytics", shortLabel: "Analytics", icon: <BarChart3 className="w-4 h-4" /> },
      ...(showRiskCalibration
        ? [{ id: SECTION_RISK, label: "Risk Calibration", shortLabel: "Risk", icon: <Activity className="w-4 h-4" /> }]
        : []),
      { id: SECTION_AUDIT, label: "Compliance Audit", shortLabel: "Audit", icon: <FileCheck className="w-4 h-4" /> },
      { id: SECTION_BRIEFING, label: "Briefing Compliance", shortLabel: "Briefing", icon: <ClipboardList className="w-4 h-4" /> },
    ];
    return base as SegmentTab[];
  }, [showRiskCalibration]);

  const setSection = (id: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("section", id);
        if (id !== SECTION_AUDIT) next.delete("auditTab");
        return next;
      },
      { replace: true }
    );
  };

  return (
    <DashboardLayout>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-[var(--canopy-dock-clearance)] pt-5 text-bone sm:px-8 sm:pt-8 lg:px-12">
        <div className="w-full min-w-0 space-y-4 sm:space-y-6">
          <header className="relative min-w-0 border border-line-dark bg-surface-1 p-4 sm:p-6">
            <span aria-hidden="true" className="pointer-events-none absolute inset-px border-0 before:absolute before:left-0 before:top-0 before:h-2 before:w-2 before:border-l before:border-t before:border-bone/50 after:absolute after:bottom-0 after:right-0 after:h-2 after:w-2 after:border-b after:border-r after:border-bone/50" />
              <div className="min-w-0">
                <p className="type-instrument mb-3 text-bone-2">Admin / Safety</p>
                <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-balance-safe">
                  Safety & <span className="type-editorial-alt">Compliance</span>
                </h1>
                <p className="mt-3 max-w-prose text-sm text-bone-2">
                  Analytics · Risk Calibration · Compliance Audit · Briefing Compliance
                </p>
              </div>
            <div className="mt-4 min-w-0">
              <AdminSegmentedControl
                tabs={tabs}
                activeTab={validSection}
                onChange={setSection}
              />
            </div>
          </header>

          <Suspense fallback={SECTION_FALLBACK}>
            {validSection === SECTION_ANALYTICS && <SafetyAnalyticsSection />}
            {validSection === SECTION_RISK && <RiskCalibrationSection />}
            {validSection === SECTION_AUDIT && <ComplianceAuditSection />}
            {validSection === SECTION_BRIEFING && <BriefingComplianceSection />}
          </Suspense>
        </div>
      </div>
    </DashboardLayout>
  );
}
