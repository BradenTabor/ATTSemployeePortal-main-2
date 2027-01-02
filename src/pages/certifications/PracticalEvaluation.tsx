import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import {
  useCertificationTypes,
  usePracticalTemplates,
  useCanEvaluateUser,
  useSubmitPracticalEvaluation,
} from "../../hooks/useCertifications";
import { useUserQuery } from "../../hooks/queries/useUsersQuery";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

type ChecklistState = Record<
  string,
  { item_id: string; item_name: string; passed: boolean; notes: string }[]
>;

export default function PracticalEvaluation() {
  const { certSlug, userId } = useParams<{ certSlug: string; userId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: types } = useCertificationTypes();
  const cert = useMemo(() => types?.find((t) => t.slug === certSlug), [types, certSlug]);
  const certTypeId = cert?.id;

  const { data: templates, isLoading: templatesLoading } = usePracticalTemplates(certTypeId);
  const { data: canEval, isLoading: canEvalLoading } = useCanEvaluateUser(userId, certTypeId, user?.id);
  const { data: evaluatee } = useUserQuery(userId ?? "");
  const submitEval = useSubmitPracticalEvaluation();

  const [checklist, setChecklist] = useState<ChecklistState>({});
  const [notes, setNotes] = useState("");

  const initialChecklist = useMemo<ChecklistState>(() => {
    const out: ChecklistState = {};
    for (const t of templates ?? []) {
      const items = (t.items as { item_id: string; item_name: string }[]) ?? [];
      out[t.category_name] = items.map((it) => ({
        item_id: it.item_id,
        item_name: it.item_name,
        passed: false,
        notes: "",
      }));
    }
    return out;
  }, [templates]);

  useEffect(() => {
    if (!Object.keys(initialChecklist).length) return;
    queueMicrotask(() =>
      setChecklist((prev) => (Object.keys(prev).length ? prev : initialChecklist))
    );
  }, [initialChecklist]);

  const handleToggle = (cat: string, idx: number, value: boolean) => {
    setChecklist((p) => ({
      ...p,
      [cat]: (p[cat] ?? []).map((it, i) =>
        i === idx ? { ...it, passed: value } : it
      ),
    }));
  };

  const handleSubmit = async () => {
    if (!userId || !certTypeId) return;
    const items = Object.keys(checklist).length ? checklist : initialChecklist;
    if (!Object.keys(items).length) {
      toast.error("No checklist loaded.");
      return;
    }
    try {
      await submitEval.mutateAsync({
        userId,
        certificationTypeId: certTypeId,
        checklistItems: items,
        evaluatorNotes: notes || undefined,
      });
      toast.success("Evaluation submitted.");
      navigate("/admin/certifications?tab=pending");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Submission failed.");
    }
  };

  if (!cert) {
    return (
      <DashboardLayout title="Practical Evaluation" pageHeading>
        <div className="mx-auto max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-6 text-bone-2 sm:px-8">
          <header className="relative border-b border-line-dark pb-5">
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Practical <span className="type-editorial-alt">evaluation</span></h1>
          </header>
          {types === undefined ? "Loading…" : "Certification not found."}
        </div>
      </DashboardLayout>
    );
  }

  if (canEvalLoading || templatesLoading) {
    return (
      <DashboardLayout pageHeading title={`${cert.name} — Practical`}>
        <div className="mx-auto max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-6 text-bone-2 sm:px-8">
          <header className="relative border-b border-line-dark pb-5">
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Practical <span className="type-editorial-alt">evaluation</span></h1>
          </header>
          <p className="pt-4">Loading…</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!canEval) {
    return (
      <DashboardLayout pageHeading title={`${cert.name} — Practical`}>
        <div className="mx-auto max-w-[1320px] space-y-4 border border-line-dark bg-surface-1 px-5 py-6 text-bone sm:px-8">
          <header className="relative border-b border-line-dark pb-5">
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Practical <span className="type-editorial-alt">evaluation</span></h1>
          </header>
          <p className="text-bone-2">You are not authorized to perform this evaluation.</p>
          <Link
            to="/admin/certifications"
            className="inline-flex min-h-11 items-center rounded-none border border-line-dark bg-surface-2 px-4 py-2 text-sm font-medium text-bone-2 hover:bg-surface-2"
          >
            Back to Certifications
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const cats = (templates ?? []).sort((a, b) => a.category_order - b.category_order);

  return (
    <DashboardLayout pageHeading title={`${cert.name} — Practical`}>
      <div className="mx-auto w-full max-w-[1320px] space-y-6 px-5 pb-8 sm:px-8">
        <header className="relative border border-line-dark bg-surface-1 p-5 text-bone sm:p-8">
          <FrameTicks />
          <p className="type-instrument mb-3 text-bone-2">Certification / {cert.name}</p>
          <h1 className="type-novel text-[clamp(2rem,5vw,4rem)]">Practical <span className="type-editorial-alt">evaluation</span></h1>
        </header>
        <p className="text-sm text-bone-2">
          Evaluating {evaluatee?.full_name ?? "Unknown"} for {cert.name}.
        </p>

        {cats.map((t) => (
          <section key={t.id} className="relative border border-line-light bg-paper p-5 text-ink sm:p-6">
            <FrameTicks />
            <h3 className="type-instrument mb-4 text-ink">{t.category_name.replace(/_/g, " ")}</h3>
            <div className="space-y-2 sm:space-y-2">
              {(checklist[t.category_name] ?? initialChecklist[t.category_name] ?? []).map((it, idx) => (
                <div
                  key={it.item_id}
                  className="flex flex-col gap-2 rounded-none border border-line-light bg-paper px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-2"
                >
                  <span className="min-w-0 text-base text-ink sm:flex-1" id={`label-${t.category_name}-${it.item_id}`}>
                    {it.item_name}
                  </span>
                  <fieldset
                    className="flex shrink-0 items-center gap-4 border-0 p-0 sm:gap-2"
                    aria-labelledby={`label-${t.category_name}-${it.item_id}`}
                  >
                    <legend className="sr-only">
                      {it.item_name}: Pass or Fail
                    </legend>
                    <label className="flex min-h-[44px] min-w-[72px] cursor-pointer items-center justify-center gap-1.5 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink transition-colors hover:border-ember has-[:checked]:border-ember has-[:checked]:bg-ember/10 has-[:checked]:text-ember has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ember">
                      <input
                        type="radio"
                        name={`${t.category_name}-${it.item_id}`}
                        checked={it.passed === true}
                        onChange={() => handleToggle(t.category_name, idx, true)}
                        className="sr-only"
                        aria-label={`${it.item_name}: Pass`}
                      />
                      Pass
                    </label>
                    <label className="flex min-h-[44px] min-w-[72px] cursor-pointer items-center justify-center gap-1.5 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink transition-colors hover:border-ember has-[:checked]:border-ember has-[:checked]:bg-ember/10 has-[:checked]:text-ember has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ember">
                      <input
                        type="radio"
                        name={`${t.category_name}-${it.item_id}`}
                        checked={it.passed === false}
                        onChange={() => handleToggle(t.category_name, idx, false)}
                        className="sr-only"
                        aria-label={`${it.item_name}: Fail`}
                      />
                      Fail
                    </label>
                  </fieldset>
                </div>
              ))}
            </div>
          </section>
        ))}

        <div>
          <label className="mb-1 block type-instrument text-bone-2">Evaluator notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            rows={3}
            placeholder="Optional"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitEval.isPending}
            className="cta-ember cta-shape-leaf min-h-[44px] border px-5 py-3 text-sm font-semibold disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            {submitEval.isPending ? "Submitting…" : "Submit evaluation"}
          </button>
          <Link
            to="/admin/certifications"
            className="flex min-h-[44px] items-center rounded-none border border-line-dark bg-surface-2 px-4 py-3 text-sm text-gray-300 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            Cancel
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
