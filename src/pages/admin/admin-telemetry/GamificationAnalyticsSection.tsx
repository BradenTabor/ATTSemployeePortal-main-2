import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Flag,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useCaptureBaselineCohort,
  useGamificationAdminMetrics,
  useGamificationProgramSettings,
} from '@/hooks/gamification';
import { GamificationProgramAdminSection } from './GamificationProgramAdminSection';
import { SectionInfo, TelemetryFrameTicks } from './SectionInfo';

const PANEL = 'relative min-w-0 rounded-none border border-line-dark bg-surface-1 p-3 text-bone sm:p-4';
const BUTTON = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm font-medium text-bone transition-colors hover:border-bone/50 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none';

interface StatBoxProps {
  label: string;
  value: string | number;
  subValue?: string;
  color?: 'emerald' | 'amber' | 'blue' | 'purple' | 'red';
}

function StatBox({ label, value, subValue, color = 'emerald' }: StatBoxProps) {
  return (
    <div className={cn(PANEL, 'bg-surface-2', color === 'red' && 'border-danger/40')}>
      <TelemetryFrameTicks />
      <span className="block font-mono text-[11px] uppercase tracking-[0.1em] text-bone-2">{label}</span>
      <p className={cn('type-numeric mt-2 break-words text-base sm:text-xl', color === 'red' ? 'text-red-200' : 'text-bone')}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
      {subValue && <p className="mt-2 text-sm text-bone-2">{subValue}</p>}
    </div>
  );
}

function TrendBadge({ current, prior }: { current: number; prior: number }) {
  if (prior === 0 && current === 0) {
    return <span className="text-sm text-bone-2">—</span>;
  }
  const up = current >= prior;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-medium text-bone-2">
      {up ? <TrendingUp className="w-3 h-3" aria-hidden /> : <TrendingDown className="w-3 h-3" aria-hidden />}
      {prior > 0 ? `${Math.round(((current - prior) / prior) * 100)}%` : 'new'}
    </span>
  );
}

interface GamificationAnalyticsSectionProps {
  days: number;
}

