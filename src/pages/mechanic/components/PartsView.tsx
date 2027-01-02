/**
 * Parts View Component
 * 
 * Unified view for tracking all fixes and parts usage across:
 * - Repairs log entries
 * - DVIR deficiency corrections
 * - Equipment inspection fixes
 * 
 * Features:
 * - Fixes AI summary panel
 * - Filterable fix history
 * - Per-asset cost tracking
 * - Pagination
 */

import { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  X,
  Filter,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Truck,
  Wrench,
  Package,
  DollarSign,
  FileText,
  ClipboardCheck,
  Cog,
  AlertCircle,
} from 'lucide-react';
import { useUnifiedFixes } from '../hooks/useUnifiedFixes';
import FixesAiPanel from './FixesAiPanel';
import PartsCostAnalytics from './PartsCostAnalytics';
import ExportReportsPanel from './ExportReportsPanel';
import type { UnifiedFix, UnifiedFixFilters, AssetType, FixSource } from '../types/maintenance.types';
import TableSkeleton from '../../../components/skeletons/TableSkeleton';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

// =============================================================================
// CONSTANTS
// =============================================================================

const SOURCE_CONFIG: Record<FixSource, { label: string; color: string; icon: React.ReactNode }> = {
  repairs_log: { label: 'Repair Log', color: 'bg-surface-2 text-bone-2 border-line-dark', icon: <Wrench className="w-3 h-3" /> },
  dvir: { label: 'DVIR', color: 'bg-surface-2 text-bone-2 border-line-dark', icon: <ClipboardCheck className="w-3 h-3" /> },
  equipment: { label: 'Equipment', color: 'bg-surface-2 text-bone-2 border-line-dark', icon: <Cog className="w-3 h-3" /> },
};

