import type { ElectricalQualificationLevel } from '../../types/electricalQualification';
import { QUALIFICATION_LABELS } from '../../types/electricalQualification';

interface QualificationBadgeProps {
  level: ElectricalQualificationLevel;
  className?: string;
}

const BADGE_CLASSES: Record<ElectricalQualificationLevel, string> = {
  unqualified: 'border-danger/60 text-bone',
  line_clearance_tree_trimmer: 'border-line-dark text-bone',
  qualified_269: 'border-line-dark text-bone',
};

export function QualificationBadge({ level, className = '' }: QualificationBadgeProps) {
  const label = QUALIFICATION_LABELS[level];
  const colorClass = BADGE_CLASSES[level];
  return (
    <span
      className={`inline-flex max-w-full items-center gap-2 rounded-none border bg-surface-1 px-2 py-1 font-mono text-[11px] font-medium leading-relaxed tracking-wide ${colorClass} ${className}`}
      role="status"
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${level === 'qualified_269' ? 'bg-verdant-500' : level === 'unqualified' ? 'bg-danger' : 'bg-amber'}`} />
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}
