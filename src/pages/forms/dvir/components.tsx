/**
 * DVIR Form Helper Components
 * 
 * Reusable UI components for the DVIR form including section cards,
 * mileage input, checklist actions, progress indicators, upload tiles,
 * and signature pad.
 */

import { ReactNode, forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCheck,
  CheckCircle2,
  Gauge,
  Info,
  RotateCcw,
  TrendingUp,
  Truck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AutoSaveIndicator } from "@/components/forms/AutoSaveIndicator";

// =============================================================================
// SECTION CARD
// =============================================================================

interface SectionCardProps {
  title: string;
  subtitle?: string;
  badge?: string;
  children: ReactNode;
}

export const SectionCard = ({ title, subtitle, badge, children }: SectionCardProps) => (
  <section 
    className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink [color-scheme:light] [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)] sm:p-6 space-y-4 sm:space-y-5 [&_input:not([type=radio])]:min-h-11 [&_input]:min-w-0 [&_input]:max-w-full [&_input]:placeholder:text-ink-2 [&_select]:min-h-11 [&_select]:min-w-0 [&_select]:max-w-full [&_textarea]:placeholder:text-ink-2 [&_button]:focus-visible:outline-ember"
  >
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
    <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
      <div className="min-w-0">
        <p className="mb-2 font-mono text-[11px] uppercase font-medium tracking-[0.12em] text-ink-2">
          {badge || "DOT COMPLIANT"}
        </p>
        <h2 className="font-display text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-2">{subtitle}</p>}
      </div>
    </div>
    <div className="space-y-3 sm:space-y-4">{children}</div>
  </section>
);

// =============================================================================
// MILEAGE INPUT
// =============================================================================

interface MileageInputProps {
  value: string;
  onChange: (value: string) => void;
  truckNumber?: string;
  previousMileage?: number | null;
  /** Called on blur for form-level validation (e.g. handleFieldBlur('mileage')) */
  onBlur?: () => void;
}

export const MileageInput = ({ value, onChange, truckNumber, previousMileage, onBlur }: MileageInputProps) => {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Format number with commas for display
  const formatWithCommas = (num: string) => {
    const cleaned = num.replace(/[^\d]/g, '');
    return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  
  // Calculate mileage difference from previous
  const mileageDiff = useMemo(() => {
    if (!previousMileage || !value) return null;
    const current = parseInt(value.replace(/[^\d]/g, ''), 10);
    if (isNaN(current)) return null;
    return current - previousMileage;
  }, [value, previousMileage]);
  
  // Validation state (step 2 before step 3 so "lower than previous" shows suggestion, not negative diff)
  const validation = useMemo(() => {
    const num = parseInt(value.replace(/[^\d]/g, ''), 10);
    if (!value) return { valid: true, message: '', suggestion: false };
    if (isNaN(num) || num <= 0) return { valid: false, message: 'Enter a valid number', suggestion: false };
    if (previousMileage != null && num < previousMileage) {
      return { valid: true, message: 'Lower than last recorded. Submit if this reading is correct.', suggestion: true };
    }
    if (mileageDiff != null && mileageDiff > 500) {
      return { valid: true, message: `+${mileageDiff.toLocaleString()} miles since last DVIR`, suggestion: false };
    }
    return { valid: true, message: '', suggestion: false };
  }, [value, previousMileage, mileageDiff]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow digits
    const rawValue = e.target.value.replace(/[^\d]/g, '');
    onChange(rawValue);
  };
  
  const displayValue = isFocused ? value : formatWithCommas(value);

  return (
    <div className="space-y-2">
      <label htmlFor="mileage" className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
        <Gauge className="w-3.5 h-3.5 text-ink" />
        ODOMETER READING *
      </label>
      
      <div 
        className={cn(
          "relative rounded-none transition-colors duration-200",
          isFocused && "ring-2 ring-ember"
        )}
      >
        {/* Odometer-style background */}
        <div className={cn(
          "absolute inset-0 rounded-none bg-paper border transition-colors duration-200",
          isFocused ? "border-ember" : "border-line-light",
          !validation.valid && value && "border-danger"
        )} />
        
        {/* Input container */}
        <div className="relative flex items-center">
          {/* Truck icon indicator */}
          <div className={cn(
            "flex items-center justify-center w-12 h-12 rounded-none border-r transition-colors",
            isFocused ? "border-ember bg-paper-3" : "border-line-light bg-paper-2"
          )}>
            <Truck className={cn(
              "w-5 h-5 transition-colors",
              isFocused ? "text-ink" : "text-ink-2"
            )} />
          </div>
          
          {/* Main input */}
          <input
            ref={inputRef}
            id="mileage"
            name="mileage"
            data-testid="mileage-input"
            type="text"
            inputMode="numeric"
            value={displayValue}
            onChange={handleChange}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              onBlur?.();
            }}
            placeholder="123,456"
            className={cn(
              "min-w-0 w-full flex-1 bg-transparent px-3 py-3 text-lg font-mono text-ink tracking-wider",
              "placeholder:text-ink-2 focus:outline-none",
              "tabular-nums"
            )}
            aria-label="Vehicle mileage"
            aria-required="true"
          />
          
          {/* Unit label */}
          <div className="px-4 text-base text-ink-2 font-medium">
            mi
          </div>
        </div>
      </div>
      
      {/* Helper text and validation */}
      <AnimatePresence mode="wait">
        {validation.message && (
          <motion.div
            key="mileage-feedback"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "flex items-center gap-1.5 text-sm",
              !validation.valid && "text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))]",
              validation.valid && validation.suggestion && "text-ink",
              validation.valid && !validation.suggestion && "text-ink"
            )}
          >
            {!validation.valid ? (
              <AlertTriangle className="w-3 h-3" />
            ) : validation.suggestion ? (
              <Info className="w-3 h-3" />
            ) : (
              <TrendingUp className="w-3 h-3" />
            )}
            {validation.message}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Previous mileage hint */}
      {truckNumber && previousMileage && (
        <p className="text-[13px] text-ink-2 sm:text-sm">
          Last recorded for {truckNumber}: {previousMileage.toLocaleString()} mi
        </p>
      )}
    </div>
  );
};

