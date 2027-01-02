/**
 * Smart Defaults Panel Component
 * 
 * A compact, collapsible module that displays AI-assisted suggestions for form fields.
 * Uses flat instrument panels with square controls and readable field suggestions.
 * 
 * - Collapsed: Shows a compact bar with suggestion count, click to expand
 * - Expanded: Shows all suggestions in an organized grid/list with Apply/Apply All controls
 * 
 * @module SmartDefaultsPanel
 */

import { useState, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  X,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Zap,
  Check,
} from 'lucide-react';
import { logger } from '../../lib/logger';
import { FIELD_LABELS, getFieldLabel } from '../../services/safety-agent/lib/fieldNameMap';
import type { SuggestionValue } from '../../hooks/useSmartDefaults';

// =============================================================================
// TYPES
// =============================================================================

interface SmartDefaultsPanelProps {
  /** Form type for telemetry */
  formType: 'dvir' | 'jsa' | 'equipment';
  /** Suggestions object with camelCase field names */
  suggestions: Record<string, SuggestionValue> | null;
  /** Optional warnings to display */
  warnings?: string[];
  /** Loading state */
  isLoading?: boolean;
  /** Callback when a single field is applied */
  onApplyField: (field: string, value: string | boolean) => void;
  /** Callback when "Apply All" is clicked */
  onApplyAll: () => void;
  /** Callback when panel is dismissed */
  onDismiss: () => void;
}

// =============================================================================
// CONFIDENCE CONFIG
// =============================================================================

const confidenceConfig = {
  high: {
    dotColor: 'bg-blueprint',
    label: 'High',
  },
  medium: {
    dotColor: 'bg-bone',
    label: 'Med',
  },
  low: {
    dotColor: 'border border-bone-2',
    label: 'Low',
  },
};

// =============================================================================
// SUGGESTION CARD COMPONENT
// =============================================================================

interface SuggestionCardProps {
  label: string;
  suggestion: SuggestionValue;
  isApplied: boolean;
  onApply: () => void;
}

