/**
 * ComplianceHeroGrid Component
 *
 * A prominent, static 3-column grid showing daily compliance status.
 * Designed to be the HERO section - the first thing users see.
 *
 * UX Philosophy:
 * - Instantly scannable (no scrolling/waiting)
 * - Large visual indicators for status
 * - Clear completion progress at a glance
 * - Reduced motion = better accessibility
 */

import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Truck,
  Wrench,
  ClipboardCheck,
  ChevronRight,
  Sparkles,
  Shield,
  AlertCircle,
} from 'lucide-react';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { useComplianceQuery } from '../../hooks/queries/useComplianceQuery';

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

interface FormStatus {
  type: 'dvir' | 'equipment' | 'jsa';
  label: string;
  shortLabel: string;
  icon: typeof Truck;
  submitted: boolean;
  formPath: string;
  surface: string;
  completedSurface: string;
  iconColor: string;
}

interface ComplianceData {
  dvir: boolean;
  equipment: boolean;
  jsa: boolean;
  loading: boolean;
  error: string | null;
}

interface ComplianceHeroGridProps {
  /** Callback when compliance state changes */
  onComplianceChange?: (dvir: boolean, equipment: boolean, jsa: boolean) => void;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getTimeUntilCutoff(): { hours: number; minutes: number; isPast: boolean; urgencyLevel: 'calm' | 'warning' | 'urgent' | 'missed' } {
  const now = new Date();
  const chicagoNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));

  const cutoff = new Date(chicagoNow);
  cutoff.setHours(9, 0, 0, 0);

  const diff = cutoff.getTime() - chicagoNow.getTime();
  const isPast = diff <= 0;

  const absDiff = Math.abs(diff);
  const hours = Math.floor(absDiff / (1000 * 60 * 60));
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));

  let urgencyLevel: 'calm' | 'warning' | 'urgent' | 'missed' = 'calm';
  if (isPast) {
    urgencyLevel = 'missed';
  } else if (hours < 1) {
    urgencyLevel = 'urgent';
  } else if (hours < 2) {
    urgencyLevel = 'warning';
  }

  return { hours, minutes, isPast, urgencyLevel };
}

function isWeekend(): boolean {
  const now = new Date();
  const chicagoDate = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const day = chicagoDate.getDay();
  return day === 0 || day === 6;
}

// ============================================================================
// COMPLIANCE CARD COMPONENT
// ============================================================================

interface ComplianceCardProps {
  form: FormStatus;
  index: number;
}

const ComplianceCard = memo(function ComplianceCard({ form, index }: ComplianceCardProps) {
  const Icon = form.icon;
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const shouldAnimate = !caps.prefersReducedMotion;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ delay: shouldAnimate ? index * 0.07 : 0, duration: 0.15 }}
      className="relative min-w-0"
    >
      <div
        className="relative h-full min-h-[160px] min-w-0 rounded-none border border-line-dark p-4 transition-colors duration-150 motion-reduce:transition-none"
        style={{
          background: form.submitted ? form.completedSurface : form.surface,
        }}
      >
        <FrameTicks />

        {/* Content */}
        <div className="relative flex flex-col h-full">
          {/* Icon + Status Badge */}
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div
              className={`
                w-11 h-11 rounded-none flex shrink-0 items-center justify-center
                ${form.submitted
                  ? 'bg-surface-2 border border-line-dark'
                  : 'bg-void border border-line-dark'
                }
              `}
            >
              <Icon aria-hidden
                className={`w-6 h-6 ${form.submitted ? 'text-bone-2' : form.iconColor}`}
              />
            </div>

            {/* Status indicator */}
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
            >
              {form.submitted ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 border border-line-dark text-bone-2">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
                  <CheckCircle2 className="w-3.5 h-3.5 text-bone-2" aria-hidden />
                  <span className="type-instrument text-bone-2">Done</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 border border-line-dark text-bone-2">
                  <Clock aria-hidden className="w-3.5 h-3.5 text-bone-2" />
                  <span className="type-instrument text-bone-2">Pending</span>
                </div>
              )}
            </motion.div>
          </div>

          {/* Label */}
          <div className="flex-1">
            <h3 className="type-novel mb-2 break-words text-2xl text-bone">{form.shortLabel}</h3>
            <p className="text-sm leading-relaxed text-bone-2">{form.label}</p>
          </div>

          {/* Action button - only show if not submitted */}
          {!form.submitted && (
            <Link
              to={form.formPath}
              className="
                mt-3 flex items-center justify-center gap-2
                px-4 py-2.5 cta-shape-leaf
                bg-ember hover:bg-[#ff5a1f]
                border border-ember hover:border-[#ff5a1f]
                text-sm font-semibold text-void
                transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none
                min-h-[44px]
              "
            >
              Submit Now
              <ChevronRight aria-hidden className="w-4 h-4" />
            </Link>
          )}

          {/* Completed celebration effect */}
          {form.submitted && shouldAnimate && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="mt-3 flex items-center gap-1.5 text-bone-2"
            >
              <Sparkles aria-hidden className="w-3 h-3" />
              <span className="type-instrument">Submitted today</span>
            </motion.div>
          )}
        </div>

      </div>
    </motion.div>
  );
});

