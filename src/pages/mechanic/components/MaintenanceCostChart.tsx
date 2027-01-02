/**
 * Maintenance Cost Chart Component (Phase 3)
 * 
 * Shows spending trends over time for maintenance costs.
 * Helps track budget and identify cost patterns.
 */

import { useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  BarChart3,
} from 'lucide-react';
import type { MaintenanceLogEntry } from '../types/maintenance.types';
import { formatCost, MAINTENANCE_TYPE_CONFIG } from '../utils/maintenanceConstants';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// =============================================================================
// TYPES
// =============================================================================

interface MaintenanceCostChartProps {
  logs: MaintenanceLogEntry[];
  isLoading?: boolean;
}

type TimeRange = '7d' | '30d' | '90d' | '1y';

interface MonthlyData {
  month: string;
  total: number;
  byType: Record<string, number>;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function aggregateByMonth(logs: MaintenanceLogEntry[]): MonthlyData[] {
  const monthlyMap = new Map<string, MonthlyData>();
  
  for (const log of logs) {
    if (!log.cost) continue;
    
    const date = new Date(log.service_date);
    const monthKey = getMonthKey(date);
    
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, {
        month: monthKey,
        total: 0,
        byType: {},
      });
    }
    
    const monthData = monthlyMap.get(monthKey)!;
    monthData.total += log.cost;
    monthData.byType[log.maintenance_type] = (monthData.byType[log.maintenance_type] || 0) + log.cost;
  }
  
  // Sort by month and return last 12 months
  return Array.from(monthlyMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function MaintenanceCostChart({ logs, isLoading }: MaintenanceCostChartProps) {
  const reduceMotion = useReducedMotion();
  const [timeRange, setTimeRange] = useState<TimeRange>('90d');
  
  // Filter logs by time range
  const filteredLogs = useMemo(() => {
    const now = new Date();
    let cutoff: Date;
    
    switch (timeRange) {
      case '7d':
        cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      case '1y':
        cutoff = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        break;
    }
    
    return logs.filter(log => new Date(log.service_date) >= cutoff);
  }, [logs, timeRange]);
  
  // Aggregate data
  const monthlyData = useMemo(() => aggregateByMonth(filteredLogs), [filteredLogs]);
  
  // Calculate stats
  const stats = useMemo(() => {
    const totalCost = filteredLogs.reduce((sum, log) => sum + (log.cost || 0), 0);
    const avgPerMonth = monthlyData.length > 0 ? totalCost / monthlyData.length : 0;
    
    // Calculate trend (compare last month to previous month)
    const lastMonth = monthlyData[monthlyData.length - 1]?.total || 0;
    const prevMonth = monthlyData[monthlyData.length - 2]?.total || 0;
    const trend = prevMonth > 0 ? ((lastMonth - prevMonth) / prevMonth) * 100 : 0;
    
    // Cost by type
    const byType: Record<string, number> = {};
    for (const log of filteredLogs) {
      if (log.cost) {
        byType[log.maintenance_type] = (byType[log.maintenance_type] || 0) + log.cost;
      }
    }
    
    return { totalCost, avgPerMonth, trend, byType };
  }, [filteredLogs, monthlyData]);
  
  // Chart dimensions
  const maxValue = Math.max(...monthlyData.map(d => d.total), 1);
  
  if (isLoading) {
    return (
      <div role="status" aria-label="Loading maintenance costs" className="relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-5 sm:px-8">
        <FrameTicks />
        <div className="h-6 w-40 bg-bone/20" />
        <div aria-hidden="true" className="mt-5 grid h-40 grid-cols-3 gap-3 motion-safe:animate-pulse">
          <div className="bg-bone/10" /><div className="bg-bone/20" /><div className="bg-bone/10" />
        </div>
        <span className="sr-only">Loading maintenance costs...</span>
      </div>
    );
  }
  
  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 text-bone">
      <FrameTicks />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-dark px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-bone-2" />
          <h3 className="type-novel text-xl text-bone">Maintenance <span className="type-editorial-alt">Costs</span></h3>
        </div>
        
        {/* Time Range Selector */}
        <div className="flex flex-wrap gap-1 bg-void">
          {([['7d', '7D'], ['30d', '30D'], ['90d', '90D'], ['1y', '1Y']] as const).map(([value, label]) => (
            <button
              key={value}
              aria-pressed={timeRange === value}
              onClick={() => setTimeRange(value)}
              className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember border px-3 py-1 font-mono text-[11px] font-medium transition-colors motion-reduce:transition-none ${
                timeRange === value
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-line-dark text-bone-2 hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      
      {/* Stats Row */}
      <div className="grid grid-cols-1 gap-px border-b border-line-light bg-line-light sm:grid-cols-3">
        <div className="min-w-0 bg-paper px-5 py-4 sm:px-6">
          <p className="break-words font-mono text-xl font-medium tabular-nums text-ink">{formatCost(stats.totalCost)}</p>
          <p className="font-mono text-[11px] text-ink-2 uppercase font-medium tracking-[0.12em]">Total</p>
        </div>
        <div className="min-w-0 bg-paper px-5 py-4 sm:px-6">
          <p className="break-words font-mono text-xl font-medium tabular-nums text-ink">{formatCost(stats.avgPerMonth)}</p>
          <p className="font-mono text-[11px] text-ink-2 uppercase font-medium tracking-[0.12em]">Avg/Month</p>
        </div>
        <div className="min-w-0 bg-paper px-5 py-4 sm:px-6">
          <div className="flex items-center gap-1">
            {stats.trend > 0 ? (
              <TrendingUp className="w-4 h-4 text-[#A92B32]" />
            ) : stats.trend < 0 ? (
              <TrendingDown className="w-4 h-4 text-ink-2" />
            ) : null}
            <p className={`break-words font-mono text-xl font-medium tabular-nums ${
              stats.trend > 0 ? 'text-[#A92B32]' : stats.trend < 0 ? 'text-ink-2' : 'text-ink'
            }`}>
              {stats.trend > 0 ? '+' : ''}{stats.trend.toFixed(1)}%
            </p>
          </div>
          <p className="font-mono text-[11px] text-ink-2 uppercase font-medium tracking-[0.12em]">Trend</p>
        </div>
      </div>
      
      {/* Bar Chart */}
      <div className="px-5 py-6 sm:px-8">
        {monthlyData.length === 0 ? (
          <div className="h-32 flex items-center justify-center text-bone-3 text-xs">
            <div className="text-center">
              <BarChart3 className="w-8 h-8 text-bone-3 mx-auto mb-2" />
              <p>No cost data in selected period</p>
            </div>
          </div>
        ) : (
          <>
            {/* Bars */}
            <div className="flex items-end gap-1 h-32">
              {monthlyData.map((data) => {
                const height = (data.total / maxValue) * 100;
                return (
                  <div
                    key={data.month}
                    className="flex h-full min-w-0 flex-1 flex-col justify-end"
                  >
                    <motion.div
                      initial={false}
                      animate={reduceMotion ? undefined : { height: `${height}%` }}
                      transition={{ duration: reduceMotion ? 0 : 0.3 }}
                      className="w-full bg-bone-2"
                      title={`${formatMonthLabel(data.month)}: ${formatCost(data.total)}`}
                      style={{ height: `${height}%`, minHeight: height > 0 ? 4 : 0 }}
                    />
                  </div>
                );
              })}
            </div>
            
            {/* Labels */}
            <div className="flex gap-1 mt-2">
              {monthlyData.map(data => (
                <div key={data.month} className="min-w-0 flex-1 text-center">
                  <p className="break-words font-mono text-[11px] text-bone-2">{formatMonthLabel(data.month)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      
      {/* Cost by Type */}
      {Object.keys(stats.byType).length > 0 && (
        <div className="px-5 pb-5 sm:px-8 border-t border-line-dark pt-4">
          <p className="font-mono text-[11px] text-bone-3 uppercase mb-2 font-medium tracking-[0.12em]">By Type</p>
          <div className="space-y-1.5">
            {Object.entries(stats.byType)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([type, cost]) => {
                const config = MAINTENANCE_TYPE_CONFIG[type as keyof typeof MAINTENANCE_TYPE_CONFIG];
                const percentage = (cost / stats.totalCost) * 100;
                return (
                  <div key={type} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
                    <span className="min-w-0 break-words font-mono text-[11px] text-bone-2">
                      {config?.shortLabel || type}
                    </span>
                    <div className="order-3 col-span-2 h-1.5 min-w-0 bg-surface-3 overflow-hidden sm:order-none sm:col-span-1">
                      <div
                        className="h-full bg-bone-2"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-bone-2 shrink-0 text-right">
                      {formatCost(cost)}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
