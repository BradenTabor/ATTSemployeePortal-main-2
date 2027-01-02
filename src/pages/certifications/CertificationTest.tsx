import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { toast } from "sonner";
import { motion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import { ChevronLeft, AlertCircle } from "lucide-react";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import {
  useCertificationTypes,
  useInProgressAttempt,
  useCanStartAttempt,
  useCreateAttempt,
  useGetTestQuestions,
  useSubmitTest,
  useSaveAttemptAnswers,
  useAbandonAttempt,
} from "../../hooks/useCertifications";
import { TestQuestion, TestProgress, TestResults } from "../../components/certifications";
import type { CertificationQuestion, SubmitTestResult } from "../../types/certifications";

function TitleAccent({ text }: { text: string }) {
  const boundary = text.lastIndexOf(" ");
  return <>{text.slice(0, boundary + 1)}<span className="type-editorial-alt">{text.slice(boundary + 1)}</span></>;
}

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

const ASSESSMENT_PAPER = "relative min-w-0 border border-line-light bg-paper p-5 text-ink sm:p-8 [&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!bg-none [&_[class*='bg-']]:!bg-transparent [&_[class*='text-']]:!text-ink [&_[class*='border-']]:!border-line-light [&_button]:min-h-11 [&_label]:min-h-11 [&_button]:focus-visible:!outline-ember [&_input]:accent-ember [&_button[aria-checked=true]]:!border-ember [&_button[aria-checked=true]]:!bg-ember/10 [&_button[aria-checked=true]]:!text-ember [&_label:has(input:checked)]:!border-ember [&_label:has(input:checked)]:!bg-ember/10 [&_[class*='border-emerald']]:!border-ember [&_[class*='border-emerald']]:!bg-ember/10 [&_[class*='border-emerald']]:!text-ember [&_[class*='border-green']]:!border-ember [&_[class*='border-green']]:!bg-ember/10 [&_[class*='border-green']]:!text-ember [&_[class*='border-ember']]:!border-ember [&_*]:motion-reduce:!transform-none";

const AUTO_SAVE_INTERVAL_MS = 30_000;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

export default function CertificationTest() {
  const { certSlug, attemptId } = useParams<{ certSlug: string; attemptId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id;

  const { data: types } = useCertificationTypes();
  const cert = useMemo(
    () => types?.find((t) => t.slug === certSlug),
    [types, certSlug]
  );
  const certTypeId = cert?.id;

  const { data: inProgress } = useInProgressAttempt(userId, certTypeId);
  const { data: canStart, refetch: refetchCanStart } = useCanStartAttempt(certTypeId);
  const createAttempt = useCreateAttempt();
  const { data: questions, isLoading: questionsLoading } = useGetTestQuestions(
    certSlug ?? "",
    attemptId
  );
  const submitTest = useSubmitTest();
  const saveAnswers = useSaveAttemptAnswers();
  const abandonAttempt = useAbandonAttempt();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [result, setResult] = useState<SubmitTestResult | null>(null);
  const [confirmFresh, setConfirmFresh] = useState(false);
  const [lastSaveStatus, setLastSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const restoredAnswersRef = useRef<string | null>(null);
  const saveStatusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useMemo(() => getDeviceCapabilities().prefersReducedMotion, []);

  const sortedQuestions = useMemo(() => {
    if (!questions?.length) return [];
    return [...questions].sort(
      (a, b) => a.question_number - b.question_number
    ) as CertificationQuestion[];
  }, [questions]);

  const answeredCount = useMemo(
    () => Object.values(answers).filter(Boolean).length,
    [answers]
  );

  const persistAnswers = useCallback(async () => {
    if (!attemptId || sortedQuestions.length === 0) return;
    const payload = sortedQuestions
      .filter((q) => answers[q.question_id])
      .map((q) => ({ question_id: q.question_id, answer: answers[q.question_id]! }));
    if (payload.length === 0) return;
    setLastSaveStatus('saving');
    try {
      await saveAnswers.mutateAsync({ attemptId, answers: payload });
      setLastSaveStatus('saved');
      if (saveStatusTimeoutRef.current) clearTimeout(saveStatusTimeoutRef.current);
      saveStatusTimeoutRef.current = setTimeout(() => setLastSaveStatus('idle'), 2500);
    } catch {
      setLastSaveStatus('error');
      toast.error("Couldn't save answers. Check your connection. Your answers are kept locally.");
    }
  }, [attemptId, sortedQuestions, answers, saveAnswers]);

  useEffect(() => {
    if (!attemptId || sortedQuestions.length === 0) return;
    const t = setInterval(persistAnswers, AUTO_SAVE_INTERVAL_MS);
    return () => {
      clearInterval(t);
      if (saveStatusTimeoutRef.current) clearTimeout(saveStatusTimeoutRef.current);
    };
  }, [attemptId, sortedQuestions.length, persistAnswers]);

  useEffect(() => {
    if (!attemptId || inProgress?.id !== attemptId) return;
    if (!inProgress?.answers || !Array.isArray(inProgress.answers)) return;
    if (restoredAnswersRef.current === inProgress.id) return;

    const restored: Record<string, string> = {};
    for (const a of inProgress.answers as { question_id?: string; answer?: string }[]) {
      if (a?.question_id && a?.answer) restored[a.question_id] = a.answer;
    }
    restoredAnswersRef.current = inProgress.id;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAnswers(restored);
  }, [attemptId, inProgress?.id, inProgress?.answers]);

  const handleStart = async () => {
    if (!certSlug) return;
    try {
      const id = await createAttempt.mutateAsync(certSlug);
      navigate(`/resources/certification/${certSlug}/test/${id}`, { replace: true });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not start test";
      toast.error(msg);
    }
  };

  const handleResume = () => {
    if (inProgress?.id && certSlug) {
      navigate(`/resources/certification/${certSlug}/test/${inProgress.id}`, {
        replace: true,
      });
    }
  };

  const handleStartFresh = async () => {
    if (!inProgress?.id || !certSlug) return;
    try {
      await abandonAttempt.mutateAsync(inProgress.id);
      setConfirmFresh(false);
      refetchCanStart();
      const id = await createAttempt.mutateAsync(certSlug);
      navigate(`/resources/certification/${certSlug}/test/${id}`, { replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not start new attempt");
    }
  };

  const handleSubmit = async () => {
    if (!attemptId || sortedQuestions.length === 0) return;
    const payload = sortedQuestions.map((q) => ({
      question_id: q.question_id,
      answer: answers[q.question_id] ?? "",
    }));
    const missing = payload.filter((p) => !p.answer);
    if (missing.length > 0) {
      toast.error(`Answer all questions before submitting (${missing.length} left).`);
      return;
    }
    try {
      const res = await submitTest.mutateAsync({ attemptId, userAnswers: payload });
      setResult(res);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Submission failed");
    }
  };

  const motionProps = prefersReducedMotion
    ? {}
    : { initial: { opacity: 0 } as const, animate: { opacity: 1 } as const, transition: { duration: 0.15, ease: "easeOut" as const } };

  // ─── Cert not found / loading ─────────────────────────────────────
  if (!cert) {
    return (
      <DashboardLayout title="Certification Test" pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-6 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone">Certification <span className="type-editorial-alt">Test</span></h1>
          </header>
          {types === undefined ? (
            <div className="space-y-4">
              <div className="h-5 w-32 rounded-none bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="rounded-none min-h-[120px] bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
            </div>
          ) : (
            <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
                <p className="text-sm text-bone-2">Certification not found.</p>
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  // ─── Test results ─────────────────────────────────────────────────
  if (result) {
    return (
      <DashboardLayout title="Test Results" pageHeading>
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8"><div className={ASSESSMENT_PAPER}><FrameTicks /><TestResults result={result} certName={cert.name} /></div></div>
      </DashboardLayout>
    );
  }

  // ─── Start page (no attemptId) ────────────────────────────────────
  if (!attemptId) {
    const showStartBlock = !inProgress && !!canStart;

    return (
      <DashboardLayout title={`${cert.name} — Start Test`} pageHeading>
        <motion.div className="mx-auto max-w-[1320px] space-y-6 sm:space-y-8 px-5 sm:px-8" {...motionProps}>
          {/* Back nav */}
          <Link
            to="/resources"
            className={`inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 transition-colors hover:text-bone ${FOCUS_RING}`}
          >
            <ChevronLeft className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
            Resources
          </Link>

          {/* Page header */}
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8"><FrameTicks />
            <p className="type-instrument mb-3 text-bone-2">
              Certification Test
            </p>
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone"><TitleAccent text={cert.name} /></h1>
            <p className="text-sm text-bone-2 mt-1">
              {cert.question_count ?? "—"} questions · {cert.passing_score}% to pass
            </p>
          </header>

          {/* In-progress attempt warning */}
          {inProgress && !confirmFresh && (
            <div className="relative border border-line-light bg-paper px-5 py-5 text-ink sm:px-6 [&_p]:text-ink-2">
              <FrameTicks />
              <p className="text-sm font-medium text-ink mb-4">
                You have an in-progress attempt.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleResume}
                  className={`min-h-[44px] cta-ember cta-shape-leaf border px-5 py-2.5 text-sm font-semibold   transition-all duration-150 ${FOCUS_RING}`}
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmFresh(true)}
                  className={`min-h-[44px] rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone-2   transition-all duration-150 ${FOCUS_RING}`}
                >
                  Start fresh
                </button>
              </div>
            </div>
          )}

          {/* Confirm abandon dialog */}
          {inProgress && confirmFresh && (
            <div
              className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3 sm:px-6 sm:py-4"
              role="alertdialog"
              aria-labelledby="confirm-fresh-title"
            >
              <p id="confirm-fresh-title" className="text-sm font-medium text-bone mb-3">
                Abandon current attempt and start a new one? This cannot be undone.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleStartFresh}
                  disabled={abandonAttempt.isPending || createAttempt.isPending}
                  className={`min-h-[44px] rounded-none border border-danger/40 bg-danger/10 hover:border-danger px-5 py-2.5 text-sm font-medium text-bone   transition-all duration-150 disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:cursor-not-allowed ${FOCUS_RING}`}
                >
                  Start fresh
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmFresh(false)}
                  className={`min-h-[44px] rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone-2   transition-all duration-150 ${FOCUS_RING}`}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Start test block */}
          {showStartBlock && (
            <div className="relative border border-line-light bg-paper px-5 py-5 text-ink sm:px-6 [&_p]:text-ink-2">
              <FrameTicks />
              {!canStart.can_start && (
                <p className="mb-3 text-sm font-medium text-bone-2">{canStart.reason}</p>
              )}
              <button
                type="button"
                onClick={handleStart}
                disabled={!canStart.can_start || createAttempt.isPending}
                className={`min-h-[44px] w-full cta-ember cta-shape-leaf border px-5 py-2.5 text-sm font-semibold   transition-all duration-150 disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:cursor-not-allowed ${FOCUS_RING}`}
              >
                {createAttempt.isPending ? "Starting…" : "Start test"}
              </button>
            </div>
          )}
        </motion.div>
      </DashboardLayout>
    );
  }

  // ─── Questions loading / empty ────────────────────────────────────
  if (questionsLoading || !questions?.length) {
    return (
      <DashboardLayout title={cert.name} pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-4 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone"><TitleAccent text={cert.name} /></h1>
          </header>
          {questionsLoading ? (
            <>
              <div className="h-1.5 rounded-none bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="rounded-none min-h-[200px] bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
              <div className="flex justify-between gap-2">
                <div className="rounded-none w-24 h-11 bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
                <div className="rounded-none w-24 h-11 bg-bone/15 motion-safe:animate-pulse motion-reduce:animate-none" />
              </div>
            </>
          ) : (
            <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
                <p className="text-sm text-bone-2">No questions available for this test.</p>
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  // ─── Active test ──────────────────────────────────────────────────
  const q = sortedQuestions[currentIndex];
  if (!q) {
    return (
      <DashboardLayout title={cert.name} pageHeading>
        <div className="mx-auto max-w-[1320px] space-y-6 px-5 sm:px-8">
          <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
            <FrameTicks />
            <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone"><TitleAccent text={cert.name} /></h1>
          </header>
          <div className="rounded-none border border-danger/40 bg-surface-1 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.5} aria-hidden />
              <p className="text-sm text-bone-2">No question at this step.</p>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={cert.name} pageHeading>
      <motion.div className="mx-auto max-w-[1320px] space-y-4 px-5 sm:px-8" {...motionProps}>
        <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
          <FrameTicks />
          <p className="type-instrument mb-3 text-bone-2">Certification Test</p>
          <h1 className="type-novel text-[clamp(2rem,5vw,4rem)] text-bone"><TitleAccent text={cert.name} /></h1>
        </header>
        {/* Cert name + progress */}
        <div className="space-y-3 border-b border-line-dark pb-5 [&_[class*=bg-emerald]]:!bg-bone [&_[class*=text-emerald]]:!text-bone-2">
          <p className="type-instrument text-bone-2">
            {cert.name}
          </p>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <TestProgress
              current={currentIndex + 1}
              total={sortedQuestions.length}
              answeredCount={answeredCount}
            />
            {lastSaveStatus === 'saving' && (
              <span className="text-xs font-medium text-bone-2 whitespace-nowrap">Saving…</span>
            )}
            {lastSaveStatus === 'saved' && (
              <span className="text-xs font-medium text-bone-2 whitespace-nowrap"><span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-verdant-500" />Saved</span>
            )}
          </div>
        </div>

        {/* Question card */}
        <div className={ASSESSMENT_PAPER}><FrameTicks />
        <TestQuestion
          question={q}
          questionIndex={currentIndex}
          totalQuestions={sortedQuestions.length}
          value={answers[q.question_id] ?? ""}
          onChange={(v) =>
            setAnswers((prev) => ({ ...prev, [q.question_id]: v }))
          }
        />

        </div>

        {/* Navigation buttons */}
        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0}
            className={`min-h-[44px] rounded-none border border-line-dark bg-surface-2 hover:border-ember px-5 py-2.5 text-sm font-medium text-bone-2   transition-all duration-150 disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:cursor-not-allowed ${FOCUS_RING}`}
          >
            Previous
          </button>
          {currentIndex < sortedQuestions.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((i) => Math.min(sortedQuestions.length - 1, i + 1))
              }
              className={`min-h-[44px] cta-ember cta-shape-leaf border px-5 py-2.5 text-sm font-semibold   transition-all duration-150 ${FOCUS_RING}`}
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitTest.isPending}
              className={`min-h-[44px] cta-ember cta-shape-leaf border px-5 py-2.5 text-sm font-semibold   transition-all duration-150 disabled:border-dashed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 disabled:cursor-not-allowed ${FOCUS_RING}`}
            >
              {submitTest.isPending ? "Submitting…" : "Submit"}
            </button>
          )}
        </div>
      </motion.div>
    </DashboardLayout>
  );
}
