/**
 * Parts Cost Analytics Component
 * 
 * Displays cost analytics for the Parts view:
 * - Cost trends over time (line chart)
 * - Cost breakdown by maintenance type (donut chart)
 * - Top 10 most expensive vehicles to maintain
 * - Recurring issues detection
 */

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Truck,
  AlertTriangle,
  BarChart3,
  PieChart,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import type { UnifiedFix, AssetFixStats } from '../types/maintenance.types';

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
// TYPES
// =============================================================================

interface PartsCostAnalyticsProps {
  fixes: UnifiedFix[];
  assetStats: AssetFixStats[];
}

interface MonthlyData {
  month: string;
  monthLabel: string;
  cost: number;
  fixCount: number;
}

interface MaintenanceTypeBreakdown {
  type: string;
  cost: number;
  count: number;
  percentage: number;
  color: string;
}

interface RecurringIssue {
  assetNumber: string;
  assetType: string;
  issue: string;
  occurrences: number;
  totalCost: number;
  dates: string[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const TYPE_COLORS: Record<string, string> = {
  'oil_change': '#00A1FF',
  'tire_rotation': '#E4EAE1',
  'tire_replacement': '#8A9A8E',
  'repair': '#E5484D',
  'part_replacement': '#B8C4B6',
  'inspection': '#6A6966',
  'upgrade': '#A6A39D',
  'dvir_fix': '#8A9A8E',
  'equipment_fix': '#6A6966',
  'other': '#DDDAD3',
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getEffectiveCost(fix: UnifiedFix): number {
  return fix.cost || fix.estimated_cost || 100;
}

// =============================================================================
// MINI BAR CHART COMPONENT
// =============================================================================

interface MiniBarChartProps {
  data: MonthlyData[];
  maxValue: number;
}

function MiniBarChart({ data, maxValue }: MiniBarChartProps) {
  return (
    <div className="flex items-end gap-2 h-32">
      {data.map((d) => {
        const height = maxValue > 0 ? (d.cost / maxValue) * 100 : 0;
        return (
          <div key={d.month} className="h-full min-w-0 flex-1 flex flex-col justify-end items-center gap-2">
            <motion.div
              initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
              style={{ height: `${Math.max(height, 2)}%` }}
              className="w-full bg-blueprint rounded-none"
              title={`${d.monthLabel}: ${formatCurrency(d.cost)} (${d.fixCount} fixes)`}
            />
            <span className="text-[11px] text-bone-2 font-mono whitespace-nowrap">
              {d.monthLabel}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// =============================================================================
// DONUT CHART COMPONENT
// =============================================================================

interface DonutChartProps {
  data: MaintenanceTypeBreakdown[];
  total: number;
}

function DonutChart({ data, total }: DonutChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  
  // Calculate SVG paths for donut segments
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  
  const segments = useMemo(() => {
    return data.reduce<Array<typeof data[0] & { offset: number; length: number }>>((acc, d) => {
      const segmentLength = (d.percentage / 100) * circumference;
      const currentOffset = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].length : 0;
      acc.push({
        ...d,
        offset: currentOffset,
        length: segmentLength,
      });
      return acc;
    }, []);
  }, [data, circumference]);
  
  return (
    <div className="relative">
      <div className="relative mx-auto h-32 w-32">
      <svg viewBox="0 0 100 100" className="w-32 h-32 -rotate-90">
        {segments.map((seg, i) => (
          <circle
            key={seg.type}
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={hoveredIndex === i ? 14 : 12}
            strokeDasharray={`${seg.length} ${circumference - seg.length}`}
            strokeDashoffset={-seg.offset}
            className="transition-colors motion-reduce:transition-none duration-200 cursor-pointer"
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(null)}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-bold text-bone">{formatCurrency(total)}</p>
          <p className="text-[11px] text-bone-2">Total</p>
        </div>
      </div>
      
      </div>
      {/* Legend */}
      <div className="mt-3 space-y-1">
        {data.slice(0, 5).map((d, i) => (
          <div
            key={d.type}
            className={`flex items-center gap-2 px-2 py-1 rounded-none transition-colors motion-reduce:transition-none ${
              hoveredIndex === i ? 'bg-surface-2' : ''
            }`}
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <div className="w-2 h-2 rounded-none" style={{ backgroundColor: d.color }} />
            <span className="text-[11px] text-bone-2 flex-1 truncate capitalize">
              {d.type.replace(/_/g, ' ')}
            </span>
            <span className="text-[11px] font-medium text-bone-2">{d.percentage.toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// TOP EXPENSIVE VEHICLES COMPONENT
// =============================================================================

interface TopExpensiveVehiclesProps {
  assets: AssetFixStats[];
}

function TopExpensiveVehicles({ assets }: TopExpensiveVehiclesProps) {
  const topTen = assets.slice(0, 10);
  const maxCost = topTen[0]?.total_cost + topTen[0]?.estimated_cost || 1;
  
  return (
    <div className="space-y-2">
      {topTen.map((asset, i) => {
        const totalCost = asset.total_cost + asset.estimated_cost;
        const barWidth = (totalCost / maxCost) * 100;
        
        return (
          <motion.div
            key={`${asset.asset_type}-${asset.asset_number}`}
            initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
            animate={{ opacity: 1 }}
            className="group border-b border-line-dark py-3"
          >
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-[11px] font-bold text-bone-2 w-4">{i + 1}</span>
              <span className="text-xs font-medium text-bone flex-1">{asset.asset_number}</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded-none bg-surface-2 text-bone-2 uppercase">
                {asset.asset_type}
              </span>
              <span className="text-xs font-semibold text-bone-2">
                {formatCurrency(totalCost)}
              </span>
            </div>
            <div className="ml-6 h-1.5 bg-surface-2 rounded-none overflow-hidden">
              <motion.div
                initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
                style={{ width: `${barWidth}%` }}
                className="h-full bg-blueprint rounded-none"
              />
            </div>
            <div className="ml-6 flex items-center gap-3 mt-1">
              <span className="text-[11px] text-bone-2">{asset.total_fixes} fixes</span>
              {asset.most_common_issues.length > 0 && (
                <span className="text-[11px] text-bone-2 truncate max-w-[150px]">
                  {asset.most_common_issues[0]}
                </span>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

// =============================================================================
// RECURRING ISSUES COMPONENT
// =============================================================================

interface RecurringIssuesProps {
  issues: RecurringIssue[];
}

function RecurringIssues({ issues }: RecurringIssuesProps) {
  if (issues.length === 0) {
    return (
      <div className="text-center py-4">
        <RefreshCw className="w-8 h-8 text-bone-2 mx-auto mb-2" />
        <p className="text-sm text-bone-2">No recurring issues detected</p>
        <p className="text-[11px] text-bone-2">All assets have unique issues</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-2">
      {issues.slice(0, 5).map((issue) => (
        <motion.div
          key={`${issue.assetNumber}-${issue.issue}`}
          initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
          animate={{ opacity: 1 }}
          className="rounded-none border border-line-dark bg-surface-1 p-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-bone-2 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="text-sm font-medium text-bone">{issue.assetNumber}</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-none bg-surface-2 text-bone-2 uppercase">
                  {issue.assetType}
                </span>
              </div>
              <p className="text-xs text-bone-2 mb-1">{issue.issue}</p>
              <div className="flex items-center gap-3 text-[11px] text-bone-2">
                <span className="font-medium text-bone-2">{issue.occurrences}× recurring</span>
                <span>{formatCurrency(issue.totalCost)} spent</span>
              </div>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function PartsCostAnalytics({ fixes, assetStats }: PartsCostAnalyticsProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  
  // Calculate monthly cost trends (last 6 months)
  const monthlyData = useMemo(() => {
    const months: MonthlyData[] = [];
    const now = new Date();
    
    for (let i = 5; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = date.toISOString().slice(0, 7); // YYYY-MM
      const monthLabel = date.toLocaleDateString('en-US', { month: 'short' });
      
      const monthFixes = fixes.filter(f => f.fix_date.startsWith(monthStr));
      const cost = monthFixes.reduce((sum, f) => sum + getEffectiveCost(f), 0);
      
      months.push({
        month: monthStr,
        monthLabel,
        cost,
        fixCount: monthFixes.length,
      });
    }
    
    return months;
  }, [fixes]);
  
  const maxMonthlyCost = useMemo(() => 
    Math.max(...monthlyData.map(d => d.cost), 1),
  [monthlyData]);
  
  // Calculate cost breakdown by maintenance type
  const typeBreakdown = useMemo(() => {
    const typeMap = new Map<string, { cost: number; count: number }>();
    
    for (const fix of fixes) {
      const type = fix.deficiencies_corrected?.[0]?.toLowerCase().replace(/ /g, '_') || 'other';
      const existing = typeMap.get(type);
      const cost = getEffectiveCost(fix);
      
      if (existing) {
        existing.cost += cost;
        existing.count++;
      } else {
        typeMap.set(type, { cost, count: 1 });
      }
    }
    
    const total = Array.from(typeMap.values()).reduce((sum, t) => sum + t.cost, 0);
    
    return Array.from(typeMap.entries())
      .map(([type, data]) => ({
        type,
        cost: data.cost,
        count: data.count,
        percentage: total > 0 ? (data.cost / total) * 100 : 0,
        color: TYPE_COLORS[type] || TYPE_COLORS.other,
      }))
      .sort((a, b) => b.cost - a.cost);
  }, [fixes]);
  
  const totalCost = useMemo(() => 
    typeBreakdown.reduce((sum, t) => sum + t.cost, 0),
  [typeBreakdown]);
  
  // Detect recurring issues (same issue on same asset 2+ times)
  const recurringIssues = useMemo(() => {
    const issueMap = new Map<string, RecurringIssue>();
    
    for (const fix of fixes) {
      if (!fix.deficiencies_corrected) continue;
      
      for (const issue of fix.deficiencies_corrected) {
        const key = `${fix.asset_number}_${issue}`;
        const existing = issueMap.get(key);
        
        if (existing) {
          existing.occurrences++;
          existing.totalCost += getEffectiveCost(fix);
          existing.dates.push(fix.fix_date);
        } else {
          issueMap.set(key, {
            assetNumber: fix.asset_number,
            assetType: fix.asset_type,
            issue,
            occurrences: 1,
            totalCost: getEffectiveCost(fix),
            dates: [fix.fix_date],
          });
        }
      }
    }
    
    return Array.from(issueMap.values())
      .filter(i => i.occurrences >= 2)
      .sort((a, b) => b.occurrences - a.occurrences);
  }, [fixes]);
  
  // Calculate month-over-month change
  const monthlyChange = useMemo(() => {
    if (monthlyData.length < 2) return 0;
    const current = monthlyData[monthlyData.length - 1].cost;
    const previous = monthlyData[monthlyData.length - 2].cost;
    if (previous === 0) return current > 0 ? 100 : 0;
    return ((current - previous) / previous) * 100;
  }, [monthlyData]);
  
  return (
    <motion.div
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone overflow-hidden mb-4 sm:mb-5"
    >
      <FrameTicks />
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 hover:bg-surface-2 active:bg-surface-2 transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[60px]"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-none bg-surface-1 flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-4 h-4 sm:w-5 sm:h-5 text-bone" />
          </div>
          <div className="text-left min-w-0">
            <h3 className="type-novel text-lg sm:text-xl font-semibold text-bone flex flex-wrap items-center gap-2">
              <span>Cost <em className="type-editorial-alt font-normal">Analytics</em></span>
              {monthlyChange !== 0 && (
                <span className={`text-[11px] px-1 sm:px-1.5 py-0.5 rounded-none flex items-center gap-0.5 flex-shrink-0 ${
                  monthlyChange > 0 
                    ? 'bg-danger/10 text-danger'
                    : 'bg-surface-2 text-bone-2'
                }`}>
                  {monthlyChange > 0 ? <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> : <TrendingDown className="w-2.5 h-2.5 sm:w-3 sm:h-3" />}
                  {Math.abs(monthlyChange).toFixed(0)}%
                </span>
              )}
            </h3>
            <p className="text-[11px] sm:text-xs text-bone-2 truncate">
              {formatCurrency(totalCost)} • {recurringIssues.length} recurring
            </p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-bone-2 flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-bone-2 flex-shrink-0" />
        )}
      </button>
      
      {/* Expandable Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 sm:px-4 pb-3 sm:pb-4">
              {/* Main Grid */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {/* Cost Trends */}
                <div className="rounded-none border border-line-dark bg-surface-2 p-3 sm:p-4">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                    <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
                    <span className="text-[11px] sm:text-xs font-medium text-bone-2">6-Month Trend</span>
                  </div>
                  <MiniBarChart data={monthlyData} maxValue={maxMonthlyCost} />
                </div>
                
                {/* Cost by Type */}
                <div className="rounded-none border border-line-dark bg-surface-2 p-3 sm:p-4">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                    <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
                    <span className="text-[11px] sm:text-xs font-medium text-bone-2">By Type</span>
                  </div>
                  <DonutChart data={typeBreakdown} total={totalCost} />
                </div>
                
                {/* Recurring Issues */}
                <div className="rounded-none border border-line-dark bg-surface-2 p-3 sm:p-4 sm:col-span-2 lg:col-span-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                    <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
                    <span className="text-[11px] sm:text-xs font-medium text-bone-2">Recurring Issues</span>
                    {recurringIssues.length > 0 && (
                      <span className="text-[11px] px-1 sm:px-1.5 py-0.5 rounded-none bg-surface-2 text-bone-2">
                        {recurringIssues.length}
                      </span>
                    )}
                  </div>
                  <RecurringIssues issues={recurringIssues} />
                </div>
              </div>
              
              {/* Top 10 Most Expensive Vehicles */}
              <div className="mt-3 sm:mt-4 rounded-none border border-line-dark bg-surface-2 p-3 sm:p-4">
                <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                  <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
                  <span className="text-[11px] sm:text-xs font-medium text-bone-2">Top 10 Most Expensive</span>
                  <DollarSign className="w-3 h-3 text-bone-2 ml-auto hidden sm:block" />
                </div>
                <TopExpensiveVehicles assets={assetStats} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