export function GamificationAnalyticsSection({ days }: GamificationAnalyticsSectionProps) {
  const { data, isLoading, error, refetch, isRefetching } = useGamificationAdminMetrics(days);
  const { data: programSettings } = useGamificationProgramSettings();
  const captureMutation = useCaptureBaselineCohort();

  const longTail = data?.longTailActivation;
  const baselineReady = longTail?.status === 'ready';
  const missingHire = data?.hireDatePrecondition.missingCount ?? 0;

  return (
    <motion.section initial={false} className="min-w-0 space-y-3 [overflow-wrap:anywhere] sm:space-y-4">
      <div className="relative flex min-w-0 flex-col gap-3 border-b border-line-dark pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <Award className="w-4 h-4 sm:w-5 sm:h-5 text-bone" aria-hidden />
          <div>
            <h2 className="font-display text-lg font-semibold text-bone sm:text-xl">Gamification Program</h2>
            <p className="text-sm leading-relaxed text-bone-2">
              Long-tail activation, engagement, and launch readiness
            </p>
          </div>
          <SectionInfo tone="amber" title="Gamification Program">
            <p>The points &amp; rewards program for field workers. These metrics show whether it's driving real engagement and safe behavior — and whether it's healthy to launch.</p>
            <p>
              <b>Session users</b> = distinct people active in the window.
              <b> Active days</b> and <b>Active weeks</b> count person-days and person-weeks of
              activity (one person active on 3 days = 3 active days).
            </p>
          </SectionInfo>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isRefetching}
          className={cn(BUTTON, "w-full shrink-0 sm:w-auto")}
        >
          Refresh metrics
        </button>
      </div>

      {programSettings && (
        <div className={cn(PANEL, "text-sm leading-relaxed")}>
          <TelemetryFrameTicks />
          <span className="text-bone font-medium">Program owners: </span>
          {programSettings.programOwnerUserId ?? 'not set'}
          {programSettings.programBackupUserId ? ` · backup ${programSettings.programBackupUserId}` : ''}
          <span className="block mt-1 text-bone-2">
            Season-needs-campaign nudge fires to the program owner when Phase 2 is live and a scheduled season lacks an activated campaign.
          </span>
        </div>
      )}

      {isLoading ? (
        <div role="status" aria-label="Loading gamification metrics" className="space-y-3 motion-safe:animate-pulse">
          <div className={cn(PANEL, 'space-y-3')}>
            <TelemetryFrameTicks />
            <div className="h-5 w-40 bg-bone/20" />
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((item) => <div key={item} className="h-24 border border-line-dark bg-bone/10" />)}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((item) => <div key={item} className="h-28 border border-line-dark bg-bone/10" />)}
          </div>
          <div className={cn(PANEL, 'space-y-3')}>
            <TelemetryFrameTicks />
            <div className="h-5 w-36 bg-bone/20" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[0, 1, 2].map((item) => <div key={item} className="h-11 border border-line-dark bg-bone/10" />)}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[0, 1].map((item) => <div key={item} className="h-36 border border-line-dark bg-bone/10" />)}
          </div>
        </div>
      ) : error ? (
        <div className={cn(PANEL, "border-danger/50 text-sm text-red-200")} role="alert">
          <TelemetryFrameTicks />
          {error.message}
        </div>
      ) : data ? (
        <>
          {missingHire > 0 && (
            <div className={cn(PANEL, "border-amber/50")} role="alert">
              <TelemetryFrameTicks />
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-bone shrink-0 mt-0.5" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-bone">
                    {missingHire} real user{missingHire === 1 ? '' : 's'} missing hire_date — baseline capture blocked
                  </p>
                  <ul
                    tabIndex={0}
                    aria-label="Users missing hire dates"
                    className="mt-3 grid max-h-48 grid-cols-1 gap-x-6 gap-y-2 overflow-y-auto overscroll-contain pr-2 text-sm text-bone sm:grid-cols-2 xl:grid-cols-3"
                  >
                    {data.hireDatePrecondition.missingUsers.map((u) => (
                      <li key={u.userId} className="min-w-0 break-words border-l border-line-dark py-1 pl-3">
                        {u.fullName ?? u.email ?? u.userId}
                        {u.role ? ` (${u.role})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {!baselineReady && missingHire === 0 && (
            <div className={cn(PANEL, "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between")}>
              <TelemetryFrameTicks />
              <div>
                <p className="text-sm font-medium text-bone">Pre-launch baseline not captured</p>
                <p className="text-sm text-bone-2 mt-0.5">
                  One-time snapshot of rarely-active field users (≤2 active days in prior 90d). Required for long-tail lift metrics.
                </p>
              </div>
              <button
                type="button"
                onClick={() => captureMutation.mutate()}
                disabled={captureMutation.isPending}
                className={cn(BUTTON, "shrink-0")}
              >
                {captureMutation.isPending ? 'Capturing…' : 'Capture baseline cohort'}
              </button>
            </div>
          )}

          {captureMutation.isError && (
            <p className="text-sm text-red-200" role="alert">{captureMutation.error.message}</p>
          )}
          {captureMutation.isSuccess && (
            <p className="text-sm text-bone" role="status">
              Baseline captured — {captureMutation.data.cohortSize} users in cohort.
            </p>
          )}

          <div
            className={cn(
              PANEL,
              baselineReady && 'border-bone/30',
            )}
          >
            <TelemetryFrameTicks />
            <div className="relative flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-bone" aria-hidden />
              <h3 className="font-mono text-sm font-medium uppercase tracking-wide text-bone">Long-tail activation</h3>
              <SectionInfo tone="amber" title="Long-tail activation">
                <p>Measures whether previously-inactive workers are "waking up" thanks to the program.</p>
                <p>
                  <b>Cohort</b> = the rarely-active workers captured in a one-time, pre-launch
                  snapshot (2 or fewer active days in the prior 90).
                  <b> Activated</b> = how many of them have earned points since.
                  <b> Rate</b> = activated ÷ cohort.
                </p>
                <p>Needs a captured baseline first; until then it reads "baseline not captured."</p>
              </SectionInfo>
            </div>
            {baselineReady ? (
              <div className="grid grid-cols-3 gap-2">
                <StatBox label="Cohort" value={longTail?.cohortSize ?? 0} color="amber" />
                <StatBox label="Activated" value={longTail?.activatedCount ?? 0} color="emerald" />
                <StatBox
                  label="Rate"
                  value={longTail?.activationRatePct != null ? `${longTail.activationRatePct}%` : '—'}
                  color="purple"
                />
              </div>
            ) : (
              <p className="text-sm text-bone-2">{longTail?.message ?? 'Baseline not yet captured'}</p>
            )}
          </div>

          <div className="grid min-w-0 grid-cols-3 gap-2">
            <StatBox
              label="Session users"
              value={data.engagement.uniqueSessionUsers}
              subValue={`${days}d window`}
              color="blue"
            />
            <StatBox label="Active days" value={data.engagement.activeUserDays} color="emerald" />
            <StatBox label="Active weeks" value={data.engagement.activeUserWeeks} color="purple" />
          </div>

          <div className={PANEL}>
              <TelemetryFrameTicks />
            <div className="relative flex items-center gap-2 mb-2">
              <Target className="w-4 h-4 text-bone" aria-hidden />
              <h3 className="text-sm font-semibold text-bone">Target behaviors</h3>
              <SectionInfo tone="emerald" title="Target behaviors">
                <p>Counts of the safety actions the program is designed to reward.</p>
                <p>The arrow compares this period to the period just before it — an upward arrow means an increase, a downward arrow means a decrease, and "new" means there was nothing to compare against.</p>
              </SectionInfo>
            </div>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              {(
                [
                  ['Compliance forms', data.targetBehaviors.complianceForms],
                  ['Near-miss reports', data.targetBehaviors.nearMissReports],
                  ['Certifications', data.targetBehaviors.certifications],
                ] as const
              ).map(([label, trend]) => (
                <div key={label} className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 border border-line-dark bg-surface-2 px-3 py-2">
                  <span className="text-bone-2">{label}</span>
                  <span className="flex items-center gap-2 type-numeric tabular-nums text-bone font-medium">
                    {trend.count}
                    <TrendBadge current={trend.count} prior={trend.priorPeriodCount} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className={PANEL}>
              <TelemetryFrameTicks />
              <div className="relative flex items-center gap-2 mb-2">
                <BarChart3 className="w-4 h-4 text-bone" aria-hidden />
                <h3 className="text-sm font-semibold text-bone">Redemption cost</h3>
                <SectionInfo tone="amber" title="Redemption cost">
                  <p>Total points workers have cashed in for rewards during this period.</p>
                  <p>Shows the number of redemptions and the prior period's total so you can gauge how fast points are being spent.</p>
                </SectionInfo>
              </div>
              <p className="type-numeric text-lg font-medium text-bone tabular-nums">
                {data.redemptionCost.totalPointsRedeemed.toLocaleString()} pts
              </p>
              <p className="text-sm text-bone-2">
                {data.redemptionCost.redemptionCount} redemptions · prior {data.redemptionCost.priorPeriodPointsRedeemed.toLocaleString()} pts
              </p>
            </div>
            <div className={PANEL}>
              <TelemetryFrameTicks />
              <div className="relative flex items-center gap-2 mb-2">
                <Flag className="w-4 h-4 text-red-400" aria-hidden />
                <h3 className="text-sm font-semibold text-bone">Anomaly flags</h3>
                <SectionInfo tone="red" title="Anomaly flags">
                  <p>Workers whose point earnings this period look unusually high — more than 3 standard deviations above the group average.</p>
                  <p>A quick check for gaming or data issues. A flag isn't proof of anything; it just means an account is worth a closer look.</p>
                </SectionInfo>
              </div>
              <p className="type-numeric text-lg font-medium text-red-300 tabular-nums">{data.anomalyFlag.flaggedUserCount}</p>
              <p className="text-sm text-bone-2">{data.anomalyFlag.method.replace(/_/g, ' ')}</p>
            </div>
          </div>

          {data.standings.length > 0 && (
            <div className={PANEL}>
              <TelemetryFrameTicks />
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-bone" aria-hidden />
                <h3 className="text-sm font-semibold text-bone">Top standings (field)</h3>
              </div>
              <ul className="space-y-1 text-sm">
                {data.standings.slice(0, 10).map((s, i) => (
                  <li key={s.userId} className="flex min-w-0 flex-wrap justify-between gap-2 border-b border-line-dark py-2 text-bone-2 last:border-b-0">
                    <span>
                      {i + 1}. {s.tierName} {s.subLevelLabel}
                    </span>
                    <span className="type-numeric tabular-nums text-bone">{s.lifetimeEarned.toLocaleString()} pts</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className={cn(PANEL, 'text-sm text-bone-2')}>
          <TelemetryFrameTicks />
          No gamification metrics available for this window.
        </div>
      )}
      <GamificationProgramAdminSection />
    </motion.section>
  );
}
