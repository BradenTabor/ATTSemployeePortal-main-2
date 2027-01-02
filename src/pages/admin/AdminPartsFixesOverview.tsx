/**
 * Admin Parts & Fixes Overview Page
 * 
 * Comprehensive admin-level view of all fleet maintenance and repairs:
 * - Fleet-wide fix analytics and trends
 * - Cost breakdown and budgeting insights
 * - Mechanic performance tracking
 * - Recurring issues detection
 * - Export capabilities for accounting
 * - All data from repairs log, DVIR fixes, and equipment fixes
 */

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import {
  Package,
  DollarSign,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Search,
  X,
  ChevronRight,
  ChevronDown,
  Filter,
  FileSpreadsheet,
  Calendar,
  Truck,
  BarChart3,
  Sparkles,
  RefreshCw,
  Loader2,
  Shield,
  Crown,
  Cog,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

// Import from mechanic module
import { useUnifiedFixes } from '../mechanic/hooks/useUnifiedFixes';
import type { 
  UnifiedFix, 
  UnifiedFixFilters, 
  AssetFixStats, 
  AssetType, 
  FixSource,
  FixesAiSummary,
} from '../mechanic/types/maintenance.types';

// Import from extracted module
import {
  SOURCE_CONFIG,
  ASSET_TYPE_CONFIG,
  formatCurrency,
  formatDate,
  formatMileage,
  getEffectiveCost,
} from './admin-parts-fixes';

const PANEL = 'relative min-w-0 rounded-none border border-line-dark bg-surface-1';
const LABEL = 'font-mono text-[11px] font-medium uppercase tracking-[0.12em]';
const SECONDARY = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone transition-colors hover:border-bone/40 hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:text-bone-3 motion-reduce:transition-none';
const FIELD = 'min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper-2 px-3 py-2 text-base text-ink placeholder:text-ink-2 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px !m-0 ${paper ? 'text-ink/60' : 'text-bone/60'}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// =============================================================================
// SCROLL REVEAL COMPONENT
// =============================================================================

function ScrollRevealSection({ 
  children, 
  delay = 0,
  className = '' 
}: { 
  children: React.ReactNode; 
  delay?: number;
  className?: string;
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-50px' });

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, delay: isInView ? Math.min(delay, 0.05) : 0 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// =============================================================================
// STAT CARD COMPONENT
// =============================================================================

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon: React.ReactNode;
  trend?: number;
  onClick?: () => void;
}

function StatCard({ label, value, subValue, icon, trend, onClick }: StatCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`${PANEL} min-h-28 p-3 text-left sm:p-4 ${onClick ? 'cursor-pointer hover:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember' : 'cursor-default disabled:border-dashed'}`}
    >
      <FrameTicks />
      <div className="mb-3 flex flex-wrap items-center gap-2 text-bone-2">
        <span aria-hidden="true">{icon}</span>
        <span className={`${LABEL} break-words`}>{label}</span>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="type-novel break-words text-[clamp(1.2rem,3vw,1.75rem)] font-semibold tabular-nums text-bone">{value}</p>
          {subValue && <p className="mt-1 text-xs text-bone-2">{subValue}</p>}
        </div>
        {trend !== undefined && trend !== 0 && (
          <div className={`flex items-center gap-1 font-mono text-[11px] ${trend > 0 ? 'text-danger' : 'text-bone-2'}`}>
            {trend > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(trend).toFixed(0)}%
          </div>
        )}
      </div>
    </button>
  );
}

// =============================================================================
// ADMIN AI INSIGHTS PANEL
// =============================================================================

interface AdminAiInsightsPanelProps {
  summary: FixesAiSummary | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
  fixes: UnifiedFix[];
}

