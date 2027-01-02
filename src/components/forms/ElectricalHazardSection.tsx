import { useMemo } from 'react';
import { Zap, AlertTriangle, CheckCircle2, ChevronDown } from 'lucide-react';
import { lookupMAD, COMMON_VOLTAGES } from '../../data/madReferenceTable';
import { useCrewQualifications } from '../../hooks/queries/useWorkerQualifications';
import { LOTOSection } from './LOTOSection';
import type { ElectricalHazardData } from '../../types/electricalHazard';
import { cn } from '../../lib/utils';

export interface CrewMember {
  id: string;
  name: string;
}

interface ElectricalHazardSectionProps {
  value: ElectricalHazardData | null;
  onChange: (data: ElectricalHazardData | null) => void;
  crewMembers: CrewMember[];
  disabled?: boolean;
}

const INITIAL: ElectricalHazardData = {
  voltage_kv: 0,
  voltage_label: '',
  mad_phase_to_ground: '',
  mad_phase_to_phase: '',
  utility_company_contacted: false,
  utility_company_name: '',
  utility_contact_name: '',
  utility_confirmation_time: '',
  crew_qualifications_verified: false,
  crew_qualification_issues: [],
  second_worker_required: false,
  second_worker_name: '',
  loto_required: false,
  loto_procedure_followed: false,
  loto_authorized_employee: '',
};

