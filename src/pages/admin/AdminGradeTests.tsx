import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle, XCircle, Clock, User, FileText, ChevronDown, ChevronUp } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import {
  usePendingCertificationReviews,
  useAdminGradeShortAnswers,
  type PendingReview,
} from "../../hooks/useCertifications";
import { createNotificationSilent } from "../../lib/pushNotifications";

interface GradeState {
  [questionId: string]: {
    is_correct: boolean | null;
    admin_notes: string;
  };
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function ReviewCard({ review }: { review: PendingReview }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [grades, setGrades] = useState<GradeState>(() => {
    const initial: GradeState = {};
    for (const answer of review.answers) {
      if (answer.pending_review) {
        initial[answer.question_id] = { is_correct: null, admin_notes: "" };
      }
    }
    return initial;
  });

  const gradeShortAnswers = useAdminGradeShortAnswers();

  const pendingAnswers = review.answers.filter((a) => a.pending_review);
  const autoGradedCorrect = review.answers.filter(
    (a) => !a.pending_review && a.is_correct === true
  ).length;
  const autoGradedTotal = review.answers.filter((a) => !a.pending_review).length;

  const allGraded = pendingAnswers.every(
    (a) => grades[a.question_id]?.is_correct !== null
  );

  const handleGrade = (questionId: string, isCorrect: boolean) => {
    setGrades((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], is_correct: isCorrect },
    }));
  };

  const handleNotes = (questionId: string, notes: string) => {
    setGrades((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], admin_notes: notes },
    }));
  };

  const handleSubmit = async () => {
    const gradePayload = Object.entries(grades).map(([question_id, grade]) => ({
      question_id,
      is_correct: grade.is_correct!,
      admin_notes: grade.admin_notes,
    }));

    try {
      const result = await gradeShortAnswers.mutateAsync({
        attemptId: review.attempt_id,
        grades: gradePayload,
        userId: review.user_id,
        certificationName: review.certification_name,
      });

      // Send push notification to the user
      const notificationResult = await createNotificationSilent({
        category: 'admin_notice',
        severity: result.passed ? 'medium' : 'high',
        target_type: 'user',
        target_ref: review.user_id,
        title: result.passed 
          ? `✅ Certification Passed: ${review.certification_name}`
          : `❌ Certification Not Passed: ${review.certification_name}`,
        body: result.passed
          ? `Congratulations! You passed with ${result.score_percentage.toFixed(1)}%. Your certification is now active.`
          : `Your score was ${result.score_percentage.toFixed(1)}%. You can retake the test after 24 hours.`,
        url: '/resources',
        entity_type: 'certification',
        entity_id: review.attempt_id,
      });

      if (notificationResult) {
        toast.success(
          result.passed
            ? `Test graded - Employee passed with ${result.score_percentage.toFixed(1)}% (notification sent)`
            : `Test graded - Employee did not pass (${result.score_percentage.toFixed(1)}%) (notification sent)`
        );
      } else {
        toast.success(
          result.passed
            ? `Test graded - Employee passed with ${result.score_percentage.toFixed(1)}%`
            : `Test graded - Employee did not pass (${result.score_percentage.toFixed(1)}%)`
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to submit grades");
    }
  };

  const cardBase =
    "relative min-w-0 rounded-none border border-line-dark bg-surface-1";

  return (
    <div className={cardBase}>
      <FrameTicks />
      {/* Header - always visible */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="flex min-h-11 w-full min-w-0 flex-col items-stretch justify-between gap-4 px-5 py-5 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none lg:flex-row lg:items-center"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-bone-2" aria-hidden />
            <span className="break-words font-medium text-bone [overflow-wrap:anywhere]">
              {review.user_name ?? "Unknown User"}
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-2 text-sm text-bone-2">
            <FileText className="h-4 w-4 shrink-0" aria-hidden />
            <span className="break-words [overflow-wrap:anywhere]">{review.certification_name}</span>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <div className="flex min-h-8 items-center gap-2 border border-line-dark px-2 font-mono text-[11px] tabular-nums">
            <Clock className="h-4 w-4 text-blueprint" aria-hidden />
            <span className="text-bone">
              {review.pending_count} pending
            </span>
          </div>
          <div className="font-mono text-[11px] tabular-nums text-bone-2">
            Auto: {autoGradedCorrect}/{autoGradedTotal}
          </div>
          {isExpanded ? (
            <ChevronUp className="ml-auto h-5 w-5 text-bone-2" aria-hidden />
          ) : (
            <ChevronDown className="ml-auto h-5 w-5 text-bone-2" aria-hidden />
          )}
        </div>
      </button>

      {/* Expanded content */}
      {isExpanded && (
        <div className="space-y-5 border-t border-line-dark bg-paper p-4 text-ink sm:p-6">
          <p className="font-mono text-[11px] leading-relaxed text-ink-2">
            Submitted: {new Date(review.submitted_at).toLocaleString()}
          </p>

          {/* Short answer questions to grade */}
          <div className="space-y-4">
            {pendingAnswers.map((answer, idx) => (
              <div
                key={answer.question_id}
                className="min-w-0 rounded-none border border-line-light bg-paper p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                      Written Response #{idx + 1}
                    </p>
                    <p className="mb-2 text-sm font-medium text-ink">
                      Expected answer reference:
                    </p>
                    <p className="mb-4 whitespace-pre-wrap break-words border-l border-ink/40 bg-ink/5 px-3 py-3 text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
                      {answer.correct_answer}
                    </p>
                    <p className="mb-2 text-sm font-medium text-ink">
                      Employee's answer:
                    </p>
                    <p className="whitespace-pre-wrap break-words border border-line-light px-3 py-3 text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
                      {answer.user_answer || <em className="text-ink-2">No answer provided</em>}
                    </p>
                  </div>
                </div>

                {/* Grading buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border border-line-dark bg-surface-1 p-3">
                  <span className="mr-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Grade:</span>
                  <button
                    type="button"
                    onClick={() => handleGrade(answer.question_id, true)}
                    aria-pressed={grades[answer.question_id]?.is_correct === true}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none ${
                      grades[answer.question_id]?.is_correct === true
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-line-dark bg-surface-1 text-bone-2 hover:border-bone/40 hover:bg-surface-2 hover:text-bone"
                    }`}
                  >
                    <CheckCircle className="h-4 w-4" aria-hidden />
                    Correct
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(answer.question_id, false)}
                    aria-pressed={grades[answer.question_id]?.is_correct === false}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none ${
                      grades[answer.question_id]?.is_correct === false
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-line-dark bg-surface-1 text-bone-2 hover:border-bone/40 hover:bg-surface-2 hover:text-bone"
                    }`}
                  >
                    <XCircle className="h-4 w-4" aria-hidden />
                    Incorrect
                  </button>
                </div>

                {/* Optional notes */}
                <div className="mt-3">
                  <input
                    type="text"
                    placeholder="Optional notes..."
                    aria-label={`Optional notes for written response ${idx + 1}`}
                    value={grades[answer.question_id]?.admin_notes ?? ""}
                    onChange={(e) => handleNotes(answer.question_id, e.target.value)}
                    className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Submit button */}
          <div className="flex justify-end border-t border-line-light pt-5">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!allGraded || gradeShortAnswers.isPending}
              className="cta-ember cta-shape-leaf min-h-11 w-full border px-5 py-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:[--line-dark:var(--line-light)] disabled:[--canopy-disabled-text:var(--ink-2)] motion-reduce:transition-none sm:w-auto"
            >
              {gradeShortAnswers.isPending ? "Submitting..." : "Submit Grades"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminGradeTests() {
  const { data: pendingReviews, isLoading, isError } = usePendingCertificationReviews();

  return (
    <DashboardLayout title="Grade Certification Tests" pageHeading>
      <div className="min-h-screen min-w-0 bg-void text-bone">
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 py-6 pb-24 sm:px-8 sm:py-8 sm:pb-24">
        <header className="relative border border-line-dark bg-surface-1 p-5 sm:p-8">
          <FrameTicks />
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">01 / Pending Reviews</p>
          <h1 className="type-novel break-words text-[clamp(2rem,5vw,4rem)] text-bone">
            Grade Certification <span className="type-editorial italic">Tests</span>
          </h1>
          <p className="mt-4 max-w-[68ch] text-sm text-bone-2">
            Review and grade written response questions from certification tests.
          </p>
        </header>

        {isLoading && (
          <div role="status" className="relative space-y-5 border border-line-dark bg-surface-1 p-5 sm:p-6">
            <FrameTicks />
            <p className="text-sm text-bone-2">Loading pending reviews...</p>
            <div aria-hidden="true" className="space-y-3">
              <div className="h-14 bg-bone/15" />
              <div className="h-14 bg-bone/10" />
              <div className="h-14 bg-bone/10" />
            </div>
          </div>
        )}

        {isError && (
          <div role="alert" className="relative border border-danger/50 bg-surface-1 p-6">
            <FrameTicks />
            <p className="text-sm text-danger">Failed to load pending reviews.</p>
          </div>
        )}

        {!isLoading && !isError && pendingReviews?.length === 0 && (
          <div className="relative border border-line-dark bg-surface-1 p-6 sm:p-8">
            <FrameTicks />
            <CheckCircle className="mb-4 h-8 w-8 text-bone-2" aria-hidden />
            <p className="type-novel text-2xl text-bone">All caught up!</p>
            <p className="mt-2 text-sm text-bone-2">
              No certification tests pending review.
            </p>
          </div>
        )}

        {pendingReviews && pendingReviews.length > 0 && (
          <div className="space-y-3">
            {pendingReviews.map((review) => (
              <ReviewCard key={review.attempt_id} review={review} />
            ))}
          </div>
        )}
      </div>
      </div>
    </DashboardLayout>
  );
}
