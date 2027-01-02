/**
 * CertificationResultOverlay
 *
 * Shows a full-page overlay when a user's certification test has been graded.
 * Automatically displays when the user opens the app after admin review.
 * Accessible: role="dialog", focus trap, Escape to close, prefers-reduced-motion.
 */

import { useEffect, useState, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle, XCircle, Trophy, RefreshCw, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useRecentlyGradedTests } from "../../hooks/useCertifications";
import { getDeviceCapabilities } from "../../lib/mobilePerf";

// Storage key for tracking seen results
const SEEN_RESULTS_KEY = 'atts_seen_test_results';

function getSeenResults(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_RESULTS_KEY) || '[]');
  } catch {
    return [];
  }
}

function markResultSeen(attemptId: string) {
  const seen = getSeenResults();
  if (!seen.includes(attemptId)) {
    seen.push(attemptId);
    // Keep only last 50 entries
    if (seen.length > 50) seen.shift();
    localStorage.setItem(SEEN_RESULTS_KEY, JSON.stringify(seen));
  }
}

interface GradedResult {
  id: string;
  passed: boolean | null;
  score_percentage: number | null;
  correct_answers: number | null;
  total_questions: number | null;
  certification_types:
    | { name: string; slug: string }
    | { name: string; slug: string }[]
    | null;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function getFocusable(el: HTMLElement | null): HTMLElement[] {
  if (!el) return [];
  return Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
}

const CERT_QUERY_KEY = ['certifications'];

export function CertificationResultOverlay() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: recentlyGraded } = useRecentlyGradedTests(user?.id);
  const [visibleResult, setVisibleResult] = useState<GradedResult | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const caps = getDeviceCapabilities();
  const prefersReducedMotion = caps.prefersReducedMotion;

  useEffect(() => {
    if (!recentlyGraded || recentlyGraded.length === 0) return;

    const seenResults = getSeenResults();
    
    // Find the first unread result
    const unreadResult = recentlyGraded.find(
      (result) => !seenResults.includes(result.id)
    );

    if (unreadResult) {
      const ct = unreadResult.certification_types;
      const certification_types = Array.isArray(ct) ? (ct[0] ?? null) : ct;
      const normalized: GradedResult = {
        id: unreadResult.id,
        passed: unreadResult.passed ?? null,
        score_percentage: unreadResult.score_percentage ?? null,
        correct_answers: unreadResult.correct_answers ?? null,
        total_questions: unreadResult.total_questions ?? null,
        certification_types,
      };
      queueMicrotask(() => setVisibleResult(normalized));
    }
  }, [recentlyGraded]);

  const handleDismiss = useCallback(() => {
    if (!visibleResult) return;
    
    setIsClosing(true);
    markResultSeen(visibleResult.id);
    
    setTimeout(() => {
      previousActiveRef.current?.focus?.();
      setVisibleResult(null);
      setIsClosing(false);
    }, 300);
  }, [visibleResult]);

  const handleViewProfile = useCallback(() => {
    if (visibleResult) {
      markResultSeen(visibleResult.id);
    }
    setVisibleResult(null);
    queryClient.invalidateQueries({ queryKey: CERT_QUERY_KEY });
    navigate('/profile', { state: { scrollToCertifications: true } });
  }, [visibleResult, navigate, queryClient]);

  // Focus trap, Escape. Restore focus only in handleDismiss setTimeout.
  useEffect(() => {
    if (!visibleResult || isClosing) return;

    previousActiveRef.current = (document.activeElement as HTMLElement) ?? null;
    closeButtonRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleDismiss();
        return;
      }
      if (e.key !== 'Tab') return;
      const root = modalRef.current;
      if (!root?.contains(e.target as Node)) return;
      const focusable = getFocusable(root);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const target = e.target as HTMLElement;
      if (e.shiftKey) {
        if (target === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (target === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); };
  }, [visibleResult, isClosing, handleDismiss]);

  if (!visibleResult) return null;

  const passed = visibleResult.passed === true;
  const certType = visibleResult.certification_types;
  const certName = (Array.isArray(certType) ? certType[0] : certType)?.name || 'Certification';
  const score = visibleResult.score_percentage?.toFixed(1) || '0';
  const correct = visibleResult.correct_answers || 0;
  const total = visibleResult.total_questions || 0;

  return createPortal(
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center px-5 py-6 transition-opacity sm:px-8 ${prefersReducedMotion ? 'duration-150' : 'duration-300'} ${isClosing ? 'opacity-0' : 'opacity-100'}`}
    >
      <div
        className="absolute inset-0 bg-void/80"
        onClick={handleDismiss}
        aria-hidden="true"
      />

      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cert-result-dialog-title"
        aria-describedby="cert-result-dialog-desc"
        className="relative max-h-[calc(100dvh-3rem)] w-full max-w-lg overflow-y-auto rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </span>
        <div className="p-5 sm:p-8">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleDismiss}
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 text-bone-2 transition-colors hover:border-bone-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>

          <p className="type-instrument mb-6 pr-12 text-bone-2">Certification / Results</p>
          <div className="mb-5 flex h-16 w-16 items-center justify-center border border-line-dark bg-void">
            {passed ? (
              <Trophy className="h-8 w-8 text-bone" aria-hidden />
            ) : (
              <XCircle className="h-8 w-8 text-danger" aria-hidden />
            )}
          </div>

          <h2 id="cert-result-dialog-title" className="type-novel mb-3 text-[clamp(1.75rem,7vw,2.5rem)] text-bone">
            <span className="type-editorial-alt">{passed ? 'Congratulations!' : 'Not Passed'}</span>
          </h2>

          <p className="mb-6 break-words text-sm leading-relaxed text-bone-2">
            Your <span className="font-semibold text-bone">{certName}</span> test has been reviewed
          </p>

          <div id="cert-result-dialog-desc">
            <div className="mb-5 border border-line-light bg-paper p-5 text-ink">
              <p className="type-instrument mb-2 text-ink-2">Final score</p>
              <p className={`font-mono text-4xl tabular-nums ${passed ? 'text-ink' : 'text-danger'}`}>
                {score}%
              </p>
              <p className="mt-2 text-sm text-ink-2">
                {correct} of {total} questions correct
              </p>
            </div>

            <div className="mb-6 border border-line-dark bg-void p-4">
              {passed ? (
                <div className="flex items-start gap-2">
                  <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-bone" aria-hidden />
                  <p className="text-sm leading-relaxed text-bone-2">
                    <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-verdant-500" />
                    Your certification is now active! Check your Resources page to view your certifications.
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <RefreshCw className="mt-0.5 h-5 w-5 shrink-0 text-bone-2" aria-hidden />
                  <p className="text-sm leading-relaxed text-bone-2">
                    You can retake this test after 24 hours. Review the study materials and try again!
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleDismiss}
              className="flex min-h-11 items-center justify-center rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm font-medium text-bone transition-colors hover:border-bone-3 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none sm:flex-1"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={handleViewProfile}
              className="cta-ember cta-shape-leaf flex min-h-11 items-center justify-center border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:flex-1"
            >
              {passed ? 'View Certifications' : 'Study Materials'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
