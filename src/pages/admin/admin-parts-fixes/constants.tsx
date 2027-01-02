/**
 * Constants for AdminPartsFixesOverview page
 */

import { Wrench, ClipboardCheck, Cog } from 'lucide-react';
import type { FixSource, AssetType } from '../../mechanic/types/maintenance.types';

// =============================================================================
// SOURCE CONFIGURATION
// =============================================================================

export const SOURCE_CONFIG: Record<FixSource, { label: string; color: string; bgColor: string; icon: React.ReactNode }> = {
  repairs_log: { 
    label: 'Repair Log', 
    color: 'text-bone-2',
    bgColor: 'bg-surface-2 border-line-dark',
    icon: <Wrench className="w-3.5 h-3.5" /> 
  },
  dvir: { 
    label: 'DVIR', 
    color: 'text-bone-2',
    bgColor: 'bg-surface-2 border-line-dark',
    icon: <ClipboardCheck className="w-3.5 h-3.5" /> 
  },
  equipment: { 
    label: 'Equipment', 
    color: 'text-bone-2',
    bgColor: 'bg-surface-2 border-line-dark',
    icon: <Cog className="w-3.5 h-3.5" /> 
  },
};

// =============================================================================
// ASSET TYPE CONFIGURATION
// =============================================================================

export const ASSET_TYPE_CONFIG: Record<AssetType, { label: string; color: string }> = {
  truck: { label: 'Truck', color: 'text-bone-2' },
  chipper: { label: 'Chipper', color: 'text-bone-2' },
  trailer: { label: 'Trailer', color: 'text-bone-2' },
  equipment: { label: 'Equipment', color: 'text-bone-2' },
};
