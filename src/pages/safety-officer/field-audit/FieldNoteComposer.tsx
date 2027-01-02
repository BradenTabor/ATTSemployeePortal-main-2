/**
 * FieldNoteComposer — append a field note for a resolved subject (Chunk 5).
 *
 * The shared write form behind both quick-note entry points: a `note_kind` chip
 * selector, an optional free-text `item_tag` (emphasized for the issuance kinds),
 * and the note body. The subject identity (person or equipment) is supplied by
 * the caller — the per-subject card knows it; the standalone panel resolves it
 * from a picker. On save the note is appended via the author/supervisor INSERT
 * policy and the subject's RecentNotesStrip refreshes.
 */

import { useState } from "react";
import { StickyNote, Loader2, Check, X } from "lucide-react";
import { useCreateFieldNote } from "../../../hooks/fieldAudit";
import { VoiceInputButton } from "../../../components/forms/VoiceInputButton";
import { formToast } from "../../../lib/formToast";
import {
  FIELD_NOTE_KINDS,
  FIELD_NOTE_ISSUANCE_KINDS,
  type FieldNote,
  type FieldNoteKind,
} from "../fieldAuditConstants";

interface FieldNoteComposerProps {
  subjectType: "person" | "equipment";
  personId: string | null;
  equipmentType: string | null;
  equipmentNumber: string | null;
  isCustomEquipment?: boolean;
  /** Set when composing inside an audit session; null for standalone notes. */
  fieldAuditId?: string | null;
  /** Caller gate (e.g. standalone picker not yet resolved) — also checked here. */
  subjectReady?: boolean;
  autoFocus?: boolean;
  onSaved?: (note: FieldNote) => void;
  onCancel?: () => void;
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

export default function FieldNoteComposer({
  subjectType,
  personId,
  equipmentType,
  equipmentNumber,
  isCustomEquipment,
  fieldAuditId = null,
  subjectReady = true,
  autoFocus = false,
  onSaved,
  onCancel,
}: FieldNoteComposerProps) {
  const { createNote, isSaving } = useCreateFieldNote();
  const [noteKind, setNoteKind] = useState<FieldNoteKind>("general");
  const [itemTag, setItemTag] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  const identityReady =
    subjectType === "person"
      ? Boolean(personId)
      : Boolean(equipmentType && equipmentNumber);
  const ready = subjectReady && identityReady;
  // PPE / equipment issuance notes must name the item — that's what powers the
  // issuance tracking + repeat-issuance flagging the item_tag column exists for.
  // item_tag stays optional for every other note kind.
  const tagRequired = FIELD_NOTE_ISSUANCE_KINDS.has(noteKind);
  const tagSatisfied = !tagRequired || itemTag.trim().length > 0;
  const canSave = ready && body.trim().length > 0 && tagSatisfied && !isSaving;

  const handleSave = async () => {
    setError(null);
    if (!ready) {
      setError("Choose who or what this note is about.");
      return;
    }
    if (!body.trim()) {
      setError("Enter a note before saving.");
      return;
    }
    if (tagRequired && !itemTag.trim()) {
      setError("Name the item that was issued (e.g. hard hat).");
      return;
    }
    formToast.submitting("Saving note…");
    try {
      const note = await createNote({
        subjectType,
        personId,
        equipmentType,
        equipmentNumber,
        isCustomEquipment,
        noteKind,
        itemTag: itemTag.trim() || null,
        body,
        fieldAuditId,
      });
      formToast.success("Note saved", "Added to this subject's field notes.", {
        autoDismiss: 2200,
      });
      setBody("");
      setItemTag("");
      setNoteKind("general");
      onSaved?.(note);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save the note.";
      setError(msg);
      formToast.error("Could not save note", msg);
    }
  };

  return (
    <div
      className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink space-y-4 [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]"
      data-testid="field-audit-note-composer"
    >
      <FrameTicks />
      <div className="type-instrument flex items-center gap-2 text-ink-2">
        <StickyNote className="w-3.5 h-3.5" aria-hidden />
        New note
      </div>

      {/* note_kind chips */}
      <div
        className="flex flex-wrap gap-1.5"
        role="radiogroup"
        aria-label="Note type"
      >
        {FIELD_NOTE_KINDS.map((k) => {
          const active = k.value === noteKind;
          return (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setNoteKind(k.value)}
              data-testid={`field-audit-note-kind-${k.value}`}
              className={[
                "min-h-11 rounded-none border px-3 py-2 text-xs font-medium transition-colors motion-reduce:transition-none",
                "focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
                active
                  ? "border-ember bg-ember/10 text-ember"
                  : "border-line-light bg-paper-2 text-ink-2 hover:border-ink-2 hover:bg-paper-3 hover:text-ink",
              ].join(" ")}
            >
              {k.label}
            </button>
          );
        })}
      </div>

      {/* optional item_tag */}
      <div>
        <label
          className="type-instrument mb-2 block text-ink-2"
          htmlFor="field-note-item-tag"
        >
          Item tag{" "}
          <span className="text-ink-2 normal-case tracking-normal">
            {tagRequired ? "(required — e.g. hard hat, chaps)" : "(optional)"}
          </span>
        </label>
        <input
          id="field-note-item-tag"
          type="text"
          value={itemTag}
          onChange={(e) => setItemTag(e.target.value)}
          placeholder={tagRequired ? "What was issued?" : "Optional tag"}
          data-testid="field-audit-note-item-tag"
          className="min-h-11 w-full rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember focus:border-ember"
        />
      </div>

      {/* body */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="type-instrument text-ink-2" htmlFor="field-note-body">
            Note
          </label>
          <VoiceInputButton
            onTranscript={(text) => setBody(text)}
            currentValue={body}
            appendMode
            size="sm"
          />
        </div>
        <textarea
          id="field-note-body"
          autoFocus={autoFocus}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          placeholder="What happened? (this becomes the note)"
          data-testid="field-audit-note-body"
          className="min-h-24 w-full rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-sm text-ink placeholder:text-ink-2 resize-y focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember focus:border-ember"
        />
      </div>

      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={!canSave}
          data-testid="field-audit-note-save"
          className="cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 text-sm font-semibold transition-colors motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          ) : (
            <Check className="w-3.5 h-3.5" aria-hidden />
          )}
          Save note
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            data-testid="field-audit-note-cancel"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-paper-2 px-4 py-2.5 text-sm font-medium text-ink hover:border-ink-2 hover:bg-paper-3 transition-colors motion-reduce:transition-none disabled:border-dashed focus:outline-none focus-visible:outline-2 focus-visible:outline-ember"
          >
            <X className="w-3.5 h-3.5" aria-hidden />
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
