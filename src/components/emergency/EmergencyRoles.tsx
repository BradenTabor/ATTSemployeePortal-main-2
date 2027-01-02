import type { EmergencyActionPlanConfig } from '../../config/emergency/types';
import { getTelUri } from '../../lib/emergency';

const FOCUS_RING =
  'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';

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

interface EmergencyRolesProps {
  config: EmergencyActionPlanConfig;
}

function PhoneLink({ phone, name }: { phone: string; name: string }) {
  const tel = getTelUri(phone);
  if (!tel) return <span className="text-ink-2">{phone}</span>;
  return (
    <a
      href={tel}
      className={`
        tap-44 relative inline-flex min-h-11 items-center gap-1.5
        text-ink hover:text-ink font-semibold
        underline underline-offset-2 decoration-ink/40 hover:decoration-ink
        transition-colors motion-reduce:transition-none duration-150
        ${FOCUS_RING}
      `}
      aria-label={`Call ${name}`}
    >
      {phone}
    </a>
  );
}

function RoleCard({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="relative border border-line-light bg-paper p-5 text-ink"
    >
      <FrameTicks />
      {children}
    </div>
  );
}

export default function EmergencyRoles({ config }: EmergencyRolesProps) {
  const { roles } = config;

  return (
    <section
      className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 text-bone sm:px-8 [overflow-wrap:anywhere]"
      aria-labelledby="emergency-roles-heading"
      role="region"
    >
      <h2 id="emergency-roles-heading" className="type-novel text-[clamp(1.5rem,4vw,2rem)] leading-tight text-bone">
        Emergency <em className="type-editorial-alt font-normal">roles</em>
      </h2>

      <div className="space-y-3">
        <RoleCard>
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3">
            Incident Commander
          </h3>
          <div className="divide-y divide-line-light [&>p]:py-2">
            <p className="text-ink text-sm">
              <span className="text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mr-2">PRIMARY</span>
              {roles.incidentCommander.primary.name}{' '}
              <span className="text-ink-2">({roles.incidentCommander.primary.title})</span>
              {' — '}
              <PhoneLink phone={roles.incidentCommander.primary.phone} name={roles.incidentCommander.primary.name} />
            </p>
            <p className="text-ink text-sm">
              <span className="text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mr-2">BACKUP</span>
              {roles.incidentCommander.backup.name}
              {' — '}
              <PhoneLink phone={roles.incidentCommander.backup.phone} name={roles.incidentCommander.backup.name} />
            </p>
          </div>
        </RoleCard>

        <RoleCard>
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3">
            Accountability Officer
          </h3>
          <div className="divide-y divide-line-light [&>p]:py-2">
            <p className="text-ink text-sm">
              <span className="text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mr-2">PRIMARY</span>
              {roles.accountability.primary.name}{' '}
              <span className="text-ink-2">({roles.accountability.primary.title})</span>
              {' — '}
              <PhoneLink phone={roles.accountability.primary.phone} name={roles.accountability.primary.name} />
            </p>
            <p className="text-ink text-sm">
              <span className="text-ink-2 font-mono text-[11px] uppercase tracking-[0.12em] mr-2">BACKUP</span>
              {roles.accountability.backup.name}
              {' — '}
              <PhoneLink phone={roles.accountability.backup.phone} name={roles.accountability.backup.name} />
            </p>
          </div>
        </RoleCard>

        <RoleCard>
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3">
            First Aid / CPR certified
          </h3>
          <ul className="divide-y divide-line-light [&>li]:py-3">
            {roles.firstAidResponders.map((r) => (
              <li key={r.phone} className="text-sm flex flex-wrap items-baseline gap-x-2">
                <span className="text-ink font-medium">{r.name}</span>
                <span className="text-ink-2">—</span>
                <span className="text-ink">{r.certification}</span>
                <span className="text-ink-2 text-xs">(exp. {r.certExpiry})</span>
                <span className="text-ink-2">—</span>
                <PhoneLink phone={r.phone} name={r.name} />
              </li>
            ))}
          </ul>
        </RoleCard>

        {roles.offSiteEscalation.length > 0 && (
          <RoleCard>
            <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3">
              Off-site escalation
            </h3>
            <ul className="divide-y divide-line-light [&>li]:py-3">
              {roles.offSiteEscalation.map((c) => (
                <li key={c.phone} className="text-sm flex flex-wrap items-baseline gap-x-2">
                  <span className="text-ink font-medium">{c.name}</span>
                  <span className="text-ink-2">({c.title})</span>
                  <span className="text-ink-2">—</span>
                  <PhoneLink phone={c.phone} name={c.name} />
                </li>
              ))}
            </ul>
          </RoleCard>
        )}
      </div>
    </section>
  );
}
