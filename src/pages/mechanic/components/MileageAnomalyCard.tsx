/**
 * Mileage Anomaly Card Component
 * 
 * Displays detected mileage anomalies and provides resolution workflow.
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  TrendingDown,
  TrendingUp,
  Clock,
  AlertCircle,
} from 'lucide-react';
import type { MileageAnomaly, AnomalyType } from '../types/maintenance.types';
import { formatMileage, formatDateTime, ANOMALY_SEVERITY_CONFIG } from '../utils/maintenanceConstants';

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

interface MileageAnomalyCardProps {
  anomaly: MileageAnomaly;
  onResolve: (id: string, notes: string) => Promise<void>;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getAnomalyIcon(type: AnomalyType) {
  switch (type) {
    case 'decrease':
      return TrendingDown;
    case 'large_jump':
      return TrendingUp;
    case 'stale_data':
      return Clock;
    case 'impossible_reading':
    default:
      return AlertCircle;
  }
}

function getAnomalyTitle(type: AnomalyType): string {
  switch (type) {
    case 'decrease':
      return 'Mileage Decreased';
    case 'large_jump':
      return 'Unusual Mileage Jump';
    case 'stale_data':
      return 'Stale Data';
    case 'impossible_reading':
      return 'Invalid Reading';
    default:
      return 'Anomaly Detected';
  }
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function MileageAnomalyCard({ anomaly, onResolve }: MileageAnomalyCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const severityConfig = ANOMALY_SEVERITY_CONFIG[anomaly.severity];
  const Icon = getAnomalyIcon(anomaly.anomaly_type);
  
  const handleResolve = async () => {
    if (!resolutionNotes.trim()) {
      setError('Please enter resolution notes');
      return;
    }
    
    try {
      setIsResolving(true);
      setError(null);
      await onResolve(anomaly.id, resolutionNotes.trim());
    } catch {
      setError('Failed to resolve. Please try again.');
    } finally {
      setIsResolving(false);
    }
  };
  
  return (
    <motion.div
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone overflow-hidden"
    >
      <FrameTicks />
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full px-4 py-3 flex items-center gap-3 text-left"
      >
        <div className={`w-9 h-9 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-4.5 h-4.5 text-ember`} />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-novel text-base font-semibold text-bone">
              {getAnomalyTitle(anomaly.anomaly_type)}
            </span>
            <span className={`px-2 py-0.5 rounded-none text-[11px] font-bold uppercase font-mono tracking-[0.12em] bg-surface-2 text-ember border border-line-dark`}>
              {severityConfig.label}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-bone-2 mt-1">
            <span>Truck {anomaly.truck_number}</span>
            <span>•</span>
            <span>{formatMileage(anomaly.reported_mileage)} mi</span>
            <span>•</span>
            <span>{formatDateTime(anomaly.created_at)}</span>
          </div>
        </div>
        
        <motion.div
          className={isExpanded ? "rotate-180" : ""}
          animate={{ opacity: 1 }}
        >
          <svg className="w-4 h-4 text-bone-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </motion.div>
      </button>
      
      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 pb-4 space-y-3 border-t border-line-light bg-paper text-ink pt-3">
              {/* Details */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-none bg-paper-2 px-3 py-2">
                  <span className="text-ink-2 block mb-0.5">Reported</span>
                  <span className="text-ink font-medium">{formatMileage(anomaly.reported_mileage)} mi</span>
                </div>
                {anomaly.previous_mileage && (
                  <div className="rounded-none bg-paper-2 px-3 py-2">
                    <span className="text-ink-2 block mb-0.5">Previous</span>
                    <span className="text-ink font-medium">{formatMileage(anomaly.previous_mileage)} mi</span>
                  </div>
                )}
                {anomaly.expected_range_low !== null && anomaly.expected_range_high !== null && (
                  <div className="col-span-2 rounded-none bg-paper-2 px-3 py-2">
                    <span className="text-ink-2 block mb-0.5">Expected Range</span>
                    <span className="text-ink font-medium">
                      {formatMileage(anomaly.expected_range_low)} - {formatMileage(anomaly.expected_range_high)} mi
                    </span>
                  </div>
                )}
              </div>
              
              {/* Resolution Form */}
              <div>
                <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1.5 font-medium">
                  Resolution Notes
                </label>
                <div className="relative">
                  <MessageSquare className="absolute left-3 top-3 w-4 h-4 text-ink-2" />
                  <textarea
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Explain why this reading is valid or how it was corrected..."
                    rows={2}
                    className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none pl-9 pr-3 py-2 focus:outline-none transition-colors motion-reduce:transition-none resize-none"
                  />
                </div>
              </div>
              
              {/* Error */}
              {error && (
                <div role="alert" className="rounded-none bg-danger/10 border border-danger/40 px-3 py-2 text-xs text-danger">
                  {error}
                </div>
              )}
              
              {/* Actions */}
              <div className="flex gap-2">
                <button
                  onClick={() => setIsExpanded(false)}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 flex-1 px-3 py-2 rounded-none border border-line-light text-ink-2 text-xs font-medium hover:bg-paper-2 transition-colors motion-reduce:transition-none"
                >
                  Cancel
                </button>
                <button
                  onClick={handleResolve}
                  disabled={isResolving}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 cta-ember cta-shape-leaf flex-1 inline-flex items-center justify-center gap-1.5 border px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed transition-colors motion-reduce:transition-none motion-reduce:transform-none"
                >
                  {isResolving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                      Resolving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Resolved
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// =============================================================================
// ANOMALIES LIST COMPONENT
// =============================================================================

interface MileageAnomaliesListProps {
  anomalies: MileageAnomaly[];
  onResolve: (id: string, notes: string) => Promise<void>;
}

export function MileageAnomaliesList({ anomalies, onResolve }: MileageAnomaliesListProps) {
  if (anomalies.length === 0) {
    return (
      <div className="relative rounded-none border border-line-dark bg-surface-1 p-5 text-center text-bone">
        <FrameTicks />
        <span aria-hidden="true" className="mx-auto mb-3 block h-2 w-2 rounded-full bg-verdant-500" />
        <CheckCircle2 className="w-8 h-8 text-bone-2 mx-auto mb-2" />
        <p className="text-sm font-medium text-bone-2">No Anomalies</p>
        <p className="text-xs text-bone-2">All mileage readings look good</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <AlertTriangle className="w-4 h-4 text-bone-2" />
        <span className="type-novel text-xl font-semibold text-bone">Mileage <em className="type-editorial-alt font-normal">Anomalies</em></span>
        <span className="border border-line-dark px-2 py-0.5 font-mono text-[11px] text-bone">
          {anomalies.length}
        </span>
      </div>
      
      <AnimatePresence>
        {anomalies.map(anomaly => (
          <MileageAnomalyCard
            key={anomaly.id}
            anomaly={anomaly}
            onResolve={onResolve}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