// ============================================================================
// LOADING SKELETON
// ============================================================================

const ComplianceHeroSkeleton = memo(function ComplianceHeroSkeleton() {
  return (
    <div className={PANEL} aria-busy>
      <FrameTicks />
      {/* Header skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="w-10 h-10 bg-bone/15" />
          <div>
            <div className="h-5 w-40 max-w-full bg-bone/20 mb-2" />
            <div className="h-3 w-24 bg-bone/15" />
          </div>
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3].map(i => (
            <div key={i} className="w-3 h-3 bg-bone/20" />
          ))}
        </div>
      </div>

      {/* Grid skeleton */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="border border-line-dark bg-bone/10 h-[160px]" />
        ))}
      </div>
    </div>
  );
});

// ============================================================================
// WEEKEND MODE
// ============================================================================

const WeekendMode = memo(function WeekendMode() {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className={PANEL}
    >
      <FrameTicks />
      <div className="flex items-center gap-4">
        <div className="w-11 h-11 shrink-0 border border-line-dark flex items-center justify-center">
          <Sparkles aria-hidden className="w-5 h-5 text-bone-2" />
        </div>
        <div>
          <h3 className="type-novel text-2xl text-bone mb-2">Enjoy Your <span className="type-editorial italic">weekend</span></h3>
          <p className="text-sm leading-relaxed text-bone-2">
            No compliance forms required. See you Monday!
          </p>
        </div>
      </div>
    </motion.div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function ComplianceHeroGridComponent({ onComplianceChange }: ComplianceHeroGridProps) {
  // ARCH-017: Use useComplianceQuery hook instead of manual API calls
  // This provides caching, automatic refetching, and shared state across components
  const { compliance: complianceStatus, isLoading, error: complianceError } = useComplianceQuery({
    onComplianceChange,
  });

  // Map hook response to component's expected format
  const compliance: ComplianceData = useMemo(() => ({
    dvir: complianceStatus.dvir,
    equipment: complianceStatus.equipment,
    jsa: complianceStatus.jsa,
    loading: isLoading,
    error: complianceError,
  }), [complianceStatus, isLoading, complianceError]);

  // Build form status list with premium styling
  const formStatuses: FormStatus[] = useMemo(() => [
    {
      type: 'dvir',
      label: 'Daily Vehicle Inspection',
      shortLabel: 'DVIR',
      icon: Truck,
      submitted: compliance.dvir,
      formPath: '/dashboard/forms/dvir',
      surface: '#0B100D',
      completedSurface: '#121A15',
      iconColor: 'text-bone-2',
    },
    {
      type: 'equipment',
      label: 'Equipment Inspection',
      shortLabel: 'Equipment',
      icon: Wrench,
      submitted: compliance.equipment,
      formPath: '/dashboard/forms/equipment-inspection',
      surface: '#0B100D',
      completedSurface: '#121A15',
      iconColor: 'text-bone-2',
    },
    {
      type: 'jsa',
      label: 'Job Safety Analysis',
      shortLabel: 'JSA',
      icon: ClipboardCheck,
      submitted: compliance.jsa,
      formPath: '/forms/jsa',
      surface: '#0B100D',
      completedSurface: '#121A15',
      iconColor: 'text-bone-2',
    },
  ], [compliance]);

  // Calculate stats
  const completedCount = formStatuses.filter(f => f.submitted).length;
  const allComplete = completedCount === formStatuses.length;
  const timeUntilCutoff = getTimeUntilCutoff();
  const weekend = isWeekend();

  // Weekend mode
  if (weekend) {
    return <WeekendMode />;
  }

  // Loading state
  if (compliance.loading) {
    return <ComplianceHeroSkeleton />;
  }

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className={PANEL}
    >
      <FrameTicks />
      {/* Header with overall status */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <motion.div
            className={`
              w-11 h-11 shrink-0 flex items-center justify-center border border-line-dark
              ${allComplete
                ? 'bg-surface-2 border border-line-dark'
                : 'bg-void border border-line-dark'
              }
            `}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
          >
            {allComplete ? (
              <Shield aria-hidden className="w-5 h-5 text-bone-2" />
            ) : (
              <AlertCircle aria-hidden className="w-5 h-5 text-bone-2" />
            )}
          </motion.div>
          <div className="min-w-0">
            <h2 className="type-novel text-[clamp(1.5rem,4vw,2rem)] text-bone">
              {allComplete ? <>Great work <span className="type-editorial italic">today</span></> : <>Today&apos;s <span className="type-editorial italic">forms</span></>}
            </h2>
            <p className="mt-2 text-sm text-bone-2">
              {allComplete ? (
                <span className="text-bone-2">All 3 forms complete ✓</span>
              ) : (
                <>
                  <span>{completedCount}/3 complete</span>
                  {!timeUntilCutoff.isPast && timeUntilCutoff.urgencyLevel !== 'calm' && (
                    <span className={`ml-2 ${timeUntilCutoff.urgencyLevel === 'urgent' ? 'text-danger' : 'text-bone-2'}`}>
                      · {timeUntilCutoff.hours > 0 ? `${timeUntilCutoff.hours}h ` : ''}{timeUntilCutoff.minutes}m left
                    </span>
                  )}
                </>
              )}
            </p>
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex items-center gap-1.5">
          {formStatuses.map((form) => (
            <motion.div
              key={form.type}
              initial={false}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15, delay: 0 }}
              className={`
                w-2 h-2 shrink-0 rounded-full
                ${form.submitted ? 'bg-verdant-500' : 'bg-bone-3'}
              `}
            />
          ))}
        </div>
      </div>

      {compliance.error && (
        <p role="alert" className="mt-4 border-l-2 border-danger py-3 pl-3 text-sm text-bone">{compliance.error}</p>
      )}
      {/* Form grid */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {formStatuses.map((form, index) => (
          <ComplianceCard key={form.type} form={form} index={index} />
        ))}
      </div>

      {/* All complete celebration */}
      <AnimatePresence>
        {allComplete && (
          <motion.div
            key="complete"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="mt-4 flex items-center gap-2 border-t border-line-dark pt-4">
              <Sparkles aria-hidden className="w-4 h-4 text-bone-2" />
              <span className="text-sm font-medium text-bone-2">
                Great job! You're all set for today.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export const ComplianceHeroGrid = memo(ComplianceHeroGridComponent);
export default ComplianceHeroGrid;
