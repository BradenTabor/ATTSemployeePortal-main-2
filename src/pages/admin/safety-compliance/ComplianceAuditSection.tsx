/**
 * Compliance Audit section for Safety & Compliance Hub.
 * Uses URL-synced auditTab (?auditTab=) and the hub's square ember tab treatment.
 */

import { useSearchParams } from "react-router-dom";
import { Database, BookOpen, FileText, Calendar, Package } from "lucide-react";
import { cn } from "../../../lib/utils";
import {
  ComplianceAuditContent,
  type ComplianceAuditTabId,
} from "../AdminComplianceAudit";

const AUDIT_TABS: { id: ComplianceAuditTabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: "audit", label: "Audit Log", shortLabel: "Audit", icon: <Database className="w-3.5 h-3.5" /> },
  { id: "mapping", label: "OSHA Mapping", shortLabel: "OSHA", icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: "reports", label: "Reports", shortLabel: "Reports", icon: <FileText className="w-3.5 h-3.5" /> },
  { id: "weekly", label: "Weekly Reports", shortLabel: "Weekly", icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: "export", label: "Data Export", shortLabel: "Export", icon: <Package className="w-3.5 h-3.5" /> },
];

function AuditTabs({
  tab,
  setTab,
}: {
  tab: ComplianceAuditTabId;
  setTab: (t: ComplianceAuditTabId) => void;
}) {
  return (
    <div className="min-w-0" role="tablist" aria-label="Compliance audit sections">
      <div className="grid grid-cols-5 gap-1 border border-line-dark bg-surface-1 p-1.5 sm:inline-flex sm:flex-wrap">
        {AUDIT_TABS.map(({ id, label, shortLabel, icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            id={`tab-${id}`}
            onClick={() => setTab(id)}
            className={cn(
              "flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-none border px-1.5 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:px-3",
              tab === id
                ? "border-ember bg-ember/10 text-ember"
                : "border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone"
            )}
          >
            <span className="hidden shrink-0 sm:flex">{icon}</span>
            <span className="hidden sm:inline">{label}</span>
            <span className="min-w-0 truncate sm:hidden">{shortLabel}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ComplianceAuditSection() {
  const [searchParams, setSearchParams] = useSearchParams();

  const auditTab = (searchParams.get("auditTab") as ComplianceAuditTabId) || "audit";
  const validTab: ComplianceAuditTabId = AUDIT_TABS.some((t) => t.id === auditTab) ? auditTab : "audit";

  const setAuditTab = (tab: ComplianceAuditTabId) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("auditTab", tab);
        return next;
      },
      { replace: true }
    );
  };

  return (
    <ComplianceAuditContent
      embedded
      tab={validTab}
      setTab={setAuditTab}
      renderTabs={(tab, setTab) => <AuditTabs tab={tab} setTab={setTab} />}
    />
  );
}
