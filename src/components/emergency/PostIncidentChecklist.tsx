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

interface PostIncidentChecklistProps {
  config: EmergencyActionPlanConfig;
}

function ChecklistStep({ step, children }: { step: number; children: React.ReactNode }) {
  return (
    <li
      className="relative flex min-w-0 gap-3 border border-line-light bg-paper p-4 text-ink sm:gap-4 sm:p-5"
    >
      <FrameTicks />
      <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-light font-mono text-[11px] tabular-nums text-ink">
        {step}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
    </li>
  );
}

export default function PostIncidentChecklist({ config }: PostIncidentChecklistProps) {
  const primaryMuster = config.site.musterPoints.find((m) => m.type === 'primary');
  const accountability = config.roles.accountability.primary;
  const oshaPhone = config.contacts.osha.phone;

  return (
    <section
      className="mx-auto mt-8 w-full min-w-0 max-w-[1320px] pt-8 [overflow-wrap:anywhere]"
      aria-labelledby="post-incident-heading"
    >
      <div className="border-t border-line-dark mb-6" />

      <h2
        id="post-incident-heading"
        className="type-novel mb-6 text-[clamp(1.5rem,4vw,2rem)] leading-tight text-bone"
      >
        When the emergency is under <em className="type-editorial-alt font-normal">control</em>
      </h2>

      <ol className="m-0 list-none space-y-3 p-0">
        <ChecklistStep step={1}>
          <p className="font-semibold text-ink text-sm sm:text-base">Account for everyone.</p>
          {config.siteDataVerified && primaryMuster && (
            <p className="text-ink-2 text-sm mt-1.5">
              Report to muster point:{' '}
              <span className="text-ink font-medium">{primaryMuster.name}</span>
            </p>
          )}
          {config.siteDataVerified && (
            <p className="text-ink-2 text-sm mt-1">
              Accountability Officer:{' '}
              <span className="text-ink font-medium">
                {accountability.name} ({accountability.title})
              </span>
              {getTelUri(accountability.phone) && (
                <>
                  {' — '}
                  <a
                    href={getTelUri(accountability.phone)!}
                    className={`inline-flex min-h-11 items-center text-ink hover:text-ink underline underline-offset-2 decoration-ink/40 transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
                    aria-label={`Call ${accountability.name}, Accountability Officer`}
                  >
                    {accountability.phone}
                  </a>
                </>
              )}
            </p>
          )}
        </ChecklistStep>

        <ChecklistStep step={2}>
          <p className="font-semibold text-ink text-sm sm:text-base">Preserve the scene.</p>
          <p className="text-ink-2 text-sm mt-1.5 leading-relaxed">
            Do not clean up, move equipment, or disturb the area until cleared by the Safety
            Officer and, if applicable, an OSHA investigator.
          </p>
        </ChecklistStep>

        <ChecklistStep step={3}>
          <p className="font-semibold text-ink text-sm sm:text-base">Document now, while it is fresh.</p>
          <p className="text-ink-2 text-sm mt-1.5 leading-relaxed">
            Write down what happened: time, location, who was involved, what you saw. Take
            photos of the scene if it is safe to do so.
          </p>
        </ChecklistStep>

        <ChecklistStep step={4}>
          <p className="font-semibold text-ink text-sm sm:text-base">OSHA reporting deadlines:</p>
          <div className="mt-2 space-y-2">
            <div className="bg-paper-2 border border-line-light px-4 py-2.5">
              <p className="text-ink text-sm font-medium">
                Fatality → {config.contacts.osha.reportingDeadlines.fatality}
              </p>
            </div>
            <div className="bg-paper-2 border border-line-light px-4 py-2.5">
              <p className="text-ink text-sm font-medium">
                Hospitalization, amputation, or eye loss →{' '}
                {config.contacts.osha.reportingDeadlines.hospitalization}
              </p>
            </div>
            <p className="text-ink-2 text-sm mt-2">
              Call OSHA:{' '}
              {getTelUri(oshaPhone) ? (
                <a
                  href={getTelUri(oshaPhone)!}
                  className={`inline-flex min-h-11 items-center text-ink hover:text-ink underline underline-offset-2 decoration-ink/40 transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
                  aria-label="Call OSHA to report incident"
                >
                  {oshaPhone}
                </a>
              ) : (
                <span className="text-ink">{oshaPhone}</span>
              )}{' '}
              or{' '}
              <a
                href={config.contacts.osha.reportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex min-h-11 items-center text-ink hover:text-ink underline underline-offset-2 decoration-ink/40 transition-colors motion-reduce:transition-none ${FOCUS_RING}`}
                aria-label="Report incident to OSHA online"
              >
                report online
              </a>
            </p>
          </div>
        </ChecklistStep>

        <ChecklistStep step={5}>
          <p className="font-semibold text-ink text-sm sm:text-base">Check on your people.</p>
          <p className="text-ink-2 text-sm mt-1.5 leading-relaxed">
            Witnessing a serious incident is traumatic. Check in with workers who were nearby.
            It is normal to feel shaken, anxious, or upset. Encourage anyone struggling to
            speak with a supervisor or contact the Employee Assistance Program (EAP).
          </p>
          {config.siteDataVerified && (
            <p className="text-ink-2 text-xs mt-3 italic">
              Information outdated? Contact {config.contacts.safetyOfficer.name} (
              {config.contacts.safetyOfficer.phone})
            </p>
          )}
        </ChecklistStep>
      </ol>
    </section>
  );
}
