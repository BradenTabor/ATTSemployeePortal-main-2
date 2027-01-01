import { useMemo, useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import {
  useCertificationTypes,
  useCertificationCompletionStats,
  useUserCertificationMatrix,
  useAllCertificationGrants,
  useGrantCertificationAccess,
  useRevokeCertificationAccess,
  useSetCertificationAllowAllUsers,
  usePendingCertificationReviews,
  useAdminGradeShortAnswers,
  type PendingReview,
} from "../../hooks/useCertifications";
import { useUsersQuery } from "../../hooks/queries/useUsersQuery";
import { Award, AlertTriangle, Lock, Unlock, UserPlus, X, CheckCircle, XCircle, Clock, User, ChevronDown, ChevronUp } from "lucide-react";
import type { CertificationType } from "../../types/certifications";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { toast } from "../../lib/toast";
import { createNotificationSilent } from "../../lib/pushNotifications";
import { Z } from "@/lib/zIndex";

const cardBase =
  "relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone";

const paperBase =
  "relative min-w-0 rounded-none border border-line-light bg-paper text-ink [color-scheme:light] [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";

const controlBase =
  "min-h-11 rounded-none border px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed motion-reduce:transition-none";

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

function LoadingPanel({ label }: { label: string }) {
  return (
    <div className={`${paperBase} space-y-5 p-5 sm:p-6`} role="status" aria-label={label}>
      <FrameTicks />
      <p className="type-instrument text-ink-2">{label}</p>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden="true" className="space-y-3 border-t border-line-light pt-4">
          <div className="h-4 w-2/3 bg-ink/20" />
          <div className="h-3 w-1/2 bg-ink/10" />
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Review Card Component for Grading
// ─────────────────────────────────────────────────────────────────────────────
interface GradeState {
  [questionId: string]: {
    is_correct: boolean | null;
    admin_notes: string;
  };
}

function ReviewCard({ review }: { review: PendingReview }) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Parse answers if it's a string (can happen with JSONB from database)
  const answers = useMemo(() => {
    if (!review.answers) return [];
    if (typeof review.answers === 'string') {
      try {
        return JSON.parse(review.answers);
      } catch {
        return [];
      }
    }
    if (Array.isArray(review.answers)) return review.answers;
    return [];
  }, [review.answers]);

  const [grades, setGrades] = useState<GradeState>(() => {
    const initial: GradeState = {};
    for (const answer of answers) {
      if (answer.pending_review) {
        initial[answer.question_id] = { is_correct: null, admin_notes: "" };
      }
    }
    return initial;
  });

  const gradeShortAnswers = useAdminGradeShortAnswers();

  const pendingAnswers = answers.filter((a: { pending_review: boolean }) => a.pending_review);
  const autoGradedCorrect = answers.filter(
    (a: { pending_review: boolean; is_correct: boolean | null }) => !a.pending_review && a.is_correct === true
  ).length;
  const autoGradedTotal = answers.filter((a: { pending_review: boolean }) => !a.pending_review).length;

  const allGraded = pendingAnswers.every(
    (a: { question_id: string }) => grades[a.question_id]?.is_correct !== null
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
      await createNotificationSilent({
        category: 'admin_notice',
        severity: result.passed ? 'medium' : 'high',
        target_type: 'user',
        target_ref: review.user_id,
        title: result.passed 
          ? `Certification Passed: ${review.certification_name}`
          : `Certification Not Passed: ${review.certification_name}`,
        body: result.passed
          ? `Congratulations! You passed with ${result.score_percentage.toFixed(1)}%. Your certification is now active.`
          : `Your score was ${result.score_percentage.toFixed(1)}%. You can retake the test after 24 hours.`,
        url: '/resources',
        entity_type: 'certification',
        entity_id: review.attempt_id,
      });

      toast.success(
        result.passed
          ? `Test graded - Employee passed with ${result.score_percentage.toFixed(1)}%`
          : `Test graded - Employee did not pass (${result.score_percentage.toFixed(1)}%)`
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to submit grades");
    }
  };

  return (
    <div className={`${paperBase} overflow-hidden [overflow-wrap:anywhere]`}>
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-ink/5 focus-visible:outline-ember motion-reduce:transition-none"
      >
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <User className="h-4 w-4 shrink-0 text-ink-2" aria-hidden />
            <span className="truncate text-sm font-semibold text-ink">
              {review.user_name ?? "Unknown"}
            </span>
          </div>
          <span className="text-xs text-ink-2">
            {review.certification_name}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="type-instrument flex items-center gap-1 border border-line-light px-2 py-1 text-ink">
            <Clock className="h-3 w-3" aria-hidden />
            {review.pending_count}
          </span>
          <span className="type-instrument text-ink-2">
            {autoGradedCorrect}/{autoGradedTotal}
          </span>
          {isExpanded ? (
            <ChevronUp className="h-4 w-4 text-ink-2" aria-hidden />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink-2" aria-hidden />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="space-y-4 border-t border-line-light p-4">
          <p className="text-xs text-ink-2">
            {review.certification_name} · Submitted {new Date(review.submitted_at).toLocaleDateString()}
          </p>

          <div className="space-y-3">
            {pendingAnswers.map((answer: PendingReview["answers"][number], idx: number) => (
              <div
                key={answer.question_id}
                className="rounded-none border border-line-light bg-paper p-4"
              >
                <p className="type-instrument mb-3 text-ink-2">Written Response #{idx + 1}</p>
                {/* Question text */}
                <div className="mb-3 rounded-none border border-line-light bg-ink/5 px-3 py-3 text-sm font-medium leading-relaxed text-ink">
                  <span className="type-instrument mb-2 block text-ink-2">Question</span>
                  {answer.question_text || <em className="text-ink-2">Question text not available</em>}
                </div>
                {/* User's answer */}
                <div className="mb-3 rounded-none border border-line-light bg-paper px-3 py-3 text-sm leading-relaxed text-ink">
                  <span className="type-instrument mb-2 block text-ink-2">Employee's Answer</span>
                  {answer.user_answer || <em className="text-ink-2">No answer provided</em>}
                </div>
                {/* Expected answer hint (for grading reference) */}
                {answer.correct_answer && answer.correct_answer !== 'MANUAL_GRADE' && (
                  <div className="mb-3 rounded-none border border-line-light bg-ink/5 px-3 py-3 text-sm text-ink-2">
                    <span className="font-medium">Reference answer:</span> {answer.correct_answer}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGrade(answer.question_id, true)}
                    className={`${controlBase} flex items-center gap-2 ${
                      grades[answer.question_id]?.is_correct === true
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-line-light bg-transparent text-ink-2 hover:border-ink/50 hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    <CheckCircle className="h-4 w-4" aria-hidden />
                    Correct
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGrade(answer.question_id, false)}
                    className={`${controlBase} flex items-center gap-2 ${
                      grades[answer.question_id]?.is_correct === false
                        ? "border-ember bg-ember/10 text-ember"
                        : "border-line-light bg-transparent text-ink-2 hover:border-ink/50 hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    <XCircle className="h-4 w-4" aria-hidden />
                    Incorrect
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Optional notes..."
                  value={grades[answer.question_id]?.admin_notes ?? ""}
                  onChange={(e) => handleNotes(answer.question_id, e.target.value)}
                  className="mt-3 min-h-11 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline-ember"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!allGraded || gradeShortAnswers.isPending}
              className={`${controlBase} w-full border-ember bg-ember px-4 font-semibold text-white hover:bg-[#E63700] sm:w-auto`}
            >
              {gradeShortAnswers.isPending ? "Submitting..." : "Submit Grades"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SectionHeader({
  title,
  prefersReducedMotion,
}: {
  title: string;
  prefersReducedMotion: boolean;
}) {
  return (
    <div className="mb-4 flex min-w-0 items-center gap-3">
      <motion.div
        className="h-2 w-2 shrink-0 border border-current text-bone-2"
        aria-hidden
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
      />
      <h2 className="type-instrument text-bone-2">
        {title}
      </h2>
      <span aria-hidden="true" className="h-px min-w-3 flex-1 bg-line-dark" />
    </div>
  );
}

function ManageAccessModal({
  cert,
  grantsForCert,
  allUsers,
  userSearch,
  onUserSearchChange,
  onGrant,
  onRevoke,
  onClose,
  grantPending,
  revokePending,
  allowAllUsers,
  onSetAllowAllUsers,
  setAllowAllPending,
}: {
  cert: CertificationType;
  grantsForCert: { user_id: string; granted_at: string }[];
  allUsers: { user_id: string; full_name: string | null; email: string }[];
  userSearch: string;
  onUserSearchChange: (v: string) => void;
  onGrant: (userId: string) => void;
  onRevoke: (userId: string) => void;
  onClose: () => void;
  grantPending: boolean;
  revokePending: boolean;
  allowAllUsers: boolean;
  onSetAllowAllUsers: (allow: boolean) => void;
  setAllowAllPending: boolean;
}) {
  const grantedIds = useMemo(() => new Set(grantsForCert.map((g) => g.user_id)), [grantsForCert]);
  const usersToShow = useMemo(() => {
    const search = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      const match = !search || (u.email?.toLowerCase().includes(search) || (u.full_name ?? "").toLowerCase().includes(search));
      return match && !grantedIds.has(u.user_id);
    });
  }, [allUsers, userSearch, grantedIds]);

  const handleRevoke = useCallback(
    (userId: string) => onRevoke(userId),
    [onRevoke]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onClose]);

  return (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-access-title"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className={`${cardBase} flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden [overflow-wrap:anywhere]`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <FrameTicks />
        <div className="flex items-start justify-between gap-3 border-b border-line-dark px-4 py-4 sm:px-6">
          <h3 id="manage-access-title" className="type-novel min-w-0 text-xl leading-tight text-bone">
            Manage access: {cert.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className={`${controlBase} min-w-11 shrink-0 border-line-dark p-3 text-bone-2 hover:bg-surface-3 hover:text-bone`}
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
          <p className="text-sm leading-relaxed text-bone-2">
            By default only admins have access. Grant access to all users, or add individual users below.
          </p>

          <div className="rounded-none border border-line-dark bg-surface-2 p-4">
            <h4 className="type-instrument mb-3 text-bone">Access for all users</h4>
            {allowAllUsers ? (
              <p className="mb-3 text-sm text-bone-2">All authenticated users can access this certification.</p>
            ) : (
              <p className="mb-3 text-sm text-bone-2">Only admins and individually granted users can access.</p>
            )}
            <button
              type="button"
              disabled={setAllowAllPending}
              onClick={() => onSetAllowAllUsers(!allowAllUsers)}
              className={`${controlBase} w-full border-line-dark bg-transparent py-3 text-bone hover:border-bone/40 hover:bg-surface-3`}
            >
              {allowAllUsers ? "Revoke access from all users (except admins)" : "Grant access to all users"}
            </button>
          </div>

          <div>
            <h4 className="type-instrument mb-3 text-bone">Individual grantees</h4>
            {grantsForCert.length === 0 ? (
              <p className="border border-dashed border-line-dark p-4 text-sm text-bone-2">No individual grants. Use &quot;Grant access to all users&quot; or add users below.</p>
            ) : (
              <ul className="space-y-2">
                {grantsForCert.map((g) => {
                  const user = allUsers.find((u) => u.user_id === g.user_id);
                  const name = user?.full_name ?? user?.email ?? g.user_id.slice(0, 8);
                  return (
                    <li
                      key={g.user_id}
                      className="flex min-h-11 flex-wrap items-center justify-between gap-3 rounded-none border border-line-dark bg-surface-2 px-3 py-3 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-bone">{name}</p>
                        {user?.email && (
                          <p className="text-xs text-bone-2">{user.email}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevoke(g.user_id)}
                        disabled={revokePending}
                        className={`${controlBase} shrink-0 border-line-dark text-bone-2 hover:border-bone/40 hover:bg-surface-3 hover:text-bone`}
                      >
                        Revoke
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <h4 className="type-instrument mb-3 text-bone">Grant access</h4>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => onUserSearchChange(e.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users to grant access"
              className="mb-3 min-h-11 w-full rounded-none border border-line-dark bg-void px-3 py-3 text-base text-bone placeholder:text-bone-3 focus:border-ember focus-visible:outline-ember [color-scheme:dark]"
            />
            <ul className="max-h-48 space-y-px overflow-y-auto rounded-none border border-line-dark bg-void p-2">
              {usersToShow.slice(0, 20).map((u) => (
                <li key={u.user_id}>
                  <button
                    type="button"
                    onClick={() => onGrant(u.user_id)}
                    disabled={grantPending}
                    className={`${controlBase} flex w-full items-center justify-between gap-3 border-transparent py-3 text-left text-bone hover:border-line-dark hover:bg-surface-3`}
                  >
                    <span className="truncate">
                      {u.full_name ?? u.email ?? u.user_id.slice(0, 8)}
                    </span>
                    <UserPlus className="h-4 w-4 shrink-0 text-bone-2" aria-hidden />
                  </button>
                </li>
              ))}
              {usersToShow.length === 0 && (
                <li className="px-3 py-3 text-sm text-bone-2">
                  {userSearch.trim() ? "No matching users" : "All users already granted or no users."}
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminCertifications() {
  const { data: types, isLoading: typesLoading, error: typesError } = useCertificationTypes();
  const { data: stats, isLoading: statsLoading, error: statsError } = useCertificationCompletionStats();
  const { data: expiring, isLoading: matrixLoading, error: matrixError } = useUserCertificationMatrix({
    compliance_status: "expiring_soon",
  });
  const { data: allGrants } = useAllCertificationGrants();
  const { data: allUsers } = useUsersQuery();
  const grantAccess = useGrantCertificationAccess();
  const revokeAccess = useRevokeCertificationAccess();
  const setAllowAllUsers = useSetCertificationAllowAllUsers();
  const { data: pendingReviews, isLoading: reviewsLoading, error: reviewsError } = usePendingCertificationReviews();

  const [manageCert, setManageCert] = useState<CertificationType | null>(null);
  const [userSearch, setUserSearch] = useState("");

  const prefersReducedMotion = useMemo(() => getDeviceCapabilities().prefersReducedMotion, []);

  const grantsByCert = useMemo(() => {
    const map = new Map<string, { user_id: string; granted_at: string }[]>();
    for (const g of allGrants ?? []) {
      const list = map.get(g.certification_type_id) ?? [];
      list.push({ user_id: g.user_id, granted_at: g.granted_at });
      map.set(g.certification_type_id, list);
    }
    return map;
  }, [allGrants]);

  const handleGrant = useCallback(
    (userId: string) => {
      if (!manageCert) return;
      grantAccess.mutate(
        { userId, certificationTypeId: manageCert.id },
        {
          onSuccess: () => toast.success("Access granted"),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to grant access"),
        }
      );
    },
    [manageCert, grantAccess]
  );

  const handleRevoke = useCallback(
    (userId: string) => {
      if (!manageCert) return;
      revokeAccess.mutate(
        { userId, certificationTypeId: manageCert.id },
        {
          onSuccess: () => toast.success("Access revoked"),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to revoke access"),
        }
      );
    },
    [manageCert, revokeAccess]
  );

  const handleSetAllowAllUsers = useCallback(
    (allow: boolean) => {
      if (!manageCert) return;
      setAllowAllUsers.mutate(
        { certificationTypeId: manageCert.id, allowAllUsers: allow },
        {
          onSuccess: () =>
            toast.success(allow ? "Access granted to all users" : "Access revoked from all users (except admins)"),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to update access"),
        }
      );
    },
    [manageCert, setAllowAllUsers]
  );

  const usersForModal = useMemo(
    () =>
      (allUsers ?? []).map((u) => ({
        user_id: u.user_id,
        full_name: u.full_name,
        email: u.email,
      })),
    [allUsers]
  );

  return (
    <DashboardLayout title="Certification Management" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-8 bg-void px-5 pb-8 text-bone [overflow-wrap:anywhere] sm:space-y-10 sm:px-8 lg:px-12">
        <header className="relative border-b border-line-dark py-6 sm:py-10">
          <div className="type-instrument mb-5 flex flex-wrap items-center justify-between gap-3 text-bone-2">
            <span>ATTS / Credential control</span>
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
              Training operations
            </span>
          </div>
          <div className="flex items-center justify-between gap-6">
            <div className="min-w-0 max-w-3xl">
              <h1 className="type-novel text-[clamp(2rem,5vw,4.5rem)] leading-[0.98] tracking-[-0.04em] text-bone">
                Certification <span className="font-editorial font-normal italic">Management</span>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-bone-2 sm:text-base">
                Track certifications, run practical evaluations, and manage who can access tests and study
                guides.
              </p>
            </div>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 180 160" fill="none" className="hidden h-40 w-44 shrink-0 text-blueprint lg:block">
              <path d="M8 20H172M8 140H172M20 8V152M160 8V152" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="2 5" />
              <path d="M46 24H116L140 48V132H46V24ZM116 24V48H140M62 48H100M62 62H124M62 76H112" stroke="currentColor" />
              <path d="M106 106L116 128L105 124L100 134L90 112M90 106L80 128L80 116L68 120L78 98" stroke="currentColor" />
              <circle cx="92" cy="99" r="18" stroke="currentColor" />
              <path d="M84 99L90 105L101 93M6 20H14M20 4V12M156 140H164M160 148V156" stroke="currentColor" />
            </svg>
          </div>
        </header>

        {(typesError || statsError || matrixError || reviewsError) && (
          <div role="alert" className="relative border border-danger/50 bg-surface-1 p-5 text-sm text-bone">
            <FrameTicks />
            <p className="type-instrument mb-2 flex items-center gap-2 text-danger">
              <AlertTriangle className="h-4 w-4" aria-hidden /> Data unavailable
            </p>
            Some certification information could not load. Check your connection and reload to try again.
          </div>
        )}

        {/* Pending Reviews Section */}
        {!reviewsLoading && (pendingReviews?.length ?? 0) > 0 && (
          <section className={`${cardBase} border-t-ember p-4 sm:p-6`}>
            <FrameTicks />
            <div className="mb-3 flex items-center gap-3">
              <Clock className="h-5 w-5 text-ember" aria-hidden />
              <h2 className="type-instrument text-bone">
                Pending Reviews ({pendingReviews?.length})
              </h2>
            </div>
            <p className="mb-5 text-sm text-bone-2">
              Grade written responses from certification tests.
            </p>
            <div className="space-y-2">
              {pendingReviews?.map((review) => (
                <ReviewCard key={review.attempt_id} review={review} />
              ))}
            </div>
          </section>
        )}

        {statsLoading ? <LoadingPanel label="Loading completion stats" /> : stats?.length ? (
          <section className={cardBase + " p-4 sm:p-6"}>
            <FrameTicks />
            <SectionHeader title="Completion stats" prefersReducedMotion={prefersReducedMotion} />
            <div className="grid grid-cols-1 gap-px border border-line-dark bg-line-dark sm:grid-cols-2 xl:grid-cols-3">
              {stats.map((s) => (
                <div
                  key={s.certification_type_id}
                  className="min-w-0 bg-surface-2 p-5"
                >
                  <p className="type-instrument min-h-8 text-bone-2">{s.certification_name}</p>
                  <p className="mt-4 flex flex-wrap items-baseline gap-3">
                    <span className="type-numeric text-[clamp(2rem,4vw,3rem)] leading-none text-bone">{s.passed_users}</span>
                    <span className="type-instrument text-bone-2">passed</span>
                  </p>
                  <p className="mt-4 text-sm tabular-nums text-bone-2">
                    {s.total_attempts} attempts
                    {s.avg_passing_score != null && ` · avg ${s.avg_passing_score}%`}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {matrixLoading ? <LoadingPanel label="Loading renewal schedule" /> : (expiring?.length ?? 0) > 0 ? (
          <section className={`${cardBase} p-4 sm:p-6`}>
            <FrameTicks />
            <div className="mb-4 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-ember" aria-hidden />
              <h2 className="type-instrument text-bone">
                Expiring within 30 days
              </h2>
            </div>
            <ul className={`${paperBase} divide-y divide-line-light`}>
              {expiring!.slice(0, 15).map((r, i) => (
                <li
                  key={`${r.user_id}-${r.certification_type_id}-${i}`}
                  className="flex min-h-11 min-w-0 flex-col justify-center gap-2 px-4 py-4 text-sm"
                >
                  <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <span className="min-w-0 text-ink">
                      {r.full_name ?? "Unknown"} · {r.certification_name}
                    </span>
                    {r.expires_at && (
                      <span className="type-instrument shrink-0 border border-line-light px-2 py-1 text-ink">
                        {new Date(r.expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {r.reviewed_by != null && r.reviewed_by_name != null && r.reviewed_at && (
                    <p className="text-xs text-ink-2">
                      Graded by {r.reviewed_by_name} on{" "}
                      {new Date(r.reviewed_at).toLocaleDateString()}
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {(expiring?.length ?? 0) > 15 && (
              <p className="type-instrument mt-4 text-bone-2">
                +{(expiring?.length ?? 0) - 15} more
              </p>
            )}
          </section>
        ) : null}

        <section className="min-w-0">
          <SectionHeader title="Test & study guide access" prefersReducedMotion={prefersReducedMotion} />
          <p className="mb-5 text-sm text-bone-2">
            Manage who can access each certification test and study guide.
          </p>
          {typesLoading ? (
            <LoadingPanel label="Loading certifications" />
          ) : types?.length ? (
            <div className={`${paperBase} divide-y divide-line-light`}>
              <FrameTicks />
              {types.map((cert) => {
                const allowAll = cert.allow_all_users === true;
                const grantCount = grantsByCert.get(cert.id)?.length ?? 0;
                return (
                  <div
                    key={cert.id}
                    className="flex min-h-11 min-w-0 flex-col gap-5 bg-paper p-5 transition-colors hover:bg-paper-2 motion-reduce:transition-none md:flex-row md:items-center md:justify-between md:gap-6 md:p-6"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-light text-ink-2">
                        <Award className="h-5 w-5" aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-col items-start gap-2 md:flex-row md:flex-wrap md:items-center">
                          <p className="text-lg font-semibold leading-tight text-ink">{cert.name}</p>
                          {allowAll ? (
                            <span
                              className="type-instrument inline-flex items-center gap-2 rounded-none border border-line-light px-2 py-1 text-ink"
                              title="All users can access"
                            >
                              <Unlock className="h-3 w-3" aria-hidden />
                              All users
                            </span>
                          ) : (
                            <span
                              className="type-instrument inline-flex items-center gap-2 rounded-none border border-line-light px-2 py-1 text-ink"
                              title="Only admins and granted users"
                            >
                              <Lock className="h-3 w-3" aria-hidden />
                              Restricted{grantCount > 0 ? ` (${grantCount})` : ""}
                            </span>
                          )}
                        </div>
                        <p className="mt-3 text-sm tabular-nums text-ink-2">
                          {cert.question_count ?? "—"} questions · {cert.passing_score}% pass
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setManageCert(cert);
                        setUserSearch("");
                      }}
                      className={`${controlBase} flex w-full shrink-0 items-center justify-center gap-2 border-line-light bg-transparent px-4 text-ink hover:border-ink/50 hover:bg-ink/5 md:w-auto`}
                    >
                      Manage access
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`${paperBase} p-6 sm:p-8`}>
              <FrameTicks />
              <Award className="mb-5 h-7 w-7 text-ink-2" aria-hidden />
              {typesError ? "Certification list unavailable." : "No certifications configured."}
            </div>
          )}
        </section>
      </div>

      {manageCert &&
        createPortal(
          <ManageAccessModal
            cert={manageCert}
            grantsForCert={grantsByCert.get(manageCert.id) ?? []}
            allUsers={usersForModal}
            userSearch={userSearch}
            onUserSearchChange={setUserSearch}
            onGrant={handleGrant}
            onRevoke={handleRevoke}
            onClose={() => setManageCert(null)}
            grantPending={grantAccess.isPending}
            revokePending={revokeAccess.isPending}
            allowAllUsers={types?.find((t) => t.id === manageCert.id)?.allow_all_users === true}
            onSetAllowAllUsers={handleSetAllowAllUsers}
            setAllowAllPending={setAllowAllUsers.isPending}
          />,
          document.body
        )}
    </DashboardLayout>
  );
}