function AdminAiInsightsPanel({
  summary,
  isLoading,
  error,
  onGenerate,
  fixes,
}: AdminAiInsightsPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const hasTriggeredRef = useRef(false);
  
  const hasData = fixes.length > 0;

  // Auto-generate on first mount if no summary exists (only with real fix data)
  useEffect(() => {
    if (hasData && !summary && !isLoading && !error && !hasTriggeredRef.current) {
      hasTriggeredRef.current = true;
      // Delay to allow data to load first
      const timer = setTimeout(() => {
        onGenerate();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [summary, isLoading, error, onGenerate, hasData]);
  
  // Calculate additional admin metrics
  const metrics = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];
    
    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
    const sixtyDaysAgoStr = sixtyDaysAgo.toISOString().split('T')[0];
    
    // Current 30 days
    const currentPeriod = fixes.filter(f => f.fix_date >= thirtyDaysAgoStr);
    const currentCost = currentPeriod.reduce((sum, f) => sum + getEffectiveCost(f), 0);
    
    // Previous 30 days
    const previousPeriod = fixes.filter(f => f.fix_date >= sixtyDaysAgoStr && f.fix_date < thirtyDaysAgoStr);
    const previousCost = previousPeriod.reduce((sum, f) => sum + getEffectiveCost(f), 0);
    
    const costChange = previousCost > 0 ? ((currentCost - previousCost) / previousCost) * 100 : 0;
    
    // By source breakdown
    const bySource = fixes.reduce((acc, f) => {
      acc[f.source] = (acc[f.source] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    // Recurring issues (same asset + same issue 2+ times)
    const recurringMap = new Map<string, number>();
    for (const fix of fixes) {
      for (const issue of fix.deficiencies_corrected || []) {
        const key = `${fix.asset_number}_${issue}`;
        recurringMap.set(key, (recurringMap.get(key) || 0) + 1);
      }
    }
    const recurringCount = Array.from(recurringMap.values()).filter(c => c >= 2).length;
    
    return {
      currentPeriodFixes: currentPeriod.length,
      currentPeriodCost: currentCost,
      previousPeriodFixes: previousPeriod.length,
      previousPeriodCost: previousCost,
      costChange,
      bySource,
      recurringCount,
      avgCostPerFix: fixes.length > 0 ? fixes.reduce((sum, f) => sum + getEffectiveCost(f), 0) / fixes.length : 0,
    };
  }, [fixes]);
  
  return (
    <section className={PANEL}>
      <FrameTicks />
      <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="flex min-h-11 min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
        >
          <Sparkles aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-blueprint" />
          <div className="min-w-0">
            <h2 className="type-novel text-xl font-semibold leading-tight text-bone break-normal sm:text-2xl">
              Fleet Maintenance <span className="type-editorial-alt">Intelligence</span>
            </h2>
            <p className="mt-2 flex items-center gap-2 text-xs text-bone-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
              <span className="sm:hidden">AI insights</span>
              <span className="hidden sm:inline">AI-powered insights • Executive summary</span>
            </p>
          </div>
          {isLoading && <Loader2 className="mt-1 h-4 w-4 shrink-0 motion-safe:animate-spin text-bone-2" />}
          <ChevronDown aria-hidden="true" className={`ml-auto mt-1 h-5 w-5 shrink-0 text-bone-2 ${isExpanded ? 'rotate-180' : ''}`} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onGenerate();
          }}
          disabled={isLoading || !hasData}
          className={`${SECONDARY} w-full justify-center sm:w-auto`}
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'motion-safe:animate-spin' : ''}`} />
          <span className="sm:hidden">Refresh</span>
          <span className="hidden sm:inline">Refresh AI</span>
        </button>
      </div>
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div key="fleet-insights" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <div className="space-y-4 border-t border-line-dark p-4 sm:p-5">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="30-Day Fixes" value={metrics.currentPeriodFixes} subValue={`vs ${metrics.previousPeriodFixes} prior`} icon={<Package className="h-4 w-4" />} />
                <StatCard label="30-Day Spend" value={formatCurrency(metrics.currentPeriodCost)} subValue={`${Math.abs(metrics.costChange).toFixed(0)}% vs prior`} trend={metrics.costChange} icon={<DollarSign className="h-4 w-4" />} />
                <StatCard label="Avg Cost/Fix" value={formatCurrency(metrics.avgCostPerFix)} icon={<BarChart3 className="h-4 w-4" />} />
                <StatCard label="Recurring" value={metrics.recurringCount} subValue="issues" icon={<AlertTriangle className="h-4 w-4" />} />
              </div>
              {error && (
                <div role="alert" className="flex items-start gap-3 border border-danger/40 bg-danger/10 p-4 text-sm text-bone">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-danger" />
                  <p className="min-w-0 break-words">{error}</p>
                </div>
              )}
              {isLoading && !summary && (
                <div role="status" className="space-y-3 border border-line-dark bg-surface-2 p-5">
                  <p className="flex items-center gap-2 text-sm text-bone"><Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />Analyzing fleet maintenance...</p>
                  <p className="text-xs text-bone-2">AI is processing</p>
                  <div aria-hidden="true" className="h-3 w-full bg-bone/20" />
                  <div aria-hidden="true" className="h-3 w-2/3 bg-bone/20" />
                </div>
              )}
              {!hasData && !isLoading && (
                <div role="status" className="border border-dashed border-line-dark bg-surface-2 p-5">
                  <p className={`${LABEL} text-bone`}>No maintenance activity recorded</p>
                  <p className="mt-2 max-w-prose text-sm leading-relaxed text-bone-2">
                    Zero fixes in this view does not mean the fleet is healthy. Overdue preventive maintenance and open DVIR/inspection findings are tracked separately in Preventive Maintenance and DVIR Review — start an AI summary once fixes are logged.
                  </p>
                </div>
              )}
              {hasData && !summary && !isLoading && !error && (
                <div className="border border-dashed border-line-dark bg-surface-2 p-5 text-center">
                  <Sparkles aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-blueprint" />
                  <p className="text-sm text-bone">Ready to Analyze</p>
                  <p className="mt-1 text-sm text-bone-2">Generate an AI-powered summary of your fleet maintenance</p>
                  <button onClick={onGenerate} className="cta-ember cta-shape-leaf mt-4 inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember">
                    <Sparkles aria-hidden="true" className="h-4 w-4" />Generate AI Summary
                  </button>
                </div>
              )}
              {hasData && summary && (
                <div className="border border-line-dark bg-surface-2 p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Sparkles aria-hidden="true" className="h-4 w-4 text-blueprint" />
                    <span className={`${LABEL} text-bone`}>AI Analysis</span>
                    <span className="border border-line-dark px-2 py-1 font-mono text-[11px] text-bone-2">GPT-4o</span>
                  </div>
                  <p className="break-words text-sm leading-relaxed text-bone">{summary.summary}</p>
                  <p className="mt-3 font-mono text-[11px] text-bone-2">{new Date(summary.generated_at).toLocaleDateString()}</p>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                {Object.entries(SOURCE_CONFIG).map(([source, config]) => (
                  <div key={source} className={`flex min-w-0 items-center gap-3 border ${config.bgColor} p-3`}>
                    <span aria-hidden="true" className={config.color}>{config.icon}</span>
                    <div className="min-w-0">
                      <p className={`${LABEL} ${config.color}`}>{config.label}</p>
                      <p className="type-novel mt-1 text-xl font-semibold tabular-nums text-bone">{metrics.bySource[source as FixSource] || 0}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// =============================================================================
// TOP ASSETS TABLE
// =============================================================================

interface TopAssetsTableProps {
  assets: AssetFixStats[];
  title: string;
}

function TopAssetsTable({ assets, title }: TopAssetsTableProps) {
  // Sort by total cost (recorded + estimated) to match "Expensive Assets" title
  const sortedByCost = useMemo(() => 
    [...assets].sort((a, b) => {
      const costA = a.total_cost + a.estimated_cost;
      const costB = b.total_cost + b.estimated_cost;
      return costB - costA; // Descending by cost
    }).slice(0, 10),
    [assets]
  );
  
  if (sortedByCost.length === 0) {
    return (
      <div className={`${PANEL} p-5 text-center`}>
        <FrameTicks />
        <h3 className="type-novel mb-4 text-lg font-semibold text-bone">{title}</h3>
        <Truck aria-hidden="true" className="mx-auto mb-2 h-8 w-8 text-bone-2" />
        <p className="text-sm text-bone-2">No data available</p>
      </div>
    );
  }

  // Now maxCost is correctly the highest since we sorted by cost
  const maxCost = sortedByCost[0]?.total_cost + sortedByCost[0]?.estimated_cost || 1;

  return (
    <div className={`${PANEL} overflow-hidden`}>
      <FrameTicks />
      <div className="border-b border-line-dark bg-surface-2 px-4 py-4">
        <h3 className="type-novel flex items-start gap-2 text-lg font-semibold leading-tight text-bone">
          <Crown aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-bone-2" />
          <span className="min-w-0">{title}</span>
        </h3>
      </div>
      <div className="max-h-[350px] divide-y divide-line-dark overflow-y-auto sm:max-h-none">
        {sortedByCost.map((asset, i) => {
          const totalCost = asset.total_cost + asset.estimated_cost;
          const barWidth = (totalCost / maxCost) * 100;

          return (
            <div key={`${asset.asset_type}-${asset.asset_number}`} className="px-4 py-3">
              <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="w-4 shrink-0 font-mono text-[11px] tabular-nums text-bone-2">{i + 1}</span>
                  <span className="min-w-0 break-words text-sm font-medium text-bone">{asset.asset_number}</span>
                  <span className={`${LABEL} shrink-0 border border-line-dark px-1.5 py-0.5 ${ASSET_TYPE_CONFIG[asset.asset_type].color}`}>{asset.asset_type.slice(0, 3)}</span>
                </div>
                <div className="ml-auto text-right">
                  <p className="font-mono text-xs font-medium tabular-nums text-bone">{formatCurrency(totalCost)}</p>
                  <p className="mt-1 text-xs text-bone-2">{asset.total_fixes} fixes</p>
                </div>
              </div>
              <div className="ml-6 h-1 overflow-hidden bg-surface-3">
                <div style={{ width: `${barWidth}%` }} className="h-full bg-blueprint" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================================
// RECENT FIXES TABLE
// =============================================================================

interface RecentFixesTableProps {
  fixes: UnifiedFix[];
  onSelectFix: (fix: UnifiedFix) => void;
  selectedFixId: string | null;
}

function RecentFixesTable({ fixes, onSelectFix, selectedFixId }: RecentFixesTableProps) {
  return (
    <div className={`${PANEL} overflow-hidden`}>
      <FrameTicks />
      <div className="border-b border-line-dark bg-surface-2 px-4 py-4">
        <h3 className="type-novel flex items-center gap-2 text-lg font-semibold text-bone">
          <Package aria-hidden="true" className="h-4 w-4 shrink-0 text-bone-2" />
          Recent Fixes
        </h3>
      </div>
      <div className="max-h-[400px] divide-y divide-line-dark overflow-y-auto">
        {fixes.length === 0 && (
          <div className="p-5 text-center">
            <Package aria-hidden="true" className="mx-auto mb-3 h-6 w-6 text-bone-2" />
            <p className="text-sm text-bone">No fixes match these filters</p>
            <p className="mt-1 text-sm text-bone-2">Adjust or clear the filters to view maintenance records.</p>
          </div>
        )}
        {fixes.slice(0, 20).map((fix) => {
          const sourceConfig = SOURCE_CONFIG[fix.source];
          // Use getEffectiveCost for consistency with aggregate metrics
          const effectiveCost = getEffectiveCost(fix);
          // Use == null to correctly handle $0 costs (warranty/no-charge repairs)
          const isEstimated = fix.cost == null;

          return (
            <motion.button
              key={fix.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              onClick={() => onSelectFix(fix)}
              aria-pressed={selectedFixId === fix.id}
              className={`min-h-11 w-full min-w-0 border px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none ${selectedFixId === fix.id ? 'border-ember bg-ember/10 text-ember' : 'border-transparent text-bone hover:bg-surface-2'}`}
            >
              <div className="flex items-start gap-3">
                <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center border ${sourceConfig.bgColor} ${sourceConfig.color}`}>{sourceConfig.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="min-w-0 break-words text-sm font-medium">{fix.asset_number}</span>
                    <span className={`${LABEL} shrink-0 border border-line-dark px-1.5 py-0.5 ${ASSET_TYPE_CONFIG[fix.asset_type].color}`}>{fix.asset_type.slice(0, 3)}</span>
                  </div>
                  <p className="line-clamp-2 break-words text-sm text-bone-2">{fix.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-bone-2">
                    <span>{formatDate(fix.fix_date)}</span>
                    <span className={isEstimated ? 'text-bone-2' : 'text-bone'}>{formatCurrency(effectiveCost)}{isEstimated && '*'}</span>
                  </div>
                </div>
                <ChevronRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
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
      <div className={`${PANEL} flex min-h-[200px] h-full flex-col items-center justify-center p-5 text-center sm:min-h-[400px]`}>
        <FrameTicks />
        <div className="inline-flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 rounded-none bg-surface-2 border border-line-dark mb-3 sm:mb-4">
          <Package className="w-5 h-5 sm:w-6 sm:h-6 text-bone-2" />
        </div>
        <p className="text-xs sm:text-sm font-medium text-bone-2 mb-1">Select a Fix</p>
        <p className="text-[11px] sm:text-xs text-bone-2 max-w-xs">
          Choose a fix from the list to view details
        </p>
      </div>
    );
  }
  
  const sourceConfig = SOURCE_CONFIG[fix.source];
  // Use getEffectiveCost for consistency with aggregate metrics
  const effectiveCost = getEffectiveCost(fix);
  // Use == null to correctly handle $0 costs (warranty/no-charge repairs)
  const isEstimated = fix.cost == null;
  
  return (
    <motion.div
      key={fix.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      className={`${PANEL} overflow-hidden`}
    >
      <FrameTicks />
      {/* Header */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-2 border-b border-line-dark">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-none flex items-center justify-center border ${sourceConfig.bgColor} flex-shrink-0`}>
            {sourceConfig.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="text-sm sm:font-semibold text-bone truncate">{fix.asset_number}</span>
              <span className={`text-[11px] px-1 sm:px-1.5 py-0.5 rounded-none ${ASSET_TYPE_CONFIG[fix.asset_type].color} border border-line-dark uppercase flex-shrink-0`}>
                {fix.asset_type}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-bone-2">{formatDate(fix.fix_date)}</p>
          </div>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-3 sm:p-4 space-y-3 sm:space-y-4">
        {/* Description */}
        <div>
          <label className="block text-[11px] uppercase text-bone-2 mb-1 font-mono font-medium tracking-[0.12em]">Description</label>
          <p className="break-words text-sm leading-relaxed text-bone">{fix.description}</p>
        </div>
        
        {/* Deficiencies */}
        {fix.deficiencies_corrected && fix.deficiencies_corrected.length > 0 && (
          <div>
            <label className="block text-[11px] uppercase text-bone-2 mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.12em]">Issues Corrected</label>
            <div className="flex flex-wrap gap-1 sm:gap-1.5">
              {fix.deficiencies_corrected.map((def, i) => (
                <span key={i} className="max-w-full break-words text-[11px] px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-none bg-surface-2 text-bone border border-line-dark">
                  ✓ {def}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {/* Parts */}
        {fix.parts_used && fix.parts_used.length > 0 && (
          <div>
            <label className="block text-[11px] uppercase text-bone-2 mb-1.5 sm:mb-2 font-mono font-medium tracking-[0.12em]">Parts Used</label>
            <div className="space-y-1 sm:space-y-1.5">
              {fix.parts_used.map((part, i) => (
                <div key={i} className="flex min-w-0 flex-wrap items-start justify-between gap-2 border border-line-dark bg-surface-2 p-3">
                  <span className="min-w-0 flex-1 break-words text-sm text-bone">{part.part_name}</span>
                  <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 ml-2">
                    <span className="text-[11px] sm:text-xs text-bone-2">×{part.quantity}</span>
                    {part.cost && <span className="text-[11px] sm:text-xs font-medium text-bone">{formatCurrency(part.cost)}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Metadata */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="rounded-none border border-line-dark bg-surface-2 p-2 sm:p-3">
            <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
              <DollarSign className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-bone" />
              <span className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.12em]">
                {isEstimated ? 'Est. Cost' : 'Cost'}
              </span>
            </div>
            <p className={`text-base sm:text-lg font-bold ${isEstimated ? 'text-bone-2' : 'text-bone'}`}>
              {formatCurrency(effectiveCost)}
            </p>
          </div>
          
          <div className="rounded-none border border-line-dark bg-surface-2 p-2 sm:p-3">
            <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
              <Truck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-bone" />
              <span className="text-[11px] uppercase text-bone-2 font-mono font-medium tracking-[0.12em]">Mileage</span>
            </div>
            <p className="break-words font-mono text-base sm:text-lg font-medium tabular-nums text-bone">{formatMileage(fix.mileage_at_fix)}</p>
          </div>
        </div>
        
        {/* Notes */}
        {fix.notes && (
          <div>
            <label className="block text-[11px] uppercase text-bone-2 mb-1 font-mono font-medium tracking-[0.12em]">Notes</label>
            <p className="break-words border border-line-dark bg-surface-2 p-3 text-sm leading-relaxed text-bone-2">{fix.notes}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// =============================================================================
// EXPORT PANEL
// =============================================================================

interface ExportPanelProps {
  fixes: UnifiedFix[];
}

function ExportPanel({ fixes }: ExportPanelProps) {
  const [isExporting, setIsExporting] = useState(false);
  
  const handleExportCSV = useCallback(async () => {
    setIsExporting(true);
    try {
      // Helper to properly escape CSV fields - handles commas, quotes, and newlines
      const escapeCSV = (value: string | null | undefined): string => {
        if (value == null || value === '') return '';
        const str = String(value);
        // If contains comma, quote, or newline, wrap in quotes and escape internal quotes
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };
      
      const headers = ['Date', 'Asset', 'Type', 'Source', 'Description', 'Cost', 'Mileage', 'Performed By'];
      const rows = fixes.map(fix => [
        escapeCSV(fix.fix_date),
        escapeCSV(fix.asset_number),
        escapeCSV(fix.asset_type),
        escapeCSV(fix.source),
        escapeCSV(fix.description),
        fix.cost?.toFixed(2) || '',
        fix.mileage_at_fix?.toString() || '',
        escapeCSV(fix.performed_by),
      ]);
      
      // Add UTF-8 BOM for Excel compatibility
      const csv = '\ufeff' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `parts-fixes-export-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }, [fixes]);
  
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handleExportCSV}
        disabled={isExporting || fixes.length === 0}
        className={SECONDARY}
      >
        {isExporting ? <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 motion-safe:animate-spin" /> : <FileSpreadsheet className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
        <span className="hidden sm:inline">Export CSV</span>
        <span className="sm:hidden">CSV</span>
      </button>
    </div>
  );
}

// =============================================================================
// FILTER BAR
// =============================================================================

interface FilterBarProps {
  filters: UnifiedFixFilters;
  onFiltersChange: (filters: UnifiedFixFilters) => void;
  onClear: () => void;
}

function FilterBar({ filters, onFiltersChange, onClear }: FilterBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Include cost filters to ensure Clear button appears when cost range is set
  const hasActiveFilters = filters.search || filters.asset_type !== 'all' || filters.source !== 'all' || filters.date_from || filters.date_to || filters.cost_min !== undefined || filters.cost_max !== undefined;
  
  return (
    <section className="relative min-w-0 rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5">
      <FrameTicks paper />
      <div className="flex flex-col gap-3">
        <div className="relative w-full">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          <input
            type="text"
            aria-label="Search fixes"
            placeholder="Search fixes…"
            value={filters.search || ''}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            className={`${FIELD} pl-10`}
          />
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:flex sm:flex-wrap">
          <div className="relative min-w-0 sm:flex-1">
            <select
              aria-label="Asset type"
              value={filters.asset_type || 'all'}
              onChange={(e) => onFiltersChange({ ...filters, asset_type: e.target.value as AssetType | 'all' })}
              className={`${FIELD} appearance-none pr-9`}
            >
              <option value="all">All Assets</option>
              <option value="truck">Trucks</option>
              <option value="chipper">Chippers</option>
              <option value="trailer">Trailers</option>
              <option value="equipment">Equipment</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
          <div className="relative min-w-0 sm:flex-1">
            <select
              aria-label="Fix source"
              value={filters.source || 'all'}
              onChange={(e) => onFiltersChange({ ...filters, source: e.target.value as FixSource | 'all' })}
              className={`${FIELD} appearance-none pr-9`}
            >
              <option value="all">All Sources</option>
              <option value="repairs_log">Repair Logs</option>
              <option value="dvir">DVIR</option>
              <option value="equipment">Equipment</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
          </div>
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            aria-expanded={showAdvanced}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-none border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember ${showAdvanced ? 'border-ember bg-ember/10 text-ember' : 'border-line-light text-ink hover:bg-paper-3'}`}
          >
            <Filter aria-hidden="true" className="h-4 w-4" />
            <span>More</span>
          </button>
          {hasActiveFilters && (
            <button
              onClick={onClear}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light px-3 py-2 text-sm text-ink hover:bg-paper-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            >
              <X aria-hidden="true" className="h-4 w-4" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {showAdvanced && (
          <motion.div
            key="advanced-filters"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="mt-4 grid min-w-0 grid-cols-2 gap-3 border-t border-line-light pt-4 lg:grid-cols-4">
              <label className="block min-w-0">
                <span className={`${LABEL} mb-2 block text-ink-2`}>From</span>
                <span className="relative block min-w-0">
                  <input
                    type="date"
                    value={filters.date_from || ''}
                    onChange={(e) => onFiltersChange({ ...filters, date_from: e.target.value })}
                    className={`${FIELD} appearance-none pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0`}
                  />
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </span>
              </label>
              <label className="block min-w-0">
                <span className={`${LABEL} mb-2 block text-ink-2`}>To</span>
                <span className="relative block min-w-0">
                  <input
                    type="date"
                    value={filters.date_to || ''}
                    onChange={(e) => onFiltersChange({ ...filters, date_to: e.target.value })}
                    className={`${FIELD} appearance-none pr-9 [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0`}
                  />
                  <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                </span>
              </label>
              <label className="block min-w-0">
                <span className={`${LABEL} mb-2 block text-ink-2`}>Min Cost</span>
                <input
                  type="number"
                  min="0"
                  placeholder="$0"
                  value={filters.cost_min || ''}
                  onChange={(e) => onFiltersChange({ ...filters, cost_min: e.target.value ? Number(e.target.value) : undefined })}
                  className={FIELD}
                />
              </label>
              <label className="block min-w-0">
                <span className={`${LABEL} mb-2 block text-ink-2`}>Max Cost</span>
                <input
                  type="number"
                  min="0"
                  placeholder="$∞"
                  value={filters.cost_max || ''}
                  onChange={(e) => onFiltersChange({ ...filters, cost_max: e.target.value ? Number(e.target.value) : undefined })}
                  className={FIELD}
                />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function AdminPartsFixesContent() {
  const { role } = useAuth();
  const hasAccess = role === 'admin';
  
  // Data hook
  const {
    fixes,
    filteredFixes,
    assetStats,
    aiSummary,
    isLoadingAi,
    aiError,
    filters,
    setFilters,
    clearFilters,
    isLoading,
    error,
    generateAiSummary,
    totalEstimatedCost,
    fixesThisMonth,
  } = useUnifiedFixes();
  
  const [selectedFix, setSelectedFix] = useState<UnifiedFix | null>(null);
  
  // Device capabilities
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;
  
  // Calculated stats
  const stats = useMemo(() => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];
    
    const recentFixes = fixes.filter(f => f.fix_date >= thirtyDaysAgoStr);
    const recentCost = recentFixes.reduce((sum, f) => sum + getEffectiveCost(f), 0);
    
    return {
      totalFixes: fixes.length,
      totalCost: totalEstimatedCost,
      fixesThisMonth,
      recentCost,
      avgCostPerFix: fixes.length > 0 ? totalEstimatedCost / fixes.length : 0,
      trucksCount: assetStats.filter(a => a.asset_type === 'truck').length,
      equipmentCount: assetStats.filter(a => a.asset_type !== 'truck').length,
    };
  }, [fixes, totalEstimatedCost, fixesThisMonth, assetStats]);
  
  // Access check
  if (!hasAccess) {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-[1320px] items-center justify-center sm:min-h-[60vh]">
        <div className={`${PANEL} p-6 text-center`}>
          <FrameTicks />
          <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-none bg-surface-2 flex items-center justify-center mx-auto mb-3 sm:mb-4">
            <Shield className="w-7 h-7 sm:w-10 sm:h-10 text-bone" />
          </div>
          <h2 className="type-novel text-lg sm:text-2xl font-semibold text-bone mb-1.5 sm:mb-2">Admin Access Required</h2>
          <p className="text-sm sm:text-base text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] pb-6 pt-4 text-bone sm:pt-6">
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: enableAnimations ? 0.15 : 0 }}
          className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line-dark pb-5"
        >
          <div className="min-w-0">
            <p className={`${LABEL} text-bone-2`}>Admin / Fleet Overview</p>
            <p className="mt-2 max-w-prose text-sm text-bone-2">Fleet-wide maintenance analytics and cost tracking</p>
          </div>
          <ExportPanel fixes={filteredFixes} />
        </motion.div>

        {/* Stats summary */}
        <ScrollRevealSection delay={0}>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 sm:gap-3 mb-4 sm:mb-6">
            <StatCard
              label="Total Fixes"
              value={stats.totalFixes}
              icon={<Package className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
            <StatCard
              label="This Month"
              value={stats.fixesThisMonth}
              icon={<Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
            <StatCard
              label="Total Cost"
              value={formatCurrency(stats.totalCost)}
              icon={<DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
            <StatCard
              label="Avg/Fix"
              value={formatCurrency(stats.avgCostPerFix)}
              icon={<BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
            <StatCard
              label="Trucks"
              value={stats.trucksCount}
              icon={<Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
            <StatCard
              label="Equipment"
              value={stats.equipmentCount}
              icon={<Cog className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            />
          </div>
        </ScrollRevealSection>
        
        {/* AI Insights Panel */}
        <ScrollRevealSection delay={0.05}>
          <div className="mb-4 sm:mb-6">
            <AdminAiInsightsPanel
              summary={aiSummary}
              isLoading={isLoadingAi}
              error={aiError}
              onGenerate={generateAiSummary}
              fixes={fixes}
            />
          </div>
        </ScrollRevealSection>
        
        {/* Filter Bar */}
        <ScrollRevealSection delay={0.1}>
          <div className="mb-4 sm:mb-6">
            <FilterBar
              filters={filters}
              onFiltersChange={setFilters}
              onClear={clearFilters}
            />
          </div>
        </ScrollRevealSection>
        
        {/* Main Content */}
        <ScrollRevealSection delay={0.15}>
          {isLoading && (
            <div role="status" aria-label="Loading fleet maintenance" className={`${PANEL} space-y-4 p-5`}>
              <p className={`${LABEL} text-bone-2`}>Loading fleet maintenance…</p>
              {Array.from({ length: 5 }, (_, index) => <div key={index} aria-hidden="true" className="h-11 border border-line-dark bg-bone/20" />)}
              <FrameTicks />
            </div>
          )}
          
          {error && (
            <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-3 sm:px-4 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3">
              <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-danger flex-shrink-0" />
              <p className="text-xs sm:text-sm text-bone">{error}</p>
            </div>
          )}
          
          {!isLoading && !error && (
            <div className="space-y-4 sm:space-y-6 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-6">
              {/* Top Assets - full width on mobile, 1/3 on lg */}
              <div className="min-w-0">
                <TopAssetsTable
                  assets={assetStats}
                  title="Top 10 Expensive Assets"
                />
              </div>
              
              {/* Recent Fixes - full width on mobile, 1/3 on lg */}
              <div className="min-w-0">
                <RecentFixesTable
                  fixes={filteredFixes}
                  onSelectFix={setSelectedFix}
                  selectedFixId={selectedFix?.id || null}
                />
              </div>
              
              {/* Fix Detail - full width on mobile, 1/3 on lg */}
              <div className="min-w-0">
                <FixDetailPanel fix={selectedFix} />
              </div>
            </div>
          )}
        </ScrollRevealSection>
        
        {/* Footer Note */}
        <p className="text-[11px] text-bone-2 text-center mt-4 sm:mt-6">
          * Estimated costs used when actual costs not recorded
        </p>
      </div>
  );
}

export default function AdminPartsFixesOverview() {
  return (
    <DashboardLayout title="Parts & Fixes Overview" pageHeading>
      <h1 className="type-novel pt-4 text-[clamp(1.75rem,5vw,3rem)] text-bone">Parts &amp; <span className="type-editorial-alt">Fixes</span></h1>
      <AdminPartsFixesContent />
    </DashboardLayout>
  );
}
