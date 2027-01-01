import { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Shield,
  List,
  LayoutGrid,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { cn } from "../../../lib/utils";

export interface JsaSpan {
  spanNumber: number;
  location: string;
  hazards: string;
  mitigation: string;
  initials: string;
}

function CornerTicks() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </div>
  );
}

const MAX_SPANS = 21;
const SPANS_PER_PAGE = 3;

// Common hazards for quick selection
const COMMON_HAZARDS = [
  { label: "Overhead Lines", value: "Overhead power lines present" },
  { label: "Traffic", value: "Vehicle traffic nearby" },
  { label: "Uneven Ground", value: "Uneven/unstable ground" },
  { label: "Dead Limbs", value: "Dead/hanging limbs" },
  { label: "Weather", value: "Adverse weather conditions" },
  { label: "Pedestrians", value: "Pedestrian foot traffic" },
  { label: "Slopes", value: "Steep slopes/grades" },
  { label: "Equipment", value: "Heavy equipment operating" },
];

// Common mitigations for quick selection
const COMMON_MITIGATIONS = [
  { label: "MAD", value: "Maintain MAD distance" },
  { label: "Cones/Signs", value: "Set up cones and signage" },
  { label: "Spotter", value: "Use spotter" },
  { label: "PPE", value: "All required PPE in place" },
  { label: "Rope Off", value: "Rope off work area" },
  { label: "Briefing", value: "Conduct tailgate briefing" },
  { label: "Grounding", value: "Equipment properly grounded" },
  { label: "Stop Work", value: "Stop work if conditions change" },
];

interface StepSpansProps {
  spans: JsaSpan[];
  onSpanChange: (index: number, key: keyof JsaSpan, value: string | number) => void;
  onAddSpan: () => void;
  onRemoveSpan: (index: number) => void;
  spanPage: number;
  setSpanPage: (page: number) => void;
  /** Optional: User's initials for auto-fill */
  userInitials?: string;
}

// Quick-fill chip button
function QuickChip({
  label,
  onClick,
  variant = "default",
}: {
  label: string;
  onClick: () => void;
  variant?: "default" | "hazard" | "mitigation";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center rounded-none border px-3 py-2 text-sm font-medium transition-colors touch-manipulation motion-reduce:transition-none",
        variant === "hazard" && "border-ink/35 bg-paper text-ink hover:border-ember hover:bg-ember/10",
        variant === "mitigation" && "border-ink/35 bg-paper text-ink hover:border-ember hover:bg-ember/10",
        variant === "default" && "border-ink/35 bg-paper text-ink hover:border-ink hover:bg-paper-3"
      )}
    >
      {label}
    </button>
  );
}

