/**
 * SubjectCard — one audited person/equipment: rollup status dot, a read-only
 * recent-notes strip (the memory layer), and an expandable per-subject checklist.
 *
 * The status dot is computed read-time (no denormalized rollup column): red if any
 * Fail, amber if partially answered, green when complete, neutral when untouched.
 */

import { useMemo, useState } from "react";
import {
  ChevronDown,
  Trash2,
  User,
  Wrench,
  Loader2,
  StickyNote,
} from "lucide-react";
import RecentNotesStrip from "./RecentNotesStrip";
import FieldNoteComposer from "./FieldNoteComposer";
import SubjectChecklist from "./SubjectChecklist";
import type { FieldNotesSubject, SaveItemInput } from "../../../hooks/fieldAudit";
import {
  checklistItemsForSubject,
  type AuditChecklistItem,
  type FieldAuditItem,
  type FieldAuditSubject,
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

interface SubjectCardProps {
  subject: FieldAuditSubject;
  displayName: string;
  subtitle: string;
  auditId: string;
  configItems: AuditChecklistItem[];
  subjectItems: FieldAuditItem[];
  itemsLoading: boolean;
  removing: boolean;
  saveItem: (input: SaveItemInput) => Promise<FieldAuditItem>;
  removeItem: (id: string) => Promise<void>;
  uploadPhoto: (file: File, auditId: string) => Promise<string>;
  deletePhoto: (path: string) => Promise<void>;
  getSignedUrl: (path: string) => Promise<string | null>;
  onRemove: () => void;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function SubjectCard({
  subject,
  displayName,
  subtitle,
  auditId,
  configItems,
  subjectItems,
  itemsLoading,
  removing,
  saveItem,
  removeItem,
  uploadPhoto,
  deletePhoto,
  getSignedUrl,
  onRemove,
}: SubjectCardProps) {
  const [expanded, setExpanded] = useState(true);
  const [noteOpen, setNoteOpen] = useState(false);

  const status: DotStatus = useMemo(() => {
    if (subjectItems.some((i) => i.result === "fail")) return "fail";
    if (subjectItems.length === 0) return "none";
    const seededCount = checklistItemsForSubject(configItems, subject).length;
    const adHocCount = subjectItems.filter((i) => i.custom_label != null).length;
    const total = seededCount + adHocCount;
    return subjectItems.length < total ? "in_progress" : "pass";
  }, [subjectItems, configItems, subject]);

  const notesSubject: FieldNotesSubject = {
    subject_type: subject.subject_type,
    person_id: subject.person_id,
    equipment_type: subject.equipment_type,
    equipment_number: subject.equipment_number,
  };

  const Icon = subject.subject_type === "person" ? User : Wrench;

  return (
    <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone">
      <FrameTicks />
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line-dark p-3 sm:gap-3 sm:p-4">
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${DOT_CLASS[status]}`}
          title={DOT_LABEL[status]}
          aria-label={DOT_LABEL[status]}
        />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left focus:outline-none focus-visible:outline-2 focus-visible:outline-ember rounded-none"
          aria-expanded={expanded}
        >
          <span className="hidden w-8 h-8 rounded-none bg-void border border-line-dark sm:flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4 text-bone-2" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="type-novel block truncate text-lg text-bone">
              {displayName}
            </span>
            <span className="type-instrument mt-1 block truncate text-bone-2">
              {subtitle}
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-bone-2 shrink-0 transition-transform motion-reduce:transition-none ${
              expanded ? "rotate-180" : ""
            }`}
            aria-hidden
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setExpanded(true);
            setNoteOpen((v) => !v);
          }}
          aria-label="Add note"
          aria-expanded={noteOpen}
          data-testid="field-audit-subject-note-btn"
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-none border p-2 transition-colors motion-reduce:transition-none shrink-0 focus:outline-none focus-visible:outline-2 focus-visible:outline-ember ${
            noteOpen
              ? "border-ember text-ember bg-ember/10"
              : "border-line-dark bg-void text-bone-2 hover:text-bone hover:bg-surface-3"
          }`}
        >
          <StickyNote className="w-4 h-4" aria-hidden />
        </button>

        <button
          type="button"
          onClick={onRemove}
          disabled={removing}
          aria-label="Remove subject"
          data-testid="field-audit-remove-subject"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark bg-void p-2 text-bone-2 hover:border-danger hover:text-danger transition-colors motion-reduce:transition-none disabled:border-dashed focus:outline-none focus-visible:outline-2 focus-visible:outline-ember shrink-0"
        >
          {removing ? (
            <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <Trash2 className="w-4 h-4" aria-hidden />
          )}
        </button>
      </div>

      {expanded && (
        <div className="p-3 space-y-4 sm:p-4">
          {/* Quick-note composer (per-subject entry point) */}
          {noteOpen && (
            <FieldNoteComposer
              subjectType={subject.subject_type}
              personId={subject.person_id}
              equipmentType={subject.equipment_type}
              equipmentNumber={subject.equipment_number}
              isCustomEquipment={subject.is_custom_equipment}
              fieldAuditId={auditId}
              autoFocus
              onSaved={() => setNoteOpen(false)}
              onCancel={() => setNoteOpen(false)}
            />
          )}

          {/* Read-only recent notes (memory layer) */}
          <div className="rounded-none border border-line-dark bg-void p-3">
            <p className="type-instrument pb-3 text-bone-2">
              Recent notes
            </p>
            <RecentNotesStrip subject={notesSubject} />
          </div>

          <SubjectChecklist
            auditId={auditId}
            scope={{ kind: "subject", subject }}
            configItems={configItems}
            subjectItems={subjectItems}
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
