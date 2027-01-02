/**
 * CompactComplianceStrip — "Today's Mission" instrument.
 *
 * Three framed cells, one per required daily form (DVIR, Equipment, JSA). Each
 * cell is the tap target that opens the form; a completed form flips the cell
 * to a neutral completed state with a live status dot. A mono countdown to the 9 AM
 * Central cutoff keeps healthy urgency without shouting.
 *
 * Weekend: the same three cells stay reachable, but the header relaxes.
 */

import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Truck, Wrench, ClipboardCheck, ArrowUpRight, Sparkles } from 'lucide-react';
import { useComplianceQuery } from '../../hooks/queries/useComplianceQuery';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { EASE_CANOPY } from '../../motion/presets';

const PANEL = 'relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 p-5 text-bone sm:p-8';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// ============================================================================
// TYPES
// ============================================================================

type ComplianceTheme = 'emerald' | 'blue';

interface FormStatus {
  type: 'dvir' | 'equipment' | 'jsa';
  label: string;
  shortLabel: string;
  /** Compact label on mobile. */
  tinyLabel: string;
  icon: typeof Truck;
  submitted: boolean;
  formPath: string;
}

interface CompactComplianceStripProps {
  /** Theme variant — kept for API compatibility; both render in Canopy tones. */
  theme?: ComplianceTheme;
  /** Callback when compliance state changes */
  onComplianceChange?: (dvir: boolean, equipment: boolean, jsa: boolean) => void;
}

// ============================================================================
// HELPERS
// ============================================================================

function isWeekend(): boolean {
  const now = new Date();
  const chicagoDate = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const day = chicagoDate.getDay();
  return day === 0 || day === 6;
}

function getTimeUntilCutoff(): { hours: number; minutes: number; isPast: boolean } {
  const now = new Date();
  const chicagoNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const cutoff = new Date(chicagoNow);
  cutoff.setHours(9, 0, 0, 0);
  const diff = cutoff.getTime() - chicagoNow.getTime();
  const isPast = diff <= 0;
  const absDiff = Math.abs(diff);
  return {
    hours: Math.floor(absDiff / (1000 * 60 * 60)),
    minutes: Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60)),
    isPast,
  };
}

const FORM_DEFS: Omit<FormStatus, 'submitted'>[] = [
  { type: 'dvir', label: 'Daily Vehicle Inspection', shortLabel: 'DVIR', tinyLabel: 'DVIR', icon: Truck, formPath: '/dashboard/forms/dvir' },
  { type: 'equipment', label: 'Equipment Inspection', shortLabel: 'Equipment', tinyLabel: 'Equip', icon: Wrench, formPath: '/dashboard/forms/equipment-inspection' },
  { type: 'jsa', label: 'Job Safety Analysis', shortLabel: 'JSA', tinyLabel: 'JSA', icon: ClipboardCheck, formPath: '/forms/jsa' },
];

// ============================================================================
// MISSION CELL
// ============================================================================

interface MissionCellProps {
  form: FormStatus;
  index: number;
  reduce: boolean;
}

const MissionCell = memo(function MissionCell({ form, index, reduce }: MissionCellProps) {
  const Icon = form.icon;
  const done = form.submitted;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: EASE_CANOPY, delay: reduce ? 0 : index * 0.07 }}
      className="min-w-0"
    >
      <Link
        to={form.formPath}
        aria-label={`${form.label} — ${done ? 'submitted today' : 'not yet submitted, open form'}`}
        data-testid={`mission-cell-${form.type}`}
        className={[
          'group relative flex min-h-[112px] w-full flex-col justify-between rounded-none border p-3.5 text-left sm:min-h-[124px] sm:p-4',
          'transition-colors duration-150 motion-reduce:transition-none',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-void',
          done
            ? 'border-line-dark bg-surface-2 hover:border-ember hover:bg-ember/10'
            : 'border-line-dark bg-void hover:border-ember hover:bg-ember/10',
        ].join(' ')}
      >
        <FrameTicks />
        <div className="relative flex items-start justify-between gap-2">
          <span className="type-instrument text-bone-2">{String(index + 1).padStart(2, '0')}</span>
          <span
            className={[
              'flex h-8 w-8 items-center justify-center rounded-none border',
              done
                ? 'border-line-dark bg-surface-2 text-bone'
                : 'border-line-dark bg-void text-bone-2',
            ].join(' ')}
          >
            <AnimatePresence mode="wait" initial={false}>
              {done ? (
                <motion.span
                  key="check"
                  initial={false}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex"
                >
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                </motion.span>
              ) : (
                <motion.span
                  key="icon"
                  initial={false}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex"
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </div>

        <div className="relative mt-3">
          <p className={`type-novel text-[1.35rem] leading-none sm:text-2xl ${done ? 'text-bone-50' : 'text-bone-100'}`}>
            <span className="sm:hidden">{form.tinyLabel}</span>
            <span className="hidden sm:inline">{form.shortLabel}</span>
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span
              className="type-instrument inline-flex items-center gap-2 text-bone-2"
            >
              {done && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
              {done ? 'Submitted' : 'Open form'}
            </span>
            <ArrowUpRight
              className="h-3.5 w-3.5 shrink-0 text-bone-2 transition-colors duration-150 group-hover:text-ember motion-reduce:transition-none"
              aria-hidden
            />
          </div>
        </div>

        {/* Bottom vein — full when done, draws in on hover when pending */}
        <span
          aria-hidden
          className={`pointer-events-none absolute inset-x-3.5 bottom-0 h-px origin-left bg-bone-2 motion-reduce:transform-none motion-reduce:transition-none ${
            done ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
          }`}
        />
      </Link>
    </motion.div>
  );
});