// Compact span row for list view
function CompactSpanRow({
  span,
  isActive,
  onClick,
  onRemove,
  canRemove,
}: {
  span: JsaSpan;
  isActive: boolean;
  onClick: () => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const hasContent = span.location.trim() || span.hazards.trim();
  
  return (
    <motion.div
      initial={false}
      exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-none border px-3 py-2.5 transition-colors cursor-pointer touch-manipulation motion-reduce:transition-none",
        isActive
          ? "border-ember bg-ember/10"
          : hasContent
          ? "border-line-dark bg-surface-2 hover:border-bone-2"
          : "border-line-dark bg-surface-1 hover:border-bone-2"
      )}
      onClick={onClick}
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-none border font-mono text-[11px] tabular-nums",
          hasContent
            ? "border-bone-2 text-bone"
            : "border-line-dark text-bone-2"
        )}
      >
        {hasContent ? <CheckCircle2 className="w-3.5 h-3.5" /> : span.spanNumber}
      </span>
      
      <div className="flex-1 min-w-0">
        <p className={cn(
          "text-sm truncate",
          span.location.trim() ? "text-bone" : "text-bone-2"
        )}>
          {span.location.trim() || "No location"}
        </p>
        <p className="text-sm text-bone-2 truncate">
          {span.hazards.trim() ? span.hazards.substring(0, 40) + "..." : "No hazards documented"}
        </p>
      </div>
      
      {canRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove span ${span.spanNumber}`}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-none border border-transparent text-danger transition-colors hover:border-danger hover:bg-danger/10 touch-manipulation motion-reduce:transition-none"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </motion.div>
  );
}

export function StepSpans({
  spans,
  onSpanChange,
  onAddSpan,
  onRemoveSpan,
  spanPage,
  setSpanPage,
  userInitials = "",
}: StepSpansProps) {
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");
  const [activeSpanIndex, setActiveSpanIndex] = useState(0);
  const [showQuickHazards, setShowQuickHazards] = useState<number | null>(null);
  const [showQuickMitigations, setShowQuickMitigations] = useState<number | null>(null);

  const spanStartIndex = (spanPage - 1) * SPANS_PER_PAGE;
  const visibleSpans = spans.slice(spanStartIndex, spanStartIndex + SPANS_PER_PAGE);
  const totalPages = Math.max(1, Math.ceil(spans.length / SPANS_PER_PAGE));

  // Count filled spans
  const filledCount = useMemo(() => 
    spans.filter(s => s.location.trim() || s.hazards.trim()).length
  , [spans]);

  // Append text to a field
  const appendToField = useCallback((index: number, field: "hazards" | "mitigation", text: string) => {
    const current = spans[index][field];
    const separator = current.trim() ? "; " : "";
    onSpanChange(index, field, current + separator + text);
  }, [spans, onSpanChange]);

  // Copy from previous span
  const copyFromPrevious = useCallback((index: number) => {
    if (index === 0) return;
    const prevSpan = spans[index - 1];
    onSpanChange(index, "hazards", prevSpan.hazards);
    onSpanChange(index, "mitigation", prevSpan.mitigation);
    if (userInitials && !spans[index].initials) {
      onSpanChange(index, "initials", userInitials);
    }
  }, [spans, onSpanChange, userInitials]);

  // Auto-fill initials
  const autoFillInitials = useCallback((index: number) => {
    if (userInitials) {
      onSpanChange(index, "initials", userInitials);
    }
  }, [userInitials, onSpanChange]);

  // Handle span selection in list view
  const handleSpanSelect = useCallback((index: number) => {
    setActiveSpanIndex(index);
    // Switch to card view when selecting
    setViewMode("cards");
    // Calculate page for this span
    const page = Math.floor(index / SPANS_PER_PAGE) + 1;
    setSpanPage(page);
  }, [setSpanPage]);

  return (
    <div className="min-w-0 space-y-4 text-bone">
      {/* Header with Stats & View Toggle */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
          <p className="text-sm text-bone-2">
            <span className="font-mono font-semibold tabular-nums text-bone">{filledCount}</span> / {spans.length} spans documented
          </p>
          {spans.length < MAX_SPANS && (
            <button
              type="button"
              onClick={onAddSpan}
              className="relative inline-flex min-h-11 items-center gap-1 rounded-none border border-line-dark px-3 text-sm text-bone transition-colors hover:border-ember hover:bg-ember/10 touch-manipulation motion-reduce:transition-none"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          )}
        </div>
        
        {/* View Toggle */}
        <div className="grid w-full shrink-0 grid-cols-2 gap-1 rounded-none border border-line-dark bg-surface-1 p-1 sm:flex sm:w-auto sm:items-center">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            aria-label="Card view"
            aria-pressed={viewMode === "cards"}
            className={cn(
              "relative flex min-h-11 min-w-11 items-center justify-center rounded-none border border-transparent p-2 transition-colors touch-manipulation motion-reduce:transition-none",
              viewMode === "cards" ? "border-ember bg-ember/10 text-ember" : "text-bone-2 hover:border-bone-2 hover:text-bone"
            )}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="List view"
            aria-pressed={viewMode === "list"}
            className={cn(
              "relative flex min-h-11 min-w-11 items-center justify-center rounded-none border border-transparent p-2 transition-colors touch-manipulation motion-reduce:transition-none",
              viewMode === "list" ? "border-ember bg-ember/10 text-ember" : "text-bone-2 hover:border-bone-2 hover:text-bone"
            )}
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* List View - Compact Overview */}
      <AnimatePresence mode="wait">
        {viewMode === "list" && (
          <motion.div
            key="span-list"
            initial={false}
            exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="relative max-h-[400px] space-y-1.5 overflow-y-auto border border-line-dark bg-void p-2 text-bone"
          >
            {spans.map((span, index) => (
              <CompactSpanRow
                key={span.spanNumber}
                span={span}
                isActive={activeSpanIndex === index}
                onClick={() => handleSpanSelect(index)}
                onRemove={() => onRemoveSpan(index)}
                canRemove={spans.length > 1}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card View - Detailed Editing */}
      <AnimatePresence mode="wait">
        {viewMode === "cards" && (
          <motion.div
            key="span-cards"
            initial={false}
            exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="space-y-3"
          >
            {visibleSpans.map((span, localIdx) => {
              const globalIndex = spanStartIndex + localIdx;
              const isFirst = globalIndex === 0;
              
              return (
                <motion.div
                  key={span.spanNumber}
                  initial={false}
                  data-testid="span-item"
                  className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink [color-scheme:light]"
                >
                  <CornerTicks />
                  {/* Span Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-light bg-paper-2 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-none border border-ember font-mono text-[11px] font-medium text-ink">
                        {span.spanNumber}
                      </span>
                      <span className="text-sm font-semibold text-ink">
                        Span #{span.spanNumber}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {/* Copy from Previous */}
                      {!isFirst && (
                        <button
                          type="button"
                          onClick={() => copyFromPrevious(globalIndex)}
                          className="relative inline-flex min-h-11 items-center gap-1 rounded-none border border-line-light px-2 py-2 text-sm text-ink transition-colors hover:border-ink hover:bg-paper-3 touch-manipulation motion-reduce:transition-none"
                          title="Copy hazards & mitigation from previous span"
                        >
                          <Copy className="w-3 h-3" />
                          Copy Prev
                        </button>
                      )}
                      {/* Remove */}
                      {spans.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRemoveSpan(globalIndex)}
                          aria-label={`Remove span ${span.spanNumber}`}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-none border border-line-light px-2 py-2 text-sm text-[#9F2529] transition-colors hover:border-danger hover:bg-danger/10 touch-manipulation motion-reduce:transition-none"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Span Content */}
                  <div className="p-3 space-y-3">
                    {/* Location & Initials Row */}
                    <div className="grid grid-cols-[minmax(0,1fr)_minmax(5.5rem,0.4fr)] gap-2">
                      <div className="min-w-0">
                        <label htmlFor={`span-${span.spanNumber}-location`} className="mb-1 block font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
                          Location / Pole #
                        </label>
                        <input
                          id={`span-${span.spanNumber}-location`}
                          type="text"
                          value={span.location}
                          onChange={(e) => onSpanChange(globalIndex, "location", e.target.value)}
                          placeholder="e.g., Pole 42, Main St & 5th"
                          className="min-h-11 w-full min-w-0 rounded-none border border-ink/35 bg-paper-2 px-3 py-2.5 text-base text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:border-ember"
                        />
                      </div>
                      <div>
                        <label htmlFor={`span-${span.spanNumber}-initials`} className="mb-1 block font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
                          Initials
                        </label>
                        <div className="relative">
                          <input
                            id={`span-${span.spanNumber}-initials`}
                            type="text"
                            value={span.initials}
                            onChange={(e) => onSpanChange(globalIndex, "initials", e.target.value.toUpperCase())}
                            placeholder="ABC"
                            maxLength={4}
                            className="min-h-11 w-full min-w-0 rounded-none border border-ink/35 bg-paper-2 px-3 py-2.5 text-base text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:border-ember uppercase"
                          />
                          {userInitials && !span.initials && (
                            <button
                              type="button"
                              onClick={() => autoFillInitials(globalIndex)}
                              className="mt-1 inline-flex min-h-11 w-full items-center justify-center rounded-none border border-line-light px-1 text-sm text-ink hover:border-ember hover:bg-ember/10"
                            >
                              Use "{userInitials}"
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Hazards Section */}
                    <div>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={`span-${span.spanNumber}-hazards`} className="flex items-center gap-1 font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
                          <AlertTriangle className="w-3 h-3 text-ink-2" />
                          Hazards
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowQuickHazards(showQuickHazards === globalIndex ? null : globalIndex)}
                          className="relative flex min-h-11 items-center gap-1 rounded-none border border-line-light px-2 text-sm text-ink hover:border-ember hover:bg-ember/10"
                        >
                          Quick Add
                          {showQuickHazards === globalIndex ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                      
                      {/* Quick Hazard Chips */}
                      <AnimatePresence>
                        {showQuickHazards === globalIndex && (
                          <motion.div
                            key="quick-hazards"
                            initial={false}
                            exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                            className="mb-2 flex flex-wrap gap-2 border border-line-light bg-paper-2 p-2"
                          >
                            {COMMON_HAZARDS.map((hazard) => (
                              <QuickChip
                                key={hazard.label}
                                label={hazard.label}
                                variant="hazard"
                                onClick={() => appendToField(globalIndex, "hazards", hazard.value)}
                              />
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      
                      <textarea
                        id={`span-${span.spanNumber}-hazards`}
                        rows={2}
                        value={span.hazards}
                        onChange={(e) => onSpanChange(globalIndex, "hazards", e.target.value)}
                        placeholder="Describe hazards for this span..."
                        className="min-h-11 w-full min-w-0 resize-y rounded-none border border-ink/35 bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:border-ember"
                      />
                    </div>

                    {/* Mitigation Section */}
                    <div>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={`span-${span.spanNumber}-mitigation`} className="flex items-center gap-1 font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-ink">
                          <Shield className="w-3 h-3 text-ink-2" />
                          Mitigation
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowQuickMitigations(showQuickMitigations === globalIndex ? null : globalIndex)}
                          className="relative flex min-h-11 items-center gap-1 rounded-none border border-line-light px-2 text-sm text-ink hover:border-ember hover:bg-ember/10"
                        >
                          Quick Add
                          {showQuickMitigations === globalIndex ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                      
                      {/* Quick Mitigation Chips */}
                      <AnimatePresence>
                        {showQuickMitigations === globalIndex && (
                          <motion.div
                            key="quick-mitigations"
                            initial={false}
                            exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                            className="mb-2 flex flex-wrap gap-2 border border-line-light bg-paper-2 p-2"
                          >
                            {COMMON_MITIGATIONS.map((mit) => (
                              <QuickChip
                                key={mit.label}
                                label={mit.label}
                                variant="mitigation"
                                onClick={() => appendToField(globalIndex, "mitigation", mit.value)}
                              />
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                      
                      <textarea
                        id={`span-${span.spanNumber}-mitigation`}
                        rows={2}
                        value={span.mitigation}
                        onChange={(e) => onSpanChange(globalIndex, "mitigation", e.target.value)}
                        placeholder="Describe mitigation steps..."
                        className="min-h-11 w-full min-w-0 resize-y rounded-none border border-ink/35 bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2/75 focus:outline-none focus-visible:border-ember"
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pagination (Card View Only) */}
      {viewMode === "cards" && totalPages > 1 && (
        <div className="grid w-full grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 pt-2 sm:flex sm:justify-center">
          <button
            type="button"
            onClick={() => setSpanPage(Math.max(1, spanPage - 1))}
            aria-label="Previous span page"
            disabled={spanPage === 1}
            className={cn(
              "col-start-1 row-start-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border transition-colors touch-manipulation motion-reduce:transition-none",
              spanPage === 1
                ? "cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2"
                : "border-line-dark text-bone hover:border-bone-2 hover:bg-surface-2"
            )}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <p className="col-start-2 row-start-1 text-center font-mono text-[13px] tabular-nums text-bone-2 sm:hidden">
            {spanPage} / {totalPages}
          </p>
          {/* Full-width page grid below the navigation row on mobile. */}
          <div className="col-span-3 row-start-2 grid w-full grid-cols-4 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSpanPage(i + 1)}
                aria-label={`Span page ${i + 1}`}
                aria-current={spanPage === i + 1 ? "page" : undefined}
                className={cn(
                  "flex h-11 min-w-11 items-center justify-center rounded-none border font-mono text-[13px] tabular-nums transition-colors touch-manipulation motion-reduce:transition-none sm:w-11",
                  spanPage === i + 1
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-line-dark bg-transparent text-bone-2 hover:border-bone-2 hover:text-bone"
                )}
              >
                {i + 1}
              </button>
            ))}
          </div>
          
          <button
            type="button"
            onClick={() => setSpanPage(Math.min(totalPages, spanPage + 1))}
            aria-label="Next span page"
            disabled={spanPage === totalPages}
            className={cn(
              "col-start-3 row-start-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border transition-colors touch-manipulation motion-reduce:transition-none",
              spanPage === totalPages
                ? "cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2"
                : "border-line-dark text-bone hover:border-bone-2 hover:bg-surface-2"
            )}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Add Span Button (when at max visible) */}
      {viewMode === "cards" && spans.length < MAX_SPANS && (
        <button
          type="button"
          onClick={onAddSpan}
          data-testid="add-span"
          className="cta-ember cta-shape-leaf flex min-h-11 w-full items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold touch-manipulation"
        >
          <Plus className="w-4 h-4" />
          Add Another Span
        </button>
      )}
    </div>
  );
}
