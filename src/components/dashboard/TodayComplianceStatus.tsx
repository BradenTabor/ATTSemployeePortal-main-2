/**
 * TodayComplianceStatus Component
 * 
 * Shows real-time compliance status for today's required forms:
 * - DVIR (Daily Vehicle Inspection Report)
 * - Equipment Inspection
 * - JSA (Job Safety Analysis)
 * 
 * Designed for immediate glanceability - users should know their status in <1 second.
 * Quick action buttons enable one-tap navigation to submit missing forms.
 * 
 * UX Philosophy:
 * - Neutral completion checks with verdant status dots
 * - Ember outlines call attention to pending forms
 * - Time until cutoff creates healthy urgency without stress
 * - Weekend mode = celebratory, premium experience showing week accomplishments
 */

import { memo, useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Truck,
  Wrench,
  ClipboardCheck,
  ChevronRight,
  Sparkles,
  Shield,
  Sun,
  Trophy,
  Star,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { useComplianceQuery } from '../../hooks/queries/useComplianceQuery';
import { WidgetFrameTicks } from './WidgetHeader';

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
}

interface ComplianceData {
  dvir: boolean;
  equipment: boolean;
  jsa: boolean;
  loading: boolean;
  error: string | null;
}

interface WeekStats {
  dvirCount: number;
  equipmentCount: number;
  jsaCount: number;
  totalDays: number;
  perfectDays: number;
  loading: boolean;
}

interface TodayComplianceStatusProps {
  /** Theme variant for different dashboard contexts */
  theme?: 'emerald' | 'blue';
  /** Compact mode for smaller spaces */
  compact?: boolean;
  /** Callback when compliance state changes - used for QuickActions sync */
  onComplianceChange?: (dvir: boolean, equipment: boolean, jsa: boolean) => void;
}

// ============================================================================
// THEME CONFIG
// ============================================================================

const complianceTheme = {
  border: 'border-line-dark',
  bg: '#0B100D',
  headerBg: 'bg-surface-2',
  accent: 'text-bone-2',
  accentBg: 'bg-surface-2',
  accentBorder: 'border-line-dark',
  checkColor: 'text-bone',
  pendingColor: 'text-ember',
  pendingBg: 'bg-ember/10',
  pendingBorder: 'border-ember/50',
};
const themeConfig = { emerald: complianceTheme, blue: complianceTheme };

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getTimeUntilCutoff(): { hours: number; minutes: number; isPast: boolean } {
  const now = new Date();
  const chicagoNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  
  // Cutoff is 9:00 AM Chicago time
  const cutoff = new Date(chicagoNow);
  cutoff.setHours(9, 0, 0, 0);
  
  const diff = cutoff.getTime() - chicagoNow.getTime();
  const isPast = diff <= 0;
  
  const absDiff = Math.abs(diff);
  const hours = Math.floor(absDiff / (1000 * 60 * 60));
  const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));
  
  return { hours, minutes, isPast };
}

function isWeekend(): boolean {
  const now = new Date();
  const chicagoDate = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const day = chicagoDate.getDay();
  return day === 0 || day === 6; // Sunday or Saturday
}

