/**
 * Form Success Celebration Component
 *
 * A restrained full-screen submission confirmation
 * displayed after successful form submission.
 *
 * Enhanced Features:
 * - Shows remaining compliance forms as CTAs
 * - Personalized nudge messaging
 * - Quick navigation to next form
 *
 * IMPORTANT – Full-screen overlay behavior (recurring bug fix):
 * This overlay must (1) be rendered via createPortal(..., document.body) so it is
 * outside DashboardLayout's scroll container, and (2) lock both document.body and
 * [data-scroll-container] overflow when visible. Otherwise the user can scroll
 * the page behind the overlay. See docs/ModalsAndOverlays.md for the full pattern.
 *
 * @module FormSuccessCelebration
 */

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Check,
  ArrowRight, 
  FileCheck, 
  Truck, 
  Wrench, 
  ClipboardCheck,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { Z } from "@/lib/zIndex";

interface FormStats {
  hazardsCount?: number;
  ppeCount?: number;
  spansCount?: number;
  checklistItemsCount?: number;
}

interface RemainingForm {
  type: 'dvir' | 'equipment' | 'jsa';
  label: string;
  shortLabel: string;
  path: string;
}

interface FormSuccessCelebrationProps {
  /** Whether to show the celebration */
  isVisible: boolean;
  /** Form type for contextual messaging */
  formType: 'jsa' | 'dvir' | 'equipment' | 'incident' | 'near_miss' | 'rto';
  /** Callback when user clicks to continue */
  onContinue: () => void;
  /** Optional custom title */
  title?: string;
  /** Optional custom message */
  message?: string;
  /** Optional form completion stats */
  stats?: FormStats;
  /** Remaining forms to complete (for nudge) */
  remainingForms?: RemainingForm[];
  /** User's first name for personalization */
  userName?: string;
}

const FORM_LABELS: Record<string, string> = {
  jsa: 'Job Safety Analysis',
  dvir: 'Vehicle Inspection',
  equipment: 'Equipment Inspection',
  incident: 'Safety Incident Report',
  near_miss: 'Near-Miss Report',
  rto: 'Time-Off Request',
};

// Icon mapping for form types
const FORM_ICONS: Record<string, typeof Truck> = {
  dvir: Truck,
  equipment: Wrench,
  jsa: ClipboardCheck,
  incident: AlertTriangle,
};

