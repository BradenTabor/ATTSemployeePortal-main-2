/**
 * PendingDefectsWidget Component
 * 
 * Displays a summary of pending equipment defects that need mechanic attention.
 * Queries DVIR reports and daily equipment inspections for failed items.
 * 
 * Part of the Jidoka Maintenance Automation feature.
 */

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Wrench, ChevronRight, RefreshCw, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "../../../lib/utils";
import { usePendingDefects } from "../../../hooks/mechanic/usePendingDefects";
import type { DefectItem } from "../../../hooks/mechanic/usePendingDefects";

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

// Format relative time
function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffHours / 24);
  
  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

export default function PendingDefectsWidget() {
  const navigate = useNavigate();
  // ARCH-018: Use hook instead of inline API calls
  const { summary, loading, error, refetch } = usePendingDefects();
  const [refreshing, setRefreshing] = useState(false);
  
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      // PERF-019: refetch is now a function that returns a promise
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };
  
  const hasCritical = useMemo(() => (summary?.critical ?? 0) > 0, [summary]);
  
  // QA-001: Display error state to user if hook returns error
  if (error) {
    return (
      <motion.div
        initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
        animate={{ opacity: 1 }}
        role="alert" className="relative min-w-0 rounded-none border border-danger/40 bg-surface-1 p-4 text-bone"
      >
        <FrameTicks />
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-10 h-10 rounded-none bg-danger/10 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-danger" />
          </div>
          <div className="flex-1 min-w-0 break-words">
            <h3 className="text-sm font-bold text-danger">Failed to Load Defects</h3>
            <p className="text-xs text-danger mt-0.5">{error}</p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label={refreshing ? "Retrying..." : "Retry loading defects"}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 px-3 py-1.5 text-xs font-medium text-danger bg-danger/10 hover:bg-danger/10 rounded-none transition-colors motion-reduce:transition-none"
          >
            {refreshing ? 'Retrying...' : 'Retry'}
          </button>
        </div>
      </motion.div>
    );
  }
  
  if (loading) {
    return (
      <div className="relative rounded-none border border-line-dark bg-surface-1 p-4 text-bone motion-safe:animate-pulse">
        <FrameTicks />
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-none bg-bone/20" />
          <div className="h-4 w-32 bg-bone/20 rounded-none" />
        </div>
        <div className="space-y-2">
          <div className="h-12 rounded-none bg-bone/15" />
          <div className="h-12 rounded-none bg-bone/15" />
        </div>
      </div>
    );
  }
  
  // No defects - show success state
  if (!summary || summary.total === 0) {
    return (
      <motion.div
        initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
        animate={{ opacity: 1 }}
        className="relative rounded-none border border-line-dark bg-surface-1 p-4 text-bone"
      >
        <FrameTicks />
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-10 h-10 rounded-none bg-surface-2 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-bone-2" />
          </div>
          <div>
            <h3 className="type-novel text-lg font-semibold text-bone"><span aria-hidden="true" className="mr-2 inline-block h-2 w-2 rounded-full bg-verdant-500" />All Clear!</h3>
            <p className="text-xs text-bone-2">No pending defects in the last 7 days</p>
          </div>
        </div>
      </motion.div>
    );
  }
  
  return (
    <motion.div
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      className={cn(
        "relative min-w-0 rounded-none border bg-surface-1 p-4 text-bone transition-colors motion-reduce:transition-none",
        hasCritical 
          ? "border-danger/40"
          : "border-line-dark"
      )}
    >
      <FrameTicks />
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-8 h-8 rounded-none flex items-center justify-center",
            hasCritical ? "bg-danger/10" : "bg-surface-2"
          )}>
            <AlertTriangle className={cn(
              "w-4 h-4",
              hasCritical ? "text-danger" : "text-bone-2"
            )} />
          </div>
          <div>
            <h3 className="type-novel text-xl font-semibold text-bone">Pending <em className="type-editorial-alt font-normal">Defects</em></h3>
            <p className="text-[11px] text-bone-2">Last 7 days</p>
          </div>
        </div>
        
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label={refreshing ? "Refreshing defects" : "Refresh pending defects"}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 p-1.5 rounded-none hover:bg-surface-2 transition-colors motion-reduce:transition-none"
        >
          <RefreshCw className={cn(
            "w-3.5 h-3.5 text-bone-2 hover:text-bone-2",
            refreshing && "motion-safe:animate-spin"
          )} aria-hidden />
        </button>
      </div>
      
      {/* Summary Badges */}
      <div className="flex flex-wrap gap-2 mb-3 font-mono">
        {summary.critical > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-none bg-danger/10 border border-danger/40">
            <div className="w-1.5 h-1.5 rounded-full bg-danger" />
            <span className="text-[11px] font-bold text-danger">{summary.critical} Critical</span>
          </div>
        )}
        {summary.warning > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-none bg-surface-2 border border-line-dark">
            <div className="w-1.5 h-1.5 rounded-full bg-ember" />
            <span className="text-[11px] font-bold text-bone-2">{summary.warning} Warning</span>
          </div>
        )}
      </div>
      
      {/* Defect Items */}
      <div className="space-y-1.5 mb-3">
        <AnimatePresence mode="popLayout">
          {summary.items.map((item: DefectItem) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={cn(
                "flex min-w-0 items-start gap-3 p-3 rounded-none border transition-colors motion-reduce:transition-none",
                item.severity === 'critical'
                  ? "bg-surface-2 border-danger/40 hover:border-danger"
                  : "bg-surface-2 border-line-dark hover:border-line-dark"
              )}
            >
              <div className={cn(
                "w-6 h-6 rounded-none flex items-center justify-center flex-shrink-0",
                item.severity === 'critical' ? "bg-danger/10" : "bg-surface-2"
              )}>
                <Wrench className={cn(
                  "w-3 h-3",
                  item.severity === 'critical' ? "text-danger" : "text-bone-2"
                )} />
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-bone-2 truncate">
                    {item.source === 'dvir' ? `Truck ${item.truck_number}` : item.equipment_type}
                  </span>
                  {item.severity === 'critical' && (
                    <span className="px-1 py-0.5 text-[11px] font-bold uppercase font-mono tracking-[0.12em] bg-danger/10 text-danger rounded-none">
                      Critical
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1 text-[11px] text-bone-2">
                  <span className="truncate">{item.defect_items.slice(0, 2).join(', ')}</span>
                  {item.defect_items.length > 2 && (
                    <span className="text-bone-2">+{item.defect_items.length - 2}</span>
                  )}
                  <span className="text-bone-2 mx-0.5">•</span>
                  <span>{formatRelativeTime(item.reported_at)}</span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      
      {/* View All Button */}
      {summary.total > 5 && (
        <button
          type="button"
          onClick={() => navigate('/mechanic/equipment-logs')}
          aria-label={`View all ${summary.total} defects in equipment logs`}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full flex items-center justify-center gap-1.5 py-2 rounded-none bg-surface-2 hover:bg-surface-2 transition-colors motion-reduce:transition-none group"
        >
          <span className="text-xs font-medium text-bone-2 group-hover:text-bone-2">
            View all {summary.total} defects
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-bone-2 group-hover:text-bone-2 motion-safe:group-hover:translate-x-0.5 transition-colors motion-reduce:transition-none" aria-hidden />
        </button>
      )}
    </motion.div>
  );
}