function getWeekDateRange(): { startDate: string; endDate: string } {
  const now = new Date();
  const chicagoDate = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
  const day = chicagoDate.getDay();
  
  // Get Monday of this week (or last Monday if today is weekend)
  const monday = new Date(chicagoDate);
  const daysToSubtract = day === 0 ? 6 : day - 1;
  monday.setDate(chicagoDate.getDate() - daysToSubtract);
  
  // Get Friday of this week
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  
  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const dayNum = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${dayNum}`;
  };
  
  return {
    startDate: formatDate(monday),
    endDate: formatDate(friday),
  };
}

// ============================================================================
// WEEKEND MODE COMPONENT
// ============================================================================

interface WeekendModeProps {
  theme: typeof themeConfig.emerald;
  themeKey: 'emerald' | 'blue';
  userId: string;
}

const WeekendModeCard = memo(function WeekendModeCard({ theme, userId, firstName }: WeekendModeProps & { firstName?: string }) {
  const capsData = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !capsData.prefersReducedMotion && !capsData.isLowEnd;
  const [showStats, setShowStats] = useState(false);
  
  const [weekStats, setWeekStats] = useState<WeekStats>({
    dvirCount: 0,
    equipmentCount: 0,
    jsaCount: 0,
    totalDays: 5,
    perfectDays: 0,
    loading: true,
  });
  
  // Fetch week stats
  useEffect(() => {
    const fetchWeekStats = async () => {
      const { startDate, endDate } = getWeekDateRange();
      
      // Calculate day after endDate for proper JSA timestamp boundary
      const end = new Date(endDate);
      const dayAfterEnd = new Date(end);
      dayAfterEnd.setDate(dayAfterEnd.getDate() + 1);
      const dayAfterEndDate = dayAfterEnd.toISOString().slice(0, 10);
      
      try {
        const [dvirResult, equipmentResult, jsaResult] = await Promise.all([
          supabase
            .from('dvir_reports')
            .select('report_date')
            .eq('user_id', userId)
            .gte('report_date', startDate)
            .lte('report_date', endDate),
          supabase
            .from('daily_equipment_inspections')
            .select('inspection_date')
            .eq('user_id', userId)
            .gte('inspection_date', startDate)
            .lte('inspection_date', endDate),
          supabase
            .from('daily_jsa')
            .select('created_at')
            .eq('user_id', userId)
            .gte('created_at', `${startDate}T00:00:00`)
            .lt('created_at', `${dayAfterEndDate}T00:00:00`),
        ]);
        
        const dvirDates = new Set(dvirResult.data?.map((d: { report_date: string }) => d.report_date) || []);
        const equipmentDates = new Set(equipmentResult.data?.map((d: { inspection_date: string }) => d.inspection_date) || []);
        const jsaDates = new Set(jsaResult.data?.map((d: { created_at: string }) => d.created_at?.split('T')[0]) || []);
        
        // Calculate perfect days (all 3 forms submitted)
        const allDates = new Set([...dvirDates, ...equipmentDates, ...jsaDates]);
        let perfectDays = 0;
        allDates.forEach(date => {
          if (dvirDates.has(date) && equipmentDates.has(date) && jsaDates.has(date)) {
            perfectDays++;
          }
        });
        
        setWeekStats({
          dvirCount: dvirResult.data?.length || 0,
          equipmentCount: equipmentResult.data?.length || 0,
          jsaCount: jsaResult.data?.length || 0,
          totalDays: 5,
          perfectDays,
          loading: false,
        });
      } catch {
        setWeekStats(prev => ({ ...prev, loading: false }));
      }
    };
    
    fetchWeekStats();
  }, [userId]);
  
  const totalForms = weekStats.dvirCount + weekStats.equipmentCount + weekStats.jsaCount;
  const name = firstName || 'there';
  
  const borderColor = theme.border;

  // Personalized weekend messages based on performance
  const getMessage = useMemo(() => {
    if (weekStats.loading) return { title: 'Weekend Mode', subtitle: 'Loading your stats...' };
    
    if (weekStats.perfectDays === 5) {
      return { title: `Perfect week, ${name}! 🏆`, subtitle: 'All forms submitted every day. Incredible!' };
    }
    if (weekStats.perfectDays >= 3) {
      return { title: `Great week, ${name}!`, subtitle: `${weekStats.perfectDays} perfect days. Well done!` };
    }
    if (totalForms > 0) {
      return { title: `Enjoy your weekend!`, subtitle: `${totalForms} forms submitted this week.` };
    }
    return { title: 'Weekend Mode', subtitle: 'No forms required. See you Monday!' };
  }, [weekStats, totalForms, name]);
  
  return (
    <motion.div
      initial={enableAnimations ? { opacity: 1, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: enableAnimations ? 0.45 : 0.15 }}
      className={`relative min-w-0 rounded-none border ${borderColor}`}
      style={{
        background: theme.bg,
      }}
    >
      <WidgetFrameTicks />

      {/* Main content - Compact */}
      <div className="relative p-5">
        <div className="flex items-center justify-between gap-3">
          {/* Left: Icon + Message */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <motion.div 
              className={`w-10 h-10 rounded-none ${theme.accentBg} border ${theme.accentBorder} flex items-center justify-center flex-shrink-0`}
              animate={enableAnimations ? { rotate: [0, 5, 0] } : undefined}
              transition={{ duration: enableAnimations ? 0.45 : 0.15, ease: 'easeOut' }}
            >
              <Sun aria-hidden="true" className={`w-5 h-5 ${theme.accent}`} />
            </motion.div>
            
            <div className="min-w-0">
              <h3 className="type-novel break-words text-lg leading-tight text-bone">{getMessage.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-bone-2">{getMessage.subtitle}</p>
            </div>
          </div>
          
          {/* Right: Stats toggle (mobile-friendly) */}
          {!weekStats.loading && totalForms > 0 && (
            <button
              type="button"
              onClick={() => setShowStats(!showStats)}
              aria-label={showStats ? "Hide week stats" : "Show week stats"}
              aria-expanded={showStats}
              className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-none border px-2.5 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ${showStats ? 'border-ember bg-ember/10 text-ember' : 'border-line-dark bg-surface-2 text-bone hover:border-bone/40'}`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden />
              <span className="font-mono text-[11px] tabular-nums">{totalForms}</span>
              <ChevronRight className={`w-3 h-3 transition-transform motion-reduce:transition-none ${showStats ? 'rotate-90' : ''}`} aria-hidden />
            </button>
          )}
        </div>
        
        {/* Expandable stats section */}
        <AnimatePresence>
          {showStats && (
            <motion.div
              key="week-stats"
              initial={enableAnimations ? { height: 0, opacity: 0 } : { opacity: 0 }}
              animate={enableAnimations ? { height: 'auto', opacity: 1 } : { opacity: 1 }}
              exit={enableAnimations ? { height: 0, opacity: 0 } : { opacity: 0 }}
              transition={{ duration: enableAnimations ? 0.25 : 0.15 }}
              className="overflow-hidden"
            >
              <div className={`mt-4 flex flex-wrap items-center gap-2 border-t pt-4 ${borderColor}`}>
                <div className="flex items-center gap-1.5 border border-line-light bg-paper px-2 py-1.5">
                  <Truck aria-hidden="true" className="h-3 w-3 text-ink-2" />
                  <span className="font-mono text-[11px] tabular-nums text-ink">{weekStats.dvirCount}</span>
                </div>
                <div className="flex items-center gap-1.5 border border-line-light bg-paper px-2 py-1.5">
                  <Wrench aria-hidden="true" className="h-3 w-3 text-ink-2" />
                  <span className="font-mono text-[11px] tabular-nums text-ink">{weekStats.equipmentCount}</span>
                </div>
                <div className="flex items-center gap-1.5 border border-line-light bg-paper px-2 py-1.5">
                  <ClipboardCheck aria-hidden="true" className="h-3 w-3 text-ink-2" />
                  <span className="font-mono text-[11px] tabular-nums text-ink">{weekStats.jsaCount}</span>
                </div>
                {weekStats.perfectDays > 0 && (
                  <div className="flex items-center gap-1.5 border border-line-light bg-paper px-2 py-1.5">
                    <Star aria-hidden="true" className="h-3 w-3 text-ink-2" />
                    <span className="font-mono text-[11px] text-ink">{weekStats.perfectDays} perfect</span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
});

// ============================================================================
// COMPLIANCE ITEM COMPONENT
// ============================================================================

interface ComplianceItemProps {
  form: FormStatus;
  theme: typeof themeConfig.emerald;
  index: number;
}

const ComplianceItem = memo(function ComplianceItem({ form, theme, index }: ComplianceItemProps) {
  const capsData = useMemo(() => getDeviceCapabilities(), []);
  const Icon = form.icon;
  const prefersReducedMotion = capsData.prefersReducedMotion;
  
  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 1, x: -10 }}
      animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0 }}
      transition={prefersReducedMotion ? undefined : { delay: index * 0.05, duration: 0.3 }}
      className="flex min-h-11 items-center justify-between gap-2 border-b border-line-dark py-2 last:border-0"
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className={`
          w-8 h-8 rounded-none flex items-center justify-center flex-shrink-0
          ${form.submitted ? theme.accentBg : theme.pendingBg}
          ${form.submitted ? theme.accentBorder : theme.pendingBorder}
          border
        `}>
          <Icon aria-hidden="true" className={`w-3.5 h-3.5 ${form.submitted ? theme.checkColor : theme.pendingColor}`} />
        </div>
        <span className="min-w-0 break-words text-sm text-bone">
          {form.shortLabel}
        </span>
      </div>
      
      {form.submitted ? (
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="flex shrink-0 items-center gap-1.5 border border-line-dark bg-surface-2 px-2 py-1.5"
        >
          <CheckCircle2 aria-hidden="true" className={`w-4 h-4 ${theme.checkColor}`} />
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Done</span>
        </motion.div>
      ) : (
        <motion.div
          whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.95 }}
        >
          <Link
            to={form.formPath}
            className={`
              flex min-h-11 items-center gap-1 px-3 py-2 rounded-none
              ${theme.pendingBg} ${theme.pendingBorder} border
              hover:border-ember hover:bg-ember/15 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none
              group
            `}
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ember">Submit</span>
            <ChevronRight aria-hidden="true" className="h-3 w-3 text-ember motion-safe:group-hover:translate-x-0.5 transition-transform motion-reduce:transition-none" />
          </Link>
        </motion.div>
      )}
    </motion.div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function TodayComplianceStatusComponent({ 
  theme = 'emerald', 
  onComplianceChange,
}: TodayComplianceStatusProps) {
  const { user, fullName } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const themeStyles = themeConfig[theme];
  
  // Extract first name from full name
  const firstName = useMemo(() => {
    if (!fullName) return undefined;
    return fullName.split(' ')[0];
  }, [fullName]);
  
  // ARCH-016: Use useComplianceQuery hook instead of manual API calls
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

  // Build form status list
  const formStatuses: FormStatus[] = useMemo(() => [
    {
      type: 'dvir',
      label: 'Daily Vehicle Inspection',
      shortLabel: 'DVIR',
      icon: Truck,
      submitted: compliance.dvir,
      formPath: '/dashboard/forms/dvir',
    },
    {
      type: 'equipment',
      label: 'Equipment Inspection',
      shortLabel: 'Equipment',
      icon: Wrench,
      submitted: compliance.equipment,
      formPath: '/dashboard/forms/equipment-inspection',
    },
    {
      type: 'jsa',
      label: 'Job Safety Analysis',
      shortLabel: 'JSA',
      icon: ClipboardCheck,
      submitted: compliance.jsa,
      formPath: '/forms/jsa',
    },
  ], [compliance]);

  // Calculate overall status
  const completedCount = formStatuses.filter(f => f.submitted).length;
  const allComplete = completedCount === formStatuses.length;
  const timeUntilCutoff = getTimeUntilCutoff();
  const weekend = isWeekend();

  // Weekend - compact celebratory mode with week stats
  if (weekend && user?.id) {
    return (
      <WeekendModeCard
        theme={themeStyles}
        themeKey={theme}
        userId={user.id}
        firstName={firstName}
      />
    );
  }

  // Loading state
  if (compliance.loading) {
    return (
      <div 
        className={`relative min-w-0 rounded-none border ${themeStyles.border} p-5 motion-safe:animate-pulse`}
        style={{ background: themeStyles.bg }}
        role="status"
        aria-label="Loading today's compliance"
      >
        <WidgetFrameTicks />
        <div className="flex items-center gap-3 mb-3" aria-hidden="true">
          <div className="w-10 h-10 rounded-none bg-bone/15" />
          <div className="flex-1">
            <div className="h-4 w-32 bg-bone/20 mb-1" />
            <div className="h-3 w-24 bg-bone/15" />
          </div>
        </div>
        <div className="space-y-2" aria-hidden="true">
          {[1, 2, 3].map(i => (
            <div key={i} className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-none bg-bone/15" />
                <div className="h-3 w-16 bg-bone/20" />
              </div>
              <div className="h-5 w-12 bg-bone/15" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 1, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.45 }}
      className={`
        relative min-w-0 rounded-none border ${themeStyles.border}
      `}
      style={{ 
        background: themeStyles.bg,
      }}
    >
      <WidgetFrameTicks />
      
      {/* Header */}
      <div className={`px-5 py-4 ${themeStyles.headerBg} border-b border-line-dark`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <motion.div 
              className={`w-9 h-9 shrink-0 rounded-none ${themeStyles.accentBg} border ${themeStyles.accentBorder} flex items-center justify-center`}
              animate={allComplete && !prefersReducedMotion ? { scale: [1, 1.05, 1] } : undefined}
              transition={{ duration: prefersReducedMotion ? 0.15 : 0.45 }}
            >
              {allComplete ? (
                <Shield aria-hidden="true" className={`w-4.5 h-4.5 ${themeStyles.checkColor}`} />
              ) : (
                <Clock aria-hidden="true" className={`w-4.5 h-4.5 ${themeStyles.pendingColor}`} />
              )}
            </motion.div>
            <div>
              <h3 className="type-novel text-xl text-bone">Today's <span className="type-editorial-alt">Mission</span></h3>
              <p className="mt-1 font-mono text-[11px] leading-relaxed text-bone-2">
                {allComplete ? (
                  <span className="text-bone">All forms complete ✓</span>
                ) : (
                  <>
                    {completedCount}/{formStatuses.length} complete
                    {!timeUntilCutoff.isPast && (
                      <span className="ml-1 text-bone-2">
                        · {timeUntilCutoff.hours > 0 ? `${timeUntilCutoff.hours}h ` : ''}{timeUntilCutoff.minutes}m until 9 AM
                      </span>
                    )}
                  </>
                )}
              </p>
            </div>
          </div>
          
          {/* Progress indicator */}
          <div className="flex shrink-0 items-center gap-1.5 border border-line-dark bg-surface-2 px-2 py-1.5">
            {formStatuses.map((form, i) => (
              <motion.div
                key={form.type}
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, delay: prefersReducedMotion ? 0 : i * 0.07 }}
                className={`
                  w-2 h-2 rounded-full
                  ${form.submitted ? 'bg-verdant-500' : 'bg-bone/25'}
                `}
              />
            ))}
          </div>
        </div>
      </div>
      
      {compliance.error && (
        <p role="alert" className="mx-5 mt-4 flex items-start gap-2 border border-danger/40 bg-danger/10 p-3 text-sm text-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{compliance.error}</span>
        </p>
      )}

      {/* Form list */}
      <div className="px-5 py-2">
        {formStatuses.map((form, index) => (
          <ComplianceItem
            key={form.type}
            form={form}
            theme={themeStyles}
            index={index}
          />
        ))}
      </div>
      
      {/* All complete celebration */}
      <AnimatePresence>
        {allComplete && (
          <motion.div
            key="all-complete"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.15 : 0.25 }}
            className="px-5 pb-5"
          >
            <div className="flex items-start gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-3">
              <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-bone-2" />
              <span className="text-xs leading-relaxed text-bone">
                You're all set for today! Great job staying compliant.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export const TodayComplianceStatus = memo(TodayComplianceStatusComponent);
export default TodayComplianceStatus;
