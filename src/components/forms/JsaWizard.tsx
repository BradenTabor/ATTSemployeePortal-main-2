import { type ReactNode, useCallback, useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  Loader2,
  Save,
  FileText,
  CheckCircle2,
  X,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { JSA_STEPS } from "./jsaSteps";
import { logger } from "../../lib/logger";

export type SaveMode = "draft" | "complete";

interface JsaWizardProps {
  currentStep: number;
  setCurrentStep: (step: number) => void;
  completedSteps: Set<number>;
  children: ReactNode;
  onSave: (mode: SaveMode) => void;
  onComplete: () => void;
  onBack: () => void;
  saving: boolean;
  isValid: boolean;
  isEditMode: boolean;
  status: "draft" | "completed";
  title?: string;
  /** Form completion progress (0-100) */
  progress?: number;
  /** Last saved timestamp */
  lastSaved?: Date | null;
  /** Whether there are unsaved changes */
  hasUnsavedChanges?: boolean;
  /** Step-specific completion status for badges */
  stepCompletionStatus?: {
    step1: boolean; // Job Info (required fields filled)
    step2: boolean; // PPE (at least one selected)
    step3: boolean; // Weather (at least one condition selected)
    step4: boolean; // Hazards (reviewed)
    step5: boolean; // Spans (at least one filled)
    step6: boolean; // Review (signature provided)
  };
  /** Validation errors to show specific field issues */
  validationErrors?: Record<string, string | undefined>;
  /** Optional content for the top bar right side (e.g. mode switch link) */
  headerRight?: ReactNode;
  /**
   * Optional in-flow content rendered at the top of the scrollable step area,
   * directly below the header. Use for phone-width notices that must not
   * overlap the header (e.g. the compact validation summary).
   */
  banner?: ReactNode;
}

export function JsaWizard({
  currentStep,
  setCurrentStep,
  children,
  onSave,
  onComplete,
  onBack,
  saving,
  isValid,
  isEditMode,
  status,
  title = "Daily JSA",
  progress = 0,
  lastSaved = null,
  hasUnsavedChanges = false,
  stepCompletionStatus,
  validationErrors = {},
  headerRight,
  banner,
}: JsaWizardProps) {
  const reduceMotion = useReducedMotion();
  const [errorsExpanded, setErrorsExpanded] = useState(false);
  const [direction, setDirection] = useState(0);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [showSaveOptions, setShowSaveOptions] = useState(false);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const saveMenuRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  
  // Swipe gesture state
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  
  const totalSteps = JSA_STEPS.length;
  const isFirstStep = currentStep === 1;
  const isLastStep = currentStep === totalSteps;
  const currentStepData = JSA_STEPS[currentStep - 1];

  // Close save menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showSaveOptions &&
        saveMenuRef.current &&
        saveButtonRef.current &&
        !saveMenuRef.current.contains(event.target as Node) &&
        !saveButtonRef.current.contains(event.target as Node)
      ) {
        setShowSaveOptions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSaveOptions]);

  // Handle save with mode
  const handleSave = useCallback((mode: SaveMode) => {
    setShowSaveOptions(false);
    onSave(mode);
  }, [onSave]);

  // Navigation - must be defined before swipe handlers
  // Reset scroll on step change so the step eyebrow/heading never sits under the sticky header
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") el.scrollTo({ top: 0, behavior: "auto" });
    else el.scrollTop = 0;
  }, [currentStep]);

  const goToStep = useCallback(
    (step: number) => {
      if (step < 1 || step > totalSteps) return;
      if (step === currentStep) return; // no-op avoids redundant URL/history updates
      if (step !== totalSteps) setCompleteError(null);
      setDirection(step > currentStep ? 1 : -1);
      setCurrentStep(step);
    },
    [currentStep, setCurrentStep, totalSteps]
  );

  const handlePrevious = useCallback(() => {
    if (!isFirstStep) {
      goToStep(currentStep - 1);
    }
  }, [currentStep, goToStep, isFirstStep]);

  const handleNext = useCallback(() => {
    if (!isLastStep) {
      goToStep(currentStep + 1);
    }
  }, [currentStep, goToStep, isLastStep]);

  // Swipe gesture handlers (mobile navigation)
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    
    const touchEndX = e.changedTouches[0].clientX;
    const touchEndY = e.changedTouches[0].clientY;
    const deltaX = touchEndX - touchStartX.current;
    const deltaY = touchEndY - touchStartY.current;
    
    // Only trigger if horizontal swipe is dominant and significant
    const minSwipeDistance = 50;
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > minSwipeDistance) {
      if (deltaX > 0 && !isFirstStep) {
        // Swipe right -> go back
        goToStep(currentStep - 1);
      } else if (deltaX < 0 && !isLastStep) {
        // Swipe left -> go forward
        goToStep(currentStep + 1);
      }
    }
    
    touchStartX.current = null;
    touchStartY.current = null;
  }, [currentStep, isFirstStep, isLastStep, goToStep]);

  // Animation variants for step transitions
  const slideVariants = {
    enter: (dir: number) => ({
      x: reduceMotion ? 0 : dir > 0 ? 50 : -50,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: reduceMotion ? 0 : dir < 0 ? 50 : -50,
      opacity: 0,
    }),
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-void text-bone" data-testid="jsa-wizard">
      <div className="relative flex-shrink-0 border-b border-line-dark bg-surface-1">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </div>
        <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-5">
          <motion.button
            type="button" onClick={onBack}
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            data-testid="jsa-back"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-none border border-line-dark px-2.5 py-2 text-sm text-bone-2 transition-colors hover:border-bone-2 hover:bg-surface-2 hover:text-bone"
          >
            <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            <span>Back</span>
          </motion.button>
          <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
            <div role="progressbar" aria-label="Form completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}
              className="hidden h-11 w-11 shrink-0 items-center justify-center border border-ember font-mono text-[11px] tabular-nums text-bone sm:flex">
              {Math.round(progress)}%
            </div>
            <div className="min-w-0 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h1 className="font-display text-base font-semibold tracking-tight text-bone sm:text-lg">{title}</h1>
                {isEditMode && (
                  <span className={cn("type-instrument border px-1.5 py-1", status === "completed" ? "border-line-dark bg-surface-2 text-bone-2" : "border-ember bg-ember/10 text-ember")}>
                    {status}
                  </span>
                )}
              </div>
              {!isEditMode && (
                <span role="status" className="mt-0.5 block text-sm text-bone-2">
                  {hasUnsavedChanges ? "Saving draft…" : lastSaved ? "Draft saved" : "Draft saves automatically"}
                </span>
              )}
            </div>
          </div>
          {headerRight != null && <div className="flex shrink-0 items-center">{headerRight}</div>}
        </div>
        <div className="px-3 pb-3 sm:hidden">
          <div className="mb-1 flex justify-between text-sm text-bone-2">
            <span>Form completion</span><span className="font-mono tabular-nums">{Math.round(progress)}%</span>
          </div>
          <div role="progressbar" aria-label="Form completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="h-1 bg-surface-3">
            <div className="h-full bg-ember" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
          </div>
        </div>
        <div className="px-3 pb-3 sm:px-5" role="navigation" aria-label={`Step ${currentStep} of ${totalSteps}, Daily JSA`}>
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:gap-2">
              {JSA_STEPS.map((step) => {
                const isActive = step.id === currentStep;
                const stepKey = `step${step.id}` as keyof typeof stepCompletionStatus;
                const isStepComplete = stepCompletionStatus?.[stepKey] ?? false;
                const isComplete = isStepComplete;
                return (
                  <motion.button key={step.id} type="button" onClick={() => goToStep(step.id)}
                    whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                    data-testid={`jsa-step-${step.id}`} data-active={isActive ? "true" : undefined}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={`Step ${step.id}: ${step.title}${isComplete ? ', completed' : ''}${isActive ? ', current step' : ''}`}
                    className={cn(
                      "relative flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-none border px-1 py-2 text-sm font-medium transition-colors touch-manipulation sm:flex-none sm:px-3",
                      isActive ? "active-step border-ember bg-ember/10 text-ember" : isComplete ? "border-line-dark bg-surface-2 text-bone-2 hover:border-bone-2" : "border-line-dark bg-transparent text-bone-2 hover:border-bone-2 hover:bg-surface-2"
                    )}>
                    <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-none border font-mono text-[11px]", isActive ? "border-ember bg-ember text-void" : isComplete || isStepComplete ? "border-bone-2 text-bone" : "border-line-dark text-bone-2")}>
                      {isStepComplete && !isActive ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : step.id}
                    </span>
                    <span className="hidden sm:inline">{step.shortTitle}</span>
                    {isStepComplete && !isActive && <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-1 w-1 bg-ember" />}
                  </motion.button>
                );
              })}
            </div>
            <span className="type-instrument shrink-0 text-bone-2" aria-hidden="true">{currentStep}/{totalSteps}</span>
          </div>
          <p className="mt-1.5 text-center text-xs text-bone-2 sm:hidden">Step {currentStep} of {totalSteps} · {JSA_STEPS.find((st) => st.id === currentStep)?.shortTitle}</p>
        </div>
      </div>

      <div ref={contentRef} className="relative z-0 min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-void" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div className="mx-auto max-w-2xl px-3 py-4 sm:px-6 sm:py-6">
          {banner != null && <div className="mb-3 flex justify-end">{banner}</div>}
          <motion.div key={currentStep} custom={direction} variants={slideVariants} initial="enter" animate="center"
            transition={{ x: { duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }, opacity: { duration: 0.2 } }}>
              <div className="relative mb-4 border border-line-light bg-[var(--paper)] p-4 text-ink sm:mb-6 sm:p-5">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
                  <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
                  <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
                  <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
                  <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
                </div>
                <p className="type-instrument mb-2 text-ink-2">Step {currentStep} of {totalSteps}</p>
                <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">{currentStepData?.title}</h2>
              </div>
              {children}
          </motion.div>
        </div>
      </div>

      <div className="relative z-10 flex-shrink-0 border-t border-line-dark bg-surface-1 pointer-events-auto"
        style={{ paddingBottom: "max(env(safe-area-inset-bottom, 0px), 0.5rem)" }}>
        <div className="flex items-center justify-between gap-2 px-3 py-3 sm:px-5">
          <button type="button" data-testid="jsa-prev"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); handlePrevious(); }}
            disabled={isFirstStep} aria-disabled={isFirstStep}
            className={cn("inline-flex min-h-11 min-w-[80px] items-center justify-center gap-1.5 rounded-none border px-3 py-2.5 text-sm font-medium transition-colors touch-manipulation",
              isFirstStep ? "cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2" : "border-line-dark bg-transparent text-bone hover:border-bone-2 hover:bg-surface-2")}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" /><span>Back</span>
          </button>
          <div className="relative">
            <button ref={saveButtonRef} type="button" onClick={() => setShowSaveOptions(!showSaveOptions)} disabled={saving} data-testid="save-button"
              className={cn("inline-flex min-h-11 items-center justify-center gap-1.5 rounded-none border px-4 py-2.5 text-sm font-semibold transition-colors touch-manipulation",
                saving ? "cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2" : "border-line-dark bg-transparent text-bone hover:border-ember hover:text-ember")}>
              {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Save aria-hidden="true" className="h-4 w-4" />}<span>Save</span>
            </button>
            <p className="sr-only">Save as draft anytime to continue later, or save as complete when finished.</p>
            <AnimatePresence>
              {showSaveOptions && !saving && (
                <motion.div key="save-options" ref={saveMenuRef} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                  className="absolute bottom-[calc(100%+0.75rem)] left-1/2 z-50 -ml-[140px] max-h-[60dvh] w-[280px] overflow-y-auto border border-line-dark bg-surface-2">
                  <div className="flex items-center justify-between border-b border-line-dark bg-surface-1 px-3 py-2">
                    <span className="type-instrument text-bone-2">Choose Save Type</span>
                    <button type="button" onClick={() => setShowSaveOptions(false)} aria-label="Close save options" className="flex h-11 w-11 items-center justify-center text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone">
                      <X aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="space-y-2 p-2">
                    <button type="button" onClick={() => handleSave("draft")} data-testid="save-draft"
                      className="flex w-full items-start gap-2.5 border border-line-dark bg-transparent p-3 text-left text-bone transition-colors hover:border-ember hover:bg-ember/10">
                      <FileText aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-bone-2" />
                      <div className="min-w-0"><p className="text-sm font-semibold">Save as Draft</p><p className="mt-0.5 text-sm text-bone-2">Save progress and continue later.</p></div>
                    </button>
                    <button type="button" onClick={() => handleSave("complete")} disabled={!isValid} data-testid="save-complete"
                      className={cn("flex w-full items-start gap-2.5 border bg-transparent p-3 text-left transition-colors", isValid ? "border-ember text-bone hover:bg-ember/10" : "cursor-not-allowed border-dashed border-line-dark text-bone-2")}>
                      <CheckCircle2 aria-hidden="true" className={cn("mt-0.5 h-4 w-4 shrink-0", isValid ? "text-ember" : "text-bone-2")} />
                      <div className="min-w-0"><p className="text-sm font-semibold">Save as Complete</p><p className="mt-0.5 text-sm text-bone-2">{isValid ? "Mark as final submission." : "Fill required fields first."}</p></div>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {isLastStep ? (
            <div className="flex flex-col items-end">
              <button type="button" data-testid="jsa-complete"
                onClick={async (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (saving) return;
                  setCompleteError(null);
                  try {
                    await onComplete();
                  } catch (err) {
                    const message = err instanceof Error ? err.message : "Submission failed. Please try again.";
                    setCompleteError(message);
                    logger.error("[JsaWizard] onComplete error", err);
                  }
                }}
                disabled={saving || !isValid}
                className={cn("inline-flex min-h-11 min-w-[80px] items-center justify-center gap-1.5 rounded-none border px-3 py-2.5 text-sm font-semibold transition-colors touch-manipulation", saving || !isValid ? "cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2" : "border-ember bg-ember text-void hover:bg-ember/90")}
                aria-label={saving ? "Submitting..." : !isValid ? "Please fix validation errors" : "Submit JSA form"}
                title={saving ? "Submitting..." : !isValid ? "Please fix the issues above" : "Submit JSA form"}>
                {saving ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Check aria-hidden="true" className="h-4 w-4" />}
                <span>{saving ? "Saving..." : "Done"}</span>
              </button>
              {completeError && <p role="alert" className="mt-2 max-w-[18rem] text-right text-sm text-danger">{completeError}</p>}
            </div>
          ) : (
            <button type="button" data-testid="jsa-next"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleNext(); }}
              className="inline-flex min-h-11 min-w-[80px] items-center justify-center gap-1.5 rounded-none border border-ember bg-ember px-3 py-2.5 text-sm font-semibold text-void transition-colors hover:bg-ember/90 touch-manipulation">
              <span>Next</span><ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
        {isLastStep && !isValid && (() => {
          const actualErrors = Object.entries(validationErrors || {})
            .filter(([, error]) => error && typeof error === 'string' && error.trim())
            .map(([field, error]) => ({ field, error: error as string }));
          const LABELS: Record<string, [string, number]> = {
            jobDate: ['Date', 1], workLocation: ['Location', 1], ocContact: ['OC Contact', 1],
            docContact: ['DOC Contact', 1], gfContact: ['GF Contact', 1], safetyContact: ['Safety Contact', 1],
            jobsPerformed: ['Jobs', 2], jobsOther: ['Other job', 2], ppe: ['PPE', 2],
            weatherConditions: ['Weather', 3], weatherModifiers: ['Weather', 3],
            hazardsPresent: ['Hazards', 4], trafficHazards: ['Traffic hazards', 4], trafficSetup: ['Traffic setup', 4],
            spans: ['Tree spans', 5], employeeSignature: ['Signature', 6], notes: ['Notes', 6],
          };
          const resolved = actualErrors.map(({ field, error }) => ({
            field,
            error,
            label: (LABELS[field] ?? [field.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), 6])[0],
            step: (LABELS[field] ?? ['', 6])[1],
          }));
          const count = resolved.length;
          const first = resolved[0];
          return (
            <div role="alert" className="mx-3 mb-2 border-t-2 border-danger/70 bg-danger/5 px-3 py-2 text-left text-[13px] leading-snug text-bone">
              <button type="button" onClick={() => setErrorsExpanded((v) => !v)} aria-expanded={errorsExpanded}
                className="flex w-full items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember">
                <span className="flex min-w-0 items-center gap-1.5 font-semibold text-danger">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {count > 0 ? `Please fix ${count} ${count === 1 ? 'issue' : 'issues'}` : 'Please fix the following issues'}
                </span>
                {count > 0 && (
                  <span className="flex shrink-0 items-center gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-bone-2">
                    {errorsExpanded ? 'Hide' : 'Show all'}
                    <ChevronDown aria-hidden="true" className={cn('h-3.5 w-3.5 transition-transform', errorsExpanded && 'rotate-180')} />
                  </span>
                )}
              </button>
              {count === 0 ? (
                <p className="mt-1 text-bone-2">Check all required fields: date, location, contacts (with valid phone numbers), jobs, and signature</p>
              ) : first && !errorsExpanded ? (
                <button type="button" onClick={() => goToStep(first.step)}
                  className="mt-1 flex w-full items-baseline justify-between gap-2 text-left text-bone-2 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember">
                  <span className="min-w-0"><span className="font-medium text-bone">{first.label}</span> — {first.error}</span>
                  <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-ember">STEP {first.step}</span>
                </button>
              ) : (
                <div className="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
                  {resolved.map((e) => (
                    <button key={e.field} type="button" onClick={() => goToStep(e.step)}
                      className="flex w-full items-baseline justify-between gap-2 text-left text-bone-2 transition-colors hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember">
                      <span className="min-w-0"><span className="font-medium text-bone">{e.label}</span> — {e.error}</span>
                      <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-ember">STEP {e.step}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
