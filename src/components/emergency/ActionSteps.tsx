import type { MergedProtocol } from '../../lib/emergency';
import type { EmergencyActionPlanConfig } from '../../config/emergency/types';
import { getTelUri } from '../../lib/emergency';
import PostIncidentChecklist from './PostIncidentChecklist';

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

interface ActionStepsProps {
  protocol: MergedProtocol;
  config: EmergencyActionPlanConfig;
}

function getContact(config: EmergencyActionPlanConfig, key: string) {
  if (!config.siteDataVerified) return null;
  switch (key) {
    case 'siteSuper':
      return config.contacts.siteSuper;
    case 'safetyOfficer':
      return config.contacts.safetyOfficer;
    case '911':
      return null;
    default:
      return null;
  }
}

function StepBadge({ step }: { step: number }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-ember bg-ember/10 font-mono text-[11px] tabular-nums text-ember">
      {step}
    </span>
  );
}

export default function ActionSteps({ protocol, config }: ActionStepsProps) {
  const labels = protocol.labels.length > 0 ? protocol.labels : ['Emergency'];
  const label = labels.join(' + ');

  return (
    <section
      className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 text-bone sm:px-8 [overflow-wrap:anywhere]"
      aria-labelledby="action-steps-heading"
      role="region"
    >
      <h2 id="action-steps-heading" className="type-novel text-[clamp(1.5rem,4vw,2rem)] leading-tight text-bone">
        {label} — Response <em className="type-editorial-alt font-normal">Steps</em>
      </h2>

      {/* Step 1: CALL 911 */}
      {protocol.call911 && (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <StepBadge step={1} />
            <h3 className="font-mono text-[11px] font-medium text-bone-2 uppercase tracking-[0.12em]">
              Call 911
            </h3>
          </div>
          <a
            href="tel:911"
            className={`cta-ember cta-shape-leaf block min-h-14 w-full border px-4 py-5 text-center text-xl font-bold transition-colors duration-150 motion-reduce:transition-none sm:text-2xl ${FOCUS_RING}`}
            aria-label="Call 911 emergency services"
          >
            <span aria-hidden="true" className="mr-2">☎️</span>
            CALL 911 NOW
          </a>
        </div>
      )}

      {/* Step 2: Immediate actions */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <StepBadge step={protocol.call911 ? 2 : 1} />
          <h3 className="font-mono text-[11px] font-medium text-bone-2 uppercase tracking-[0.12em]">
            Immediate actions
          </h3>
        </div>
        <div className="relative border border-line-light bg-paper p-5 text-ink">
          <FrameTicks />
          <ul className="divide-y divide-line-light [&>li]:py-3">
            {protocol.immediateActions.map((action, i) => (
              <li key={i} className="flex items-start gap-3 text-sm sm:text-base">
                <span className="flex-shrink-0 w-5 h-5 mt-0.5 border border-line-light text-ink font-mono text-[11px] tabular-nums flex items-center justify-center font-semibold">
                  {i + 1}
                </span>
                <span className="text-ink leading-relaxed">{action}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Step 3: Notify leadership */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <StepBadge step={protocol.call911 ? 3 : 2} />
          <h3 className="font-mono text-[11px] font-medium text-bone-2 uppercase tracking-[0.12em]">
            Notify leadership
          </h3>
        </div>
        <div className="relative border border-line-light bg-paper p-5 text-ink">
          <FrameTicks />
          <ul className="divide-y divide-line-light text-sm [&>li]:py-2">
            {!config.siteDataVerified && (
              <li className="text-ink">Call your foreman or supervisor, then the ATTS safety officer.</li>
            )}
            {protocol.contactPriority
              .filter((k) => k !== '911' && k !== 'utility')
              .map((key) => {
                const contact = getContact(config, key);
                if (!contact) return null;
                const tel = getTelUri(contact.phone);
                return (
                  <li key={key} className="flex items-center gap-3">
                    <span className="w-2 h-px bg-ink/40 flex-shrink-0" aria-hidden="true" />
                    {tel ? (
                      <a
                        href={tel}
                        className={`tap-44 relative inline-flex min-h-11 min-w-0 max-w-full items-center text-ink hover:text-ink font-semibold underline underline-offset-2 decoration-ink/40 hover:decoration-ink transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
                        aria-label={`Call ${contact.name}, ${contact.title}`}
                      >
                        {contact.name} ({contact.title}) — {contact.phone}
                      </a>
                    ) : (
                      <span className="text-ink">
                        {contact.name} ({contact.title}) — {contact.phone}
                      </span>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      </div>

      {/* Critical notes */}
      {protocol.criticalNotes.length > 0 && (
        <div
          className="relative border border-line-light bg-paper p-5 text-ink"
        >
          <FrameTicks />
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3 flex items-center gap-2">
            <span aria-hidden="true">⚠️</span>
            Critical notes
          </h3>
          <ul className="space-y-2">
            {protocol.criticalNotes.map((note, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-ink leading-relaxed">
                <span className="text-ember mt-0.5 select-none" aria-hidden="true">•</span>
                {note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* While waiting for help */}
      {protocol.whileWaiting.length > 0 && (
        <div
          className="relative border border-line-light bg-paper p-5 text-ink"
        >
          <FrameTicks />
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3">
            While waiting for help
          </h3>
          <ul className="space-y-2">
            {protocol.whileWaiting.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-ink leading-relaxed">
                <span className="text-ink-2 mt-0.5 select-none" aria-hidden="true">•</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Do NOT */}
      {protocol.doNot.length > 0 && (
        <div
          className="relative border border-danger bg-paper p-5 text-ink"
        >
          <FrameTicks />
          <h3 className="font-mono text-[11px] font-medium text-ink uppercase tracking-[0.12em] mb-3 flex items-center gap-2">
            <span aria-hidden="true">🚫</span>
            Do NOT
          </h3>
          <ul className="space-y-2">
            {protocol.doNot.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-ink leading-relaxed">
                <span className="text-danger mt-0.5 select-none" aria-hidden="true">✕</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Step 4: Hospital */}
      {config.siteDataVerified && (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <StepBadge step={protocol.call911 ? 4 : 3} />
            <h3 className="font-mono text-[11px] font-medium text-bone-2 uppercase tracking-[0.12em]">
              Nearest hospital
            </h3>
          </div>
          <div className="relative border border-line-light bg-paper p-5 text-ink">
            <FrameTicks />
            <p className="text-ink font-medium text-sm mb-1">
              {config.site.nearestHospital.name}
            </p>
            <p className="text-ink-2 text-sm mb-3">
              {config.site.nearestHospital.address}
            </p>
            {getTelUri(config.site.nearestHospital.phone) && (
              <a
                href={getTelUri(config.site.nearestHospital.phone)!}
                className={`
                  tap-44 relative inline-flex min-h-11 min-w-0 max-w-full items-center gap-2
                  text-ink hover:text-ink font-semibold text-sm
                  underline underline-offset-2 decoration-ink/40 hover:decoration-ink
                  transition-colors motion-reduce:transition-none
                  ${FOCUS_RING}
                `}
                aria-label={`Call ${config.site.nearestHospital.name}`}
              >
                <span aria-hidden="true">📞</span>
                {config.site.nearestHospital.phone}
              </a>
            )}
          </div>
        </div>
      )}

      <PostIncidentChecklist config={config} />
    </section>
  );
}
