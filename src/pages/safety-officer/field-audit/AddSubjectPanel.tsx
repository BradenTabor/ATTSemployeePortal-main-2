/**
 * AddSubjectPanel — "Add Equipment" / "Add Person" controls for the subject tray.
 *
 * Equipment: type picker (human label → stored seed token, D2) → unit number
 * (from constants when known, free text otherwise), plus an "Other / new unit"
 * path that captures a free-text type + number flagged `is_custom_equipment`.
 * Person: crew roster first, then full profile search; person_id is the
 * app_users id (user_profiles.id), which is what field_audit_subjects references.
 */

import { useMemo, useState } from "react";
import { Wrench, User, Plus, Search, Loader2, ChevronDown } from "lucide-react";
import type { CrewMember } from "../../../types/jobs";
import {
  CUSTOM_EQUIPMENT_TOKEN,
  FIELD_AUDIT_EQUIPMENT_TYPES,
} from "../fieldAuditConstants";

const OTHER_UNIT = "__other_unit__";

const INPUT_CLASS =
  "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus:border-ember sm:text-sm";

export interface AddEquipmentInput {
  equipmentType: string;
  equipmentNumber: string;
  isCustom: boolean;
}

interface AddSubjectPanelProps {
  crewMembers: CrewMember[];
  /** app_users ids that belong to the audit's crew (surfaced first). */
  crewRosterIds: Set<string>;
  /** app_users ids already added as person subjects (disabled in the picker). */
  existingPersonIds: Set<string>;
  busy?: boolean;
  /**
   * Require a unit number before equipment can be picked. Audit subjects allow a
   * blank unit; field notes don't (`field_notes` CHECK demands equipment_number),
   * so the standalone notes picker sets this true.
   */
  requireEquipmentNumber?: boolean;
  /** CTA label for the equipment action (default "Add equipment"). */
  equipmentCtaLabel?: string;
  onAddEquipment: (input: AddEquipmentInput) => void;
  onAddPerson: (personId: string) => void;
}