function SuggestionCard({
  label,
  suggestion,
  isApplied,
  onApply,
}: SuggestionCardProps) {
  const reduceMotion = useReducedMotion();
  const config = confidenceConfig[suggestion.confidence];

  const displayValue =
    typeof suggestion.value === 'boolean'
      ? suggestion.value
        ? 'YES'
        : 'NO'
      : String(suggestion.value);

  return (
    <motion.div
      className={`relative rounded-none border p-3 transition-colors duration-150 ${
        isApplied
          ? 'border-ember bg-ember/10'
          : 'border-line-dark bg-surface-1 hover:border-bone-2'
      }`}
      layout={!reduceMotion}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
    >
      {/* Applied checkmark badge */}
      {isApplied && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center border border-ember bg-ember text-void"
        >
          <Check aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-void" />
        </motion.div>
      )}

      {/* Field label with confidence dot */}
      <div className="flex items-center gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 ${config.dotColor}`} />
        <span className="sr-only">{config.label} confidence:</span>
        <span className="type-instrument min-w-0 break-words text-bone-2">
          {label}
        </span>
      </div>

      {/* Value */}
      <div className="mb-3 break-words text-sm font-semibold text-bone" title={displayValue}>
        {displayValue}
      </div>

      {/* Apply button */}
      <button
        onClick={onApply}
        disabled={isApplied}
        className={`min-h-11 w-full rounded-none border px-2 py-2 text-sm font-medium transition-colors ${
          isApplied
            ? 'cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2'
            : 'border-ember bg-transparent text-ember hover:bg-ember/10'
        }`}
      >
        {isApplied ? 'Applied' : 'Apply'}
      </button>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function SmartDefaultsPanel({
  formType,
  suggestions,
  warnings = [],
  isLoading = false,
  onApplyField,
  onApplyAll,
  onDismiss,
}: SmartDefaultsPanelProps) {
  const reduceMotion = useReducedMotion();
  const [appliedFields, setAppliedFields] = useState<Set<string>>(new Set());
  const [isExpanded, setIsExpanded] = useState(false);

  const suggestionEntries = useMemo(
    () => (suggestions ? Object.entries(suggestions) : []),
    [suggestions]
  );
  const allApplied = appliedFields.size === suggestionEntries.length && suggestionEntries.length > 0;
  const appliedCount = appliedFields.size;
  const totalCount = suggestionEntries.length;

  // Show loading skeleton
  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className="mb-3 sm:mb-5"
        aria-label="Loading smart suggestions" role="status"
      >
        <div className="relative rounded-none border border-line-dark bg-surface-2 p-3.5">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
            <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
            <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
            <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
            <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="border border-line-dark bg-surface-3 p-2">
              <Sparkles aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 h-4 w-28 max-w-full bg-bone/30 sm:w-32" />
              <div className="h-3 w-40 max-w-full bg-bone/20 sm:w-48" />
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  const handleApplyField = (field: string, value: string | boolean) => {
    onApplyField(field, value);
    setAppliedFields((prev) => new Set([...prev, field]));

    const suggestion = suggestions?.[field];
    logger.info('smart_defaults_applied_field', {
      form_type: formType,
      field_name: field,
      value: String(value),
      confidence: suggestion?.confidence,
    });
  };

  const handleApplyAll = () => {
    if (!suggestions) return;
    onApplyAll();
    setAppliedFields(new Set(Object.keys(suggestions)));

    logger.info('smart_defaults_applied_all', {
      form_type: formType,
      fields_applied: Object.keys(suggestions),
      field_count: Object.keys(suggestions).length,
    });
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDismiss();

    logger.info('smart_defaults_dismissed', {
      form_type: formType,
      suggestions_count: suggestionEntries.length,
      applied_count: appliedFields.size,
    });
  };

  if (suggestionEntries.length === 0) return null;

  return (
    <motion.div
      id="smart-defaults-panel"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="mb-3 sm:mb-5"
    >
      {/* Collapsed State - Compact Clickable Bar */}
      <motion.div
        onClick={() => setIsExpanded(!isExpanded)}
        className={`relative cursor-pointer overflow-hidden rounded-none border bg-surface-2 text-bone transition-colors duration-150 ${isExpanded ? 'border-bone-2' : 'border-line-dark hover:border-bone-2'}`}
        layout={!reduceMotion}
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </div>
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Icon */}
            <div className="border border-line-dark p-2">
              <Sparkles aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blueprint" />
            </div>

            {/* Title & Count */}
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h3 className="font-display text-base font-semibold text-bone">
                  Smart Suggestions
                </h3>
                <span className="type-instrument border border-line-dark px-1.5 py-1 text-bone-2">
                  {totalCount}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-bone-2">
                {allApplied
                  ? 'All suggestions applied!'
                  : appliedCount > 0
                  ? `${appliedCount} of ${totalCount} applied`
                  : 'Click to review and apply'}
              </p>
            </div>
          </div>

          {/* Right side controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Quick Apply All (when collapsed) */}
            {!isExpanded && !allApplied && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleApplyAll();
                }}
                data-apply-all-btn
                className="flex min-h-11 items-center gap-1.5 rounded-none border border-ember bg-ember px-3 py-2 text-sm font-medium text-void transition-colors hover:bg-ember/90"
              >
                <Zap aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span className="hidden xs:inline">Apply</span> All
              </motion.button>
            )}

            {/* All Applied Badge */}
            {allApplied && (
              <span className="flex items-center gap-1 text-sm text-bone-2">
                <CheckCircle2 aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                Done
              </span>
            )}

            {/* Dismiss */}
            <button
              onClick={handleDismiss}
              className="flex h-11 w-11 items-center justify-center rounded-none text-bone-2 transition-colors hover:bg-surface-3"
              aria-label="Dismiss suggestions"
            >
              <X aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2 hover:text-bone" />
            </button>

            {/* Expand/Collapse Arrow */}
            <motion.div
              animate={{ rotate: reduceMotion ? 0 : isExpanded ? 90 : 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
            >
              <ChevronRight aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
            </motion.div>
          </div>
        </div>

        {/* Expanded Content */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              key="suggestions-content"
              initial={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.15 : 0.25, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="px-2.5 sm:px-3.5 pb-2.5 sm:pb-3.5 pt-0.5 sm:pt-1">
                {/* Divider */}
                <div className="mb-3 h-px bg-blueprint/40" />

                {/* Warnings */}
                {warnings.length > 0 && (
                  <div className="mb-3 rounded-none border border-line-dark border-l-ember bg-surface-1 p-3">
                    <div className="flex items-start gap-1.5 sm:gap-2">
                      <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ember mt-0.5 flex-shrink-0" />
                      <p className="text-sm leading-relaxed text-bone-2">{warnings.join(' ')}</p>
                    </div>
                  </div>
                )}

                {/* Suggestions Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {suggestionEntries.map(([field, suggestion], index) => (
                    <motion.div
                      key={field}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.15, delay: reduceMotion ? 0 : index * 0.03 }}
                    >
                      <SuggestionCard
                        label={FIELD_LABELS[field] || getFieldLabel(field)}
                        suggestion={suggestion}
                        isApplied={appliedFields.has(field)}
                        onApply={() => handleApplyField(field, suggestion.value)}
                      />
                    </motion.div>
                  ))}
                </div>

                {/* Footer Actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line-dark pt-3">
                  {/* Confidence Legend */}
                  <div className="flex flex-wrap items-center gap-3 text-sm text-bone-2">
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 bg-blueprint" />
                      High
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 bg-bone" />
                      Med
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 border border-bone-2" />
                      Low
                    </span>
                  </div>

                  {/* Apply All Button */}
                  <button
                    data-apply-all-btn
                    onClick={(e) => {
                      e.stopPropagation();
                      handleApplyAll();
                    }}
                    disabled={allApplied}
                    className={`flex min-h-11 items-center gap-1.5 rounded-none border px-4 py-2 text-sm font-medium transition-colors ${
                      allApplied
                        ? 'cursor-not-allowed border-dashed border-line-dark bg-transparent text-bone-2'
                        : 'border-ember bg-ember text-void hover:bg-ember/90'
                    }`}
                  >
                    {allApplied ? (
                      <>
                        <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
                        All Applied
                      </>
                    ) : (
                      <>
                        <Zap aria-hidden="true" className="w-4 h-4" />
                        Apply All ({totalCount - appliedCount})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

export default SmartDefaultsPanel;
