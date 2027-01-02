import { useMemo, useState } from 'react';
import { CalendarRange, ChevronDown, Megaphone, Moon, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useGamificationPhase2AdminFlags,
  useGamificationProgramCampaigns,
  useGamificationProgramChallenges,
  useGamificationProgramSeasons,
  useSetGamificationCampaignActive,
  useSetGamificationSeasonStatus,
  useUpsertGamificationCampaign,
  useUpsertGamificationSeason,
} from '@/hooks/gamification';
import type { GamificationProgramSeason } from '@/lib/gamification/types';
import { SectionInfo, TelemetryFrameTicks } from './SectionInfo';

const PANEL = 'relative min-w-0 rounded-none border border-line-dark bg-surface-2 p-3 text-bone sm:p-4';
const BUTTON = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm font-medium text-bone transition-colors hover:border-bone/50 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none';
const FIELD = 'block min-h-11 w-full min-w-0 max-w-full appearance-none rounded-none border border-line-dark bg-surface-1 px-3 py-2 text-base text-bone placeholder:text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember [color-scheme:dark]';
const DATE_FIELD = `${FIELD} pr-9 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:top-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-9 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0`;
const PAPER_FIELD = 'block min-h-11 w-full min-w-0 max-w-full appearance-none rounded-none border border-line-light bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember [color-scheme:light]';
const PAPER_DATE_FIELD = `${PAPER_FIELD} pr-9 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:top-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-9 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0`;

