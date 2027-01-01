import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../contexts/AuthContext";
import {
  usePendingCertificationReviews,
  useUserCertificationMatrix,
  useAdminGradeShortAnswers,
} from "../../hooks/useCertifications";
import { useWorkerQualifications } from "../../hooks/queries/useWorkerQualifications";
import { useWorkerExternalCertifications } from "../../hooks/queries/useExternalCertifications";
import { Clock, RefreshCw, Shield, X } from "lucide-react";
import { PendingReviewCard } from "../../components/admin/certifications/PendingReviewCard";
import { createNotificationSilent } from "../../lib/pushNotifications";
import { toast } from "../../lib/toast";
import { CertificationsManagementSection } from "../../components/admin/certifications/CertificationsManagementSection";
import { WorkerQualificationsSection } from "../../components/admin/certifications/WorkerQualificationsSection";
import CertificationsReportsSection from "../../components/admin/certifications/CertificationsReportsSection";
import type { CertificationType } from "../../types/certifications";

const TABS = [
  { id: "pending", label: "Pending" },
  { id: "certifications", label: "Certifications" },
  { id: "worker-qualifications", label: "Worker qualifications" },
  { id: "reports", label: "Reports" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export default function CertificationsHub() {
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const { role } = useAuth();
  const tabParam = searchParams.get("tab") as TabId | null;
  const [manageCert, setManageCert] = useState<CertificationType | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [optimisticallyRemoved, setOptimisticallyRemoved] = useState<Set<string>>(
    () => new Set()
  );
  const [selectedAttemptIds, setSelectedAttemptIds] = useState<Set<string>>(
    () => new Set()
  );
  const [confirmBulkPass, setConfirmBulkPass] = useState(false);
  const [bulkPassInProgress, setBulkPassInProgress] = useState(false);
  const [mobileGradingView, setMobileGradingView] = useState<"list" | "single">("single");
  const [slideDirection, setSlideDirection] = useState<"pass" | "fail" | null>(null);
  const slideResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAdmin = role === "admin";
  const isSafetyOfficer = role === "safety_officer";
  const canAccessWorkerQual = isAdmin || isSafetyOfficer;
  const canAccessPending = isAdmin;
  const canAccessCertifications = isAdmin;
  const canAccessReports = isAdmin;

  // Default tab: admin -> pending when no param; safety_officer must land on worker-qualifications
  const effectiveTab: TabId = (() => {
    if (isSafetyOfficer) return "worker-qualifications";
    if (tabParam && TABS.some((t) => t.id === tabParam)) {
      if (tabParam === "pending" && !canAccessPending) return "worker-qualifications";
      if (tabParam === "certifications" && !canAccessCertifications)
        return "worker-qualifications";
      if (tabParam === "reports" && !canAccessReports) return "worker-qualifications";
      return tabParam;
    }
    return "pending";
  })();

  // Safety officer must land on worker-qualifications; redirect if URL has another tab
  useEffect(() => {
    if (isSafetyOfficer && tabParam !== "worker-qualifications") {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "worker-qualifications");
          return next;
        },
        { replace: true }
      );
    }
  }, [isSafetyOfficer, tabParam, setSearchParams]);

  const setTab = (tab: TabId) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", tab);
        return next;
      },
      { replace: true }
    );
  };

  const queryClient = useQueryClient();
  const {
    data: pendingReviews,
    isLoading: reviewsLoading,
    error: reviewsError,
    refetch: refetchPendingReviews,
  } = usePendingCertificationReviews();
  const displayedPendingReviews = useMemo(
    () =>
      (pendingReviews ?? []).filter(
        (r) => !optimisticallyRemoved.has(r.attempt_id)
      ),
    [pendingReviews, optimisticallyRemoved]
  );
  const handlePendingBeforeSubmit = (attemptId: string) => {
    setOptimisticallyRemoved((prev) => new Set(prev).add(attemptId));
  };
  const handlePendingSubmitError = (attemptId: string) => {
    setOptimisticallyRemoved((prev) => {
      const next = new Set(prev);
      next.delete(attemptId);
      return next;
    });
  };

  const handleMobileGraded = (_attemptId: string, result: "pass" | "fail") => {
    setSlideDirection(result);
    if (slideResetTimerRef.current) clearTimeout(slideResetTimerRef.current);
    slideResetTimerRef.current = setTimeout(() => {
      setSlideDirection(null);
      slideResetTimerRef.current = null;
    }, 400);
  };

  useEffect(() => {
    return () => {
      if (slideResetTimerRef.current) clearTimeout(slideResetTimerRef.current);
    };
  }, []);

  const eligibleForBulkApproval = useMemo(
    () =>
      displayedPendingReviews.filter((r) => r.pending_count === 0),
    [displayedPendingReviews]
  );
  const eligibleIds = useMemo(
    () => new Set(eligibleForBulkApproval.map((r) => r.attempt_id)),
    [eligibleForBulkApproval]
  );
  const selectAllChecked =
    eligibleIds.size > 0 &&
    eligibleForBulkApproval.every((r) => selectedAttemptIds.has(r.attempt_id));
  const toggleSelection = (attemptId: string) => {
    setSelectedAttemptIds((prev) => {
      const next = new Set(prev);
      if (next.has(attemptId)) next.delete(attemptId);
      else next.add(attemptId);
      return next;
    });
  };
  const handleSelectAll = () => {
    if (selectAllChecked) {
      setSelectedAttemptIds((prev) => {
        const next = new Set(prev);
        eligibleIds.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      setSelectedAttemptIds((prev) => new Set([...prev, ...eligibleIds]));
    }
  };
  const gradeShortAnswers = useAdminGradeShortAnswers();
  const handleBulkPassConfirm = async () => {
    const toPass = eligibleForBulkApproval.filter((r) =>
      selectedAttemptIds.has(r.attempt_id)
    );
    if (toPass.length === 0) {
      setConfirmBulkPass(false);
      return;
    }
    const idsToRemove = new Set(toPass.map((r) => r.attempt_id));
    setOptimisticallyRemoved((prev) => new Set([...prev, ...idsToRemove]));
    setSelectedAttemptIds((prev) => {
      const next = new Set(prev);
      idsToRemove.forEach((id) => next.delete(id));
      return next;
    });
    setConfirmBulkPass(false);
    setBulkPassInProgress(true);
    const results = await Promise.allSettled(
      toPass.map(async (review) => {
        const result = await gradeShortAnswers.mutateAsync({
          attemptId: review.attempt_id,
          grades: [],
          userId: review.user_id,
          certificationName: review.certification_name,
        });
        await createNotificationSilent({
          category: "admin_notice",
          severity: result.passed ? "medium" : "high",
          target_type: "user",
          target_ref: review.user_id,
          title: result.passed
            ? `✅ Certification Passed: ${review.certification_name}`
            : `❌ Certification Not Passed: ${review.certification_name}`,
          body: result.passed
            ? `Congratulations! You passed with ${result.score_percentage.toFixed(1)}%. Your certification is now active.`
            : `Your score was ${result.score_percentage.toFixed(1)}%. You can retake the test after 24 hours.`,
          url: "/resources",
          entity_type: "certification",
          entity_id: review.attempt_id,
        });
        return { attemptId: review.attempt_id, passed: result.passed };
      })
    );
    setBulkPassInProgress(false);
    results.forEach((result, i) => {
      if (result.status === "rejected") {
        const review = toPass[i];
        if (review) {
          setOptimisticallyRemoved((prev) => {
            const next = new Set(prev);
            next.delete(review.attempt_id);
            return next;
          });
          toast.error(`Failed to grade attempt`);
        }
      }
    });
    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    if (succeeded > 0) {
      toast.success(`Passed ${succeeded} submission${succeeded === 1 ? "" : "s"}`);
    }
  };

  const { data: expiringSoon, isLoading: matrixLoading } =
    useUserCertificationMatrix({ compliance_status: "expiring_soon" });
  const {
    data: workers,
    isLoading: workersLoading,
    error: workersError,
    refetch: refetchWorkerQualifications,
  } = useWorkerQualifications();

  const { data: allExtCerts } = useWorkerExternalCertifications();
  const extCertsExpiringSoonCount = useMemo(() => {
    if (!allExtCerts?.length) return 0;
    const today = new Date().toISOString().slice(0, 10);
    const in7 = new Date();
    in7.setDate(in7.getDate() + 7);
    const in7Str = in7.toISOString().slice(0, 10);
    return allExtCerts.filter(
      (c) =>
        c.effective_status === "active" &&
        c.expiration_date &&
        c.expiration_date >= today &&
        c.expiration_date <= in7Str
    ).length;
  }, [allExtCerts]);

  const awaitingCount = (pendingReviews?.length ?? 0) as number;
  const expiringThisWeekCount = useMemo(() => {
    if (!expiringSoon?.length) return 0;
    const now = new Date();
    const in7 = new Date(now);
    in7.setDate(in7.getDate() + 7);
    return expiringSoon.filter((r) => {
      if (!r.expires_at) return false;
      const exp = new Date(r.expires_at);
      return exp >= now && exp <= in7;
    }).length;
  }, [expiringSoon]);
  const unqualifiedCount = useMemo(
    () =>
      (workers ?? []).filter(
        (w) => w.electrical_qualification_level === "unqualified"
      ).length,
    [workers]
  );

  const triageLoading = reviewsLoading || matrixLoading || workersLoading;
  const showAwaitingChip = canAccessPending;
  const showExpiringChip = canAccessCertifications;
  const showUnqualifiedChip = canAccessWorkerQual;
  const showExtCertsExpiringChip = isAdmin;
  const allTriageZero =
    !triageLoading &&
    !reviewsError &&
    !workersError &&
    (showAwaitingChip ? awaitingCount === 0 : true) &&
    (showExpiringChip ? expiringThisWeekCount === 0 : true) &&
    (showUnqualifiedChip ? unqualifiedCount === 0 : true) &&
    (showExtCertsExpiringChip ? extCertsExpiringSoonCount === 0 : true);

  const handleRefreshCurrentTab = useCallback(() => {
    switch (effectiveTab) {
      case "pending":
        refetchPendingReviews();
        break;
      case "certifications":
        queryClient.invalidateQueries({ queryKey: ["certifications"] });
        break;
      case "worker-qualifications":
        refetchWorkerQualifications();
        break;
      case "reports":
        queryClient.invalidateQueries({
          queryKey: ["certifications", "reports"],
        });
        break;
    }
  }, [
    effectiveTab,
    queryClient,
    refetchPendingReviews,
    refetchWorkerQualifications,
  ]);

  const visibleTabs = TABS.filter((t) => {
    if (t.id === "worker-qualifications") return canAccessWorkerQual;
    if (t.id === "pending") return canAccessPending;
    if (t.id === "certifications") return canAccessCertifications;
    if (t.id === "reports") return canAccessReports;
    return false;
  });

  return (
    <DashboardLayout title="Certifications & Qualifications" pageHeading>
      <div className="w-full min-w-0 space-y-6 pt-8 pb-12 sm:space-y-8 sm:pt-12">
        <header className="border-b border-line-dark pb-8">
          <div className="mb-4 flex min-w-0 items-center justify-between gap-3">
            <p className="min-w-0 font-mono text-[10px] uppercase tracking-[0.16em] text-bone-2">
              Field operations / Credentials
            </p>
            <button
              type="button"
              onClick={handleRefreshCurrentTab}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark p-2 text-bone-2 transition-colors hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
              aria-label={`Refresh ${visibleTabs.find((t) => t.id === effectiveTab)?.label ?? effectiveTab} tab`}
              title={`Refresh ${visibleTabs.find((t) => t.id === effectiveTab)?.label ?? effectiveTab}`}
              data-testid="cert-hub-refresh-tab"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <h1 className="type-novel break-words text-[clamp(2.25rem,5vw,4rem)] text-bone">
            Certifications <span className="type-editorial-alt">&amp;</span><br />
            Qualifications
          </h1>
          <p className="mt-5 max-w-[60ch] text-sm leading-relaxed text-bone-2 sm:text-base">
            Review test submissions, track credentials, and manage worker qualifications.
          </p>
        </header>
        {/* Triage summary row — always visible above tab nav */}
        <div className="grid min-w-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-stretch">
          {triageLoading ? (
            <>
              {showAwaitingChip && (
                <div
                  className={`h-11 w-full sm:w-48 motion-safe:animate-pulse border border-line-dark bg-paper/20`}
                  aria-hidden
                />
              )}
              {showExpiringChip && (
                <div
                  className={`h-11 w-full sm:w-48 motion-safe:animate-pulse border border-line-dark bg-paper/20`}
                  aria-hidden
                />
              )}
              {showUnqualifiedChip && (
                <div
                  className={`h-11 w-full sm:w-48 motion-safe:animate-pulse border border-line-dark bg-paper/20`}
                  aria-hidden
                />
              )}
            </>
          ) : allTriageZero ? (
            <div
              className={`col-span-2 inline-flex min-h-11 items-center gap-2 px-3 py-2 border border-line-dark bg-surface-1`}
              role="status"
              aria-live="polite"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />
              <span className="text-sm font-medium text-bone">
                All clear — nothing needs attention
              </span>
            </div>
          ) : (
            <>
              {showAwaitingChip && (
                <button
                  type="button"
                  onClick={() => setTab("pending")}
                  data-testid="cert-hub-triage-awaiting"
                  className={`inline-flex min-h-[44px] min-w-0 items-center gap-2 border px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${
                    awaitingCount > 0
                      ? "border-ember bg-ember/10 text-ember hover:bg-ember/15"
                      : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2"
                  }`}
                >
                  <Clock className="h-4 w-4 shrink-0" aria-hidden />
                  <span>{awaitingCount} awaiting grading</span>
                </button>
              )}
              {showExpiringChip && (
                <button
                  type="button"
                  onClick={() => setTab("certifications")}
                  data-testid="cert-hub-triage-expiring"
                  className={`inline-flex min-h-[44px] min-w-0 items-center gap-2 border px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${
                    expiringThisWeekCount > 0
                      ? "border-ember bg-ember/10 text-ember hover:bg-ember/15"
                      : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2"
                  }`}
                >
                  <span>{expiringThisWeekCount} expiring this week</span>
                </button>
              )}
              {showUnqualifiedChip && (
                <button
                  type="button"
                  onClick={() => setTab("worker-qualifications")}
                  data-testid="cert-hub-triage-unqualified"
                  className={`inline-flex min-h-[44px] min-w-0 items-center gap-2 border px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${
                    unqualifiedCount > 0
                      ? "border-ember bg-ember/10 text-ember hover:bg-ember/15"
                      : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2"
                  }`}
                >
                  <span>{unqualifiedCount} workers unqualified</span>
                </button>
              )}
              {showExtCertsExpiringChip && (
                <button
                  type="button"
                  onClick={() => setTab("worker-qualifications")}
                  data-testid="cert-hub-triage-ext-certs-expiring"
                  className={`inline-flex min-h-[44px] min-w-0 items-center gap-2 border px-3 py-2 text-left text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${
                    extCertsExpiringSoonCount > 0
                      ? "border-ember bg-ember/10 text-ember hover:bg-ember/15"
                      : "border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-2"
                  }`}
                >
                  <Shield className="h-4 w-4 shrink-0" aria-hidden />
                  <span>{extCertsExpiringSoonCount} ext certs expiring</span>
                </button>
              )}
            </>
          )}
        </div>

        <div
          className={`relative p-2 border border-line-dark bg-surface-1`}
          role="tablist"
          aria-label="Certifications sections"
        >
          <span aria-hidden className="pointer-events-none absolute -left-px -top-px h-2 w-2 border-l border-t border-bone-2" />
          <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-bone-2" />
          <span aria-hidden className="pointer-events-none absolute -left-px -bottom-px h-2 w-2 border-l border-b border-bone-2" />
          <span aria-hidden className="pointer-events-none absolute -right-px -bottom-px h-2 w-2 border-r border-b border-bone-2" />
          <div className="grid grid-cols-2 items-stretch gap-2 sm:flex sm:flex-wrap">
            {visibleTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={effectiveTab === t.id}
                aria-controls={`panel-${t.id}`}
                id={`tab-${t.id}`}
                data-testid={`cert-hub-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`min-h-[44px] min-w-0 border px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${
                  effectiveTab === t.id
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div
          id="panel-pending"
          role="tabpanel"
          aria-labelledby="tab-pending"
          hidden={effectiveTab !== "pending"}
          className="space-y-6"
        >
          {effectiveTab === "pending" && (
            <>
              <div className="border-b border-line-dark pb-4">
                <h2 className="type-novel text-2xl text-bone mb-2">
                  Pending Reviews
                </h2>
                <p className="text-sm text-bone-2">
                  Review and grade written response questions from certification
                  tests.
                </p>
              </div>

              {reviewsLoading && (
                <div role="status" className="space-y-3 border border-line-dark bg-surface-1 p-6 text-bone-2">
                  <p className="font-mono text-xs">Loading pending reviews…</p>
                  {[0, 1, 2].map((row) => (
                    <div key={row} aria-hidden className="h-16 border border-line-dark bg-paper/20 motion-safe:animate-pulse" />
                  ))}
                </div>
              )}

              {reviewsError && (
                <div role="alert" className="border border-ember bg-surface-1 p-6 text-bone">
                  <p className="font-semibold">Unable to load pending reviews.</p>
                  <p className="mt-1 text-sm text-bone-2">Use the refresh control above to try again.</p>
                </div>
              )}

              {!reviewsLoading && !reviewsError && displayedPendingReviews.length === 0 && (
                <div className={`p-6 text-center border border-line-dark bg-surface-1`}>
                  <p className="text-bone font-medium">All caught up!</p>
                  <p className="text-sm text-bone-2 mt-1">
                    No certification tests pending review.
                  </p>
                </div>
              )}

              {!reviewsLoading && displayedPendingReviews.length > 0 && (
                <>
                  {/* Desktop (>= 768px): scrolling list */}
                  <section className={`hidden md:block relative p-4 sm:p-6 border border-line-dark bg-surface-1`}>
                    <div className="mb-3 flex items-center gap-3">
                      <Clock className="h-5 w-5 text-bone shrink-0" aria-hidden />
                      <h3 className="text-base font-semibold text-bone sm:text-lg">
                        Pending Reviews ({displayedPendingReviews.length})
                      </h3>
                      {eligibleForBulkApproval.length > 0 && (
                        <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-2 text-sm text-bone-2">
                          <input
                            type="checkbox"
                            checked={selectAllChecked}
                            onChange={handleSelectAll}
                            aria-label="Select all approval-only"
                            data-testid="pending-review-select-all"
                            className="h-5 w-5 rounded-none border-line-dark accent-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                          />
                          Select all
                        </label>
                      )}
                    </div>
                    <p className="mb-3 text-sm text-bone-2">
                      Grade written responses from certification tests.
                    </p>
                    <div className="space-y-2">
                      {displayedPendingReviews.map((review) => (
                        <PendingReviewCard
                          key={review.attempt_id}
                          review={review}
                          onBeforeSubmit={handlePendingBeforeSubmit}
                          onSubmitError={handlePendingSubmitError}
                          bulkSelect={
                            review.pending_count === 0
                              ? {
                                  checked: selectedAttemptIds.has(review.attempt_id),
                                  onToggle: () => toggleSelection(review.attempt_id),
                                }
                              : undefined
                          }
                        />
                      ))}
                    </div>
                  </section>

                  {/* Mobile (< 768px): full-screen single-card or list */}
                  <div className="md:hidden">
                    {mobileGradingView === "list" ? (
                      <section className={`relative p-4 border border-line-dark bg-surface-1`}>
                        <div className="mb-3 flex flex-col items-start justify-between gap-3">
                          <h3 className="text-base font-semibold text-bone">
                            Pending Reviews ({displayedPendingReviews.length})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setMobileGradingView("single")}
                            className="min-h-11 border border-line-dark px-3 py-2 text-sm font-medium text-bone hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                          >
                            Grade in full screen
                          </button>
                        </div>
                        <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                          {displayedPendingReviews.map((review) => (
                            <PendingReviewCard
                              key={review.attempt_id}
                              review={review}
                              onBeforeSubmit={handlePendingBeforeSubmit}
                              onSubmitError={handlePendingSubmitError}
                              bulkSelect={
                                review.pending_count === 0
                                  ? {
                                      checked: selectedAttemptIds.has(review.attempt_id),
                                      onToggle: () => toggleSelection(review.attempt_id),
                                    }
                                  : undefined
                              }
                            />
                          ))}
                        </div>
                      </section>
                    ) : (
                      <div className="fixed inset-0 z-30 flex flex-col bg-void safe-area-inset">
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line-dark bg-surface-1 px-4 py-3">
                          <span className="text-sm font-medium text-bone">
                            1 of {displayedPendingReviews.length} remaining
                          </span>
                          <button
                            type="button"
                            onClick={() => setMobileGradingView("list")}
                            className="min-h-11 min-w-11 p-2 text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                            aria-label="Exit to list view"
                          >
                            <X className="h-5 w-5" aria-hidden />
                          </button>
                        </div>
                        <div className="relative flex-1 min-h-0 overflow-hidden flex flex-col">
                          <AnimatePresence mode="wait" initial={false}>
                            {(() => {
                              const currentReview = displayedPendingReviews[0];
                              if (!currentReview) return null;
                              return (
                                <motion.div
                                  key={currentReview.attempt_id}
                                  initial={{
                                    x: prefersReducedMotion ? 0 : slideDirection === "pass" ? -80 : slideDirection === "fail" ? 80 : 0,
                                    opacity: slideDirection ? 0 : 1,
                                  }}
                                  animate={{ x: 0, opacity: 1 }}
                                  exit={{
                                    x: prefersReducedMotion ? 0 : slideDirection === "pass" ? 80 : slideDirection === "fail" ? -80 : 0,
                                    opacity: 0,
                                  }}
                                  transition={{ duration: prefersReducedMotion ? 0.1 : 0.2, ease: "easeOut" }}
                                  className="absolute inset-0 flex flex-col p-4 pt-2"
                                >
                                  <PendingReviewCard
                                    review={currentReview}
                                    onBeforeSubmit={handlePendingBeforeSubmit}
                                    onSubmitError={handlePendingSubmitError}
                                    singleCardMode
                                    onGraded={handleMobileGraded}
                                  />
                                </motion.div>
                              );
                            })()}
                          </AnimatePresence>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {effectiveTab === "pending" && selectedAttemptIds.size > 0 && (
                <div aria-hidden className="h-16 shrink-0" />
              )}
              {effectiveTab === "pending" && selectedAttemptIds.size > 0 && (
                <div
                  className="fixed bottom-0 left-0 right-0 z-40 hidden md:flex border-t border-line-dark bg-surface-1 px-4 py-3 safe-area-pb"
                  role="region"
                  aria-label="Bulk pass actions"
                >
                  <div className="mx-auto w-full max-w-[1320px] flex items-center justify-between gap-4">
                    {confirmBulkPass ? (
                      <>
                        <p className="text-sm text-bone">
                          Pass {selectedAttemptIds.size} selected submission
                          {selectedAttemptIds.size === 1 ? "" : "s"}? They will
                          be marked as passed and employees will be notified.
                        </p>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmBulkPass(false)}
                            className="min-h-11 border border-line-dark px-3 py-2 text-sm font-medium text-bone hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleBulkPassConfirm}
                            disabled={bulkPassInProgress}
                            data-testid="bulk-pass-confirm"
                            className="min-h-11 border border-ember bg-ember px-3 py-2 text-sm font-semibold text-void hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:opacity-50"
                          >
                            {bulkPassInProgress ? "Passing…" : "Confirm"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-sm text-bone">
                          {selectedAttemptIds.size} selected
                        </span>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedAttemptIds(new Set())}
                            className="min-h-11 border border-line-dark px-3 py-2 text-sm font-medium text-bone hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                          >
                            Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmBulkPass(true)}
                            className="min-h-11 border border-ember bg-ember px-3 py-2 text-sm font-semibold text-void hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                          >
                            Pass selected ({selectedAttemptIds.size})
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div
          id="panel-certifications"
          role="tabpanel"
          aria-labelledby="tab-certifications"
          hidden={effectiveTab !== "certifications"}
        >
          {effectiveTab === "certifications" && (
            <CertificationsManagementSection
              manageCert={manageCert}
              userSearch={userSearch}
              onManageCertChange={setManageCert}
              onUserSearchChange={setUserSearch}
              expiringSoon={expiringSoon ?? null}
              matrixLoading={matrixLoading}
            />
          )}
        </div>

        <div
          id="panel-worker-qualifications"
          role="tabpanel"
          aria-labelledby="tab-worker-qualifications"
          hidden={effectiveTab !== "worker-qualifications"}
        >
          {effectiveTab === "worker-qualifications" && (
            <WorkerQualificationsSection
              workers={workers ?? null}
              workersLoading={workersLoading}
              workersError={workersError ?? null}
              onRefreshWorkers={refetchWorkerQualifications}
            />
          )}
        </div>

        <div
          id="panel-reports"
          role="tabpanel"
          aria-labelledby="tab-reports"
          hidden={effectiveTab !== "reports"}
        >
          {effectiveTab === "reports" && <CertificationsReportsSection />}
        </div>
      </div>
    </DashboardLayout>
  );
}