export default function AddSubjectPanel({
  crewMembers,
  crewRosterIds,
  existingPersonIds,
  busy = false,
  requireEquipmentNumber = false,
  equipmentCtaLabel = "Add equipment",
  onAddEquipment,
  onAddPerson,
}: AddSubjectPanelProps) {
  const [mode, setMode] = useState<"equipment" | "person">("equipment");

  // Equipment form state
  const [typeToken, setTypeToken] = useState("");
  const [unitSelect, setUnitSelect] = useState("");
  const [numberText, setNumberText] = useState("");
  const [customType, setCustomType] = useState("");

  // Person search
  const [search, setSearch] = useState("");

  const selectedType = useMemo(
    () => FIELD_AUDIT_EQUIPMENT_TYPES.find((t) => t.token === typeToken),
    [typeToken],
  );
  const isCustomType = typeToken === CUSTOM_EQUIPMENT_TOKEN;
  const hasKnownUnits = (selectedType?.units.length ?? 0) > 0;
  const showNumberText =
    isCustomType ||
    (!hasKnownUnits && Boolean(typeToken)) ||
    (hasKnownUnits && unitSelect === OTHER_UNIT);

  const resolvedType = isCustomType ? customType.trim() : typeToken;
  const resolvedNumber = isCustomType
    ? numberText
    : hasKnownUnits
      ? unitSelect === OTHER_UNIT
        ? numberText
        : unitSelect
      : numberText;

  const baseCanAdd = isCustomType
    ? customType.trim().length > 0
    : Boolean(typeToken);
  const canAddEquipment =
    baseCanAdd &&
    (!requireEquipmentNumber || resolvedNumber.trim().length > 0);

  const resetEquipment = () => {
    setTypeToken("");
    setUnitSelect("");
    setNumberText("");
    setCustomType("");
  };

  const handleAddEquipment = () => {
    if (!canAddEquipment || busy) return;
    onAddEquipment({
      equipmentType: resolvedType,
      equipmentNumber: resolvedNumber,
      isCustom: isCustomType,
    });
    resetEquipment();
  };

  const sortedPeople = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = crewMembers.filter((m) => {
      if (!term) return true;
      return (
        (m.full_name ?? "").toLowerCase().includes(term) ||
        (m.email ?? "").toLowerCase().includes(term)
      );
    });
    return [...filtered].sort((a, b) => {
      const aRoster = crewRosterIds.has(a.id) ? 0 : 1;
      const bRoster = crewRosterIds.has(b.id) ? 0 : 1;
      if (aRoster !== bRoster) return aRoster - bRoster;
      return (a.full_name ?? "").localeCompare(b.full_name ?? "");
    });
  }, [crewMembers, crewRosterIds, search]);

  return (
    <div className="relative w-full min-w-0 max-w-[1320px] rounded-none border border-line-dark bg-surface-1 px-5 py-5 text-bone sm:px-8">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      {/* Mode tabs */}
      <div className="mb-4 grid grid-cols-2 gap-1 border border-line-dark bg-void p-1 sm:inline-flex">
        <button
          type="button"
          onClick={() => setMode("equipment")}
          data-testid="field-audit-add-equipment-tab"
          className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-none border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
            mode === "equipment"
              ? "border-ember bg-ember/10 text-ember"
              : "border-transparent text-bone-2 hover:bg-surface-2 hover:text-bone"
          }`}
        >
          <Wrench className="w-3.5 h-3.5" aria-hidden />
          Equipment
        </button>
        <button
          type="button"
          onClick={() => setMode("person")}
          data-testid="field-audit-add-person-tab"
          className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-none border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${
            mode === "person"
              ? "border-ember bg-ember/10 text-ember"
              : "border-transparent text-bone-2 hover:bg-surface-2 hover:text-bone"
          }`}
        >
          <User className="w-3.5 h-3.5" aria-hidden />
          Person
        </button>
      </div>

      {mode === "equipment" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 border border-line-light bg-paper p-3 sm:grid-cols-2 sm:p-4">
            <div className="relative min-w-0">
            <select
              value={typeToken}
              onChange={(e) => {
                setTypeToken(e.target.value);
                setUnitSelect("");
                setNumberText("");
              }}
              data-testid="field-audit-equipment-type"
              aria-label="Equipment type"
              className={`${INPUT_CLASS} appearance-none pr-9`}
            >
              <option value="">— Equipment type —</option>
              {FIELD_AUDIT_EQUIPMENT_TYPES.map((t) => (
                <option key={t.token} value={t.token}>
                  {t.label}
                </option>
              ))}
              <option value={CUSTOM_EQUIPMENT_TOKEN}>Other / new unit…</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
            </div>

            {isCustomType && (
              <input
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="Equipment type (free text)"
                aria-label="Custom equipment type"
                data-testid="field-audit-equipment-custom-type"
                className={INPUT_CLASS}
              />
            )}

            {!isCustomType && hasKnownUnits && (
              <div className="relative min-w-0">
              <select
                value={unitSelect}
                onChange={(e) => setUnitSelect(e.target.value)}
                aria-label="Unit number"
                data-testid="field-audit-equipment-unit"
                className={`${INPUT_CLASS} appearance-none pr-9`}
              >
                <option value="">— Unit number —</option>
                {selectedType!.units.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
                <option value={OTHER_UNIT}>Other unit…</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
              </div>
            )}

            {showNumberText && (
              <input
                type="text"
                value={numberText}
                onChange={(e) => setNumberText(e.target.value)}
                placeholder="Unit number (optional)"
                aria-label="Unit number (free text)"
                data-testid="field-audit-equipment-number"
                className={INPUT_CLASS}
              />
            )}
          </div>

          <button
            type="button"
            onClick={handleAddEquipment}
            disabled={!canAddEquipment || busy}
            data-testid="field-audit-add-equipment-btn"
            className="cta-ember cta-shape-leaf inline-flex min-h-11 w-full items-center justify-center gap-2 border px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:w-auto"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
            ) : (
              <Plus className="w-3.5 h-3.5" aria-hidden />
            )}
            {equipmentCtaLabel}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2"
              aria-hidden
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crew & profiles…"
              aria-label="Search people"
              data-testid="field-audit-person-search"
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>

          <div className="max-h-56 overflow-y-auto border border-line-light bg-paper text-ink">
            {sortedPeople.length === 0 ? (
              <p className="border border-dashed border-line-light px-4 py-6 text-center text-sm text-ink-2">No people found.</p>
            ) : (
              sortedPeople.map((m) => {
                const added = existingPersonIds.has(m.id);
                const onRoster = crewRosterIds.has(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={added || busy}
                    onClick={() => onAddPerson(m.id)}
                    data-testid="field-audit-person-option"
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-none border-b border-line-light bg-paper px-3 py-3 text-left transition-colors last:border-b-0 hover:bg-paper-2 disabled:cursor-not-allowed disabled:border-dashed disabled:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {m.full_name || m.email || "Unknown"}
                      </span>
                      <span className="mt-1 block truncate font-mono text-[11px] text-ink-2">
                        {m.role}
                        {onRoster ? " · on crew" : ""}
                      </span>
                    </span>
                    {added ? (
                      <span className="type-instrument shrink-0 border border-line-light px-2 py-1 text-ink-2">Added</span>
                    ) : (
                      <Plus className="w-4 h-4 text-ink shrink-0" aria-hidden />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