function toDatetimeLocalValue(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(value: string): string {
  if (!value) return '';
  return new Date(value).toISOString();
}

function StatusChip({ label, tone }: { label: string; tone: 'amber' | 'emerald' | 'blue' | 'red' | 'neutral' }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2 rounded-none border px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-bone', tone === 'red' ? 'border-danger/50 bg-danger/10' : 'border-line-dark bg-surface-1')}>
      {tone === 'emerald' && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
      {label}
    </span>
  );
}

interface SeasonEditorProps {
  season: GamificationProgramSeason;
  onSaved: () => void;
}

function SeasonEditor({ season, onSaved }: SeasonEditorProps) {
  const upsert = useUpsertGamificationSeason();
  const setStatus = useSetGamificationSeasonStatus();
  const [name, setName] = useState(season.name);
  const [theme, setTheme] = useState(season.theme ?? '');
  const [startAt, setStartAt] = useState(toDatetimeLocalValue(season.startAt));
  const [endAt, setEndAt] = useState(toDatetimeLocalValue(season.endAt));
  const editable = season.status === 'draft' || season.status === 'scheduled';

  return (
    <div className={cn(PANEL, "space-y-3")}>
      <TelemetryFrameTicks />
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="break-words text-sm font-medium text-bone">{season.seasonKey}</p>
          <div className="flex flex-wrap gap-1 mt-1">
            <StatusChip label={season.status} tone={season.status === 'active' ? 'emerald' : season.status === 'scheduled' ? 'blue' : 'neutral'} />
            {!season.mostImprovedEnabled && (
              <StatusChip label="podium only" tone="neutral" />
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {season.status === 'draft' && (
            <button
              type="button"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate({ seasonKey: season.seasonKey, status: 'scheduled' }, { onSuccess: onSaved })}
              className={BUTTON}
            >
              Schedule
            </button>
          )}
          {(season.status === 'draft' || season.status === 'scheduled' || season.status === 'active') && (
            <button
              type="button"
              disabled={setStatus.isPending}
              onClick={() => setStatus.mutate({ seasonKey: season.seasonKey, status: 'closed' }, { onSuccess: onSaved })}
              className={BUTTON}
            >
              Close
            </button>
          )}
        </div>
      </div>

      {editable ? (
        <div className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <label className="block min-w-0 space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
            />
          </label>
          <label className="block min-w-0 space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Theme</span>
            <input
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              placeholder="ember, gold, frost…"
              className={FIELD}
            />
          </label>
          <label className="block min-w-0 space-y-1.5 sm:col-span-2">
            <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">Start</span>
            <span className="relative block min-w-0">
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className={DATE_FIELD}
              />
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" />
            </span>
          </label>
          <label className="block min-w-0 space-y-1.5 sm:col-span-2">
            <span className="font-mono text-[11px] uppercase tracking-wide text-bone-2">End</span>
            <span className="relative block min-w-0">
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className={DATE_FIELD}
              />
              <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-bone-2" />
            </span>
          </label>
          <div className="sm:col-span-2">
            <button
              type="button"
              disabled={upsert.isPending}
              onClick={() =>
                upsert.mutate(
                  {
                    seasonKey: season.seasonKey,
                    name,
                    theme: theme || null,
                    startAt: fromDatetimeLocalValue(startAt),
                    endAt: fromDatetimeLocalValue(endAt),
                    mostImprovedEnabled: season.mostImprovedEnabled,
                    sortOrder: season.sortOrder,
                  },
                  { onSuccess: onSaved },
                )
              }
              className={BUTTON}
            >
              {upsert.isPending ? 'Saving…' : 'Save season'}
            </button>
            {(upsert.isError || setStatus.isError) && (
              <p className="mt-2 text-sm text-red-200" role="alert">
                {upsert.error?.message ?? setStatus.error?.message}
              </p>
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-bone-2">
          {season.name} · {season.theme ?? 'no theme'} · lifecycle-managed while {season.status}
        </p>
      )}
    </div>
  );
}

export function GamificationProgramAdminSection() {
  const { data: flags } = useGamificationPhase2AdminFlags();
  const { data: seasons = [], isLoading: seasonsLoading, refetch: refetchSeasons } = useGamificationProgramSeasons();
  const { data: campaigns = [], isLoading: campaignsLoading, refetch: refetchCampaigns } = useGamificationProgramCampaigns();
  const { data: challenges = [] } = useGamificationProgramChallenges();
  const upsertCampaign = useUpsertGamificationCampaign();
  const setCampaignActive = useSetGamificationCampaignActive();

  const [campaignKey, setCampaignKey] = useState('');
  const [challengeKey, setChallengeKey] = useState('compliance_sprint');
  const [campaignTitle, setCampaignTitle] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [multiplier, setMultiplier] = useState('1.00');

  const challengeOptions = useMemo(
    () => challenges.filter((c) => c.isActive),
    [challenges],
  );

  if (flags && !flags.isProgramAdmin) {
    return null;
  }

  const refresh = () => {
    void refetchSeasons();
    void refetchCampaigns();
  };

  return (
    <div className={cn(PANEL, "space-y-4 bg-surface-1 sm:space-y-5")}>
      <TelemetryFrameTicks />
      <div className="relative flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-bone-2 shrink-0 mt-0.5" aria-hidden />
          <div>
            <h3 className="font-mono text-xs font-medium uppercase tracking-[0.1em] text-bone">Phase 2 Program Admin</h3>
            <p className="mt-1 text-sm leading-relaxed text-bone-2">
              Stage seasons and campaigns before kickoff. Staged rows stay inert until flags flip and you activate campaigns.
            </p>
          </div>
          <SectionInfo tone="amber" title="Phase 2 Program Admin">
            <p>Where you build the competitive layer — <b>seasons</b> and <b>campaigns</b> — ahead of launch.</p>
            <p>Everything you create here is staged and does nothing until the feature flags are switched on. The chips show each flag's state: <b>dark</b> = off (prep only), <b>on/live</b> = active.</p>
          </SectionInfo>
        </div>
        <div className="flex flex-wrap gap-1">
          <StatusChip
            label={flags?.phase2Enabled ? 'phase2 live' : 'phase2 dark'}
            tone={flags?.phase2Enabled ? 'emerald' : 'amber'}
          />
          <StatusChip
            label={flags?.challengesEnabled ? 'challenges on' : 'challenges dark'}
            tone={flags?.challengesEnabled ? 'emerald' : 'neutral'}
          />
          <StatusChip
            label={flags?.seasonsEnabled ? 'seasons on' : 'seasons dark'}
            tone={flags?.seasonsEnabled ? 'emerald' : 'neutral'}
          />
        </div>
      </div>

      {!flags?.phase2Enabled && (
        <div className="flex min-w-0 items-start gap-3 border border-line-dark bg-surface-2 p-3 text-sm leading-relaxed text-bone-2">
          <Moon className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
          <span>
            Master flag off — prep tooling is available, but payouts, lifecycle transitions, and owner nudges all no-op until kickoff.
          </span>
        </div>
      )}

      <div className="min-w-0 space-y-5">
        <section className="min-w-0 space-y-3">
          <div className="relative flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-blueprint" aria-hidden />
            <h4 className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-bone">Seasons</h4>
            <SectionInfo tone="blue" title="Seasons">
              <p>Competition windows — like a sports season or themed quarter — with a name, optional theme, and start/end dates.</p>
              <p>They move through <b>draft → scheduled → active → closed</b> automatically by date (a daily job flips them). At the close, top scorers get podium recognition.</p>
              <p>Only draft/scheduled seasons are editable; active and closed ones are managed automatically. Nothing counts until the program is switched on.</p>
            </SectionInfo>
          </div>
          {seasonsLoading ? (
            <div role="status" aria-label="Loading seasons" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div key={item} className={cn(PANEL, 'space-y-3 motion-safe:animate-pulse')}>
                  <TelemetryFrameTicks />
                  <div className="h-5 w-1/2 bg-bone/20" />
                  <div className="h-6 w-1/3 bg-bone/15" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[0, 1, 2, 3].map((field) => <div key={field} className={cn('h-[66px] bg-bone/10', field > 1 && 'sm:col-span-2')} />)}
                  </div>
                  <div className="h-11 w-32 bg-bone/20" />
                </div>
              ))}
            </div>
          ) : seasons.length === 0 ? (
            <div className={cn(PANEL, 'text-sm leading-relaxed text-bone-2')}>
              <TelemetryFrameTicks />
              No seasons available. Scheduled competition windows will appear here.
            </div>
          ) : (
            <div className="grid min-w-0 grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {seasons.map((season) => (
                <SeasonEditor key={season.seasonKey} season={season} onSaved={refresh} />
              ))}
            </div>
          )}
        </section>

        <section className="min-w-0 space-y-3">
          <div className="relative flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-bone-2" aria-hidden />
            <h4 className="font-mono text-xs font-medium uppercase tracking-[0.12em] text-bone">Campaigns</h4>
            <SectionInfo tone="emerald" title="Campaigns">
              <p>Limited-time point boosts built on a challenge — for example, "double points for compliance this week."</p>
              <p>Pick a challenge, set a window, and a <b>multiplier</b> (≥ 1.00). New campaigns start <b>staged</b> (inactive); click <b>Activate</b> when you're ready.</p>
              <p>While active, finishing the challenge pays the base points plus the multiplier bonus, and the campaign takes priority over the normal weekly challenge.</p>
            </SectionInfo>
          </div>

          <div className="relative min-w-0 space-y-3 border border-line-light bg-paper p-3 text-ink sm:p-4">
            <TelemetryFrameTicks />
            <p className="text-sm leading-relaxed text-ink-2">New campaigns are staged (inactive) until you activate them after kickoff prep.</p>
            <div className="grid min-w-0 grid-cols-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
              <label className="block min-w-0 space-y-1.5 sm:col-span-2 xl:col-span-1">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Campaign key</span>
                <input
                  value={campaignKey}
                  onChange={(e) => setCampaignKey(e.target.value.trim().replace(/\s+/g, '_'))}
                  placeholder="q3_compliance_push"
                  className={PAPER_FIELD}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 sm:col-span-2 xl:col-span-1">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Challenge</span>
                <span className="relative block min-w-0">
                  <select
                    value={challengeKey}
                    onChange={(e) => setChallengeKey(e.target.value)}
                    className={cn(PAPER_FIELD, "pr-9")}
                  >
                    {challengeOptions.map((c) => (
                      <option key={c.challengeKey} value={c.challengeKey}>
                        {c.title} ({c.challengeKey})
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </span>
              </label>
              <label className="block min-w-0 space-y-1.5 sm:col-span-2 xl:col-span-1">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Title (optional)</span>
                <input
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  className={PAPER_FIELD}
                />
              </label>
              <label className="block min-w-0 space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Starts</span>
                <span className="relative block min-w-0">
                  <input
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className={PAPER_DATE_FIELD}
                  />
                  <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </span>
              </label>
              <label className="block min-w-0 space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Ends</span>
                <span className="relative block min-w-0">
                  <input
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className={PAPER_DATE_FIELD}
                  />
                  <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </span>
              </label>
              <label className="block min-w-0 space-y-1.5">
                <span className="font-mono text-[11px] uppercase tracking-wide text-ink-2">Multiplier ≥ 1.00</span>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={multiplier}
                  onChange={(e) => setMultiplier(e.target.value)}
                  className={PAPER_FIELD}
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={upsertCampaign.isPending || !campaignKey || !startsAt || !endsAt}
                  onClick={() =>
                    upsertCampaign.mutate(
                      {
                        campaignKey,
                        challengeKey,
                        title: campaignTitle || null,
                        startsAt: fromDatetimeLocalValue(startsAt),
                        endsAt: fromDatetimeLocalValue(endsAt),
                        multiplier: Number(multiplier) || 1,
                      },
                      {
                        onSuccess: () => {
                          setCampaignKey('');
                          setCampaignTitle('');
                          refresh();
                        },
                      },
                    )
                  }
                  className={cn(BUTTON, "w-full border-line-light bg-paper-2 text-ink hover:border-ink/50 hover:bg-paper-3")}
                >
                  {upsertCampaign.isPending ? 'Staging…' : 'Stage campaign'}
                </button>
              </div>
            </div>
            {upsertCampaign.isError && (
              <p className="text-sm text-red-700" role="alert">{upsertCampaign.error.message}</p>
            )}
          </div>

          {campaignsLoading ? (
            <div role="status" aria-label="Loading campaigns" className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[0, 1].map((item) => (
                <div key={item} className={cn(PANEL, 'space-y-3 motion-safe:animate-pulse')}>
                  <TelemetryFrameTicks />
                  <div className="h-5 w-2/3 bg-bone/20" />
                  <div className="h-4 w-1/2 bg-bone/15" />
                  <div className="h-11 w-32 bg-bone/20" />
                </div>
              ))}
            </div>
          ) : campaigns.length === 0 ? (
            <p className="border border-line-dark bg-surface-2 p-3 text-sm text-bone-2">No campaigns staged yet.</p>
          ) : (
            <ul className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
              {campaigns.map((campaign) => (
                <li
                  key={campaign.campaignKey}
                  className={cn(PANEL, "flex flex-col items-start justify-between gap-3")}
                >
                  <TelemetryFrameTicks />
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-sm font-medium text-bone">
                      {campaign.title ?? campaign.campaignKey}
                    </p>
                    <p className="text-sm leading-relaxed text-bone-2">
                      {campaign.challengeKey} · {Number(campaign.multiplier).toFixed(2)}×
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip
                      label={campaign.isActive ? 'active' : 'staged'}
                      tone={campaign.isActive ? 'emerald' : 'amber'}
                    />
                    <button
                      type="button"
                      disabled={setCampaignActive.isPending}
                      onClick={() =>
                        setCampaignActive.mutate(
                          { campaignKey: campaign.campaignKey, isActive: !campaign.isActive },
                          { onSuccess: refresh },
                        )
                      }
                      className={BUTTON}
                    >
                      {campaign.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