// =============================================================================
// CHECKLIST QUICK ACTIONS
// =============================================================================

interface ChecklistQuickActionsProps {
  onMarkAllPass: () => void;
  onMarkAllFail?: () => void;
  onClearAll: () => void;
  checkedCount: number;
  totalCount: number;
}

export const ChecklistQuickActions = ({ onMarkAllPass, onMarkAllFail, onClearAll, checkedCount, totalCount }: ChecklistQuickActionsProps) => (
  <div className="flex flex-col gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-none bg-paper border border-line-light">
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="text-[13px] sm:text-sm text-ink-2">
          <span className="text-ink font-semibold">{checkedCount}</span>
          <span className="text-ink-2"> / </span>
          <span>{totalCount}</span>
          <span className="ml-1 text-ink-2 hidden xs:inline">checked</span>
        </div>
        {checkedCount === totalCount && checkedCount > 0 && (
          <motion.span 
            initial={false}
            animate={{ opacity: 1 }}
            className="px-2 py-0.5 text-sm text-ink border border-line-light"
          >
            ✓
          </motion.span>
        )}
      </div>
      <span className="text-[11px] uppercase text-ink-2 hidden sm:inline font-mono font-medium tracking-[0.12em]">
        Quick Actions
      </span>
    </div>
    <div className="flex items-center gap-1.5 sm:gap-2 w-full">
      <button
        type="button"
        onClick={onMarkAllPass}
        className="cta-shape-tab flex min-h-11 flex-1 items-center justify-center gap-1 border border-line-light bg-paper px-2 py-2.5 text-[13px] font-medium text-ink transition-colors hover:border-ink hover:bg-paper-3 active:bg-paper-3 sm:flex-none sm:px-3 sm:text-sm"
      >
        <CheckCheck className="w-3 h-3" />
        <span>All Pass</span>
      </button>
      {onMarkAllFail && (
        <button
          type="button"
          onClick={onMarkAllFail}
          className="cta-shape-tab flex min-h-11 flex-1 items-center justify-center gap-1 border border-line-light bg-paper px-2 py-2.5 text-[13px] font-medium text-ink transition-colors hover:border-danger hover:bg-danger/10 active:bg-danger/10 sm:flex-none sm:px-3 sm:text-sm"
        >
          <X className="w-3 h-3" />
          <span>All Fail</span>
        </button>
      )}
      <button
        type="button"
        onClick={onClearAll}
        disabled={checkedCount === 0}
        className="cta-shape-tab flex min-h-11 flex-1 items-center justify-center gap-1 border border-line-light bg-paper px-2 py-2.5 text-[13px] font-medium text-ink transition-colors hover:border-ink hover:bg-paper-3 active:bg-paper-3 disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent sm:flex-none sm:px-3 sm:text-sm"
      >
        <RotateCcw className="w-3 h-3" />
        <span>Clear</span>
      </button>
    </div>
  </div>
);

