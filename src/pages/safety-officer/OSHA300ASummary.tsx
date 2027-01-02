/**
 * OSHA 300A Annual Summary page.
 * Year selector, summary from RPC, certify modal, PDF/CSV export.
 */

import { useState, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronLeft, FileDown, FileSpreadsheet, Check, Loader2, FileX2 } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useOSHA300ASummary, useCertify300A, use300ACertification } from '../../hooks/queries/useOSHA300A';
import { SignaturePad } from '../../components/forms/SignaturePad';
import { format } from 'date-fns';
import { logger } from '../../lib/logger';
import { toZonedTime } from 'date-fns-tz';
import { exportOsha300Csv, exportOSHA300AITA, exportOSHA300ITA } from '../../lib/osha300Export';
import type { OSHA300ASummary as SummaryType } from '../../types/osha300a';
import { Z } from "@/lib/zIndex";

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => CURRENT_YEAR - 1 - i);

const PAPER = 'relative rounded-none border border-line-light bg-paper p-5 text-ink sm:p-6';
const INPUT_CLASS = "w-full min-w-0 min-h-11 rounded-none border border-line-light bg-paper px-3.5 py-2.5 text-base text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus:border-ember transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed disabled:text-ink-2 [color-scheme:light]";
const BTN_SECONDARY = "inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-3 hover:border-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed";
const BTN_PRIMARY = "cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ember transition-colors duration-150 motion-reduce:transition-none disabled:!transform-none disabled:!bg-surface-2 disabled:!border-line-dark disabled:border-dashed disabled:!text-bone-2 disabled:cursor-not-allowed";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function generate300APdf(summary: SummaryType, certifiedBy: string, certifiedTitle: string, certifiedAt: string) {
  import('jspdf').then(({ jsPDF }) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
    let y = 40;
    doc.setFontSize(16);
    doc.text('OSHA 300A - Summary of Work-Related Injuries and Illnesses', 40, y);
    y += 24;
    doc.setFontSize(12);
    doc.text(`Establishment Year: ${summary.year}`, 40, y);
    y += 20;
    doc.setFontSize(10);
    const rows = [
      ['Total number of cases', String(summary.total_recordable_cases)],
      ['Cases with days away from work', String(summary.cases_days_away)],
      ['Cases with job transfer or restriction', String(summary.cases_job_transfer)],
      ['Other recordable cases', String(summary.other_recordable)],
      ['Total days away from work', String(summary.total_days_away)],
      ['Total days of job transfer or restriction', String(summary.total_days_restricted)],
      ['Injury total', String(summary.total_injuries)],
      ['Illness total', String(summary.total_illnesses)],
      ['Death', String(summary.death_count)],
    ];
    rows.forEach(([label, val]) => {
      doc.text(`${label}:`, 40, y);
      doc.text(val, 280, y);
      y += 16;
    });
    if (summary.total_employees_avg != null) {
      doc.text(`Average number of employees: ${summary.total_employees_avg}`, 40, y);
      y += 16;
    }
    if (summary.total_hours_worked != null) {
      doc.text(`Total hours worked by all employees: ${summary.total_hours_worked}`, 40, y);
      y += 24;
    }
    doc.text(`Certified by: ${certifiedBy}, ${certifiedTitle}`, 40, y);
    y += 16;
    doc.text(`Date: ${certifiedAt}`, 40, y);
    doc.save(`OSHA-300A-Summary-${summary.year}.pdf`);
  });
}

