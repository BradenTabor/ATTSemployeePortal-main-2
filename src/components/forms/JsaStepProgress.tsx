import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "../../lib/utils";
import { JSA_STEPS } from "./jsaSteps";

interface JsaStepProgressProps {
  currentStep: number;
  completedSteps: Set<number>;
  onStepClick?: (step: number) => void;
  className?: string;
}

export function JsaStepProgress({
  currentStep,
  completedSteps,
  onStepClick,
  className,
}: JsaStepProgressProps) {
  const reduceMotion = useReducedMotion();
  const progressPercent = ((currentStep - 1) / (JSA_STEPS.length - 1)) * 100;

  return (
    <div className={cn("w-full min-w-0 rounded-none border border-line-dark bg-surface-1 p-4 text-bone", className)}>
      {/* Mobile: Simple progress bar with step count */}
      <div className="sm:hidden">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ember">
            Step {currentStep} of {JSA_STEPS.length}
          </span>
          <span className="min-w-0 text-right text-xs text-bone-2">
            {JSA_STEPS[currentStep - 1]?.title}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-none bg-surface-3">
          <motion.div
            className="h-full bg-ember"
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Desktop: Step indicators */}
      <div className="hidden sm:block">
        <div className="relative">
          {/* Background track */}
          <div className="absolute top-[22px] left-0 right-0 h-px bg-line-dark" />
          
          {/* Progress fill */}
          <motion.div
            className="absolute top-[22px] left-0 h-px bg-ember"
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: reduceMotion ? 0 : 0.45, ease: "easeOut" }}
          />

          {/* Step circles */}
          <div className="relative flex justify-between">
            {JSA_STEPS.map((step) => {
              const isCompleted = completedSteps.has(step.id);
              const isCurrent = step.id === currentStep;
              const isPast = step.id < currentStep;

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onStepClick?.(step.id)}
                  disabled={!onStepClick}
                  data-active={isCurrent ? "true" : undefined}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`Step ${step.id}: ${step.title}${isCompleted || isPast ? ', completed' : ''}${isCurrent ? ', current step' : ''}`}
                  className={cn(
                    "group flex min-h-11 min-w-11 flex-col items-center gap-2 rounded-none p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed",
                    onStepClick && "cursor-pointer",
                    isCurrent && "active-step"
                  )}
                >
                  <motion.div
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-none border font-mono text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none",
                      isCurrent
                        ? "border-ember bg-ember/10 text-ember"
                        : isCompleted || isPast
                        ? "border-line-dark bg-surface-2 text-bone"
                        : "border-line-dark bg-surface-1 text-bone-2"
                    )}
                  >
                    {isCompleted || isPast ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      step.id
                    )}
                  </motion.div>
                  <span
                    className={cn(
                      "font-mono text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none",
                      isCurrent
                        ? "text-ember"
                        : isCompleted || isPast
                        ? "text-bone"
                        : "text-bone-2"
                    )}
                  >
                    {step.shortTitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

