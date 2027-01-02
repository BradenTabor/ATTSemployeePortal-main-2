/**
 * StandaloneFieldNotes — quick field notes with no audit session (Chunk 5).
 *
 * The "log a note about anyone/anything, anytime" entry point. It reuses the
 * audit subject picker to resolve a person (app_users id) or a piece of
 * equipment (type + unit — required here because the field_notes CHECK demands
 * a unit number), then drops the shared FieldNoteComposer with fieldAuditId=null
 * so the note is persistent but not tied to an audit. The same RecentNotesStrip
 * renders below so a freshly written note shows up immediately.
 */

import { useMemo, useState } from "react";
import { StickyNote, ChevronDown, User, Wrench, RotateCcw } from "lucide-react";
import AddSubjectPanel, { type AddEquipmentInput } from "./AddSubjectPanel";
import FieldNoteComposer from "./FieldNoteComposer";
import RecentNotesStrip from "./RecentNotesStrip";
import { useCrewMembers } from "../../../hooks/jobs/useCrewMembers";
import type { FieldNotesSubject } from "../../../hooks/fieldAudit";
import {
  equipmentTypeLabel,
  normalizeEquipmentNumber,
} from "../fieldAuditConstants";

interface SelectedSubject {
  subjectType: "person" | "equipment";
  personId: string | null;
  equipmentType: string | null;
  equipmentNumber: string | null;
  isCustom: boolean;
  displayName: string;
  subtitle: string;
}

const EMPTY_IDS: Set<string> = new Set();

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

export default function StandaloneFieldNotes() {
  const { crewMembers } = useCrewMembers();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SelectedSubject | null>(null);

  const profileById = useMemo(
    () => new Map(crewMembers.map((p) => [p.id, p])),
    [crewMembers],
  );

  const handlePickPerson = (personId: string) => {
    const profile = profileById.get(personId);
    setSelected({
      subjectType: "person",
      personId,
      equipmentType: null,
      equipmentNumber: null,
      isCustom: false,
      displayName: profile?.full_name || profile?.email || "Crew member",
      subtitle: profile?.role || "Person",
    });
  };

  const handlePickEquipment = (input: AddEquipmentInput) => {
    const number = input.equipmentNumber
      ? normalizeEquipmentNumber(input.equipmentNumber)
      : "";
    setSelected({
      subjectType: "equipment",
      personId: null,
      equipmentType: input.equipmentType,
      equipmentNumber: number,
      isCustom: input.isCustom,
      displayName:
        equipmentTypeLabel(input.equipmentType) + (number ? ` · ${number}` : ""),
      subtitle: input.isCustom ? "Custom equipment" : "Equipment",
    });
  };

  const notesSubject: FieldNotesSubject | null = selected
    ? {
        subject_type: selected.subjectType,
        person_id: selected.personId,
        equipment_type: selected.equipmentType,
        equipment_number: selected.equipmentNumber,
      }
    : null;

  const SubjectIcon = selected?.subjectType === "person" ? User : Wrench;

  return (
    <section
      className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone"
      data-testid="field-audit-standalone-notes"
    >
      <FrameTicks />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        data-testid="field-audit-standalone-notes-toggle"
        className="flex min-h-11 w-full items-center gap-3 px-4 py-4 text-left hover:bg-surface-2 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:outline-2 focus-visible:outline-ember"
      >
        <span className="w-9 h-9 rounded-none bg-void border border-line-dark flex items-center justify-center shrink-0">
          <StickyNote className="w-5 h-5 text-bone-2" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="type-novel block text-xl text-bone">
            Field <span className="type-editorial-alt">notes</span>
          </span>
          <span className="mt-1 block text-sm leading-relaxed text-bone-2">
            Log a quick note about a person or equipment — no audit needed.
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-bone-2 shrink-0 transition-transform motion-reduce:transition-none ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-line-dark pt-4">
          {!selected ? (
            <>
              <p className="text-sm text-bone-2">
                Who or what is this note about?
              </p>
              <AddSubjectPanel
                crewMembers={crewMembers}
                crewRosterIds={EMPTY_IDS}
                existingPersonIds={EMPTY_IDS}
                requireEquipmentNumber
                equipmentCtaLabel="Add note for equipment"
                onAddEquipment={handlePickEquipment}
                onAddPerson={handlePickPerson}
              />
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 rounded-none border border-ember bg-ember/10 px-3 py-3">
                <span className="w-8 h-8 rounded-none bg-void border border-line-dark flex items-center justify-center shrink-0">
                  <SubjectIcon className="w-4 h-4 text-ember" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="type-novel block text-xl text-bone truncate">
                    {selected.displayName}
                  </span>
                  <span className="type-instrument mt-1 block truncate text-bone-2">
                    {selected.subtitle}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  data-testid="field-audit-standalone-change-subject"
                  className="inline-flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-xs font-medium text-bone-2 hover:bg-surface-3 hover:text-bone transition-colors motion-reduce:transition-none shrink-0 focus:outline-none focus-visible:outline-2 focus-visible:outline-ember"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden />
                  Change
                </button>
              </div>

              <FieldNoteComposer
                key={`${selected.subjectType}:${selected.personId ?? ""}:${selected.equipmentType ?? ""}:${selected.equipmentNumber ?? ""}`}
                subjectType={selected.subjectType}
                personId={selected.personId}
                equipmentType={selected.equipmentType}
                equipmentNumber={selected.equipmentNumber}
                isCustomEquipment={selected.isCustom}
                fieldAuditId={null}
                autoFocus
              />

              {notesSubject && (
                <div className="rounded-none border border-line-dark bg-void p-3">
                  <p className="type-instrument pb-3 text-bone-2">
                    Recent notes
                  </p>
                  <RecentNotesStrip subject={notesSubject} />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
