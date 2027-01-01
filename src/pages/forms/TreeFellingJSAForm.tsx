import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { formToast } from "../../lib/formToast";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabaseClient";
import { useTreeFellingSubmission } from "../../hooks/jsa/useTreeFellingSubmission";
import { useFormPersistence } from "../../hooks/useFormPersistence";
import { DraftRecoveryModal } from "../../components/forms/DraftRecoveryModal";
import { OfflineFormIndicator } from "../../components/OfflineFormIndicator";
import {
  type TreeFellingData,
  type CrewPosition,
  DEFAULT_TREE_FELLING_DATA,
  parseTreeFellingData,
  TREE_SPECIES_OPTIONS,
  HINGE_WOOD_CONDITION_OPTIONS,
  CREW_ROLES,
} from "../../types/treeFelling";
import { CompassSelector } from "../../components/forms/CompassSelector";
import { SignaturePad } from "../../components/forms/SignaturePad";
import { ValidationSummary } from "../../components/forms/ValidationSummary";
import { useTreeFellingValidation } from "../../hooks/jsa/useTreeFellingValidation";
import { scrollToFirstError } from "../../lib/scrollToError";
import {
  trackFormStarted,
  trackFormSubmitted,
  trackFormSubmitError,
  createFormTimer,
} from "../../lib/telemetry";

/** Map observer_signatures from DB to form shape */
function parseObserverSignatures(raw: unknown): { name: string; signature_data: string }[] {
  if (!Array.isArray(raw) || raw.length === 0) return [{ name: "", signature_data: "" }];
  return raw.map((item) => {
    const o = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      name: typeof o.name === "string" ? o.name : "",
      signature_data: typeof o.signature_data === "string" ? o.signature_data : "",
    };
  });
}

interface TreeFellingDraftState {
  jobDate: string;
  workLocation: string;
  gfContact: string;
  ocContact: string;
  treeData: TreeFellingData;
  observerSignatures: { name: string; signature_data: string }[];
}

const createInitialDraftState = (): TreeFellingDraftState => ({
  jobDate: new Date().toISOString().slice(0, 10),
  workLocation: "",
  gfContact: "",
  ocContact: "",
  treeData: { ...DEFAULT_TREE_FELLING_DATA },
  observerSignatures: [{ name: "", signature_data: "" }],
});

const NOTCH_LABELS: Record<TreeFellingData["notch_type"], string> = {
  conventional_45: "Conventional (45°)",
  open_face_70: "Open-face (70°+)",
  humboldt: "Humboldt",
  other: "Other",
};

const FORM_SECTIONS = [
  ["site", "Site"],
  ["tree", "Tree"],
  ["fall", "Fall"],
  ["safety", "Safety"],
  ["crew", "Crew"],
  ["equipment", "Equipment"],
  ["hazards", "Hazards"],
  ["review", "Review"],
] as const;

const sectionClass =
  "relative min-w-0 scroll-mt-6 space-y-4 rounded-none border border-line-light bg-paper p-4 text-ink before:pointer-events-none before:absolute before:left-0 before:top-0 before:h-2 before:w-2 before:border-l before:border-t before:border-ink after:pointer-events-none after:absolute after:bottom-0 after:right-0 after:h-2 after:w-2 after:border-b after:border-r after:border-ink sm:p-6";
const sectionHeadingClass =
  "flex flex-wrap items-baseline gap-x-3 gap-y-1 font-display text-xl font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-2xl";
const secondaryActionClass =
  "cta-shape-tab inline-flex min-h-11 items-center justify-center border border-line-light bg-transparent px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-ink hover:bg-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none disabled:border-dashed disabled:bg-transparent [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";
const checkClass =
  "h-5 w-5 shrink-0 rounded-none border-line-light bg-paper accent-ember text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";