// =============================================================================
// FORM PROGRESS
// =============================================================================

export interface ProgressStep {
  id: string;
  label: string;
  icon?: ReactNode;
  isComplete: boolean;
  isCurrent: boolean;
}

interface FormProgressProps {
  steps: ProgressStep[];
  lastSaved?: Date | null;
  hasUnsavedChanges?: boolean;
}

export const FormProgress = ({ steps, lastSaved, hasUnsavedChanges }: FormProgressProps) => {
  const completedCount = steps.filter(s => s.isComplete).length;
  const progress = (completedCount / steps.length) * 100;

  // Once the card is actually stuck (its natural position scrolled off-screen)
  // we condense it so it stops covering the form on phones. The sentinel sits
  // at the card's natural position; when it leaves the viewport, we're stuck.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinelRef} aria-hidden className="h-px w-px" />
      <div className="sticky top-2 z-40 mx-auto w-full max-w-4xl sm:top-4">
        <motion.div
          initial={false}
          className="relative overflow-hidden rounded-none border border-line-dark bg-surface-1 text-bone"
        >
          <div className={cn("px-4 py-3 sm:p-5", stuck && "py-2 sm:py-4")}>
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className={cn(
                  "hidden h-11 w-11 shrink-0 items-center justify-center border sm:flex",
                  completedCount === steps.length ? "border-ember text-bone" : "border-line-dark text-bone-2"
                )}>
                  {completedCount === steps.length ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Gauge className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold">
                    {completedCount === steps.length ? "Ready to Submit!" : "DVIR Progress"}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-sm text-bone-2">
                      {completedCount} of {steps.length} sections complete
                    </p>
                    {(lastSaved || hasUnsavedChanges) && (
                      <AutoSaveIndicator
                        status={hasUnsavedChanges ? "saving" : lastSaved ? "saved" : "idle"}
                        lastSaved={lastSaved ?? null}
                        hasUnsavedChanges={hasUnsavedChanges ?? false}
                        className="hidden sm:flex"
                      />
                    )}
                  </div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-lg tabular-nums text-bone sm:text-2xl">
                {Math.round(progress)}%
              </span>
            </div>
            <div className={cn("mt-3 h-1 bg-surface-3", stuck && "hidden sm:block")}>
              <div id="progressGradient" className="h-full bg-ember" style={{ width: `${progress}%` }} />
            </div>
            <div className={cn("mt-3 grid grid-cols-5 gap-2 sm:gap-4", stuck && "hidden sm:grid")}>
              {steps.map((step, index) => {
                const isCompleted = step.isComplete;
                const isCurrent = step.isCurrent && !step.isComplete;
                const isPending = !step.isComplete && !step.isCurrent;

                return (
                  <div key={step.id} className="min-w-0 border-t border-line-dark pt-2">
                    <div className={cn(
                      "mb-1 flex h-6 items-center gap-1.5 font-mono text-[11px] tabular-nums",
                      isCompleted && "text-bone",
                      isCurrent && "text-bone",
                      isPending && "text-bone-2"
                    )}>
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <span className={cn("flex h-6 w-6 items-center justify-center border", isCurrent ? "border-ember" : "border-line-dark")}>
                          {index + 1}
                        </span>
                      )}
                    </div>
                    <span className={cn(
                      "block truncate text-[13px] font-medium sm:text-sm",
                      isCompleted && "text-bone",
                      isCurrent && "text-bone underline decoration-ember underline-offset-4",
                      isPending && "text-bone-2"
                    )}>
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
};

// =============================================================================
// UPLOAD TILE
// =============================================================================

interface UploadTileProps {
  label: string;
  description?: string;
  required?: boolean;
  status: boolean;
  onClick: () => void;
}

export const UploadTile = ({ label, description, required, status, onClick }: UploadTileProps) => (
  <button
    type="button"
    onClick={onClick}
    className="cta-shape-tab group flex min-h-16 w-full min-w-0 flex-wrap items-center justify-between gap-2 border border-line-light bg-paper-2 px-3 py-3 text-left transition-colors hover:border-ink hover:bg-paper-3 active:bg-paper-3 sm:gap-4 sm:px-4"
  >
    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
      <span className="inline-flex shrink-0 items-center justify-center border border-line-light p-2 text-ink sm:p-2.5">
        <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm sm:text-sm font-semibold text-ink flex items-center gap-1 flex-wrap">
          <span className="break-words">{label}</span>
          {required && <span className="text-[color:color-mix(in_srgb,var(--danger)_70%,var(--ink))] text-[11px] sm:text-[11px]">*</span>}
        </p>
        {description && <p className="mt-1 text-[13px] leading-snug text-ink sm:text-sm">{description}</p>}
      </div>
    </div>
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[13px] sm:text-sm font-medium transition-colors flex-shrink-0",
        status ? "text-ink" : "text-ink"
      )}
    >
      {status ? (
        <>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
          <span className="hidden xs:inline">Captured</span>
        </>
      ) : (
        <>
          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span className="hidden xs:inline">Pending</span>
        </>
      )}
    </span>
  </button>
);

// =============================================================================
// SIGNATURE PAD
// =============================================================================

export interface SignaturePadHandle {
  clear: () => void;
  isEmpty: () => boolean;
  getImageBlob: () => Promise<Blob | null>;
}

interface SignaturePadProps {
  label: string;
  onDrawingChange?: (hasDrawing: boolean) => void;
}

export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(
  ({ label, onDrawingChange }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
    const strokesRef = useRef<{ x: number; y: number }[][]>([]);
    const currentStrokeRef = useRef<{ x: number; y: number }[] | null>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasDrawing, setHasDrawing] = useState(false);

    const redraw = useCallback(() => {
      const canvas = canvasRef.current;
      const ctx = ctxRef.current;
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--paper").trim();
      ctx.fillRect(0, 0, rect.width, rect.height);
      strokesRef.current.forEach((stroke) => {
        ctx.beginPath();
        stroke.forEach((point, index) => {
          if (index === 0) {
            ctx.moveTo(point.x, point.y);
          } else {
            ctx.lineTo(point.x, point.y);
          }
        });
        ctx.stroke();
      });
    }, []);

    const resizeCanvas = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue("--ink").trim();
      ctxRef.current = ctx;
      redraw();
    }, [redraw]);

    useEffect(() => {
      resizeCanvas();
      const handleResize = () => resizeCanvas();
      window.addEventListener("resize", handleResize);
      return () => window.removeEventListener("resize", handleResize);
    }, [resizeCanvas]);

    const handleClear = () => {
      strokesRef.current = [];
      currentStrokeRef.current = null;
      redraw();
      setHasDrawing(false);
      onDrawingChange?.(false);
    };

    const handleUndo = () => {
      if (!strokesRef.current.length) return;
      strokesRef.current.pop();
      redraw();
      const newHasDrawing = strokesRef.current.length > 0;
      setHasDrawing(newHasDrawing);
      onDrawingChange?.(newHasDrawing);
    };

    useImperativeHandle(ref, () => ({
      clear: handleClear,
      isEmpty() {
        return !hasDrawing;
      },
      async getImageBlob() {
        const canvas = canvasRef.current;
        if (!canvas || !hasDrawing) return null;
        return new Promise((resolve) => {
          canvas.toBlob((blob) => resolve(blob || null), "image/png");
        });
      },
    }));

    const getPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
      event.preventDefault();
      const ctx = ctxRef.current;
      if (!ctx) return;
      const point = getPoint(event);
      if (!point) return;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      currentStrokeRef.current = [point];
      setIsDrawing(true);
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawing || !currentStrokeRef.current) return;
      const ctx = ctxRef.current;
      if (!ctx) return;
      const point = getPoint(event);
      if (!point) return;
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
      currentStrokeRef.current.push(point);
      
      // Notify parent when drawing state changes
      if (!hasDrawing) {
        setHasDrawing(true);
        onDrawingChange?.(true);
      }
    };

    const handlePointerUp = () => {
      setIsDrawing(false);
      if (currentStrokeRef.current && currentStrokeRef.current.length) {
        strokesRef.current.push(currentStrokeRef.current);
      }
      currentStrokeRef.current = null;
    };

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-ink">
          <span>{label}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!hasDrawing}
              className="cta-shape-tab min-h-11 border border-line-light px-3 text-sm text-ink transition-colors hover:bg-paper-3 disabled:border-dashed disabled:bg-transparent"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="cta-shape-tab min-h-11 border border-line-light px-3 text-sm text-ink transition-colors hover:bg-paper-3"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="rounded-none border border-line-light bg-paper overflow-hidden ">
          <canvas
            ref={canvasRef}
            className="w-full h-36 md:h-44 touch-none cursor-crosshair"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />
        </div>
        <p className="text-sm text-ink-2">
          Use your finger or stylus. Undo or clear as needed before submitting.
        </p>
      </div>
    );
  }
);

SignaturePad.displayName = "SignaturePad";