export default function OSHA300ASummaryPage() {
  const [year, setYear] = useState(CURRENT_YEAR - 1);
  const [totalEmployees, setTotalEmployees] = useState<string>('');
  const [totalHours, setTotalHours] = useState<string>('');
  const [showCertifyModal, setShowCertifyModal] = useState(false);
  const [certName, setCertName] = useState('');
  const [certTitle, setCertTitle] = useState('');
  const [certDate, setCertDate] = useState(format(toZonedTime(new Date(), 'America/Chicago'), 'yyyy-MM-dd'));
  const [signaturePath, setSignaturePath] = useState('');
  const [certifyConfirmed, setCertifyConfirmed] = useState(false);

  const { data: summary, isLoading: summaryLoading } = useOSHA300ASummary(year);
  const { data: certification, isLoading: certLoading } = use300ACertification(year);
  const certifyMutation = useCertify300A();

  const summaryWithManual = useMemo(() => {
    if (!summary) return null;
    const emp = totalEmployees ? parseFloat(totalEmployees) : null;
    const hrs = totalHours ? parseFloat(totalHours) : null;
    return {
      ...summary,
      total_employees_avg: emp ?? summary.total_employees_avg,
      total_hours_worked: hrs ?? summary.total_hours_worked,
    };
  }, [summary, totalEmployees, totalHours]);

  const handleCertify = async () => {
    if (!summaryWithManual || !certName.trim() || !certTitle.trim() || !signaturePath || !certifyConfirmed) return;
    try {
      await certifyMutation.mutateAsync({
        year,
        certified_by_name: certName.trim(),
        certified_by_title: certTitle.trim(),
        certified_at: new Date(certDate).toISOString(),
        signature: signaturePath,
        total_employees_avg: totalEmployees ? parseFloat(totalEmployees) : null,
        total_hours_worked: totalHours ? parseFloat(totalHours) : null,
        summary_data: summaryWithManual,
      });
      setShowCertifyModal(false);
      setCertName('');
      setCertTitle('');
      setSignaturePath('');
      setCertifyConfirmed(false);
    } catch (e) {
      logger.error('[OSHA300ASummary] Certify failed', e);
    }
  };

  const handlePdfExport = () => {
    if (!summaryWithManual || !certification) return;
    generate300APdf(
      summaryWithManual,
      certification.certified_by_name,
      certification.certified_by_title,
      format(new Date(certification.certified_at), 'yyyy-MM-dd')
    );
  };

  const handleCsvExport = async () => {
    await exportOsha300Csv();
  };

  const canCertify = certification == null && summaryWithManual && certName.trim() && certTitle.trim() && signaturePath && certifyConfirmed;

  const closeCertifyModal = useCallback(() => setShowCertifyModal(false), []);

  useEffect(() => {
    if (!showCertifyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCertifyModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCertifyModal, closeCertifyModal]);

  return (
    <DashboardLayout title="OSHA 300A Annual Summary" pageHeading>
      <div className="relative mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-20 pt-4 text-bone sm:px-8">
        <Link
          to="/safety-officer-dashboard"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-bone-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none mb-4"
        >
          <ChevronLeft className="w-4 h-4 flex-shrink-0" aria-hidden />
          Back to Safety Officer Dashboard
        </Link>

        <p className="type-instrument mb-2 text-bone-2" aria-hidden>
          Annual summary
        </p>
        <h1 className="type-novel mb-3 text-[clamp(2rem,4.5vw,3.5rem)] text-bone">OSHA 300A Annual <span className="type-editorial-alt">Summary</span></h1>
        <p className="text-sm text-bone-2 leading-relaxed mb-6 max-w-[68ch]">
          Summary of work-related injuries and illnesses. 300A must be posted Feb 1–Apr 30 each year.
        </p>

        {/* Year selector */}
        <div className={`${PAPER} mb-6`}>
          <FrameTicks />
          <label htmlFor="osha-300a-year" className="block text-[11px] text-ink-2 uppercase mb-2 font-mono font-medium tracking-[0.12em]">
            Reporting year
          </label>
          <div className="relative max-w-[180px]">
          <select
            id="osha-300a-year"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10))}
            className={`${INPUT_CLASS} appearance-none pr-9`}
            aria-describedby="year-desc"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
          </div>
          <p id="year-desc" className="text-xs text-ink-2 mt-1.5">Prior calendar year for the summary.</p>
        </div>

        {summaryLoading || certLoading ? (
          <div
            className="relative flex min-h-[200px] flex-col items-center justify-center gap-3 border border-line-dark bg-surface-1 p-6 text-bone-2"
            aria-busy="true"
            aria-live="polite"
          >
            <div className="grid w-full max-w-md grid-cols-2 gap-3" aria-hidden><span className="h-16 bg-bone/15" /><span className="h-16 bg-bone/15" /><span className="h-8 bg-bone/10" /><span className="h-8 bg-bone/10" /></div>
            <span className="text-sm">Loading summary…</span>
          </div>
        ) : summaryWithManual ? (
          <div className="space-y-6">
            {/* Summary data card */}
            <div className={PAPER}>
              <FrameTicks />
              <h2 className="text-[11px] text-ink-2 uppercase mb-2 px-4 pt-3 font-mono font-medium tracking-[0.12em]">Summary (from incident data)</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 text-sm">
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Total recordable cases</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.total_recordable_cases}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Cases with days away</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.cases_days_away}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Cases with job transfer</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.cases_job_transfer}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Other recordable</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.other_recordable}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Total days away</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.total_days_away}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Total days restricted</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.total_days_restricted}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Injuries</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.total_injuries}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 border-b border-line-light"><dt className="text-ink-2 text-xs">Illnesses</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.total_illnesses}</dd></div>
                <div className="flex items-baseline justify-between gap-4 px-4 py-3 sm:col-span-2"><dt className="text-ink-2 text-xs">Deaths</dt><dd className="text-ink font-medium font-mono tabular-nums">{summaryWithManual.death_count}</dd></div>
              </dl>
            </div>

            {/* Manual entry: employees & hours */}
            <div className={PAPER}>
              <FrameTicks />
              <h2 className="type-instrument mb-4 text-ink-2">Optional (for certification)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="total-employees" className="type-instrument block text-ink-2 mb-2">Total employees (average)</label>
                  <input
                    id="total-employees"
                    type="number"
                    min="0"
                    value={totalEmployees}
                    onChange={(e) => setTotalEmployees(e.target.value)}
                    placeholder="Manual entry"
                    disabled={!!certification}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="total-hours" className="type-instrument block text-ink-2 mb-2">Total hours worked</label>
                  <input
                    id="total-hours"
                    type="number"
                    min="0"
                    value={totalHours}
                    onChange={(e) => setTotalHours(e.target.value)}
                    placeholder="Manual entry"
                    disabled={!!certification}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            {certification ? (
              <div className={PAPER}>
                <FrameTicks />
                <div className="flex items-center gap-2 text-ink mb-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-verdant-500" aria-hidden />
                  <Check className="w-5 h-5 flex-shrink-0" aria-hidden />
                  <span className="font-semibold text-ink">Certified</span>
                </div>
                <p className="text-sm text-ink-2 leading-relaxed">
                  Certified by {certification.certified_by_name}, {certification.certified_by_title} on{' '}
                  {format(new Date(certification.certified_at), 'MMM d, yyyy')}.
                  {certification.posted_date && (
                    <> Posted on {format(new Date(certification.posted_date), 'MMM d, yyyy')}.</>
                  )}
                </p>
                <p className="text-xs text-ink-2 mt-2">Exports</p>
                <div className="flex flex-wrap gap-3 mt-2">
                  <button type="button" onClick={handlePdfExport} className={BTN_SECONDARY}>
                    <FileDown className="w-4 h-4" aria-hidden />
                    Export PDF
                  </button>
                  <button type="button" onClick={() => summaryWithManual && exportOSHA300AITA(year, summaryWithManual)} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300A ITA CSV
                  </button>
                  <button type="button" onClick={() => exportOSHA300ITA(undefined, year)} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300/301 ITA CSV
                  </button>
                  <button type="button" onClick={handleCsvExport} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300 Log CSV
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowCertifyModal(true)}
                  className={BTN_PRIMARY}
                >
                  <Check className="w-5 h-5" aria-hidden />
                  Certify 300A
                </button>
                <div className="flex flex-wrap gap-3">
                  <button type="button" onClick={() => summaryWithManual && exportOSHA300AITA(year, summaryWithManual)} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300A ITA CSV
                  </button>
                  <button type="button" onClick={() => exportOSHA300ITA(undefined, year)} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300/301 ITA CSV
                  </button>
                  <button type="button" onClick={handleCsvExport} className={BTN_SECONDARY}>
                    <FileSpreadsheet className="w-4 h-4" aria-hidden />
                    300 Log CSV
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className={`${PAPER} flex flex-col items-center justify-center py-12 px-4 text-center`} role="status">
            <FileX2 className="w-10 h-10 text-ink-2 mb-3" aria-hidden />
            <p className="text-sm font-medium text-ink-2">No data for selected year</p>
            <p className="text-xs text-ink-2 mt-1 max-w-sm">There are no recordable incidents for this reporting year. Choose another year or add incident data to generate a summary.</p>
          </div>
        )}

        {showCertifyModal &&
          typeof document !== 'undefined' &&
          createPortal(
            <div style={{ zIndex: Z.modal }}
              className="fixed inset-0 flex items-center justify-center bg-void/80 p-5"
              role="dialog"
              aria-modal="true"
              aria-labelledby="certify-modal-title"
              onClick={(e) => e.target === e.currentTarget && closeCertifyModal()}
            >
              <div
                className={`w-full max-w-md ${PAPER} p-6 max-h-[90vh] overflow-y-auto`}
                onClick={(e) => e.stopPropagation()}
              >
                <FrameTicks />
                <h3 id="certify-modal-title" className="type-novel mb-4 text-2xl text-ink">Certify OSHA 300A</h3>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="cert-name" className="type-instrument block text-ink-2 mb-1">Executive name</label>
                    <input
                      id="cert-name"
                      type="text"
                      value={certName}
                      onChange={(e) => setCertName(e.target.value)}
                      placeholder="Full name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="cert-title" className="type-instrument block text-ink-2 mb-1">Title</label>
                    <input
                      id="cert-title"
                      type="text"
                      value={certTitle}
                      onChange={(e) => setCertTitle(e.target.value)}
                      placeholder="e.g., Company Executive"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="cert-date" className="type-instrument block text-ink-2 mb-1">Certification date</label>
                    <div className="relative">
                      <input
                        id="cert-date"
                        type="date"
                        value={certDate}
                        onChange={(e) => setCertDate(e.target.value)}
                        className={`${INPUT_CLASS} pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0`}
                      />
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
                    </div>
                  </div>
                  <div>
                    <SignaturePad
                      value={signaturePath}
                      onChange={setSignaturePath}
                      formType="jsa"
                      required
                    />
                  </div>
                  <label className="flex min-h-11 items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={certifyConfirmed}
                      onChange={(e) => setCertifyConfirmed(e.target.checked)}
                      className="mt-1 h-4 w-4 shrink-0 rounded-none border-line-light bg-paper accent-ember focus-visible:ring-2 focus-visible:ring-ember"
                    />
                    <span className="text-sm text-ink-2 leading-relaxed">
                      I certify that I have examined the OSHA 300 Log and that to the best of my knowledge the annual summary is correct and complete.
                    </span>
                  </label>
                </div>
                <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line-light pt-4 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeCertifyModal}
                    className={`flex-1 min-h-[44px] rounded-none font-medium ${BTN_SECONDARY}`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCertify}
                    disabled={!canCertify || certifyMutation.isPending}
                    className={`${BTN_PRIMARY} flex-1`}
                  >
                    {certifyMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
                    Certify
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}
      </div>
    </DashboardLayout>
  );
}