// ============================================================================
// SKELETON
// ============================================================================

const ComplianceStripSkeleton = memo(function ComplianceStripSkeleton() {
  return (
    <div className={PANEL} aria-busy>
      <FrameTicks />
      <div className="mb-4 h-3 w-40 max-w-full bg-bone/20" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-[112px] rounded-none border border-line-dark bg-bone/10 sm:h-[124px]" />
        ))}
      </div>
    </div>
  );
});

// ============================================================================
// MAIN
// ============================================================================

function CompactComplianceStripComponent({ onComplianceChange }: CompactComplianceStripProps) {
  const { compliance, isLoading } = useComplianceQuery({ onComplianceChange });
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const reduce = caps.prefersReducedMotion || caps.isLowEnd;

  const formStatuses: FormStatus[] = useMemo(
    () => FORM_DEFS.map((f) => ({ ...f, submitted: compliance[f.type] })),
    [compliance]
  );

  const completedCount = formStatuses.filter((f) => f.submitted).length;
  const allComplete = completedCount === formStatuses.length;
  const weekend = isWeekend();
  const cutoff = getTimeUntilCutoff();

  if (isLoading && !weekend) return <ComplianceStripSkeleton />;

  const statusLine = weekend
    ? 'Weekend · no forms required'
    : allComplete
      ? 'All forms submitted'
      : `${completedCount}/${formStatuses.length} complete`;

  return (
    <motion.section
      aria-label="Today's mission"
      data-testid="compliance-strip"
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: EASE_CANOPY }}
      className={PANEL}
    >
      <FrameTicks />
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="type-novel text-[clamp(1.5rem,4vw,2rem)] text-bone">Today&apos;s <span className="type-editorial italic">mission</span></h2>
          <p className="mt-2 text-sm text-bone-2">{statusLine}</p>
        </div>

        <div className="shrink-0 text-right">
          {weekend ? (
            <span className="inline-flex border border-line-dark px-3 py-2 text-bone-2">
              <span className="type-instrument">Rest</span>
            </span>
          ) : allComplete ? (
            <span className="inline-flex items-center gap-2 border border-line-dark px-3 py-2 text-bone-2">
              <Sparkles className="h-3 w-3" aria-hidden />
              <span className="type-instrument">Compliant</span>
            </span>
          ) : cutoff.isPast ? (
            <span className="type-instrument text-bone-2">Past 9 AM</span>
          ) : (
            <span className="flex flex-col items-end leading-none">
              <span className="font-mono text-lg tabular-nums text-bone-50 sm:text-xl">
                {cutoff.hours > 0 && <>{cutoff.hours}<span className="text-bone-2">h</span> </>}
                {cutoff.minutes}<span className="text-bone-2">m</span>
              </span>
              <span className="type-instrument mt-2 text-bone-2">until 9 AM CT</span>
            </span>
          )}
        </div>
      </div>

      {/* Progress vein */}
      <div className="mb-4 h-px w-full bg-line-dark" aria-hidden>
        <motion.div
          className="h-full origin-left bg-bone-2"
          initial={false}
          style={{ width: `${(completedCount / formStatuses.length) * 100}%` }}
          transition={{ duration: 0 }}
        />
      </div>

      {/* Cells */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {formStatuses.map((form, i) => (
          <MissionCell key={form.type} form={form} index={i} reduce={reduce} />
        ))}
      </div>

      <AnimatePresence>
        {allComplete && !weekend && (
          <motion.p
            key="complete"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="type-instrument mt-4 border-t border-line-dark pt-4 leading-relaxed text-bone-2"
          >
            You&apos;re set for today · thank you for staying compliant
          </motion.p>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

export const CompactComplianceStrip = memo(CompactComplianceStripComponent);
export default CompactComplianceStrip;