export default function TreeFellingJSAForm() {
  const { id } = useParams<{ id?: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [jobDate, setJobDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [workLocation, setWorkLocation] = useState("");
  const [gfContact, setGfContact] = useState("");
  const [ocContact, setOcContact] = useState("");
  const [treeData, setTreeData] = useState<TreeFellingData>(() => ({
    ...DEFAULT_TREE_FELLING_DATA,
  }));
  const [observerSignatures, setObserverSignatures] = useState<
    { name: string; signature_data: string }[]
  >([{ name: "", signature_data: "" }]);
  const [employeeSignaturePath, setEmployeeSignaturePath] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [loadingRecord, setLoadingRecord] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [showDraftModal, setShowDraftModal] = useState(false);
  const formTimer = useRef(createFormTimer());

  useEffect(() => {
    trackFormStarted({ form_type: 'tree_felling_jsa' });
    formTimer.current.reset();
  }, []);

  const {
    hasDraft,
    draftData,
    lastSaved,
    saveDraft,
    clearDraft,
    dismissDraft,
  } = useFormPersistence<TreeFellingDraftState>({
    formType: 'tree_felling_jsa',
    userId: user?.id,
    createInitialState: createInitialDraftState,
    isEditMode,
  });

  const formState = {
    jobDate,
    workLocation,
    gfContact,
    ocContact,
    treeData,
    employeeSignaturePath,
  };
  const {
    validateForCompleted,
    shouldShowError,
    getFieldError,
    handleFieldBlur,
    markSubmitAttempted,
  } = useTreeFellingValidation(formState, validationErrors);
  const { submitTreeFelling } = useTreeFellingSubmission();

  const updateTree = useCallback(<K extends keyof TreeFellingData>(
    key: K,
    value: TreeFellingData[K]
  ) => {
    setTreeData((prev) => ({ ...prev, [key]: value }));
  }, []);

  const setEquipmentChecklist = useCallback(
    (key: keyof TreeFellingData["equipment_checklist"], value: boolean) => {
      setTreeData((prev) => ({
        ...prev,
        equipment_checklist: { ...prev.equipment_checklist, [key]: value },
      }));
    },
    []
  );

  const addCrewMember = useCallback(() => {
    setTreeData((prev) => ({
      ...prev,
      crew_positions: [...prev.crew_positions, { name: "", role: "ground worker" }],
    }));
  }, []);

  const updateCrewMember = useCallback((index: number, updates: Partial<CrewPosition>) => {
    setTreeData((prev) => {
      const next = [...prev.crew_positions];
      if (index < 0 || index >= next.length) return prev;
      next[index] = { ...next[index], ...updates };
      return { ...prev, crew_positions: next };
    });
  }, []);

  const removeCrewMember = useCallback((index: number) => {
    setTreeData((prev) => ({
      ...prev,
      crew_positions: prev.crew_positions.filter((_, i) => i !== index),
    }));
  }, []);

  const addObserverSignature = useCallback(() => {
    if (observerSignatures.length >= 6) return;
    setObserverSignatures((p) => [...p, { name: "", signature_data: "" }]);
  }, [observerSignatures.length]);

  const draftCheckedRef = useRef(false);
  useEffect(() => {
    if (hasDraft && draftData && !draftCheckedRef.current) {
      draftCheckedRef.current = true;
      setShowDraftModal(true);
    }
  }, [hasDraft, draftData]);

  const restoreDraft = useCallback(() => {
    if (!draftData?.form) return;
    const d = draftData.form;
    if (d.jobDate) setJobDate(d.jobDate);
    if (d.workLocation) setWorkLocation(d.workLocation);
    if (d.gfContact) setGfContact(d.gfContact);
    if (d.ocContact) setOcContact(d.ocContact);
    if (d.treeData) setTreeData(parseTreeFellingData(d.treeData));
    if (Array.isArray(d.observerSignatures) && d.observerSignatures.length > 0) {
      setObserverSignatures(d.observerSignatures);
    }
    setShowDraftModal(false);
  }, [draftData]);

  const discardDraft = useCallback(() => {
    dismissDraft();
    setShowDraftModal(false);
  }, [dismissDraft]);

  useEffect(() => {
    if (isEditMode) return;
    saveDraft(
      { jobDate, workLocation, gfContact, ocContact, treeData, observerSignatures },
      1,
      new Set(),
    );
  }, [isEditMode, jobDate, workLocation, gfContact, ocContact, treeData, observerSignatures, saveDraft]);

  // Load existing record when editing
  useEffect(() => {
    if (!id || !user?.id) return;
    const fetchRecord = async () => {
      setLoadingRecord(true);
      const { data, error } = await supabase
        .from("daily_jsa")
        .select(
          "id, user_id, job_date, work_location, gf_contact, oc_contact, tree_felling_data, observer_signatures, status, employee_signature"
        )
        .eq("id", id)
        .eq("jsa_type", "tree_felling")
        .maybeSingle();

      if (error) {
        formToast.error("Load Failed", "Unable to load JSA. Please try again.");
        setLoadingRecord(false);
        return;
      }
      if (!data) {
        formToast.error("Not Found", "JSA not found or you don't have permission to edit it.");
        setLoadingRecord(false);
        return;
      }
      setJobDate(
        (data.job_date ?? "").toString().slice(0, 10) || new Date().toISOString().slice(0, 10)
      );
      setWorkLocation((data.work_location ?? "") as string);
      setGfContact((data.gf_contact ?? "") as string);
      setOcContact((data.oc_contact ?? "") as string);
      setTreeData(parseTreeFellingData(data.tree_felling_data));
      setObserverSignatures(parseObserverSignatures(data.observer_signatures));
      setEmployeeSignaturePath((data.employee_signature as string) ?? "");
      setLoadingRecord(false);
    };
    fetchRecord();
  }, [id, user?.id]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (jobDate || workLocation || treeData.tree_species) {
        e.preventDefault();
        e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
        return e.returnValue;
      }
    };
    if (!isEditMode) {
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [isEditMode, jobDate, workLocation, treeData.tree_species]);

  const handleSubmit = async (asDraft: boolean) => {
    if (!user?.id) return;
    if (submittingRef.current || submitting) return;
    if (!asDraft) {
      markSubmitAttempted();
      const result = validateForCompleted();
      if (!result.valid) {
        setValidationErrors(result.errors);
        scrollToFirstError(result.errors, { offset: 120 });
        trackFormSubmitError({ form_type: 'tree_felling_jsa', error_code: 'VALIDATION_FAILED' });
        return;
      }
      setValidationErrors({});
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await submitTreeFelling(asDraft ? "draft" : "complete", {
        state: {
          jobDate,
          workLocation,
          gfContact,
          ocContact,
          treeData,
          observerSignatures,
          employeeSignaturePath,
        },
        isEditMode,
        recordId: id,
        userId: user.id,
      });

      if (!result.success) {
        formToast.error("Submit Failed", result.error?.message ?? "Submit failed.");
        trackFormSubmitError({ form_type: 'tree_felling_jsa', error_code: 'SERVER_ERROR' });
        return;
      }
      if (result.queued) {
        formToast.success("Saved Offline", "Saved for sync when you're back online.");
      } else {
        formToast.success(
          asDraft ? "Draft Saved" : "JSA Submitted",
          asDraft ? (isEditMode ? "Draft updated." : "Draft saved.") : "Tree Felling JSA submitted."
        );
      }
      trackFormSubmitted({
        form_type: 'tree_felling_jsa',
        duration_seconds: formTimer.current.getDuration(),
      });
      clearDraft();
      navigate("/forms-history/jsa");
    } catch (e) {
      formToast.error("Submit Failed", e instanceof Error ? e.message : "Submit failed.");
      trackFormSubmitError({ form_type: 'tree_felling_jsa', error_code: 'UNKNOWN' });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const isLoading = isEditMode && loadingRecord;
  const baseInputClass =
    "min-h-11 w-full min-w-0 max-w-full rounded-none border bg-paper px-3 py-2.5 text-base text-ink placeholder:text-ink-2 [color-scheme:light] transition-colors hover:border-ink-2 focus:border-ember focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none disabled:border-dashed disabled:bg-transparent [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";
  const inputClass = baseInputClass + " border-line-light";
  const inputErrorClass = (field: string) =>
    baseInputClass + (shouldShowError(field) ? " border-danger" : " border-line-light");
  const labelClass = "type-instrument mb-2 block text-ink-2";
  const fieldError = (field: string) =>
    shouldShowError(field) ? (
      <p role="alert" className="mt-2 border-l-2 border-danger pl-2 text-sm leading-relaxed text-ink">{getFieldError(field)}</p>
    ) : null;

  return (
    <DashboardLayout title={isEditMode ? "Edit Tree Felling JSA" : "Tree Felling JSA"}>
      <DraftRecoveryModal
        isOpen={showDraftModal}
        draft={draftData}
        formType="tree_felling_jsa"
        onRestore={restoreDraft}
        onDiscard={discardDraft}
      />
      <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4 bg-void px-4 pb-[calc(var(--canopy-dock-clearance)+1rem)] pt-4 text-bone sm:space-y-6 sm:px-6 sm:pt-6">
        <header className="relative border border-line-dark bg-surface-1 p-4 sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
            <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
            <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="type-instrument text-bone-2">Field operations / ANSI Z133</p>
            <span className="type-instrument border border-line-dark px-2 py-1 text-bone-2">
              {isEditMode ? "Edit record" : "Safety / JSA"}
            </span>
          </div>
          <h1 className="font-display text-[clamp(2rem,7vw,3.5rem)] font-semibold leading-[0.95] tracking-[-0.03em]">
            {isEditMode && "Edit "}Tree <span className="font-editorial font-normal italic">Felling</span> JSA
          </h1>
          <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-bone-2">
            ANSI Z133 Tree Felling JSA. Complete tree assessment, fall plan, safety plan, crew, and equipment checklist.
          </p>
          <dl className="mt-4 grid min-w-0 grid-cols-2 border-y border-line-dark py-3">
            <div className="min-w-0 pr-3">
              <dt className="type-instrument text-bone-2">Work site</dt>
              <dd className="mt-1 break-words text-sm text-bone">{workLocation || "Site not entered"}</dd>
            </div>
            <div className="min-w-0 border-l border-line-dark pl-3">
              <dt className="type-instrument text-bone-2">Tree / Job date</dt>
              <dd className="mt-1 break-words text-sm capitalize text-bone">{treeData.tree_species || "Species not selected"}</dd>
              <dd className="mt-1 text-sm tabular-nums text-bone-2">{jobDate}</dd>
            </div>
          </dl>
          {lastSaved && !isEditMode && (
            <p className="mt-3 text-sm text-bone-2">
              <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-verdant-500" />
              Draft saved {lastSaved.toLocaleTimeString()}
            </p>
          )}
        </header>

        <OfflineFormIndicator className="w-full" />

        <nav aria-label="Form sections" className="border border-line-dark bg-surface-1 p-2 sm:p-3">
          <p className="type-instrument mb-2 px-1 text-bone-2">Assessment / 8 sections</p>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {FORM_SECTIONS.map(([section, label], index) => (
              <a key={section} href={`#tree-felling-${section}`}
                className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 border border-line-dark px-1 py-2 text-sm text-bone-2 transition-colors hover:border-ember hover:bg-surface-2 hover:text-bone motion-reduce:transition-none">
                <span className="font-mono text-[11px] tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                <span>{label}</span>
              </a>
            ))}
          </div>
        </nav>

        {isLoading && (
          <div className="border border-line-light bg-paper p-4 text-ink" role="status">
            <p className="text-sm">Loading JSA…</p>
            <div aria-hidden="true" className="mt-4 grid grid-cols-2 gap-3">
              <div className="h-3 w-20 bg-ink/20" />
              <div className="h-3 w-24 bg-ink/20" />
              <div className="h-11 bg-ink/10" />
              <div className="h-11 bg-ink/10" />
            </div>
          </div>
        )}

        {Object.keys(validationErrors).length > 0 && (
          <ValidationSummary errors={validationErrors} formType="tree-felling-jsa" className="max-w-none" />
        )}

        <fieldset className="min-w-0 space-y-4 pb-6 sm:space-y-6" disabled={isLoading} aria-busy={isLoading}>
          {/* Date & location */}
          <section id="tree-felling-site" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">01 /</span>Date & location</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Date</label>
                <input
                  id="jobDate"
                  type="date"
                  value={jobDate}
                  onChange={(e) => setJobDate(e.target.value)}
                  onBlur={() => handleFieldBlur("jobDate")}
                  disabled={isLoading}
                  className={inputErrorClass("jobDate")}
                  aria-label="Job date"
                  aria-invalid={shouldShowError("jobDate") || undefined}
                />
                {fieldError("jobDate")}
              </div>
              <div>
                <label className={labelClass}>Location</label>
                <input
                  id="workLocation"
                  type="text"
                  value={workLocation}
                  onChange={(e) => setWorkLocation(e.target.value)}
                  onBlur={() => handleFieldBlur("workLocation")}
                  placeholder="Work site"
                  className={inputErrorClass("workLocation")}
                  aria-label="Work location"
                  aria-invalid={shouldShowError("workLocation") || undefined}
                />
                {fieldError("workLocation")}
              </div>
              <div>
                <label className={labelClass}>GF phone</label>
                <input
                  id="gfContact"
                  type="text"
                  value={gfContact}
                  onChange={(e) => setGfContact(e.target.value)}
                  onBlur={() => handleFieldBlur("gfContact")}
                  placeholder="General foreman"
                  className={inputErrorClass("gfContact")}
                  aria-label="General foreman contact"
                  aria-invalid={shouldShowError("gfContact") || undefined}
                />
                {fieldError("gfContact")}
              </div>
              <div>
                <label className={labelClass}>OC phone</label>
                <input
                  id="ocContact"
                  type="text"
                  value={ocContact}
                  onChange={(e) => setOcContact(e.target.value)}
                  onBlur={() => handleFieldBlur("ocContact")}
                  placeholder="Operations contact"
                  className={inputErrorClass("ocContact")}
                  aria-label="Operations contact"
                  aria-invalid={shouldShowError("ocContact") || undefined}
                />
                {fieldError("ocContact")}
              </div>
            </div>
          </section>

          {/* Tree Assessment */}
          <section id="tree-felling-tree" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">02 /</span>Tree assessment</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="tree_species">Tree species</label>
                <select
                  id="tree_species"
                  value={treeData.tree_species}
                  onChange={(e) => updateTree("tree_species", e.target.value)}
                  onBlur={() => handleFieldBlur("tree_species")}
                  className={inputErrorClass("tree_species")}
                  aria-label="Tree species"
                  aria-invalid={shouldShowError("tree_species") || undefined}
                >
                  <option value="">Select species</option>
                  {TREE_SPECIES_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
                {fieldError("tree_species")}
              </div>
              {treeData.tree_species === "other" && (
                <div className="sm:col-span-2">
                  <label className={labelClass}>Species (other)</label>
                  <input
                    type="text"
                    value={treeData.tree_species_other}
                    onChange={(e) => updateTree("tree_species_other", e.target.value)}
                    onBlur={() => handleFieldBlur("tree_species_other")}
                    placeholder="Describe species"
                    className={inputErrorClass("tree_species_other")}
                    aria-label="Tree species other"
                    aria-invalid={shouldShowError("tree_species_other") || undefined}
                  />
                  {fieldError("tree_species_other")}
                </div>
              )}
              <div>
                <label className={labelClass}>Tree condition</label>
                <input
                  type="text"
                  value={treeData.tree_condition}
                  onChange={(e) => updateTree("tree_condition", e.target.value)}
                  onBlur={() => handleFieldBlur("tree_condition")}
                  placeholder="e.g. sound, decay, dead"
                  className={inputErrorClass("tree_condition")}
                  aria-label="Tree condition"
                  aria-invalid={shouldShowError("tree_condition") || undefined}
                />
                {fieldError("tree_condition")}
              </div>
              <div>
                <label className={labelClass}>Trunk condition</label>
                <input
                  type="text"
                  value={treeData.trunk_condition}
                  onChange={(e) => updateTree("trunk_condition", e.target.value)}
                  onBlur={() => handleFieldBlur("trunk_condition")}
                  placeholder="e.g. solid, hollow"
                  className={inputErrorClass("trunk_condition")}
                  aria-label="Trunk condition"
                  aria-invalid={shouldShowError("trunk_condition") || undefined}
                />
                {fieldError("trunk_condition")}
              </div>
              <div>
                <label className={labelClass}>Tree height estimate</label>
                <input
                  type="text"
                  value={treeData.tree_height_estimate}
                  onChange={(e) => updateTree("tree_height_estimate", e.target.value)}
                  onBlur={() => handleFieldBlur("tree_height_estimate")}
                  placeholder="e.g. 60 ft"
                  className={inputErrorClass("tree_height_estimate")}
                  aria-label="Tree height estimate"
                  aria-invalid={shouldShowError("tree_height_estimate") || undefined}
                />
                {fieldError("tree_height_estimate")}
              </div>
              <div>
                <label className={labelClass}>DBH estimate</label>
                <input
                  type="text"
                  value={treeData.dbh_estimate}
                  onChange={(e) => updateTree("dbh_estimate", e.target.value)}
                  onBlur={() => handleFieldBlur("dbh_estimate")}
                  placeholder="Diameter at breast height"
                  className={inputErrorClass("dbh_estimate")}
                  aria-label="DBH estimate"
                  aria-invalid={shouldShowError("dbh_estimate") || undefined}
                />
                {fieldError("dbh_estimate")}
              </div>
            </div>
          </section>

          {/* Lean & Fall Plan */}
          <section id="tree-felling-fall" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">03 /</span>Lean & fall plan</h3>
            <div className="flex min-w-0 flex-wrap gap-6 border border-line-dark bg-surface-1 p-4 text-bone">
              <CompassSelector
                label="Lean direction"
                value={treeData.lean_direction}
                onChange={(dir) => updateTree("lean_direction", dir)}
              />
              <CompassSelector
                label="Fall path"
                value={treeData.fall_path}
                onChange={(dir) => updateTree("fall_path", dir)}
              />
            </div>
            <div>
              <span className={labelClass}>Lean magnitude</span>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" role="group" aria-label="Lean magnitude">
                {(["slight", "moderate", "heavy"] as const).map((m) => (
                  <label key={m} className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="lean_magnitude"
                      checked={treeData.lean_magnitude === m}
                      onChange={() => updateTree("lean_magnitude", m)}
                      className={checkClass}
                    />
                    <span className="text-sm capitalize text-ink">{m}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="notch_type">Notch type</label>
              <select
                id="notch_type"
                value={treeData.notch_type}
                onChange={(e) =>
                  updateTree("notch_type", e.target.value as TreeFellingData["notch_type"])
                }
                className={inputClass}
                aria-label="Notch type"
              >
                {(Object.keys(NOTCH_LABELS) as TreeFellingData["notch_type"][]).map((n) => (
                  <option key={n} value={n}>
                    {NOTCH_LABELS[n]}
                  </option>
                ))}
              </select>
              {treeData.notch_type === "other" && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={treeData.notch_type_other}
                    onChange={(e) => updateTree("notch_type_other", e.target.value)}
                    onBlur={() => handleFieldBlur("notch_type_other")}
                    placeholder="Describe notch type"
                    className={inputErrorClass("notch_type_other")}
                    aria-label="Notch type other"
                    aria-invalid={shouldShowError("notch_type_other") || undefined}
                  />
                  {fieldError("notch_type_other")}
                </div>
              )}
            </div>
          </section>

          {/* Safety Plan — retreat, drop zone, hinge */}
          <section id="tree-felling-safety" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">04 /</span>Safety plan (ANSI Z133)</h3>
            <p className="border-l border-blueprint pl-3 text-sm leading-relaxed text-ink-2">
              Planned retreat path — minimum 2 tree lengths at 45° from fall direction.
            </p>
            <div className="flex min-w-0 flex-wrap gap-6 border border-line-dark bg-surface-1 p-4 text-bone">
              <CompassSelector
                label="Retreat path direction"
                value={treeData.retreat_path_direction}
                onChange={(dir) => updateTree("retreat_path_direction", dir)}
                aria-describedby="retreat-desc"
              />
            </div>
            <div id="retreat-desc" className="sr-only">
              Minimum 2 tree lengths at 45° from fall direction.
            </div>
            {fieldError("retreat_path_direction")}
            <div>
              <label className={labelClass}>Estimated retreat distance</label>
              <input
                type="text"
                value={treeData.retreat_path_distance}
                onChange={(e) => updateTree("retreat_path_distance", e.target.value)}
                onBlur={() => handleFieldBlur("retreat_path_distance")}
                placeholder="e.g. 120 ft"
                className={inputErrorClass("retreat_path_distance")}
                aria-label="Retreat path distance"
                aria-invalid={shouldShowError("retreat_path_distance") || undefined}
              />
              {fieldError("retreat_path_distance")}
            </div>
            <div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line-light p-3 hover:border-ink-2">
                <input
                  type="checkbox"
                  checked={treeData.retreat_path_cleared}
                  onChange={(e) => {
                    updateTree("retreat_path_cleared", e.target.checked);
                    handleFieldBlur("retreat_path_cleared");
                  }}
                  className={checkClass}
                  aria-label="Retreat path cleared"
                />
                <span className="text-sm text-ink">Retreat path has been cleared of obstacles.</span>
              </label>
              {fieldError("retreat_path_cleared")}
            </div>
            <div>
              <label className={labelClass}>Describe the planned drop zone</label>
              <textarea
                value={treeData.drop_zone_description}
                onChange={(e) => updateTree("drop_zone_description", e.target.value)}
                onBlur={() => handleFieldBlur("drop_zone_description")}
                rows={2}
                placeholder="Drop zone description"
                className={inputErrorClass("drop_zone_description") + " min-h-[44px]"}
                aria-label="Drop zone description"
                aria-invalid={shouldShowError("drop_zone_description") || undefined}
              />
              {fieldError("drop_zone_description")}
            </div>
            <div>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line-light p-3 hover:border-ink-2">
                <input
                  type="checkbox"
                  checked={treeData.drop_zone_cleared}
                  onChange={(e) => {
                    updateTree("drop_zone_cleared", e.target.checked);
                    handleFieldBlur("drop_zone_cleared");
                  }}
                  className={checkClass}
                  aria-label="Drop zone cleared"
                />
                <span className="text-sm text-ink">Drop zone has been cleared of personnel and obstacles.</span>
              </label>
              {fieldError("drop_zone_cleared")}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Hinge wood width</label>
                <input
                  type="text"
                  value={treeData.hinge_wood_width}
                  onChange={(e) => updateTree("hinge_wood_width", e.target.value)}
                  onBlur={() => handleFieldBlur("hinge_wood_width")}
                  placeholder="Measurement"
                  className={inputErrorClass("hinge_wood_width")}
                  aria-label="Hinge wood width"
                  aria-invalid={shouldShowError("hinge_wood_width") || undefined}
                />
                {fieldError("hinge_wood_width")}
              </div>
              <div>
                <label className={labelClass}>Hinge wood thickness</label>
                <input
                  type="text"
                  value={treeData.hinge_wood_thickness}
                  onChange={(e) => updateTree("hinge_wood_thickness", e.target.value)}
                  onBlur={() => handleFieldBlur("hinge_wood_thickness")}
                  placeholder="Measurement"
                  className={inputErrorClass("hinge_wood_thickness")}
                  aria-label="Hinge wood thickness"
                  aria-invalid={shouldShowError("hinge_wood_thickness") || undefined}
                />
                {fieldError("hinge_wood_thickness")}
              </div>
            </div>
            <div>
              <label className={labelClass} htmlFor="hinge_wood_condition">Hinge wood condition</label>
              <select
                id="hinge_wood_condition"
                value={treeData.hinge_wood_condition}
                onChange={(e) => updateTree("hinge_wood_condition", e.target.value)}
                onBlur={() => handleFieldBlur("hinge_wood_condition")}
                className={inputErrorClass("hinge_wood_condition")}
                aria-label="Hinge wood condition"
                aria-invalid={shouldShowError("hinge_wood_condition") || undefined}
              >
                {HINGE_WOOD_CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              {fieldError("hinge_wood_condition")}
            </div>
          </section>

          {/* Crew positions */}
          <section id="tree-felling-crew" className={sectionClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">05 /</span>Crew positions</h3>
              <button
                type="button"
                onClick={addCrewMember}
                className={secondaryActionClass}
                aria-label="Add crew member"
              >
                + Add crew member
              </button>
            </div>
            {fieldError("crew_positions")}
            {treeData.crew_positions.length === 0 ? (
              <p className="border border-dashed border-line-light p-4 text-sm text-ink-2">No crew members added yet.</p>
            ) : (
              treeData.crew_positions.map((crew, i) => (
                <div key={i} className="grid min-w-0 grid-cols-1 items-center gap-3 border border-line-light p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <input
                    type="text"
                    value={crew.name}
                    onChange={(e) => updateCrewMember(i, { name: e.target.value })}
                    placeholder="Name"
                    className={inputClass}
                    aria-label={`Crew member ${i + 1} name`}
                  />
                  <select
                    value={crew.role}
                    onChange={(e) => updateCrewMember(i, { role: e.target.value })}
                    className={inputClass}
                    aria-label={`Crew member ${i + 1} role`}
                  >
                    {CREW_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeCrewMember(i)}
                    className="cta-shape-tab inline-flex min-h-11 items-center justify-center border border-danger bg-transparent px-3 py-2 text-sm text-ink transition-colors hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                    aria-label={`Remove crew member ${i + 1}`}
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </section>

          {/* Equipment checklist */}
          <section id="tree-felling-equipment" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">06 /</span>Equipment checklist</h3>
            <div className="space-y-2">
              {(
                [
                  ["chainsaw_inspected", "Chainsaw inspected", "equipment_chainsaw"],
                  ["wedges_available", "Wedges available", "equipment_wedges"],
                  ["felling_lever_available", "Felling lever available", "equipment_felling_lever"],
                  ["escape_route_cleared", "Escape route cleared", "equipment_escape_route"],
                  ["ppe_verified_all_crew", "PPE verified for all crew", "equipment_ppe"],
                ] as const
              ).map(([key, label, errKey]) => (
                <div key={key}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line-light p-3 hover:border-ink-2">
                    <input
                      type="checkbox"
                      checked={treeData.equipment_checklist[key]}
                      onChange={(e) => {
                        setEquipmentChecklist(key, e.target.checked);
                        handleFieldBlur(errKey);
                      }}
                      className={checkClass}
                      aria-label={label}
                    />
                    <span className="text-sm text-ink">{label}</span>
                  </label>
                  {fieldError(errKey)}
                </div>
              ))}
            </div>
          </section>

          {/* Overhead hazards */}
          <section id="tree-felling-hazards" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">07 /</span>Overhead hazards</h3>
            <div>
              <label className={labelClass}>Distance from lines</label>
              <input
                type="text"
                value={treeData.distance_from_lines}
                onChange={(e) => updateTree("distance_from_lines", e.target.value)}
                placeholder="e.g. 10 ft from primary"
                className={inputClass}
                aria-label="Distance from lines"
              />
            </div>
            <div>
              <label className={labelClass}>Hazards present</label>
              <textarea
                value={treeData.hazards_present}
                onChange={(e) => updateTree("hazards_present", e.target.value)}
                rows={2}
                className={inputClass + " min-h-[44px]"}
                aria-label="Hazards present"
              />
            </div>
          </section>

          {/* Review / Signature */}
          <section id="tree-felling-review" className={sectionClass}>
            <h3 className={sectionHeadingClass}><span aria-hidden="true" className="type-instrument text-ink-2">08 /</span>Review & signature</h3>
            <SignaturePad
              value={employeeSignaturePath}
              onChange={setEmployeeSignaturePath}
              formType="jsa"
              required={false}
              error={shouldShowError("employeeSignaturePath") ? getFieldError("employeeSignaturePath") : undefined}
              className="max-w-full border border-line-dark bg-surface-1 p-3 text-bone sm:max-w-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-4">
              <h4 className="text-sm font-medium text-ink">Observer signatures (up to 6)</h4>
              {observerSignatures.length < 6 && (
                <button
                  type="button"
                  onClick={addObserverSignature}
                  className={secondaryActionClass}
                  aria-label="Add observer signature"
                >
                  + Add
                </button>
              )}
            </div>
            {observerSignatures.map((sig, i) => (
              <div key={i} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,6rem)] gap-3">
                <input
                  type="text"
                  value={sig.name}
                  onChange={(e) =>
                    setObserverSignatures((p) =>
                      p.map((s, j) => (j === i ? { ...s, name: e.target.value } : s))
                    )
                  }
                  placeholder="Name"
                  className={inputClass}
                  aria-label={`Observer ${i + 1} name`}
                />
                <input
                  type="text"
                  value={sig.signature_data}
                  onChange={(e) =>
                    setObserverSignatures((p) =>
                      p.map((s, j) => (j === i ? { ...s, signature_data: e.target.value } : s))
                    )
                  }
                  placeholder="Initials"
                  className={inputClass}
                  aria-label={`Observer ${i + 1} initials`}
                />
              </div>
            ))}
          </section>
        </fieldset>

        <div className="sticky bottom-[var(--canopy-dock-height)] z-20 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 border border-line-dark bg-surface-1 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:flex sm:flex-wrap sm:justify-end sm:p-4">
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            disabled={submitting || isLoading}
            className="cta-shape-tab order-2 inline-flex min-h-11 items-center justify-center border border-line-dark bg-transparent px-2 py-2 text-sm font-medium text-bone transition-colors hover:border-bone-2 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent sm:px-4"
            aria-label="Save draft"
          >
            Save draft
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={submitting || isLoading}
            className="cta-ember cta-shape-leaf order-3 inline-flex min-h-11 items-center justify-center border border-ember px-3 py-2 text-sm font-semibold text-void focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent sm:px-6"
            aria-label={isEditMode ? "Update Tree Felling JSA" : "Submit Tree Felling JSA"}
          >
            {isEditMode ? "Update" : "Submit"}
          </button>
          <Link
            to="/forms"
            className="cta-shape-tab order-1 inline-flex min-h-11 items-center justify-center border border-line-dark bg-transparent px-2 py-2 text-center text-sm text-bone-2 transition-colors hover:border-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none sm:mr-auto sm:px-4"
            aria-label="Back to Forms"
          >
            Back to Forms
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
