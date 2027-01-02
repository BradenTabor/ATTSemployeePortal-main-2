import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, GripVertical, Target, ChevronDown } from 'lucide-react';
import type { MilestoneInput } from '../../types/jobs';

interface JobMilestoneEditorProps {
  milestones: MilestoneInput[];
  onChange: (milestones: MilestoneInput[]) => void;
  disabled?: boolean;
}

function JobMilestoneEditorComponent({
  milestones,
  onChange,
  disabled = false,
}: JobMilestoneEditorProps) {
  const addMilestone = () => {
    onChange([
      ...milestones,
      { title: '', description: '', target_date: '', is_completed: false },
    ]);
  };

  const updateMilestone = (index: number, updates: Partial<MilestoneInput>) => {
    const updated = milestones.map((m, i) =>
      i === index ? { ...m, ...updates } : m
    );
    onChange(updated);
  };

  const removeMilestone = (index: number) => {
    onChange(milestones.filter((_, i) => i !== index));
  };

  return (
    <div className="relative min-w-0 space-y-4 border border-line-light bg-paper p-4 text-ink sm:p-5" style={{ '--canopy-disabled-text': 'var(--ink-2)', '--line-dark': 'var(--line-light)' } as React.CSSProperties}>
      <FrameTicks />
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="type-instrument text-ink-2 flex items-center gap-2">
          <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink" />
          Milestones / Checkpoints
        </label>
        <button
          type="button"
          onClick={addMilestone}
          disabled={disabled}
          className="inline-flex min-h-11 items-center justify-center gap-2 border border-line-light px-3 py-2 text-xs font-medium text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed motion-reduce:transition-none"
        >
          <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          Add Milestone
        </button>
      </div>

      <AnimatePresence mode="popLayout">
        {milestones.length === 0 ? (
          <motion.div
            key="empty"
            initial={false}
            animate={{ opacity: 1 }}
            className="py-5 sm:py-8 text-center text-xs sm:text-sm text-ink-2 border border-dashed border-line-light px-3"
          >
            No milestones added yet. Click "Add Milestone" to create checkpoints for this job.
          </motion.div>
        ) : (
          <div key="milestones" className="space-y-3">
            {milestones.map((milestone, index) => (
              <motion.div
                key={index}
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="relative border border-line-light bg-paper-2 p-3 sm:p-4 space-y-2 sm:space-y-3"
              >
                <div className="flex items-start gap-2 sm:gap-3">
                  <div className="mt-3 hidden text-ink-2 shrink-0 sm:block">
                    <GripVertical className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2 sm:space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                      <input
                        type="text"
                        placeholder="Milestone title"
                        value={milestone.title}
                        onChange={(e) => updateMilestone(index, { title: e.target.value })}
                        disabled={disabled}
                        aria-label={`Milestone ${index + 1} title`}
                        className="min-h-11 flex-1 min-w-0 rounded-none bg-paper border border-line-light px-3 py-2 text-ink text-sm placeholder:text-ink-2 focus:border-ember focus:outline-none disabled:border-dashed"
                      />
                      <div className="relative group min-w-0 w-full sm:w-40">
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                      <input
                        type="date"
                        value={milestone.target_date}
                        onChange={(e) => updateMilestone(index, { target_date: e.target.value })}
                        disabled={disabled}
                        aria-label={`Milestone ${index + 1} target date`}
                        className="min-h-11 w-full min-w-0 rounded-none bg-paper border border-line-light py-2 pl-3 pr-9 text-ink text-sm focus:border-ember focus:outline-none disabled:border-dashed [color-scheme:light]"
                      />
                      </div>
                    </div>

                    <textarea
                      placeholder="Description (optional)"
                      value={milestone.description}
                      onChange={(e) => updateMilestone(index, { description: e.target.value })}
                      disabled={disabled}
                      rows={2}
                      aria-label={`Milestone ${index + 1} description`}
                      className="w-full rounded-none bg-paper border border-line-light px-3 py-3 text-ink text-sm placeholder:text-ink-2 focus:border-ember focus:outline-none resize-y min-h-[72px] disabled:border-dashed"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeMilestone(index)}
                    disabled={disabled}
                    aria-label={`Remove milestone ${index + 1}`}
                    className="flex min-h-11 min-w-11 items-center justify-center border border-line-light text-danger hover:border-danger hover:bg-danger/10 shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed"
                  >
                    <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                </div>

                <div className="absolute -top-1.5 -left-1.5 sm:-top-2 sm:-left-2 w-5 h-5 sm:w-6 sm:h-6 bg-paper-2 border border-line-light flex items-center justify-center text-[11px] sm:text-[11px] font-bold text-ink">
                  {index + 1}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const JobMilestoneEditor = memo(JobMilestoneEditorComponent);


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
