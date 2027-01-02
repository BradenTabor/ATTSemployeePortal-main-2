import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react';
import type { LOTOData } from '../../types/electricalHazard';
import { cn } from '../../lib/utils';

interface LOTOSectionProps {
  value: LOTOData | null;
  onChange: (data: LOTOData | null) => void;
  disabled?: boolean;
}

const INITIAL: LOTOData = {
  procedure_followed: false,
  lockout_device_applied: false,
  tagout_attached: false,
  zero_energy_verified: false,
  authorized_employee: '',
  lockout_datetime: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
};

export function LOTOSection({ value, onChange, disabled }: LOTOSectionProps) {
  const data = value ?? INITIAL;

  const handleChange = (updates: Partial<LOTOData>) => {
    onChange({ ...data, ...updates });
  };

  const handleCheck = (key: keyof LOTOData, checked: boolean) => {
    handleChange({ [key]: checked });
  };

  return (
    <div className="relative min-w-0 space-y-4 rounded-none border border-line-light bg-paper p-4 text-ink [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]" role="group" aria-label="LOTO (Lockout/Tagout) section">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-ink-2">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <p className="border-b border-line-light pb-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
        LOTO (29 CFR 1910.147)
      </p>
      <div className="space-y-2">
        <label className="flex min-h-11 items-center gap-3 border-b border-line-light py-2">
          <input
            type="checkbox"
            checked={data.procedure_followed}
            onChange={(e) => handleCheck('procedure_followed', e.target.checked)}
            disabled={disabled}
            className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
          />
          <span className="text-sm text-ink">LOTO procedure followed (required)</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 border-b border-line-light py-2">
          <input
            type="checkbox"
            checked={data.lockout_device_applied}
            onChange={(e) => handleCheck('lockout_device_applied', e.target.checked)}
            disabled={disabled}
            className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
          />
          <span className="text-sm text-ink">Lockout device applied (required)</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 border-b border-line-light py-2">
          <input
            type="checkbox"
            checked={data.tagout_attached}
            onChange={(e) => handleCheck('tagout_attached', e.target.checked)}
            disabled={disabled}
            className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
          />
          <span className="text-sm text-ink">Tagout attached (required)</span>
        </label>
        <label className="flex min-h-11 items-center gap-3 border-b border-line-light py-2">
          <input
            type="checkbox"
            checked={data.zero_energy_verified}
            onChange={(e) => handleCheck('zero_energy_verified', e.target.checked)}
            disabled={disabled}
            className="h-5 w-5 shrink-0 rounded-none border-line-light accent-ember focus-visible:outline-ember disabled:border-dashed"
          />
          <span className="text-sm text-ink">Energy source verified at zero-energy state (required)</span>
        </label>
      </div>
      <div>
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-2">Authorized employee performing lockout</label>
        <input
          type="text"
          value={data.authorized_employee}
          onChange={(e) => handleChange({ authorized_employee: e.target.value })}
          disabled={disabled}
          placeholder="Name"
          className={cn(
            "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 disabled:border-dashed",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          )}
        />
      </div>
      <div>
        <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.08em] text-ink-2">Date/time of lockout</label>
        <div className="relative group">
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
        <input
          type="datetime-local"
          value={data.lockout_datetime}
          onChange={(e) => handleChange({ lockout_datetime: e.target.value })}
          disabled={disabled}
          className={cn(
            "min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper py-2 pl-3 pr-9 text-sm text-ink [color-scheme:light] disabled:border-dashed",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          )}
        />
        </div>
      </div>
    </div>
  );
}
