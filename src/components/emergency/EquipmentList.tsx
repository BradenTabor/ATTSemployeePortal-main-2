import type { EquipmentLocation } from '../../config/emergency/types';
import { EQUIPMENT_LABELS } from '../../lib/emergency';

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

interface EquipmentListProps {
  equipment: EquipmentLocation[];
}

const EQUIPMENT_ICONS: Record<string, string> = {
  AED: '🫀',
  'first-aid-kit': '🩹',
  'fire-extinguisher-abc': '🧯',
  'fire-extinguisher-co2': '🧯',
  'eyewash-station': '👁️',
  'emergency-shower': '🚿',
  'spill-kit': '🧪',
};

export default function EquipmentList({ equipment }: EquipmentListProps) {
  const byType = equipment.reduce<Record<string, EquipmentLocation[]>>((acc, item) => {
    const key = item.type;
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const typeOrder = [
    'AED',
    'first-aid-kit',
    'fire-extinguisher-abc',
    'fire-extinguisher-co2',
    'eyewash-station',
    'emergency-shower',
    'spill-kit',
  ];

  return (
    <section
      className="mx-auto w-full min-w-0 max-w-[1320px] space-y-6 px-5 text-bone sm:px-8 [overflow-wrap:anywhere]"
      aria-labelledby="equipment-heading"
      role="region"
    >
      <h2 id="equipment-heading" className="type-novel text-[clamp(1.5rem,4vw,2rem)] leading-tight text-bone">
        Equipment <em className="type-editorial-alt font-normal">locations</em>
      </h2>
      {equipment.length === 0 && (
        <p className="border border-dashed border-line-dark bg-surface-1 p-5 text-sm text-bone-2">
          No equipment locations are listed for this site.
        </p>
      )}
      <div className="space-y-3">
        {typeOrder.map((type) => {
          const items = byType[type];
          if (!items || items.length === 0) return null;
          const label = EQUIPMENT_LABELS[type as keyof typeof EQUIPMENT_LABELS] ?? type;
          const icon = EQUIPMENT_ICONS[type] ?? '📦';

          return (
            <div
              key={type}
              className="equipment-section relative border border-line-light bg-paper p-5 text-ink"
            >
              <FrameTicks />
              <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink mb-3 flex items-center gap-2">
                <span aria-hidden="true" className="text-base">{icon}</span>
                {label}
              </h3>
              <ul className="divide-y divide-line-light text-sm [&>li]:py-3">
                {items.map((item, i) => (
                  <li key={i} className="text-ink flex items-start gap-2">
                    <span className="text-ink-2 select-none mt-0.5" aria-hidden="true">•</span>
                    <span className="min-w-0">
                      <span className="text-ink">{item.location}</span>
                      {item.floor && <span className="text-ink-2"> — {item.floor}</span>}
                      {item.notes && <span className="text-ink-2"> ({item.notes})</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
