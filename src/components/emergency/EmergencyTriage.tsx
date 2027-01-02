import type { EmergencyType, EmergencyProtocol } from '../../config/emergency/types';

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

interface EmergencyTriageProps {
  protocols: EmergencyProtocol[];
  selectedTypes: Set<EmergencyType>;
  onToggle: (type: EmergencyType) => void;
}

export default function EmergencyTriage({
  protocols,
  selectedTypes,
  onToggle,
}: EmergencyTriageProps) {
  return (
    <div role="region" aria-label="Emergency type selection" className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 text-bone sm:px-8 [overflow-wrap:anywhere]">
      <div>
        <h2 className="type-novel text-[clamp(1.5rem,4vw,2rem)] leading-tight text-bone">What&apos;s <em className="type-editorial-alt font-normal">happening?</em></h2>
        {protocols.length > 1 && (
          <p className="text-bone-2 text-sm mt-1">
            Multiple emergencies? Tap all that apply.
          </p>
        )}
      </div>

      {protocols.length === 0 && (
        <p className="border border-dashed border-line-dark bg-surface-1 p-5 text-sm text-bone-2">
          No emergency procedures are listed. Call 911 for immediate assistance.
        </p>
      )}
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
        {protocols.map((p) => {
          const isSelected = selectedTypes.has(p.type);
          return (
            <button
              key={p.type}
              type="button"
              onClick={() => onToggle(p.type)}
              className={`
                emergency-triage-button relative flex min-h-[104px] min-w-0 flex-col
                items-center justify-center gap-2 border p-4 text-center
                transition-colors duration-150 motion-reduce:transition-none
                disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-dark
                disabled:bg-surface-1 disabled:text-bone-2
                ${FOCUS_RING}
                ${isSelected
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-line-dark bg-surface-1 text-bone hover:border-bone/40 hover:bg-surface-2'}
              `}
              aria-pressed={selectedTypes.size > 1 ? isSelected : undefined}
              aria-label={`${p.label} emergency`}
            >
              <FrameTicks />
              <span aria-hidden="true" className="text-3xl">
                {p.icon}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-center leading-tight">
                {p.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
