import { useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, Check, ChevronDown, Loader2, MapPin, Ruler, User, Wrench, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { formToast } from '../../lib/formToast';
import { cn } from '../../lib/utils';
import { getTodayDateString } from '../../lib/jobProgressUtils';
import {
  SPAN_LENGTH_PRESETS,
  type Equipment,
  type JobProgressTracker,
  type JobProgressUpdateFormData,
} from '../../types/jobs';
import { logger } from '../../lib/logger';
import { FormSuccessCelebration } from '../forms/FormSuccessCelebration';
import './JobProgressUpdateForm.css';
import { Z } from "@/lib/zIndex";

interface JobProgressUpdateFormProps {
  job: JobProgressTracker;
  onSubmit: () => void;
  onCancel: () => void;
}

// Warm paper fields inside opaque ORBITAL chrome.
const baseInput =
  'min-h-11 w-full min-w-0 rounded-none bg-paper border border-line-light px-3 py-2.5 text-ink text-sm placeholder:text-ink-2 focus:outline-none focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed touch-manipulation';

const labelClass =
  'type-instrument text-ink-2 flex items-center gap-1.5 mb-2';

const defaultForm: JobProgressUpdateFormData = {
  date: getTodayDateString(),
  spans_completed: 1,
  span_length_category: 'general',
  equipment: 'bucket',
  job_title: '',
  notes: '',
};

export function JobProgressUpdateForm({ job, onSubmit, onCancel }: JobProgressUpdateFormProps) {
  const { user, fullName } = useAuth();
  const [formData, setFormData] = useState<JobProgressUpdateFormData>({
    ...defaultForm,
    full_name: undefined,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Success celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const [submittedSpans, setSubmittedSpans] = useState(0);
  const [submittedFeet, setSubmittedFeet] = useState(0);

  const userFullName =
    (user?.user_metadata as Record<string, string | undefined>)?.full_name ||
    (user?.user_metadata as Record<string, string | undefined>)?.name ||
    'Unknown User';
  const userEmail = user?.email || 'unknown@atts.com';

  const spanLengthFeet = useMemo(() => {
    return SPAN_LENGTH_PRESETS[formData.span_length_category];
  }, [formData.span_length_category]);

  const totalFeet = useMemo(
    () => (spanLengthFeet > 0 ? spanLengthFeet * Math.max(0, formData.spans_completed) : 0),
    [spanLengthFeet, formData.spans_completed]
  );

  const validate = (): boolean => {
    if (!user?.id) {
      formToast.error('Authentication Required', 'You must be signed in to submit progress');
      return false;
    }
    if (!formData.date) {
      setError('Date is required');
      return false;
    }
    const effectiveName = formData.full_name?.trim() || userFullName;
    if (!effectiveName.trim()) {
      setError('Full name is required');
      return false;
    }
    if (!formData.spans_completed || formData.spans_completed <= 0) {
      setError('Spans completed must be > 0');
      return false;
    }
    if (!formData.job_title.trim()) {
      setError('Role is required');
      return false;
    }
    if (!job.circuit && !job.job_location) {
      setError('Circuit required on job');
      return false;
    }
    setError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setError(null);

    const userId = user?.id;
    if (!userId) {
      formToast.error('Authentication Required', 'You must be signed in to submit progress');
      setSubmitting(false);
      return;
    }

    await formToast.submitting('Saving progress update...');

    const payload = {
      job_id: job.id,
      user_id: userId,
      full_name: formData.full_name?.trim() || userFullName,
      email: userEmail,
      circuit: job.circuit || job.job_location || '',
      date: formData.date,
      spans_completed: formData.spans_completed,
      span_length_feet: spanLengthFeet,
      span_length_category: formData.span_length_category,
      equipment: formData.equipment,
      job_title: formData.job_title,
      notes: formData.notes || null,
    };

    const { error: insertError } = await supabase.from('job_progress_updates').insert(payload);

    if (insertError) {
      logger.error('Progress update error:', insertError);
      if (insertError.code === '23503') {
        formToast.error('Job Not Found', 'This job no longer exists in the system.');
      } else if (insertError.code === '42501') {
        formToast.error('Permission Denied', 'You do not have permission to update this job.');
      } else {
        formToast.error('Update Failed', insertError.message, {
          onRetry: () => handleSubmit(e),
        });
      }
      setSubmitting(false);
      return;
    }

    // Dismiss loading toast before showing celebration
    formToast.dismiss();
    
    // Store submitted values for celebration stats
    setSubmittedSpans(formData.spans_completed);
    setSubmittedFeet(totalFeet);
    
    // Show celebration
    setSubmitting(false);
    setShowCelebration(true);
  };
  
  // Handle celebration continue
  const handleCelebrationContinue = useCallback(() => {
    setShowCelebration(false);
    onSubmit();
  }, [onSubmit]);

  const equipmentOptions: { value: Equipment; label: string }[] = [
    { value: 'jerraff', label: 'Jarraff' },
    { value: 'bucket', label: 'Bucket' },
    { value: 'mulcher', label: 'Mulcher' },
  ];

  return createPortal(
    <>
      {/* Success Celebration */}
      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="equipment"
        title="Progress Saved!"
        message={`${submittedSpans} span${submittedSpans > 1 ? 's' : ''} (${submittedFeet.toLocaleString()} ft) has been recorded for ${job.job_name}.`}
        onContinue={handleCelebrationContinue}
        stats={{
          spansCount: submittedSpans,
        }}
        userName={fullName || undefined}
      />
      
      <AnimatePresence>
      {!showCelebration && (
      <motion.div key="progress-form" style={{ zIndex: Z.modal }}
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center bg-void/80 px-5 py-5 sm:px-8"
        onClick={(e) => e.target === e.currentTarget && onCancel()}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`Progress update for ${job.job_name}`}
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={cn(
            'relative w-full min-w-0 max-w-md border border-line-dark bg-surface-1 text-bone',
            'flex flex-col',
            'max-h-[calc(100dvh-2.5rem)]'
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <FrameTicks />
          {/* Compact Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 px-4 py-4 border-b border-line-dark">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <div aria-hidden className="w-1.5 h-1.5 rounded-full bg-verdant-500 shrink-0" />
                <span className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.14em]">
                  Progress Update
                </span>
              </div>
              <h3 className="type-novel text-2xl text-bone break-words mt-2">{job.job_name}</h3>
              <p className="flex items-center gap-1 text-xs text-bone-2 mt-2 break-words">
                <MapPin className="w-3 h-3 text-bone-2" />
                {job.circuit || job.job_location || 'No circuit'}
              </p>
            </div>
            <button
              onClick={onCancel}
              className="min-w-11 min-h-11 shrink-0 border border-line-dark text-bone-2 flex items-center justify-center hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember touch-manipulation"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Form */}
          <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto bg-paper text-ink" style={{ '--canopy-disabled-text': 'var(--ink-2)', '--line-dark': 'var(--line-light)' } as React.CSSProperties}>
            <div className="p-4 space-y-3">
              {error && (
                <motion.div
                  role="alert"
                  initial={false}
                  animate={{ opacity: 1 }}
                  className="p-2.5 bg-danger/10 border border-danger/50 text-danger text-xs"
                >
                  {error}
                </motion.div>
              )}

              {/* Row 1: Name & Date */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    <User className="w-3 h-3" /> Name
                  </label>
                  <input
                    type="text"
                    aria-label="Name"
                    value={formData.full_name ?? userFullName}
                    onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                    placeholder="Your name"
                    className={baseInput}
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    <Calendar className="w-3 h-3" /> Date
                  </label>
                  <div className="relative group">
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  <input
                    type="date"
                    aria-label="Date"
                    value={formData.date}
                    onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                    max={getTodayDateString()}
                    className={cn(baseInput, 'pr-9 [color-scheme:light]')}
                    disabled={submitting}
                  />
                  </div>
                </div>
              </div>

              {/* Row 2: Equipment & Role */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    <Wrench className="w-3 h-3" /> Equipment
                  </label>
                  <div className="relative">
                  <select
                    aria-label="Equipment"
                    value={formData.equipment}
                    onChange={(e) => setFormData(prev => ({ ...prev, equipment: e.target.value as Equipment }))}
                    className={cn(baseInput, 'pr-9 appearance-none cursor-pointer [color-scheme:light]')}
                    disabled={submitting}
                  >
                    {equipmentOptions.map(opt => (
                      <option key={opt.value} value={opt.value} className="bg-paper text-ink">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>
                    <User className="w-3 h-3" /> Role
                  </label>
                  <input
                    type="text"
                    aria-label="Role"
                    value={formData.job_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, job_title: e.target.value }))}
                    placeholder="e.g., Foreman"
                    className={baseInput}
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Spans Input with Inline Preset */}
              <div className="border-y border-line-light py-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 text-ink">
                  <div className="min-w-0">
                    <label className={labelClass}>
                      <Ruler className="w-3 h-3" /> Spans Completed
                    </label>
                    <input
                      type="number"
                      aria-label="Spans completed"
                      inputMode="numeric"
                      min={1}
                      value={formData.spans_completed}
                      onChange={(e) => setFormData(prev => ({ ...prev, spans_completed: Number(e.target.value) || 0 }))}
                      className={cn(baseInput, 'text-center text-lg font-bold py-2')}
                      disabled={submitting}
                    />
                  </div>
                  <div className="text-center">
                    <span className="text-ink-2 text-lg">×</span>
                  </div>
                  <div className="min-w-0 text-center">
                    <p className="type-instrument text-ink-2 mb-2">Per Span</p>
                    <p className="font-mono text-xl tabular-nums break-all">{spanLengthFeet}</p>
                    <p className="text-[11px] text-ink-2">feet</p>
                  </div>
                  <div className="text-center">
                    <span className="text-ink-2 text-lg">=</span>
                  </div>
                  <div className="min-w-0 text-center">
                    <p className="type-instrument text-ink-2 mb-2">Total</p>
                    <p className="font-mono text-xl tabular-nums break-all">{totalFeet.toLocaleString()}</p>
                    <p className="text-[11px] text-ink-2">feet</p>
                  </div>
                </div>
              </div>

              {/* Optional Notes - Collapsible Style */}
              <div>
                <label className={labelClass}>Notes (optional)</label>
                <textarea
                  aria-label="Notes (optional)"
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder="Any context..."
                  className={cn(baseInput, 'resize-none min-h-[60px]')}
                  disabled={submitting}
                />
              </div>
            </div>
          </form>

          {/* Fixed Footer */}
          <div className="flex shrink-0 flex-wrap items-center gap-2 p-4 border-t border-line-dark bg-surface-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="min-h-11 flex-1 px-3 py-2.5 border border-line-dark text-bone text-sm font-medium hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember touch-manipulation disabled:border-dashed"
            >
              Cancel
            </button>
            <motion.button
              type="submit"
              disabled={submitting}
              whileTap={{ opacity: 0.85 }}
              onClick={handleSubmit}
              className={cn(
                'flex-[1.5] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold min-h-[44px] touch-manipulation',
                'cta-ember cta-shape-leaf border border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember',
                'disabled:border-dashed disabled:cursor-not-allowed'
              )}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Save Progress
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
    </>,
    document.body
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}
