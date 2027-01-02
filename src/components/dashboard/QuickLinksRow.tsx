/**
 * QuickLinksRow Component
 *
 * Compact quick access links to the three daily safety forms.
 * Designed for maximum space efficiency while maintaining readability.
 *
 * UX Philosophy:
 * - Single-row horizontal layout
 * - Clear completion status at a glance
 * - Large enough tap targets for mobile
 * - Minimal vertical footprint
 */

import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Truck,
  Wrench,
  ClipboardCheck,
  Check,
  ChevronRight,
} from 'lucide-react';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// ============================================================================
// TYPES
// ============================================================================

interface SafetyForm {
  id: string;
  label: string;
  icon: typeof Truck;
  path: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

interface QuickLinksRowProps {
  dvirComplete?: boolean;
  equipmentComplete?: boolean;
  jsaComplete?: boolean;
}

// ============================================================================
// SAFETY FORMS CONFIG
// ============================================================================

const safetyForms: SafetyForm[] = [
  {
    id: 'dvir',
    label: 'DVIR',
    icon: Truck,
    path: '/dashboard/forms/dvir',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
  },
  {
    id: 'equipment',
    label: 'Equipment',
    icon: Wrench,
    path: '/dashboard/forms/equipment-inspection',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
  },
  {
    id: 'jsa',
    label: 'JSA',
    icon: ClipboardCheck,
    path: '/forms/jsa',
    color: 'text-bone-2',
    bgColor: 'bg-surface-2',
    borderColor: 'border-line-dark',
  },
];

// ============================================================================
// COMPACT FORM BUTTON
// ============================================================================

interface CompactFormButtonProps {
  form: SafetyForm;
  isComplete: boolean;
  index: number;
}

const CompactFormButton = memo(function CompactFormButton({
  form,
  isComplete,
  index
}: CompactFormButtonProps) {
  const Icon = form.icon;
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldAnimate = !caps.prefersReducedMotion;

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ delay: shouldAnimate ? index * 0.05 : 0, duration: shouldAnimate ? 0.3 : 0.1 }}
      className="min-w-0"
    >
      <Link
        to={form.path}
        className={`
          relative flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-2.5
          px-3 py-3
          rounded-none
          ${isComplete
            ? 'bg-surface-2 border border-line-dark'
            : `${form.bgColor} border ${form.borderColor}`
          }
          hover:border-ember/60 hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember
          motion-reduce:transform-none motion-reduce:transition-none transition-colors duration-200
          group
          min-h-[44px]
        `}
      >
        <FrameTicks />
        {/* Icon with completion indicator */}
        <div className="relative flex-shrink-0">
          <div className={`
            w-8 h-8 sm:w-9 sm:h-9 rounded-none
            ${isComplete ? 'bg-surface-2' : form.bgColor}
            border ${isComplete ? 'border-line-dark' : form.borderColor}
            flex items-center justify-center
            transition-colors
          `}>
            <Icon className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${isComplete ? 'text-bone-2' : form.color}`} />
          </div>

          {/* Completion checkmark */}
          <AnimatePresence>
            {isComplete && (
              <motion.div
                key="complete"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.1 }}
                className="absolute -top-1 -right-1 w-4 h-4 rounded-none border border-line-dark bg-surface-1 flex items-center justify-center "
              >
                <Check className="w-2.5 h-2.5 text-bone-2" strokeWidth={3} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Label */}
        <div className="min-w-0 w-full sm:flex-1">
          <p className={`text-xs sm:text-sm font-semibold truncate ${isComplete ? 'text-bone-2' : 'text-bone-2'}`}>
            {form.label}
          </p>
          {isComplete && (
            <p className="text-[11px] text-bone-2 hidden sm:block">Done</p>
          )}
        </div>

        {/* Arrow */}
        <ChevronRight className={`hidden sm:block w-3.5 h-3.5 flex-shrink-0 ${isComplete ? 'text-bone-2' : 'text-bone-2'} motion-safe:group-hover:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none transition-transform`} />
      </Link>
    </motion.div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function QuickLinksRowComponent({
  dvirComplete = false,
  equipmentComplete = false,
  jsaComplete = false,
}: QuickLinksRowProps) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldAnimate = !caps.prefersReducedMotion;

  const getCompletionStatus = (formId: string): boolean => {
    switch (formId) {
      case 'dvir': return dvirComplete;
      case 'equipment': return equipmentComplete;
      case 'jsa': return jsaComplete;
      default: return false;
    }
  };

  const completedCount = [dvirComplete, equipmentComplete, jsaComplete].filter(Boolean).length;
  const allComplete = completedCount === 3;

  return (
    <motion.div
      initial={shouldAnimate ? { opacity: 0 } : undefined}
      animate={{ opacity: 1 }}
      transition={{ duration: shouldAnimate ? 0.25 : 0.1 }}
      className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3"
    >
      {/* Compact inline header */}
      <div className="flex items-center justify-between px-0.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
          Daily <span className="type-editorial-alt normal-case text-base">Forms</span>
        </span>
        <span className={`font-mono text-[11px] tabular-nums ${allComplete ? 'text-bone-2' : 'text-bone-2'}`}>
          {allComplete ? '✓ Complete' : `${completedCount}/3`}
        </span>
      </div>

      {/* Horizontal form buttons */}
      <div className="grid grid-cols-1 gap-2 xs:grid-cols-3">
        {safetyForms.map((form, index) => (
          <CompactFormButton
            key={form.id}
            form={form}
            isComplete={getCompletionStatus(form.id)}
            index={index}
          />
        ))}
      </div>
    </motion.div>
  );
}

export const QuickLinksRow = memo(QuickLinksRowComponent);
export default QuickLinksRow;
