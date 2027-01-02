/**
 * OSHA 300A Posting Reminder.
 * Shows banner Feb 1–Apr 30; "Mark as Posted" or confirmation.
 */

import { useMemo } from 'react';
import { format, getDate, getMonth } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { use300ACertification, useMark300APosted } from '../../hooks/queries/useOSHA300A';
import { Loader2 } from 'lucide-react';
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

const POSTING_START_MONTH = 1; // February
const POSTING_START_DAY = 1;
const POSTING_END_MONTH = 4; // April
const POSTING_END_DAY = 30;

function isPostingPeriod(now: Date): boolean {
  const month = getMonth(now);
  const day = getDate(now);
  if (month < POSTING_START_MONTH) return false;
  if (month > POSTING_END_MONTH) return false;
  if (month === POSTING_START_MONTH && day < POSTING_START_DAY) return false;
  if (month === POSTING_END_MONTH && day > POSTING_END_DAY) return false;
  return true;
}

function getPostingYear(now: Date): number {
  const year = now.getFullYear();
  if (getMonth(now) < 6) return year - 1;
  return year;
}

export default function PostingReminder() {
  const { cardClass } = useDashboardCardTheme();
  const now = useMemo(() => toZonedTime(new Date(), 'America/Chicago'), []);
  const postingYear = useMemo(() => getPostingYear(now), [now]);
  const inPostingPeriod = useMemo(() => isPostingPeriod(now), [now]);

  const { data: certification, isLoading } = use300ACertification(postingYear);
  const markPosted = useMark300APosted(postingYear);

  if (!inPostingPeriod) return null;

  if (isLoading) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none border-line-dark px-4 py-3 text-sm text-bone flex items-center gap-2`}>
        <FrameTicks />
        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none shrink-0" aria-hidden />
        Checking 300A status...
      </div>
    );
  }

  if (!certification) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none border-line-dark px-5 py-4 text-sm`}>
        <FrameTicks />
        <strong className="text-bone">300A for {postingYear} has not been certified yet.</strong>
        <p className="mt-1 text-bone text-xs">
          Certify the OSHA 300A Summary before posting. Post Feb 1–Apr 30.
        </p>
      </div>
    );
  }

  if (certification.posted_date) {
    return (
      <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none border-line-dark px-5 py-4 text-sm text-bone`}>
        <FrameTicks />
        300A posted on {format(new Date(certification.posted_date), 'MMM d, yyyy')}.
      </div>
    );
  }

  return (
    <div className={`${cardClass} relative min-w-0 !rounded-none !border !border-line-dark !bg-none !bg-surface-1 !text-bone !shadow-none !backdrop-blur-none border-line-dark px-5 py-4 text-sm text-bone`}>
        <FrameTicks />
      <p>
        OSHA 300A Summary for {postingYear} must be posted in a conspicuous location. Has it been posted?
      </p>
      <button
        type="button"
        onClick={() => markPosted.mutate(format(now, 'yyyy-MM-dd'))}
        disabled={markPosted.isPending}
        className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold disabled:border-dashed focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none mt-4"
      >
        {markPosted.isPending ? <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" /> : null}
        Mark as Posted
      </button>
    </div>
  );
}