const ASSET_TYPE_CONFIG: Record<AssetType, { label: string; color: string }> = {
  truck: { label: 'Truck', color: 'text-bone-2' },
  chipper: { label: 'Chipper', color: 'text-bone-2' },
  trailer: { label: 'Trailer', color: 'text-bone-2' },
  equipment: { label: 'Equipment', color: 'text-bone-2' },
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatCurrency(amount: number | null | undefined): string {
  if (!amount) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatMileage(mileage: number | null | undefined): string {
  if (!mileage) return '—';
  return mileage.toLocaleString() + ' mi';
}

// =============================================================================
// FIX ROW COMPONENT
// =============================================================================

interface FixRowProps {
  fix: UnifiedFix;
  isSelected: boolean;
  onSelect: () => void;
  index: number;
}

function FixRow({ fix, isSelected, onSelect }: FixRowProps) {
  const sourceConfig = SOURCE_CONFIG[fix.source];
  const assetConfig = ASSET_TYPE_CONFIG[fix.asset_type];
  const effectiveCost = fix.cost || fix.estimated_cost || 0;
  const isEstimated = !fix.cost && fix.estimated_cost;
  
  return (
    <motion.button
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      onClick={onSelect}
      className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full text-left px-3 sm:px-4 py-2.5 sm:py-3 transition-colors motion-reduce:transition-none duration-150 flex items-start gap-2 sm:gap-3 group border-b border-line-dark active:bg-surface-2 min-h-[64px] ${
        isSelected
          ? 'bg-ember/10 text-ember border-l border-l-ember ring-1 ring-inset ring-ember'
          : 'border-l border-l-transparent hover:bg-surface-2'
      }`}
    >
      {/* Source Badge */}
      <div className={`mt-0.5 w-6 h-6 sm:w-7 sm:h-7 rounded-none flex items-center justify-center flex-shrink-0 border ${sourceConfig.color}`}>
        {sourceConfig.icon}
      </div>
      
      {/* Main Content */}
      <div className="flex-1 min-w-0">
        {/* Asset & Date Row */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
          <span className="font-semibold text-xs sm:text-sm text-bone truncate">{fix.asset_number}</span>
          <span className={`text-[11px] px-1 sm:px-1.5 py-0.5 rounded-none border ${ASSET_TYPE_CONFIG[fix.asset_type].color} bg-surface-2 border-line-dark flex-shrink-0`}>
            {assetConfig.label}
          </span>
          <span className="text-[11px] text-bone-2 ml-auto flex-shrink-0">{formatDate(fix.fix_date)}</span>
        </div>
        
        {/* Description */}
        <p className="text-[11px] sm:text-xs text-bone-2 line-clamp-2 mb-0.5 sm:mb-1">{fix.description}</p>
        
        {/* Meta Row */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Source - hidden on mobile to save space */}
          <span className={`hidden sm:inline text-[11px] px-1.5 py-0.5 rounded-none border ${sourceConfig.color}`}>
            {sourceConfig.label}
          </span>
          
          {/* Cost */}
          <span className={`text-[11px] font-medium ${isEstimated ? 'text-bone-2' : 'text-bone-2'}`}>
            {formatCurrency(effectiveCost)}{isEstimated && '*'}
          </span>
          
          {/* Mileage - hidden on mobile */}
          {fix.mileage_at_fix && (
            <span className="hidden sm:inline text-[11px] text-bone-2">{formatMileage(fix.mileage_at_fix)}</span>
          )}
          
          {/* Parts count */}
          {fix.parts_used && fix.parts_used.length > 0 && (
            <span className="text-[11px] text-bone-2">
              {fix.parts_used.length} <span className="hidden xs:inline">part{fix.parts_used.length !== 1 ? 's' : ''}</span>
            </span>
          )}
        </div>
      </div>
      
      <ChevronRight className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-colors motion-reduce:transition-none flex-shrink-0 mt-1.5 sm:mt-2 ${
        isSelected ? 'text-ember' : 'text-bone-2 group-hover:text-bone-2'
      }`} />
    </motion.button>
  );
}

// =============================================================================
// FIX DETAIL PANEL
// =============================================================================

interface FixDetailPanelProps {
  fix: UnifiedFix | null;
}

function FixDetailPanel({ fix }: FixDetailPanelProps) {
  if (!fix) {
    return (
      <div className="relative h-full min-h-[220px] rounded-none border border-line-dark bg-surface-1 p-6 flex flex-col items-center justify-center text-center text-bone [&_p]:text-bone-2 [&_svg]:text-bone-2">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-none bgsurface-2 border border-line-light mb-4">
          <Package className="w-6 h-6 text-ink-2" />
        </div>
        <p className="type-novel text-xl font-semibold text-bone mb-1">Select a Fix Record</p>
        <p className="text-xs text-ink-2 max-w-xs">
          Choose a fix from the list to view details, parts used, and cost breakdown
        </p>
      </div>
    );
  }
  
  const sourceConfig = SOURCE_CONFIG[fix.source];
  const assetConfig = ASSET_TYPE_CONFIG[fix.asset_type];
  const effectiveCost = fix.cost || fix.estimated_cost || 0;
  const isEstimated = !fix.cost && fix.estimated_cost;
  
  return (
    <motion.div
      key={fix.id}
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink overflow-hidden"
    >
      <FrameTicks />
      {/* Header */}
      <div className="px-4 py-3 bg-paper border-b border-line-light">
        <div className="flex min-w-0 items-start gap-3">
          <div className={`w-10 h-10 rounded-none flex items-center justify-center border bg-paper-2 text-ink border-line-light`}>
            {sourceConfig.icon}
          </div>
          <div className="min-w-0 break-words">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">{fix.asset_number}</span>
              <span className={`text-[11px] px-1.5 py-0.5 rounded-none border text-ink-2 bg-paper-2 border-line-light`}>
                {assetConfig.label}
              </span>
            </div>
            <p className="text-xs text-ink-2">{formatDate(fix.fix_date)}</p>
          </div>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-4 sm:p-5 space-y-5 break-words">
        {/* Description */}
        <div>
          <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
            Fix Description
          </label>
          <p className="text-sm text-ink-2">{fix.description}</p>
        </div>
        
        {/* Deficiencies Corrected */}
        {fix.deficiencies_corrected && fix.deficiencies_corrected.length > 0 && (
          <div>
            <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-2 font-medium">
              Issues Corrected
            </label>
            <div className="flex flex-wrap gap-1.5">
              {fix.deficiencies_corrected.map((def, i) => (
                <span
                  key={i}
                  className="text-[11px] px-2 py-1 rounded-none bg-paper-2 text-ink-2 border border-line-light"
                >
                  ✓ {def}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {/* Parts Used */}
        {fix.parts_used && fix.parts_used.length > 0 && (
          <div>
            <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-2 font-medium">
              Parts Used
            </label>
            <div className="space-y-1.5">
              {fix.parts_used.map((part, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-none bg-paper-2 border border-line-light"
                >
                  <div>
                    <span className="text-sm text-ink">{part.part_name}</span>
                    {part.part_number && (
                      <span className="text-[11px] text-ink-2 ml-2">#{part.part_number}</span>
                    )}
                  </div>
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="text-xs text-ink-2">×{part.quantity}</span>
                    {part.cost && (
                      <span className="text-xs font-medium text-ink-2">{formatCurrency(part.cost)}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Metadata Grid */}
        <div className="grid grid-cols-2 gap-3">
          {/* Cost */}
          <div className="rounded-none border border-line-light bg-paper-2 p-3">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-3.5 h-3.5 text-ink-2" />
              <span className="font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 font-medium">
                {isEstimated ? 'Est. Cost' : 'Cost'}
              </span>
            </div>
            <p className={`text-lg font-bold ${isEstimated ? 'text-ink-2' : 'text-ink'}`}>
              {formatCurrency(effectiveCost)}
            </p>
          </div>
          
          {/* Mileage */}
          <div className="rounded-none border border-line-light bg-paper-2 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Truck className="w-3.5 h-3.5 text-ink-2" />
              <span className="font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 font-medium">Mileage</span>
            </div>
            <p className="text-lg font-bold text-ink">{formatMileage(fix.mileage_at_fix)}</p>
          </div>
          
          {/* Source */}
          <div className="rounded-none border border-line-light bg-paper-2 p-3">
            <div className="flex items-center gap-2 mb-1">
              <FileText className="w-3.5 h-3.5 text-ink-2" />
              <span className="font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 font-medium">Source</span>
            </div>
            <p className="text-sm font-medium text-ink">{sourceConfig.label}</p>
          </div>
          
          {/* Performed By */}
          <div className="rounded-none border border-line-light bg-paper-2 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Wrench className="w-3.5 h-3.5 text-ink-2" />
              <span className="font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 font-medium">Performed By</span>
            </div>
            <p className="text-sm font-medium text-ink truncate">{fix.performed_by || 'Unknown'}</p>
          </div>
        </div>
        
        {/* Notes */}
        {fix.notes && (
          <div>
            <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">Notes</label>
            <p className="text-xs text-ink-2 p-3 rounded-none bg-paper-2 border border-line-light">{fix.notes}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// =============================================================================
// FILTER BAR COMPONENT
// =============================================================================

interface FilterBarProps {
  filters: UnifiedFixFilters;
  onFiltersChange: (filters: UnifiedFixFilters) => void;
  onClear: () => void;
}

function FilterBar({ filters, onFiltersChange, onClear }: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  const hasActiveFilters = filters.search || filters.asset_type !== 'all' || filters.source !== 'all' || 
    filters.date_from || filters.date_to;
  
  return (
    <div className="relative rounded-none border border-line-light bg-paper p-4 text-ink mb-5">
      <FrameTicks />
      <div className="flex flex-col gap-2 sm:gap-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2" />
          <input
            type="text"
            placeholder="Search by asset #, description..."
            value={filters.search || ''}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light rounded-none pl-8 sm:pl-9 pr-12 py-2.5 sm:py-2 text-xs sm:text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none min-h-[44px]"
          />
          {filters.search && (
            <button
              onClick={() => onFiltersChange({ ...filters, search: '' })}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 absolute right-0 top-1/2 -translate-y-1/2 text-ink-2 hover:text-ink active:text-ink-2 transition-colors motion-reduce:transition-none p-1"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
        </div>
        
        {/* Filters Row */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
          {/* Asset Type Filter */}
          <div className="relative min-w-0 flex-1"><select
            value={filters.asset_type || 'all'}
            onChange={(e) => onFiltersChange({ ...filters, asset_type: e.target.value as AssetType | 'all' })}
            className="min-h-11 w-full min-w-0 appearance-none bg-paper-2 border border-line-light rounded-none pl-3 pr-9 py-2 text-xs sm:text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember min-h-[44px]"
          >
            <option value="all">All Assets</option>
            <option value="truck">Trucks</option>
            <option value="chipper">Chippers</option>
            <option value="trailer">Trailers</option>
            <option value="equipment">Equipment</option>
          </select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" /></div>
          
          {/* Source Filter */}
          <div className="relative min-w-0 flex-1"><select
            value={filters.source || 'all'}
            onChange={(e) => onFiltersChange({ ...filters, source: e.target.value as FixSource | 'all' })}
            className="min-h-11 w-full min-w-0 appearance-none bg-paper-2 border border-line-light rounded-none pl-3 pr-9 py-2 text-xs sm:text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember min-h-[44px]"
          >
            <option value="all">All Sources</option>
            <option value="repairs_log">Repair Logs</option>
            <option value="dvir">DVIR Fixes</option>
            <option value="equipment">Equipment</option>
          </select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" /></div>
          
          {/* Advanced Toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-none text-[11px] sm:text-xs font-medium transition-colors motion-reduce:transition-none min-h-[44px] ${
              showAdvanced ? 'border border-ember bg-ember/10 text-ember' : 'text-ink-2 hover:text-ink active:text-ink hover:bg-paper-2 active:bg-paper-2'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span className="hidden xs:inline">More</span>
          </button>
          
          {/* Clear */}
          {hasActiveFilters && (
            <button
              onClick={onClear}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-none text-[11px] sm:text-xs font-medium text-ink-2 hover:text-ink-2 active:text-ink-2 hover:bg-paper-2 active:bg-paper-2 border border-line-light transition-colors motion-reduce:transition-none min-h-[44px]"
            >
              <X className="w-3 h-3" />
              <span className="hidden xs:inline">Clear</span>
            </button>
          )}
        </div>
      </div>
      
      {/* Advanced Filters */}
      <AnimatePresence>
        {showAdvanced && (
          <motion.div
            initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 min-[440px]:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 mt-3 border-t border-line-light">
              {/* Date From */}
              <div>
                <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">From</label>
                <div className="relative"><input
                  type="date"
                  value={filters.date_from || ''}
                  onChange={(e) => onFiltersChange({ ...filters, date_from: e.target.value })}
                  className="[&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light rounded-none pl-3 pr-9 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember [color-scheme:light]"
                /><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" /></div>
              </div>
              
              {/* Date To */}
              <div>
                <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">To</label>
                <div className="relative"><input
                  type="date"
                  value={filters.date_to || ''}
                  onChange={(e) => onFiltersChange({ ...filters, date_to: e.target.value })}
                  className="[&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light rounded-none pl-3 pr-9 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember [color-scheme:light]"
                /><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" /></div>
              </div>
              
              {/* Min Cost */}
              <div>
                <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">Min Cost</label>
                <input
                  type="number"
                  min="0"
                  placeholder="$0"
                  value={filters.cost_min || ''}
                  onChange={(e) => onFiltersChange({ ...filters, cost_min: e.target.value ? Number(e.target.value) : undefined })}
                  className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light rounded-none px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                />
              </div>
              
              {/* Max Cost */}
              <div>
                <label className="block font-mono text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">Max Cost</label>
                <input
                  type="number"
                  min="0"
                  placeholder="$∞"
                  value={filters.cost_max || ''}
                  onChange={(e) => onFiltersChange({ ...filters, cost_max: e.target.value ? Number(e.target.value) : undefined })}
                  className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light rounded-none px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function PartsView() {
  const {
    fixes,
    filteredFixes,
    paginatedFixes,
    assetStats,
    aiSummary,
    isLoadingAi,
    aiError,
    currentPage,
    totalPages,
    totalCount,
    setCurrentPage,
    filters,
    setFilters,
    clearFilters,
    isLoading,
    error,
    generateAiSummary,
    totalCost,
    totalEstimatedCost,
    fixesThisMonth,
  } = useUnifiedFixes();
  
  const [selectedFixId, setSelectedFixId] = useState<string | null>(null);
  
  const selectedFix = useMemo(() => 
    fixes.find(f => f.id === selectedFixId) || null,
  [fixes, selectedFixId]);
  
  const handleSelectFix = useCallback((fixId: string) => {
    setSelectedFixId(prev => prev === fixId ? null : fixId);
  }, []);
  
  return (
    <div className="mx-auto w-full max-w-[1320px] min-w-0 space-y-5 px-5 sm:px-8">
      {/* Fixes AI Panel */}
      <FixesAiPanel
        summary={aiSummary}
        isLoading={isLoadingAi}
        error={aiError}
        onGenerate={generateAiSummary}
        totalCost={totalCost}
        totalEstimatedCost={totalEstimatedCost}
        fixesThisMonth={fixesThisMonth}
      />
      
      {/* Cost Analytics Panel */}
      {!isLoading && fixes.length > 0 && (
        <PartsCostAnalytics
          fixes={fixes}
          assetStats={assetStats}
        />
      )}
      
      {/* Export Reports Panel */}
      {!isLoading && fixes.length > 0 && (
        <ExportReportsPanel
          fixes={filteredFixes}
          assetStats={assetStats}
          totalCost={totalCost}
          totalEstimatedCost={totalEstimatedCost}
        />
      )}
      
      {/* Filter Bar */}
      <FilterBar
        filters={filters}
        onFiltersChange={setFilters}
        onClear={clearFilters}
      />
      
      {/* Loading State */}
      {isLoading && (
        <TableSkeleton rows={5} columns={4} variant="ember" />
      )}
      
      {/* Error State */}
      {error && (
        <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-4 py-3 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-danger flex-shrink-0" />
          <p className="text-sm text-danger">{error}</p>
        </div>
      )}
      
      {/* Main Content */}
      {!isLoading && !error && (
        <div className="grid min-w-0 gap-4 xl:grid-cols-3">
          {/* Fix List */}
          <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone overflow-hidden flex flex-col">
            <FrameTicks />
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-surface-1 border-b border-line-dark">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-bone-2" />
                <span className="type-novel text-lg font-semibold text-bone">Fix <em className="type-editorial-alt font-normal">History</em></span>
                <span className="text-[11px] text-bone-2">({totalCount})</span>
              </div>
              {/* Pagination */}
              {totalCount > 0 && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 tap-44 relative p-1 rounded-none text-bone-2 hover:text-bone hover:bg-surface-2 disabled:opacity-30 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] text-bone-2 min-w-[40px] text-center">
                    {currentPage}/{totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 tap-44 relative p-1 rounded-none text-bone-2 hover:text-bone hover:bg-surface-2 disabled:opacity-30 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            
            {/* List */}
            <div className="max-h-[600px] overflow-y-auto flex-1">
              {paginatedFixes.length === 0 ? (
                <div className="p-6 text-center text-bone-2">
                  <Package className="w-10 h-10 text-bone-2 mx-auto mb-2" />
                  <p className="text-sm">
                    {filters.search || filters.asset_type !== 'all' || filters.source !== 'all'
                      ? 'No fixes match your filters'
                      : 'No fixes recorded yet'}
                  </p>
                </div>
              ) : (
                paginatedFixes.map((fix, index) => (
                  <FixRow
                    key={fix.id}
                    fix={fix}
                    isSelected={fix.id === selectedFixId}
                    onSelect={() => handleSelectFix(fix.id)}
                    index={index}
                  />
                ))
              )}
            </div>
          </div>
          
          {/* Detail Panel */}
          <div className="min-w-0 xl:col-span-2">
            <AnimatePresence mode="wait">
              <FixDetailPanel fix={selectedFix} />
            </AnimatePresence>
          </div>
        </div>
      )}
      
      {/* Estimated Cost Note */}
      <p className="text-[11px] text-bone-2 text-center">
        * Estimated costs are used when actual costs are not recorded
      </p>
    </div>
  );
}