export function ElectricalHazardSection({
  value,
  onChange,
  crewMembers,
  disabled = false,
}: ElectricalHazardSectionProps) {
  const data = value ?? { ...INITIAL };
  const crewMemberIds = crewMembers.map((c) => c.id);
  const crewQuals = useCrewQualifications(crewMemberIds);

  const mad = useMemo(() => lookupMAD(data.voltage_kv > 0 ? data.voltage_kv : -1), [data.voltage_kv]);
  const secondWorkerRequired = data.voltage_kv > 0.75;
  const unqualifiedNames = useMemo(() => {
    if (!crewQuals.data) return [];
    return crewMembers
      .filter((c) => (crewQuals.data?.[c.id] ?? 'unqualified') === 'unqualified')
      .map((c) => c.name);
  }, [crewQuals.data, crewMembers]);
  const hasUnqualified = unqualifiedNames.length > 0;

  const handleChange = (updates: Partial<ElectricalHazardData>) => {
    const next = { ...data, ...updates };
    if (updates.voltage_kv !== undefined) {
      const entry = COMMON_VOLTAGES.find((v) => v.kv === updates.voltage_kv);
      next.voltage_label = entry?.label ?? '';
      const m = lookupMAD(updates.voltage_kv > 0 ? updates.voltage_kv : -1);
      next.mad_phase_to_ground = m?.phaseToGround ?? '';
      next.mad_phase_to_phase = m?.phaseToPhase ?? '';
      next.second_worker_required = updates.voltage_kv > 0.75;
    }
    onChange(next);
  };

  return (
    <div className="relative w-full min-w-0 max-w-[1320px] space-y-5 rounded-none border border-line-light bg-paper px-5 py-5 text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)] sm:px-8" role="region" aria-label="Electrical hazard details (OSHA 1910.269)">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="flex items-center gap-3 border-b border-line-light pb-4">
        <Zap className="h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
        <p className="type-novel text-xl text-ink">Electrical Hazard <span className="italic">Details</span></p>
      </div>

      <div>
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">Voltage</label>
        <div className="relative">
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
        <select
          value={data.voltage_kv < 0 ? -1 : data.voltage_kv}
          onChange={(e) => {
            const kv = parseFloat(e.target.value);
            handleChange({ voltage_kv: kv >= 0 ? kv : 0 });
          }}
          disabled={disabled}
          className={cn(
            "min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-2 pl-3 pr-9 text-sm text-ink [color-scheme:light] disabled:border-dashed",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          )}
        >
          {COMMON_VOLTAGES.map((v) => (
            <option key={v.label} value={v.kv}>
              {v.label}
            </option>
          ))}
        </select>
        </div>
      </div>

      {mad && data.voltage_kv > 0 && (
        <div className="space-y-2 rounded-none border border-line-dark bg-surface-1 p-4 text-bone [--line-dark:rgba(224,222,215,0.14)]">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-blueprint">Minimum Approach Distance (MAD)</p>
          <p className="text-sm tabular-nums text-bone">Phase-to-ground: {mad.phaseToGround}</p>
          <p className="text-sm tabular-nums text-bone">Phase-to-phase: {mad.phaseToPhase}</p>
        </div>
      )}

      <label className="flex min-h-11 items-center gap-3 border-b border-line-light py-2">
        <input
          type="checkbox"
          checked={data.utility_company_contacted}
          onChange={(e) => handleChange({ utility_company_contacted: e.target.checked })}
          disabled={disabled}
          className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
        />
        <span className="text-sm text-ink">Utility company contacted</span>
      </label>

      {data.utility_company_contacted && (
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Company name"
            value={data.utility_company_name}
            onChange={(e) => handleChange({ utility_company_name: e.target.value })}
            disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:outline-ember disabled:border-dashed"
          />
          <input
            type="text"
            placeholder="Contact name"
            value={data.utility_contact_name}
            onChange={(e) => handleChange({ utility_contact_name: e.target.value })}
            disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:outline-ember disabled:border-dashed"
          />
          <input
            type="text"
            placeholder="Confirmation time"
            value={data.utility_confirmation_time}
            onChange={(e) => handleChange({ utility_confirmation_time: e.target.value })}
            disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:outline-ember disabled:border-dashed"
          />
        </div>
      )}

      {crewMembers.length > 0 && (
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-2">Crew qualification verification</p>
          {crewQuals.isLoading ? (
            <p className="border border-line-light bg-paper-3 p-3 text-sm text-ink-2 motion-safe:animate-pulse">Checking qualifications…</p>
          ) : (
            <ul className="space-y-1">
              {crewMembers.map((c) => {
                const level = crewQuals.data?.[c.id] ?? 'unqualified';
                return (
                  <li key={c.id} className="flex min-w-0 items-center gap-3 border-b border-line-light py-3 text-sm">
                    {level === 'unqualified' ? (
                      <>
                        <AlertTriangle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                        <span className="min-w-0 break-words text-ink">{c.name} — unqualified for energized line work (OSHA 1910.269)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-ink-2" aria-hidden="true" />
                        <span className="min-w-0 break-words text-ink">{c.name}</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {hasUnqualified && (
            <p className="border border-danger bg-paper p-3 text-sm font-medium text-ink" role="alert">
              Form cannot be submitted with unqualified crew members on energized work.
            </p>
          )}
          <label className="flex min-h-11 items-center gap-3 py-2">
            <input
              type="checkbox"
              checked={data.crew_qualifications_verified}
              onChange={(e) =>
                handleChange({
                  crew_qualifications_verified: e.target.checked,
                  crew_qualification_issues: e.target.checked ? [] : unqualifiedNames,
                })
              }
              disabled={disabled || hasUnqualified}
              className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
            />
            <span className="text-sm text-ink">Crew qualifications verified (all qualified)</span>
          </label>
        </div>
      )}

      {secondWorkerRequired && (
        <div>
          <label className="mb-2 flex min-h-11 items-center gap-3 py-2">
            <input
              type="checkbox"
              checked={true}
              readOnly
              className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember"
            />
            <span className="text-sm text-ink">A second qualified employee is within voice range (required &gt;750V)</span>
          </label>
          <input
            type="text"
            placeholder="Second worker name"
            value={data.second_worker_name}
            onChange={(e) => handleChange({ second_worker_name: e.target.value })}
            disabled={disabled}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:outline-ember disabled:border-dashed"
          />
        </div>
      )}

      <label className="flex min-h-11 items-center gap-3 border-t border-line-light py-2">
        <input
          type="checkbox"
          checked={data.loto_required}
          onChange={(e) => handleChange({ loto_required: e.target.checked })}
          disabled={disabled}
          className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
        />
        <span className="text-sm text-ink">Work involves de-energization requiring LOTO</span>
      </label>

      {data.loto_required && (
        <LOTOSection
          value={data.loto_data ?? {
            procedure_followed: data.loto_procedure_followed,
            lockout_device_applied: false,
            tagout_attached: false,
            zero_energy_verified: false,
            authorized_employee: data.loto_authorized_employee,
            lockout_datetime: new Date().toISOString().slice(0, 16),
          }}
          onChange={(loto) => {
            if (loto)
              handleChange({
                loto_procedure_followed: loto.procedure_followed,
                loto_authorized_employee: loto.authorized_employee,
                loto_data: loto,
              });
          }}
          disabled={disabled}
        />
      )}
    </div>
  );
}
