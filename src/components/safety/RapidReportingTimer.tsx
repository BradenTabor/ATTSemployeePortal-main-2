/**
 * RapidReportingTimer — OSHA 8/24hr countdown for unreported incidents
 *
 * Displays countdown cards for fatality (8hr) and hospitalization/amputation/eye loss (24hr).
 * OSHA phone: 1-800-321-OSHA (6742)
 * OSHA online: https://www.osha.gov/ords/ser/serform.html
 */

import { useUnreportedOshaEvents, useMarkAsReported, RapidReportingEvent } from '../../hooks/queries/useRapidReporting';
import { Loader2, Phone, ExternalLink } from 'lucide-react';
import { toast } from '../../lib/toast';
import { useDashboardCardTheme } from '../../contexts/dashboardCardTheme';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const OSHA_PHONE = '1-800-321-OSHA (6742)';
const OSHA_LINK = 'https://www.osha.gov/ords/ser/serform.html';

function formatTimeRemaining(event: RapidReportingEvent): string {
  if (event.urgency === 'overdue') {
    const overdueHours = event.elapsed_hours - event.deadline_hours;
    const h = Math.floor(overdueHours);
    const m = Math.floor((overdueHours % 1) * 60);
    const s = Math.floor(((overdueHours % 1) * 60 % 1) * 60);
    return `OVERDUE by ${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  const h = Math.floor(event.remaining_hours);
  const m = Math.floor((event.remaining_hours % 1) * 60);
  const s = Math.floor(((event.remaining_hours % 1) * 60 % 1) * 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} remaining`;
}

const URGENCY_STYLES: Record<RapidReportingEvent['urgency'], string> = {
  green: 'bg-surface-2 border-line-dark text-bone',
  yellow: 'bg-surface-2 border-line-dark text-bone',
  red: 'bg-danger/10 border-danger/40 text-danger',
  overdue: 'bg-danger/10 border-danger/40 text-danger',
};

export default function RapidReportingTimer() {
  const { cardClass } = useDashboardCardTheme();
  const { data: events, isLoading } = useUnreportedOshaEvents();
  const markAsReported = useMarkAsReported();

  if (isLoading) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`} role="status" aria-label="Loading rapid reporting status">
        <FrameTicks />
        <div className="flex items-center justify-center py-6 text-bone-2">
          <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none" />
        </div>
      </div>
    );
  }

  if (!events || events.length === 0) return null;

  const handleMarkReported = async (incidentId: string) => {
    try {
      await markAsReported.mutateAsync(incidentId);
      toast.success('Marked as reported to OSHA');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Failed to mark as reported');
    }
  };

  return (
    <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none p-5`} role="region" aria-label="OSHA rapid reporting deadlines">
      <FrameTicks />
      <div className="space-y-4">
      {events.map((event) => (
        <div
          key={event.id}
          className={`min-w-0 rounded-none border p-4 ${URGENCY_STYLES[event.urgency]}`}
        >
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="font-mono text-[11px] uppercase tracking-wide">{event.case_number}</span>
            <span className="px-2 py-1 rounded-none border border-current font-mono text-[11px] capitalize">
              {event.severity.replace('_', ' ')}
            </span>
          </div>
          <p className="type-novel break-words text-[clamp(1.125rem,4vw,1.5rem)] mb-3 tabular-nums">
            {formatTimeRemaining(event)}
          </p>
          <div className="flex flex-wrap gap-2 mb-3 text-sm">
            <a
              href={`tel:+1-800-321-6742`}
              className="min-h-11 inline-flex items-center gap-1 underline hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-none"
              aria-label={`Call OSHA: ${OSHA_PHONE}`}
            >
              <Phone className="w-4 h-4" />
              {OSHA_PHONE}
            </a>
            <a
              href={OSHA_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-11 inline-flex items-center gap-1 underline hover:no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-current rounded-none"
              aria-label="OSHA online reporting form (opens in new tab)"
            >
              <ExternalLink className="w-4 h-4" />
              Online reporting
            </a>
          </div>
          <button
            type="button"
            onClick={() => handleMarkReported(event.id)}
            disabled={markAsReported.isPending}
            className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            {markAsReported.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
            ) : null}
            Mark as Reported to OSHA
          </button>
        </div>
      ))}
      </div>
    </div>
  );
}
