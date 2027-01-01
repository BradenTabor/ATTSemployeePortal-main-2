/**
 * IncidentLoggingModal - OSHA-Compliant Safety Incident Logging Form
 *
 * Meets OSHA 300 Log and 301 Incident Report requirements.
 * Auto-generates case numbers and detects reportable incidents.
 * Auto-links incidents to matching risk predictions.
 *
 * Constants, types, data fetching, and CollapsibleSection extracted to ./incident/
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  X,
  AlertTriangle,
  Calendar,
  ChevronDown,
  Users,
  FileText,
  Check,
  Loader2,
  Search,
  Clock,
  Stethoscope,
  AlertCircle,
  Briefcase,
  Activity,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useModalOverlay } from "../../hooks/useModalOverlay";
import { useLogIncident, type IncidentFormData } from "../../hooks/queries/useRiskCalibration";
import { VoiceInputButton } from "../forms/VoiceInputButton";
import { FormSuccessCelebration } from "../forms/FormSuccessCelebration";
import { formToast } from "../../lib/formToast";
import { logger } from "../../lib/logger";
import {
  CollapsibleSection,
  useIncidentFormOptions,
  SEVERITY_OPTIONS,
  INCIDENT_TYPES,
  INJURY_ILLNESS_TYPES,
  BODY_PARTS,
  US_STATES,
  SEX_OPTIONS,
  CONTRIBUTING_FACTORS,
  INITIAL_FORM_STATE,
  INITIAL_DEMOGRAPHICS,
  type DemographicsState,
} from "./incident";

interface IncidentLoggingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const modalFrame = "relative rounded-none border border-line-dark bg-surface-1 text-bone font-body shadow-[0_24px_80px_rgba(0,0,0,0.55)] [&_button]:min-h-11 [&_button]:focus-visible:outline [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-ember [&_input]:accent-ember [&_input]:focus-visible:outline-ember [&_select]:focus-visible:outline-ember [&_textarea]:focus-visible:outline-ember";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export default function IncidentLoggingModal({ isOpen, onClose }: IncidentLoggingModalProps) {
  const reduceMotion = useReducedMotion();
  const modalTransition = { duration: reduceMotion ? 0.15 : 0.45, ease: [0.2, 0.7, 0.2, 1] as const };
  const logIncidentMutation = useLogIncident();

  // Form state
  const [formData, setFormData] = useState<IncidentFormData>(INITIAL_FORM_STATE);

  // Section visibility state
  const [openSections, setOpenSections] = useState({
    basic: true,
    traceability: true,
    classification: true,
    narrative: false,
    medical: false,
    daysTracking: false,
    employees: false,
    factors: false,
  });

  // Options from extracted hook
  const {
    workSites,
    jobs,
    crews,
    employees,
    filteredEmployees,
    isLoading: isLoadingOptions,
    employeeSearch,
    setEmployeeSearch,
  } = useIncidentFormOptions(isOpen);

  // Success celebration state
  const [showCelebration, setShowCelebration] = useState(false);
  const [submittedCaseNumber, setSubmittedCaseNumber] = useState<string | null>(null);
  const [showOshaWarning, setShowOshaWarning] = useState(false);

  const [demographics, setDemographics] = useState<DemographicsState>({ ...INITIAL_DEMOGRAPHICS });

  const closeOshaWarning = useCallback(() => setShowOshaWarning(false), []);
  const { modalRef, zIndex } = useModalOverlay({
    isOpen: isOpen && !showCelebration,
    onClose,
    zIndex: 50,
  });
  const { modalRef: warningRef, zIndex: warningZIndex } = useModalOverlay({
    isOpen: isOpen && showOshaWarning && !showCelebration,
    onClose: closeOshaWarning,
    zIndex: 60,
  });

  // Determine if this is an OSHA-recordable incident
  const isOshaRecordable = useMemo(() => {
    return ['recordable', 'lost_time', 'fatality'].includes(formData.severity);
  }, [formData.severity]);

  // Determine if this requires immediate OSHA reporting (8-24 hour)
  const requiresImmediateReport = useMemo(() => {
    if (formData.severity === 'fatality') return '8 hours';
    if (formData.hospitalized_overnight) return '24 hours';
    return null;
  }, [formData.severity, formData.hospitalized_overnight]);

  // Auto-expand sections based on severity (defer to avoid setState-in-effect lint)
  useEffect(() => {
    if (!isOshaRecordable) return;
    const id = requestAnimationFrame(() => {
      setOpenSections(prev => ({
        ...prev,
        narrative: true,
        medical: true,
        daysTracking: formData.severity === 'lost_time',
      }));
    });
    return () => cancelAnimationFrame(id);
  }, [isOshaRecordable, formData.severity]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    if (!formData.description.trim()) {
      alert('Please provide a description of the incident.');
      return;
    }

    // Validate OSHA-required fields for recordable incidents
    if (isOshaRecordable) {
      if (formData.body_parts_affected.length === 0) {
        alert('Please select at least one body part affected (required for OSHA recordable incidents).');
        return;
      }
      if (!formData.what_doing_before.trim()) {
        alert('Please describe what the employee was doing before the incident (required for OSHA 301).');
        return;
      }
    }

    // Show OSHA warning for reportable incidents
    if (requiresImmediateReport && !showOshaWarning) {
      setShowOshaWarning(true);
      return;
    }

    try {
      const payload = {
        ...formData,
        ...(isOshaRecordable && {
          employee_street_address: demographics.employee_street_address || null,
          employee_city: demographics.employee_city || null,
          employee_state: demographics.employee_state || null,
          employee_zip: demographics.employee_zip || null,
          employee_date_of_birth: demographics.employee_date_of_birth || null,
          employee_sex: demographics.employee_sex,
          privacy_case: demographics.privacy_case,
        }),
        ...(formData.severity === 'fatality' && {
          date_of_death: demographics.date_of_death || null,
        }),
      };
      const result = await logIncidentMutation.mutateAsync(payload as IncidentFormData);

      // Store case number for celebration
      setSubmittedCaseNumber(result.case_number);

      // Show celebration
      setShowCelebration(true);

      // Reset form
      setFormData(INITIAL_FORM_STATE);
      setDemographics({ ...INITIAL_DEMOGRAPHICS });
      setShowOshaWarning(false);
    } catch (error) {
      logger.error('Error logging incident:', error);
      formToast.error('Submission Failed', 'Failed to log incident. Please try again.');
    }
  };

  const handleCelebrationContinue = () => {
    setShowCelebration(false);
    setSubmittedCaseNumber(null);
    onClose();
  };

  const handleWorkSiteChange = (siteId: string) => {
    const site = workSites.find(s => s.id === siteId);
    setFormData(prev => ({
      ...prev,
      work_site_id: siteId || null,
      work_site_name: site?.name || null,
    }));
  };

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const toggleContributingFactor = (factor: string) => {
    setFormData(prev => ({
      ...prev,
      contributing_factors: prev.contributing_factors.includes(factor)
        ? prev.contributing_factors.filter(f => f !== factor)
        : [...prev.contributing_factors, factor],
    }));
  };

  const toggleBodyPart = (part: string) => {
    setFormData(prev => ({
      ...prev,
      body_parts_affected: prev.body_parts_affected.includes(part)
        ? prev.body_parts_affected.filter(p => p !== part)
        : [...prev.body_parts_affected, part],
    }));
  };

  const toggleInvolvedUser = (userId: string) => {
    setFormData(prev => ({
      ...prev,
      involved_user_ids: prev.involved_user_ids.includes(userId)
        ? prev.involved_user_ids.filter(id => id !== userId)
        : [...prev.involved_user_ids, userId],
    }));
  };

  return createPortal(
    <>
      {/* Success Celebration */}
      <FormSuccessCelebration
        isVisible={showCelebration}
        formType="incident"
        title="Incident Logged Successfully!"
        message={submittedCaseNumber
          ? `Case #${submittedCaseNumber} has been recorded. ${requiresImmediateReport ? `Remember: This incident must be reported to OSHA within ${requiresImmediateReport}.` : ''}`
          : "Thank you for reporting this safety incident. Your report helps us improve workplace safety and prevent future incidents."
        }
        onContinue={handleCelebrationContinue}
      />

      {/* OSHA Reporting Warning Modal */}
      <AnimatePresence>
        {isOpen && showOshaWarning && !showCelebration && (
          <motion.div
            key="osha-warning"
            style={{ zIndex: warningZIndex }}
            transition={modalTransition}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 flex items-center justify-center p-4 bg-void/[0.72]"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={modalTransition}
              ref={warningRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="osha-warning-title"
              className={cn("w-full max-w-md max-h-[90dvh] overflow-y-auto p-5", modalFrame)}
            >
              <FrameTicks />
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-none bg-danger/10 flex items-center justify-center flex-shrink-0">
                  <AlertCircle aria-hidden="true" className="w-5 h-5 text-danger" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 id="osha-warning-title" className="type-novel text-2xl font-semibold text-bone tracking-[-0.03em] mb-2">
                    OSHA Reporting Required
                  </h3>
                  <p className="text-sm text-bone-2 mb-3 leading-relaxed">
                    {formData.severity === 'fatality'
                      ? 'Fatalities must be reported to OSHA within 8 hours.'
                      : 'Hospitalizations must be reported to OSHA within 24 hours.'}
                  </p>
                  <p className="text-[13px] text-bone-2 mb-5 break-words font-mono tabular-nums [overflow-wrap:anywhere]">
                    1-800-321-OSHA (6742) &middot; osha.gov/opa/electronic-reporting
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setShowOshaWarning(false)}
                      className="flex-1 px-4 py-2.5 rounded-none text-sm font-medium bg-surface-2 text-bone-2 hover:bg-surface-3 border border-line-dark transition-colors motion-reduce:transition-none duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmit}
                      className="cta-ember cta-shape-leaf flex-1 px-3 py-2.5 text-sm font-semibold bg-ember text-void hover:bg-ember/90 transition-colors motion-reduce:transition-none duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    >
                      I Understand, Submit
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Modal */}
      <AnimatePresence>
        {isOpen && !showCelebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ zIndex }}
            transition={modalTransition}
            key="incident-form"
            className="fixed inset-0 flex items-center justify-center p-3 sm:p-4 bg-void/[0.72]"
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="incident-modal-title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={modalTransition}
              className={cn("w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden", modalFrame)}
            >
              <FrameTicks />
              {/* Header */}
              <div className={cn(
                "flex items-center justify-between gap-3 px-4 py-4 sm:px-6 border-b border-line-dark",
                "bg-surface-1"
              )}>
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-none bg-surface-2 sm:flex">
                    <AlertTriangle aria-hidden="true" className="w-4 h-4 text-bone-2" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h2 id="incident-modal-title" className="type-novel text-[clamp(1.5rem,5vw,2rem)] font-semibold text-bone leading-tight tracking-[-0.03em]">Log <span className="type-editorial-alt">Incident</span></h2>
                    <p className="order-first font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">OSHA 300/301 Compliant</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isOshaRecordable && (
                    <span className="text-[13px] font-semibold px-2 py-0.5 rounded-none bg-surface-2 text-bone-2">
                      Recordable
                    </span>
                  )}
                  <button
                    onClick={onClose}
                    className="min-w-11 p-2 rounded-none hover:bg-surface-3 text-bone-2 hover:text-bone transition-colors motion-reduce:transition-none duration-200"
                    aria-label="Close incident form"
                  >
                    <X aria-hidden="true" className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* OSHA Immediate Report Warning */}
              {requiresImmediateReport && (
                <div role="alert" className="px-4 py-3 sm:px-6 bg-danger/10 border-b border-danger/40">
                  <div className="flex items-center gap-2 text-danger">
                    <AlertCircle aria-hidden="true" className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="text-[13px] font-semibold tracking-wide">
                      OSHA notification required within {requiresImmediateReport}
                    </span>
                  </div>
                </div>
              )}

              {/* Form */}
              <form onSubmit={handleSubmit} noValidate className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
                {logIncidentMutation.isError && (
                  <div role="alert" className="mb-4 flex items-start gap-2 border-l border-danger bg-danger/10 p-3 text-[13px] leading-relaxed text-danger">
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Failed to log incident. Please try again.</span>
                  </div>
                )}
                <div className="space-y-4">

                  {/* ========== BASIC INFORMATION - COMPACT ========== */}
                  <CollapsibleSection
                    title="When & Where"
                    icon={<Calendar aria-hidden="true" className="w-3.5 h-3.5" />}
                    isOpen={openSections.basic}
                    onToggle={() => toggleSection('basic')}
                    required
                  >
                    <div className="grid min-w-0 grid-cols-1 gap-3 xs:grid-cols-2">
                      {/* Date */}
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Date *</label>
                        <div className="relative min-w-0"><input
                          type="date"
                          value={formData.incident_date}
                          onChange={(e) => setFormData(prev => ({ ...prev, incident_date: e.target.value }))}
                          max={new Date().toISOString().split('T')[0]}
                          required
                          className="!pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 w-full px-2.5 py-2 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        />
