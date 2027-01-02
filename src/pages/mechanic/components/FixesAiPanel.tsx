/**
 * Fixes AI Panel Component
 * 
 * AI-generated summary panel for the Parts view showing:
 * - Recent fixed trucks and equipment
 * - Parts used
 * - Deficiencies corrected
 * - All-time estimated cost per vehicle
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Sparkles,
  RefreshCw,
  Loader2,
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Wrench,
  Package,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { FixesAiSummary } from '../types/maintenance.types';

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

interface FixesAiPanelProps {
  summary: FixesAiSummary | null;
  isLoading: boolean;
  error: string | null;
  onGenerate: () => void;
  totalCost: number;
  totalEstimatedCost: number;
  fixesThisMonth: number;
}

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

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// =============================================================================
// STAT CARD COMPONENT
// =============================================================================

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}

function StatCard({ label, value, icon, color }: StatCardProps) {
  return (
    <div className="min-w-0 border border-line-light bg-paper p-3 text-ink">
      <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
        <div className={`${color} [&>svg]:w-3 [&>svg]:h-3 sm:[&>svg]:w-3.5 sm:[&>svg]:h-3.5`}>{icon}</div>
        <span className="font-mono text-[11px] uppercase text-ink-2 break-words font-medium tracking-[0.12em]">{label}</span>
      </div>
      <p className="text-sm sm:text-lg font-mono tabular-nums font-bold text-ink break-words">{value}</p>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function FixesAiPanel({
  summary,
  isLoading,
  error,
  onGenerate,
  totalCost,
  totalEstimatedCost,
  fixesThisMonth,
}: FixesAiPanelProps) {
  const reduceMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(true);
  const hasTriggeredRef = useRef(false);
  
  // Auto-generate on first mount if no summary exists
  useEffect(() => {
    if (!summary && !isLoading && !error && !hasTriggeredRef.current) {
      hasTriggeredRef.current = true;
      // Delay to allow data to load first
      const timer = setTimeout(() => {
        onGenerate();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [summary, isLoading, error, onGenerate]);
  
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.4 }}
      className="relative mx-auto mb-4 w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 sm:mb-5"
    >
      <FrameTicks />
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-line-dark px-5 py-3 sm:px-8">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline focus-visible:outline-ember"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-dark bg-void">
            <Sparkles aria-hidden="true" className="h-4 w-4 text-bone-2" />
          </span>
          <span className="min-w-0">
            <span role="heading" aria-level={3} className="type-novel flex items-center gap-2 text-xl text-bone">
              Fixes <span className="type-editorial-alt">AI</span>
              {isLoading && <Loader2 className="h-3 w-3 animate-spin text-bone-2 motion-reduce:animate-none" />}
            </span>
            <span className="block text-xs text-bone-3">
              {summary?.cached ? `Generated ${formatDate(summary.generated_at)}` : 'AI insights'}
            </span>
          </span>
          {isExpanded ? <ChevronUp className="ml-auto h-4 w-4 shrink-0 text-bone-3" /> : <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-bone-3" />}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onGenerate();
          }}
          disabled={isLoading}
          title="Regenerate summary"
          className="flex min-h-11 min-w-11 items-center justify-center border border-line-dark bg-void text-bone-2 transition-colors hover:bg-surface-2 disabled:border-dashed motion-reduce:transition-none"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
        </button>
      </div>

      {/* Expandable Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div key="expanded-content"
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-5 px-5 py-5 sm:px-8">
              {/* Quick Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <StatCard
                  label="This Month"
                  value={fixesThisMonth}
                  icon={<Wrench className="w-3.5 h-3.5" />}
                  color="text-ink-2"
                />
                <StatCard
                  label="Recorded Cost"
                  value={formatCurrency(totalCost)}
                  icon={<DollarSign className="w-3.5 h-3.5" />}
                  color="text-ink-2"
                />
                <StatCard
                  label="Est. Total"
                  value={formatCurrency(totalEstimatedCost)}
                  icon={<TrendingUp className="w-3.5 h-3.5" />}
                  color="text-ink-2"
                />
                <StatCard
                  label="Parts Used"
                  value={summary?.parts_breakdown?.reduce((sum, p) => sum + p.total_quantity, 0) || 0}
                  icon={<Package className="w-3.5 h-3.5" />}
                  color="text-ink-2"
                />
              </div>
              
              {/* Error State */}
              {error && (
                <div role="alert" className="border border-danger/50 bg-danger/10 px-3 py-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-danger flex-shrink-0" />
                  <p className="text-xs text-danger">{error}</p>
                </div>
              )}
              
              {/* Loading State */}
              {isLoading && !summary && (
                <div role="status" className="space-y-3 border border-line-dark bg-void px-4 py-6">
                  <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse"><div className="h-3 w-full bg-bone/20" /><div className="h-3 w-3/4 bg-bone/10" /></div>
                  <div className="text-center">
                    <Loader2 className="w-8 h-8 animate-spin motion-reduce:animate-none text-bone-2 mx-auto mb-2" />
                    <p className="text-sm text-bone-2">Analyzing fix history...</p>
                  </div>
                </div>
              )}
              
              {/* AI Summary Content */}
              {summary && (
                <div className="space-y-4">
                  {/* Main Summary */}
                  <div className="border border-line-light bg-paper p-4 text-ink">
                    <p className="max-w-[68ch] break-words text-sm text-ink leading-relaxed">{summary.summary}</p>
                  </div>
                  
                  {/* Top Fixed Assets */}
                  {summary.top_fixed_assets && summary.top_fixed_assets.length > 0 && (
                    <div>
                      <h4 className="font-mono text-[11px] uppercase text-bone-3 mb-2 font-medium tracking-[0.12em]">
                        Most Maintained Assets
                      </h4>
                      <div className="grid gap-2">
                        {summary.top_fixed_assets.slice(0, 5).map((asset, index) => (
                          <div
                            key={`${asset.asset_type}-${asset.asset_number}`}
                            className="flex flex-col gap-3 border border-line-dark bg-void px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-bone-3 w-4">{index + 1}</span>
                              <span className="break-all text-sm font-medium text-bone">{asset.asset_number}</span>
                              <span className="font-mono text-[11px] px-1.5 py-0.5 border border-line-dark bg-surface-1 text-bone-2 uppercase">
                                {asset.asset_type}
                              </span>
                            </div>
                            <div className="text-right">
                              <p className="text-xs font-semibold text-bone-2">{formatCurrency(asset.total_cost)}</p>
                              <p className="font-mono text-[11px] text-bone-3">{asset.fix_count} fixes</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {/* Common Deficiencies & Parts Breakdown Side by Side */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {/* Common Deficiencies */}
                    {summary.common_deficiencies && summary.common_deficiencies.length > 0 && (
                      <div>
                        <h4 className="font-mono text-[11px] uppercase text-bone-3 mb-2 font-medium tracking-[0.12em]">
                          Common Issues Fixed
                        </h4>
                        <div className="space-y-1">
                          {summary.common_deficiencies.slice(0, 5).map((def) => (
                            <div
                              key={def.issue}
                              className="flex items-center justify-between gap-3 border-b border-line-dark px-2 py-2.5 bg-void"
                            >
                              <span className="min-w-0 break-words text-xs text-bone-2">{def.issue}</span>
                              <span className="font-mono text-[11px] font-medium text-bone-2">{def.count}x</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Parts Breakdown */}
                    {summary.parts_breakdown && summary.parts_breakdown.length > 0 && (
                      <div>
                        <h4 className="font-mono text-[11px] uppercase text-bone-3 mb-2 font-medium tracking-[0.12em]">
                          Parts Used
                        </h4>
                        <div className="space-y-1">
                          {summary.parts_breakdown.slice(0, 5).map((part) => (
                            <div
                              key={part.part_name}
                              className="flex items-center justify-between gap-3 border-b border-line-dark px-2 py-2.5 bg-void"
                            >
                              <span className="min-w-0 break-words text-xs text-bone-2">{part.part_name}</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-bone-3">x{part.total_quantity}</span>
                                <span className="font-mono text-[11px] font-medium text-bone-2">
                                  {formatCurrency(part.total_cost)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Cost Summary */}
                  <div className="border border-line-dark bg-surface-2 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] uppercase text-bone-2 mb-0.5 font-medium tracking-[0.12em]">
                          30-Day Spend
                        </p>
                        <p className="text-lg font-bold text-bone-2">
                          {formatCurrency(summary.total_cost_30_days)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[11px] uppercase text-bone-3 mb-0.5 font-medium tracking-[0.12em]">
                          All-Time Total
                        </p>
                        <p className="text-lg font-bold text-bone">
                          {formatCurrency(summary.total_cost_all_time)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Empty State - No Summary & Not Loading */}
              {!summary && !isLoading && !error && (
                <div className="text-center py-4">
                  <Sparkles className="w-8 h-8 text-bone-2 mx-auto mb-2" />
                  <p className="text-sm text-bone-2 mb-2">No summary generated yet</p>
                  <button
                    onClick={onGenerate}
                    className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex items-center gap-2 border border-ember bg-ember px-4 py-2 text-void hover:bg-ember/90 text-sm font-medium transition-colors motion-reduce:transition-none"
                  >
                    <Sparkles className="w-4 h-4" />
                    Generate Summary
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
