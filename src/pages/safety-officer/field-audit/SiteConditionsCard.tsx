/**
 * SiteConditionsCard — the audit-wide checklist (work zone, felling site,
 * emergency preparedness, housekeeping).
 *
 * These `subject_scope = 'site'` items were seeded from day one but had no home
 * in the UI, so every audit silently skipped them. They bind to the audit itself:
 * rows on `field_audit_items` with a NULL `field_audit_subject_id`. Site findings
 * escalate like any other Fail; the RPC assigns them to the crew foreman.
 *
 * Collapsed by default when nothing has been answered (a person audit shouldn't
 * have to scroll past it), expanded automatically once a site check exists.
 */

import { useMemo, useState } from "react";
import { ChevronDown, TreePine } from "lucide-react";
import SubjectChecklist from "./SubjectChecklist";
import type { SaveItemInput } from "../../../hooks/fieldAudit";
import {
  checklistItemsForSite,
  type AuditChecklistItem,
  type FieldAuditItem,
} from "../fieldAuditConstants";

type DotStatus = "none" | "in_progress" | "pass" | "fail";

const DOT_CLASS: Record<DotStatus, string> = {
  none: "bg-bone-3",
  in_progress: "bg-ember",
  pass: "bg-verdant-500",
  fail: "bg-danger",
};

const DOT_LABEL: Record<DotStatus, string> = {
  none: "Not started",
  in_progress: "In progress",
  pass: "All pass",
  fail: "Has findings",
};

interface SiteConditionsCardProps {
  auditId: string;
  configItems: AuditChecklistItem[];
  /** Items with a NULL subject — already sliced by the tray. */
  siteItems: FieldAuditItem[];
  itemsLoading: boolean;
  saveItem: (input: SaveItemInput) => Promise<FieldAuditItem>;
  removeItem: (id: string) => Promise<void>;
  uploadPhoto: (file: File, auditId: string) => Promise<string>;
  deletePhoto: (path: string) => Promise<void>;
  getSignedUrl: (path: string) => Promise<string | null>;
}

export default function SiteConditionsCard({
  auditId,
  configItems,
  siteItems,
  itemsLoading,
  saveItem,
  removeItem,
  uploadPhoto,
  deletePhoto,
  getSignedUrl,
}: SiteConditionsCardProps) {
  // Until the auditor toggles, follow the data: open once any site check exists
  // (covers resume, where items arrive after first render).
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const expanded = userExpanded ?? siteItems.length > 0;

  const seededCount = useMemo(
    () => checklistItemsForSite(configItems).length,
    [configItems],
  );

  const status: DotStatus = useMemo(() => {
    if (siteItems.some((i) => i.result === "fail")) return "fail";
    if (siteItems.length === 0) return "none";
    const adHocCount = siteItems.filter((i) => i.custom_label != null).length;
    return siteItems.length < seededCount + adHocCount ? "in_progress" : "pass";
  }, [siteItems, seededCount]);

  const answered = siteItems.length;
  const total = seededCount + siteItems.filter((i) => i.custom_label != null).length;

  return (
    <div
      className="relative w-full min-w-0 max-w-[1320px] rounded-none border border-line-dark bg-surface-1 text-bone"
      data-testid="field-audit-site-card"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="flex items-center gap-3 px-5 py-4 sm:px-8">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${DOT_CLASS[status]}`}
          title={DOT_LABEL[status]}
          aria-label={DOT_LABEL[status]}
        />
        <button
          type="button"
          onClick={() => setUserExpanded(!expanded)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-none text-left transition-colors hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          aria-expanded={expanded}
          data-testid="field-audit-site-toggle"
        >
          <span className="hidden h-9 w-9 shrink-0 items-center justify-center border border-line-dark bg-void sm:flex">
            <TreePine className="w-4 h-4 text-bone-2" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-novel block text-xl leading-tight">
              Site <span className="type-editorial-alt">conditions</span>
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-bone-2">
              Work zone · felling site · emergency prep · housekeeping
            </span>
          </span>
          <span className="type-instrument shrink-0 text-bone-2">
            {answered}/{total}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-bone-2 shrink-0 transition-transform motion-reduce:transition-none ${
              expanded ? "rotate-180" : ""
            }`}
            aria-hidden
          />
        </button>
      </div>

      {expanded && (
        <div className="border-t border-line-dark px-5 py-5 sm:px-8">
          <SubjectChecklist
            auditId={auditId}
            scope={{ kind: "site" }}
            configItems={configItems}
            subjectItems={siteItems}
            itemsLoading={itemsLoading}
            saveItem={saveItem}
            removeItem={removeItem}
            uploadPhoto={uploadPhoto}
            deletePhoto={deletePhoto}
            getSignedUrl={getSignedUrl}
          />
        </div>
      )}
    </div>
  );
}