<Calendar aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                      {/* Time */}
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Time {isOshaRecordable && '*'}</label>
                        <div className="relative min-w-0"><input
                          type="time"
                          value={formData.incident_time || ''}
                          onChange={(e) => setFormData(prev => ({ ...prev, incident_time: e.target.value || null }))}
                          required={isOshaRecordable}
                          className="!pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 w-full px-2.5 py-2 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        />
<Clock aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                      {/* Work Site - Full Width */}
                      <div className="xs:col-span-2">
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">
                          Work Site {isOshaRecordable && '*'}
                        </label>
                        <div className="relative min-w-0"><select
                          value={formData.work_site_id || ""}
                          onChange={(e) => handleWorkSiteChange(e.target.value)}
                          required={isOshaRecordable}
                          className="appearance-none !pr-9 [color-scheme:light] min-h-11 min-w-0 w-full px-2.5 py-2 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        >
                          <option value="">Select site</option>
                          {workSites.map((site) => (
                            <option key={site.id} value={site.id}>{site.name}</option>
                          ))}
                        </select>
<ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                    </div>
                  </CollapsibleSection>

                  {/* ========== JOB / CREW / SUPERVISOR (Traceability) ========== */}
                  <CollapsibleSection
                    title="Job / Crew / Supervisor"
                    icon={<Briefcase aria-hidden="true" className="w-3.5 h-3.5" />}
                    isOpen={openSections.traceability}
                    onToggle={() => toggleSection('traceability')}
                  >
                    <p className="text-[13px] text-bone-2 mb-2">
                      Optional. Links incident to job and crew for insurer/regulator traceability.
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Job</label>
                        <div className="relative min-w-0"><select
                          value={formData.job_id || ""}
                          onChange={(e) => {
                            const jobId = e.target.value || null;
                            const job = jobs.find((j) => j.id === jobId);
                            setFormData((prev) => ({
                              ...prev,
                              job_id: jobId,
                              crew_id: job?.crew_id ?? prev.crew_id,
                            }));
                          }}
                          className="appearance-none !pr-9 [color-scheme:light] min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        >
                          <option value="">None</option>
                          {jobs.map((job) => (
                            <option key={job.id} value={job.id}>
                              {job.circuit || job.job_location || job.id.slice(0, 8)}
                              {job.start_date ? ` (${job.start_date})` : ""}
                            </option>
                          ))}
                        </select>
<ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Crew</label>
                        <div className="relative min-w-0"><select
                          value={formData.crew_id || ""}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, crew_id: e.target.value || null }))
                          }
                          className="appearance-none !pr-9 [color-scheme:light] min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        >
                          <option value="">None</option>
                          {crews.map((crew) => (
                            <option key={crew.id} value={crew.id}>{crew.name}</option>
                          ))}
                        </select>
<ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Supervisor</label>
                        <div className="relative min-w-0"><select
                          value={formData.supervisor_id || ""}
                          onChange={(e) =>
                            setFormData((prev) => ({ ...prev, supervisor_id: e.target.value || null }))
                          }
                          className="appearance-none !pr-9 [color-scheme:light] min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                        >
                          <option value="">None</option>
                          {employees
                            .filter(
                              (emp) =>
                                ["admin", "general_foreman", "foreman", "safety_officer"].includes(
                                  emp.role
                                )
                            )
                            .map((emp) => (
                              <option key={emp.user_id} value={emp.user_id}>
                                {emp.full_name ?? emp.user_id}
                              </option>
                            ))}
                        </select>
<ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                      </div>
                    </div>
                  </CollapsibleSection>

                  {/* ========== CLASSIFICATION - COMPACT ========== */}
                  <CollapsibleSection
                    title="Severity & Type"
                    icon={<Activity aria-hidden="true" className="w-3.5 h-3.5" />}
                    isOpen={openSections.classification}
                    onToggle={() => toggleSection('classification')}
                    required
                    badge={isOshaRecordable ? "OSHA" : undefined}
                    badgeColor="amber"
                  >
                    {/* Severity - Selection chips */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">Severity *</label>
                      <div className="flex flex-wrap gap-1.5">
                        {SEVERITY_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, severity: option.value }))}
                            aria-pressed={formData.severity === option.value}
                            className={cn(
                              "px-2 py-1 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none",
                              formData.severity === option.value
                                ? "bg-ember/10 border-ember text-ember"
                                : "bg-surface-2 border-line-dark text-bone-2 hover:border-line-dark"
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Incident Type - Compact */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">Type *</label>
                      <div className="flex flex-wrap gap-1.5">
                        {INCIDENT_TYPES.map((type) => (
                          <button
                            key={type.value}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, incident_type: type.value }))}
                            aria-pressed={formData.incident_type === type.value}
                            className={cn(
                              "px-2 py-1 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none",
                              formData.incident_type === type.value
                                ? "bg-ember/10 border-ember text-ember"
                                : "bg-surface-2 border-line-dark text-bone-2 hover:border-line-dark"
                            )}
                          >
                            {type.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Injury/Illness Type - Show only for recordable */}
                    {isOshaRecordable && (
                      <div>
                        <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">Injury/Illness *</label>
                        <div className="flex flex-wrap gap-1.5">
                          {INJURY_ILLNESS_TYPES.map((type) => (
                            <button
                              key={type.value}
                              type="button"
                              onClick={() => setFormData(prev => ({ ...prev, injury_illness_type: type.value }))}
                            aria-pressed={formData.injury_illness_type === type.value}
                              className={cn(
                                "px-2 py-1 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none",
                                formData.injury_illness_type === type.value
                                  ? "bg-ember/10 border-ember text-ember"
                                  : "bg-surface-2 border-line-dark text-bone-2 hover:border-line-dark"
                              )}
                            >
                              {type.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </CollapsibleSection>

                  {/* ========== NARRATIVE - COMPACT ========== */}
                  <CollapsibleSection
                    title="What Happened"
                    icon={<FileText aria-hidden="true" className="w-3.5 h-3.5" />}
                    isOpen={openSections.narrative}
                    onToggle={() => toggleSection('narrative')}
                    required
                  >
                    {/* Description */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Description *</label>
                      <div className="relative">
                        <textarea
                          value={formData.description}
                          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                          placeholder="What happened?"
                          rows={2}
                          required
                          className="min-h-11 min-w-0 w-full px-2 py-1.5 pr-14 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 resize-none placeholder:text-ink-2"
                        />
                        <div className="absolute right-1.5 top-1.5">
                          <VoiceInputButton
                            onTranscript={(text) => setFormData(prev => ({ ...prev, description: text }))}
                            currentValue={formData.description}
                            appendMode={true}
                            size="sm"
                            className="!min-h-11 !min-w-11 !rounded-none !bg-paper-2 !p-2 !text-ink focus-visible:!ring-ember"
                          />
                        </div>
                      </div>
                    </div>

                    {/* OSHA-required fields - Show only for recordable */}
                    {isOshaRecordable && (
                      <>
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Activity before incident *</label>
                          <input
                            type="text"
                            value={formData.what_doing_before}
                            onChange={(e) => setFormData(prev => ({ ...prev, what_doing_before: e.target.value }))}
                            placeholder="e.g., Climbing ladder"
                            required={isOshaRecordable}
                            className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Object/substance that caused harm *</label>
                          <input
                            type="text"
                            value={formData.object_substance_harmed}
                            onChange={(e) => setFormData(prev => ({ ...prev, object_substance_harmed: e.target.value }))}
                            placeholder="e.g., Chainsaw, branch, floor"
                            required={isOshaRecordable}
                            className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                        </div>
                      </>
                    )}

                    {/* Body Parts - Compact */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">
                        Body part(s) {isOshaRecordable && '*'}
                      </label>
                      <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto">
                        {BODY_PARTS.map((part) => (
                          <button
                            key={part.value}
                            type="button"
                            onClick={() => toggleBodyPart(part.value)}
                            aria-pressed={formData.body_parts_affected.includes(part.value)}
                            className={cn(
                              "px-1.5 py-0.5 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none",
                              formData.body_parts_affected.includes(part.value)
                                ? "bg-ember/10 border-ember text-ember"
                                : "bg-surface-2 border-line-dark text-bone-2 hover:border-line-dark"
                            )}
                          >
                            {part.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </CollapsibleSection>

                  {/* ========== MEDICAL - COMPACT ========== */}
                  <CollapsibleSection
                    title="Medical Treatment"
                    icon={<Stethoscope aria-hidden="true" className="w-3.5 h-3.5" />}
                    isOpen={openSections.medical}
                    onToggle={() => toggleSection('medical')}
                    badge={formData.hospitalized_overnight ? "24hr" : undefined}
                    badgeColor="red"
                  >
                    {/* Compact Toggles */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, emergency_room_treatment: !prev.emergency_room_treatment }))}
                            aria-pressed={formData.emergency_room_treatment}
                        className={cn(
                          "flex-1 px-2 py-2 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none text-center",
                          formData.emergency_room_treatment
                            ? "bg-ember/10 border-ember text-ember"
                            : "bg-surface-2 border-line-dark text-bone-2"
                        )}
                      >
                        {formData.emergency_room_treatment && <Check aria-hidden="true" className="w-3 h-3 inline mr-1" />}
                        ER Visit
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, hospitalized_overnight: !prev.hospitalized_overnight }))}
                            aria-pressed={formData.hospitalized_overnight}
                        className={cn(
                          "flex-1 px-2 py-2 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none text-center",
                          formData.hospitalized_overnight
                            ? "bg-ember/10 border-ember text-ember"
                            : "bg-surface-2 border-line-dark text-bone-2"
                        )}
                      >
                        {formData.hospitalized_overnight && <Check aria-hidden="true" className="w-3 h-3 inline mr-1" />}
                        Hospitalized
                      </button>
                    </div>

                    {/* Provider fields - Compact */}
                    {(formData.emergency_room_treatment || formData.hospitalized_overnight) && (
                      <div className="grid min-w-0 grid-cols-1 gap-3 xs:grid-cols-2">
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Physician</label>
                          <input
                            type="text"
                            value={formData.physician_name || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, physician_name: e.target.value || null }))}
                            placeholder="Dr. Name"
                            className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Facility</label>
                          <input
                            type="text"
                            value={formData.treatment_facility || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, treatment_facility: e.target.value || null }))}
                            placeholder="Hospital"
                            className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                        </div>
                      </div>
                    )}
                  </CollapsibleSection>

                  {/* ========== DAYS TRACKING (OSHA 300) - Only for Lost Time ========== */}
                  {['lost_time', 'recordable'].includes(formData.severity) && (
                    <CollapsibleSection
                      title="Days Away / Restricted Duty"
                      icon={<Clock aria-hidden="true" className="w-4 h-4" />}
                      isOpen={openSections.daysTracking}
                      onToggle={() => toggleSection('daysTracking')}
                      badge="OSHA 300"
                      badgeColor="amber"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">
                            Days Away From Work
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formData.days_away_from_work || ''}
                            onChange={(e) => setFormData(prev => ({
                              ...prev,
                              days_away_from_work: e.target.value ? parseInt(e.target.value) : null
                            }))}
                            placeholder="0"
                            className="min-h-11 min-w-0 w-full px-3 py-2.5 rounded-none bg-paper border border-line-light text-ink text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                          <p className="mt-1 text-[13px] text-bone-2">Calendar days (exclude day of injury)</p>
                        </div>
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">
                            Days of Restricted Duty
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={formData.days_restricted_duty || ''}
                            onChange={(e) => setFormData(prev => ({
                              ...prev,
                              days_restricted_duty: e.target.value ? parseInt(e.target.value) : null
                            }))}
                            placeholder="0"
                            className="min-h-11 min-w-0 w-full px-3 py-2.5 rounded-none bg-paper border border-line-light text-ink text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                          <p className="mt-1 text-[13px] text-bone-2">Days on light/modified duty</p>
                        </div>
                      </div>
                    </CollapsibleSection>
                  )}

                  {/* ========== EMPLOYEE INFORMATION (OSHA 300/301) ========== */}
                  <CollapsibleSection
                    title="Employee Information"
                    icon={<Users aria-hidden="true" className="w-4 h-4" />}
                    isOpen={openSections.employees}
                    onToggle={() => toggleSection('employees')}
                    badge={formData.involved_user_ids.length > 0 ? `${formData.involved_user_ids.length} selected` : undefined}
                  >
                    {/* Job Title & Time (OSHA 300/301) */}
                    {isOshaRecordable && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">
                            Employee Job Title *
                          </label>
                          <input
                            type="text"
                            value={formData.employee_job_title || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, employee_job_title: e.target.value || null }))}
                            placeholder="e.g., Tree Trimmer, Equipment Operator"
                            required={isOshaRecordable}
                            className="min-h-11 min-w-0 w-full px-3 py-2.5 rounded-none bg-paper border border-line-light text-ink text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1.5 block">
                            Time Began Work That Day
                          </label>
                          <div className="relative min-w-0"><input
                            type="time"
                            value={formData.time_began_work || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, time_began_work: e.target.value || null }))}
                            className="!pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 w-full px-3 py-2.5 rounded-none bg-paper border border-line-light text-ink text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                          />