export function FormSuccessCelebration({
  isVisible,
  formType,
  onContinue,
  title,
  message,
  stats,
  remainingForms = [],
}: FormSuccessCelebrationProps) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isVisible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onContinue();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isVisible, onContinue]);

  useEffect(() => {
    if (!isVisible) return;
    const body = document.body;
    const scrollEl = document.querySelector('[data-scroll-container]') as HTMLElement | null;
    const prevBody = body.style.overflow;
    const prevScroll = scrollEl?.style.overflow ?? '';
    body.style.overflow = 'hidden';
    if (scrollEl) scrollEl.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      if (scrollEl) scrollEl.style.overflow = prevScroll;
    };
  }, [isVisible]);

  // Calculate progress
  const completedCount = 3 - remainingForms.length;
  const hasRemaining = remainingForms.length > 0;
  
  // Check if we have meaningful stats to show
  const hasStats = stats && (
    (stats.hazardsCount !== undefined && stats.hazardsCount > 0) ||
    (stats.ppeCount !== undefined && stats.ppeCount > 0) ||
    (stats.spansCount !== undefined && stats.spansCount > 0) ||
    (stats.checklistItemsCount !== undefined && stats.checklistItemsCount > 0)
  );

  const content = (
    <AnimatePresence>
      {isVisible && (
        <motion.div key="form-success" style={{ zIndex: Z.modal }}
          className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/[0.72] p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          role="dialog" aria-modal="true" aria-label="Form submitted successfully">
          <motion.div
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-none border border-line-light bg-[var(--paper)] p-5 text-ink shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:p-6"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 16 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0.15 : 0.45 }}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
            </div>
            <div className="mb-5 flex items-center justify-between border-b border-line-light pb-3">
              <span className="type-instrument text-ink-2">Submission / Complete</span>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
            </div>
            <div aria-hidden="true" className="mb-5 h-px w-12 bg-blueprint" />
            <div aria-hidden="true" className="mb-5 flex h-14 w-14 items-center justify-center border border-ember bg-void text-ember">
              {formType === 'incident' ? <AlertTriangle className="h-7 w-7" /> : <Check className="h-7 w-7" />}
            </div>
            <h2 className="mb-3 font-display text-3xl font-semibold leading-tight tracking-[-0.03em]">
              {title || <>Submitted <span className="font-editorial font-normal italic">Successfully!</span></>}
            </h2>
            <p className="mb-5 text-sm leading-relaxed text-ink-2">
              {message || `Your ${FORM_LABELS[formType]} has been saved and submitted. Great work keeping the team safe!`}
            </p>
            <div className="mb-5 flex items-center gap-2 border-y border-line-light py-3">
              {formType === 'incident' ? <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" /> : <FileCheck aria-hidden="true" className="h-4 w-4 shrink-0" />}
              <span className="text-sm font-medium">{formType === 'incident' ? 'Incident Logged' : `${FORM_LABELS[formType]} Complete`}</span>
            </div>

            {hasStats && (
              <div className="mb-6 grid grid-cols-2 gap-2">
                {stats.hazardsCount !== undefined && stats.hazardsCount > 0 && (
                  <div className="border border-line-light p-3">
                    <p className="font-display text-2xl font-semibold tabular-nums">{stats.hazardsCount}</p>
                    <p className="text-sm text-ink-2">Hazards Logged</p>
                  </div>
                )}
                {stats.ppeCount !== undefined && stats.ppeCount > 0 && (
                  <div className="border border-line-light p-3">
                    <p className="font-display text-2xl font-semibold tabular-nums">{stats.ppeCount}</p>
                    <p className="text-sm text-ink-2">PPE Required</p>
                  </div>
                )}
                {stats.spansCount !== undefined && stats.spansCount > 0 && (
                  <div className="border border-line-light p-3">
                    <p className="font-display text-2xl font-semibold tabular-nums">{stats.spansCount}</p>
                    <p className="text-sm text-ink-2">Spans Reviewed</p>
                  </div>
                )}
                {stats.checklistItemsCount !== undefined && stats.checklistItemsCount > 0 && (
                  <div className="border border-line-light p-3">
                    <p className="font-display text-2xl font-semibold tabular-nums">{stats.checklistItemsCount}</p>
                    <p className="text-sm text-ink-2">Items Checked</p>
                  </div>
                )}
              </div>
            )}
            {hasRemaining && (
              <div className="mb-6">
                <div className="mb-3 flex items-center gap-2">
                  <div aria-hidden="true" className="flex gap-1">
                    {[1, 2, 3].map((i) => (
                      <span key={i} className={`h-2.5 w-2.5 border ${i <= completedCount ? 'border-ember bg-ember' : 'border-line-light bg-transparent'}`} />
                    ))}
                  </div>
                  <span className="text-sm text-ink-2">{completedCount}/3 forms done</span>
                </div>
                <p className="mb-3 text-sm font-medium">
                  {remainingForms.length === 1 ? "Just one more form to go!" : `${remainingForms.length} more forms to complete today`}
                </p>
                <div className="space-y-2">
                  {remainingForms.map((form) => {
                    const Icon = FORM_ICONS[form.type];
                    return (
                      <Link key={form.type} to={form.path}
                        className="group flex min-h-11 items-center gap-3 border border-line-light bg-transparent px-3 py-3 transition-colors hover:border-ink hover:bg-ink/5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-light">
                          <Icon aria-hidden="true" className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{form.shortLabel}</p>
                          <p className="text-sm text-ink-2">Tap to complete</p>
                        </div>
                        <ChevronRight aria-hidden="true" className="h-4 w-4 text-ink-2 group-hover:text-ink" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
            <button onClick={onContinue}
              className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-none border px-4 py-3 text-sm font-semibold transition-colors ${hasRemaining ? 'border-ink bg-transparent text-ink hover:bg-ink/5' : 'border-ember bg-ember text-void hover:bg-ember/90'}`}>
              Return to Dashboard<ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export default FormSuccessCelebration;