<Clock aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                        </div>
                      </div>
                    )}

                    {/* Involved Employees */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-2 block">
                        Involved Employees
                      </label>
                      {isLoadingOptions ? (
                        <div className="flex items-center justify-center py-4 text-bone-2 rounded-none bg-surface-2 border border-line-dark">
                          <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin motion-reduce:animate-none mr-2" />
                          Loading employees...
                        </div>
                      ) : employees.length === 0 ? (
                        <div className="flex items-center justify-center py-4 text-bone-2 rounded-none bg-surface-2 border border-line-dark">
                          <Users aria-hidden="true" className="w-4 h-4 mr-2" />
                          No employees found
                        </div>
                      ) : (
                        <div className="overflow-hidden">
                          <div className="relative border-b border-line-dark">
                            <Search aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-bone-2" />
                            <input
                              type="text"
                              value={employeeSearch}
                              onChange={(e) => setEmployeeSearch(e.target.value)}
                              placeholder="Search employees..."
                              className="min-h-11 min-w-0 w-full pl-9 pr-3 py-2 bg-paper text-ink text-base sm:text-sm placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember"
                            />
                          </div>
                          <div className="max-h-40 overflow-y-auto p-2">
                            {filteredEmployees.length === 0 ? (
                              <p className="text-[13px] text-bone-2 text-center py-2">
                                No employees match "{employeeSearch}"
                              </p>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                {filteredEmployees.map((emp) => (
                                  <button
                                    key={emp.user_id}
                                    type="button"
                                    onClick={() => toggleInvolvedUser(emp.user_id)}
                            aria-pressed={formData.involved_user_ids.includes(emp.user_id)}
                                    className={cn(
                                      "px-2 py-1.5 rounded-none text-[13px] text-left transition-colors motion-reduce:transition-none truncate flex items-center gap-1",
                                      formData.involved_user_ids.includes(emp.user_id)
                                        ? "bg-ember/10 text-ember border border-ember"
                                        : "hover:bg-surface-3 text-bone-2 border border-transparent"
                                    )}
                                  >
                                    {formData.involved_user_ids.includes(emp.user_id) && (
                                      <Check aria-hidden="true" className="w-3 h-3 flex-shrink-0" />
                                    )}
                                    <span className="truncate">{emp.full_name}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* OSHA 301: Employee Demographics (recordable only) */}
                      {isOshaRecordable && (
                        <div className="space-y-3 pt-3 border-t border-line-dark">
                          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Employee Demographics (OSHA 301)</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="sm:col-span-2">
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Street Address</label>
                              <input
                                type="text"
                                autoComplete="street-address"
                                value={demographics.employee_street_address}
                                onChange={(e) => setDemographics((p) => ({ ...p, employee_street_address: e.target.value }))}
                                placeholder="123 Main St"
                                className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                              />
                            </div>
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">City</label>
                              <input
                                type="text"
                                autoComplete="address-level2"
                                value={demographics.employee_city}
                                onChange={(e) => setDemographics((p) => ({ ...p, employee_city: e.target.value }))}
                                placeholder="City"
                                className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                              />
                            </div>
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">State</label>
                              <div className="relative min-w-0"><select
                                autoComplete="address-level1"
                                value={demographics.employee_state}
                                onChange={(e) => setDemographics((p) => ({ ...p, employee_state: e.target.value }))}
                                className="appearance-none !pr-9 [color-scheme:light] min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                              >
                                <option value="">Select</option>
                                {US_STATES.map((s) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
<ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                            </div>
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">ZIP</label>
                              <input
                                type="text"
                                autoComplete="postal-code"
                                value={demographics.employee_zip}
                                onChange={(e) => setDemographics((p) => ({ ...p, employee_zip: e.target.value }))}
                                placeholder="ZIP"
                                className="min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200 placeholder:text-ink-2"
                              />
                            </div>
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Date of Birth</label>
                              <div className="relative min-w-0"><input
                                type="date"
                                autoComplete="bday"
                                value={demographics.employee_date_of_birth}
                                onChange={(e) => setDemographics((p) => ({ ...p, employee_date_of_birth: e.target.value }))}
                                className="!pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                              />
<Calendar aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                            </div>
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Sex</label>
                              <div className="flex flex-wrap gap-2">
                                {SEX_OPTIONS.map((opt) => (
                                  <label key={opt.value} className="flex min-h-11 items-center gap-2 text-sm text-bone-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name="employee_sex"
                                      value={opt.value}
                                      checked={demographics.employee_sex === opt.value}
                                      onChange={() => setDemographics((p) => ({ ...p, employee_sex: opt.value }))}
                                      className="rounded-none border-line-dark"
                                    />
                                    {opt.label}
                                  </label>
                                ))}
                              </div>
                            </div>
                          </div>
                          {formData.severity === 'fatality' && (
                            <div>
                              <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-1 block">Date of Death</label>
                              <div className="relative min-w-0"><input
                                type="date"
                                value={demographics.date_of_death}
                                onChange={(e) => setDemographics((p) => ({ ...p, date_of_death: e.target.value }))}
                                className="!pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 w-full px-2 py-1.5 rounded-none bg-paper border border-line-light text-ink text-base sm:text-sm focus:outline-none focus-visible:border-ember focus-visible:ring-2 focus-visible:ring-ember focus:bg-paper-2 transition-colors motion-reduce:transition-none duration-200"
                              />
<Calendar aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
</div>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id="privacy_case"
                              checked={demographics.privacy_case}
                              onChange={(e) => setDemographics((p) => ({ ...p, privacy_case: e.target.checked }))}
                              className="rounded-none border-line-dark"
                            />
                            <label htmlFor="privacy_case" className="flex min-h-11 items-center text-[13px] text-bone-2">
                              Privacy concern case — do not enter employee name on OSHA 300 Log (29 CFR 1904.12)
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </CollapsibleSection>

                  {/* ========== CONTRIBUTING FACTORS (Internal Use) ========== */}
                  <CollapsibleSection
                    title="Contributing Factors & Internal Analysis"
                    icon={<Briefcase aria-hidden="true" className="w-4 h-4" />}
                    isOpen={openSections.factors}
                    onToggle={() => toggleSection('factors')}
                  >
                    {/* Contributing Factors */}
                    <div>
                      <label className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 mb-2 block">Contributing Factors</label>
                      <div className="flex flex-wrap gap-2">
                        {CONTRIBUTING_FACTORS.map((factor) => (
                          <button
                            key={factor.value}
                            type="button"
                            onClick={() => toggleContributingFactor(factor.value)}
                            aria-pressed={formData.contributing_factors.includes(factor.value)}
                            className={cn(
                              "px-3 py-1.5 rounded-none text-[13px] font-medium border transition-colors motion-reduce:transition-none",
                              formData.contributing_factors.includes(factor.value)
                                ? "bg-ember/10 border-ember text-ember"
                                : "bg-surface-2 border-line-dark text-bone-2 hover:border-line-dark"
                            )}
                          >
                            {formData.contributing_factors.includes(factor.value) && (
                              <Check aria-hidden="true" className="w-3 h-3 inline mr-1" />
                            )}
                            {factor.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Preventable Toggle */}
                    <div className="flex items-center justify-between gap-3 border-t border-line-dark py-3">
                      <div>
                        <p className="text-[13px] font-semibold text-bone-2">Preventable Incident</p>
                        <p className="text-[13px] text-bone-2 mt-0.5">Could this have been prevented?</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, preventable: !prev.preventable }))}
                        role="switch"
                        aria-checked={formData.preventable}
                        aria-label="Preventable Incident"
                        className={cn(
                          "w-12 h-11 shrink-0 rounded-none border border-line-dark transition-colors relative",
                          formData.preventable ? "border-ember bg-ember/10 text-ember" : "bg-surface-2 text-bone-2"
                        )}
                      >
                        <div
                          className={cn(
                            "absolute top-3 w-4 h-4 rounded-none bg-current transition-transform motion-reduce:transition-none",
                            formData.preventable ? "left-7" : "left-1"
                          )}
                        />
                      </button>
                    </div>
                  </CollapsibleSection>

                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pt-4 border-t border-line-dark">
                  <div className="text-[13px] text-bone-2 font-medium">
                    {isOshaRecordable && (
                      <span className="flex items-center gap-1">
                        <AlertCircle aria-hidden="true" className="w-3 h-3" />
                        Case # auto-generated
                      </span>
                    )}
                  </div>
                  <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 rounded-none text-sm font-medium text-bone-2 hover:text-bone hover:bg-surface-3 transition-colors motion-reduce:transition-none duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      data-testid="incident-logging-submit"
                      disabled={logIncidentMutation.isPending || !formData.description.trim()}
                      className={cn(
                        "cta-ember cta-shape-leaf min-h-11 px-6 py-2.5 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none ",
                        "bg-ember text-void border border-ember",
                        "hover:bg-ember/90 hover:border-ember",
                        "disabled:bg-surface-3 disabled:text-bone-2 disabled:border-line-dark disabled:cursor-not-allowed disabled:shadow-none disabled:border-dashed",
                        "flex items-center gap-2",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                      )}
                    >
                      {logIncidentMutation.isPending ? (
                        <>
                          <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <AlertTriangle aria-hidden="true" className="w-4 h-4" />
                          Log Incident
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
