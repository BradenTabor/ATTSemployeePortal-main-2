/**
 * Fleet AI Summary Component
 * 
 * Fleet maintenance overview with mobile-ready priority rows and AI summaries.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { 
  Sparkles, 
  Loader2, 
  AlertTriangle, 
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Wrench,
  Droplet,
  RefreshCw,
  Circle,
  Truck,
  Info,
  Copy,
  Check,
  Zap,
  Brain,
  AlertCircle,
  Timer,
  Shield,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../lib/supabaseClient';
import { logger } from '../../../lib/logger';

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
// ANIMATED AI TEXT
// =============================================================================

function AnimatedAiText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <span className="type-editorial-alt text-inherit">
        {children}
      </span>
    </span>
  );
}

// =============================================================================
// TYPES
// =============================================================================

interface MaintenanceSchedule {
  truck_number: string;
  current_mileage: number | null;
  last_oil_change_mileage: number | null;
  last_tire_rotation_mileage: number | null;
  last_tire_replacement_mileage: number | null;
  oil_change_interval_miles: number;
  tire_rotation_interval_miles: number;
  tire_replacement_interval_miles: number;
  ai_summary: string | null;
  ai_summary_generated_at: string | null;
}

interface FleetStats {
  totalTrucks: number;
  overdueCount: number;
  dueSoonCount: number;
  healthyCount: number;
  priorityTrucks: {
    truckNumber: string;
    urgency: 'overdue' | 'due_soon';
    issues: string[];
    mileage: number;
    aiSummary: string | null;
    aiSummaryGeneratedAt: string | null;
  }[];
}

interface AiSummaryResponse {
  success: boolean;
  summary: string;
  cached: boolean;
  generated_at: string;
}

// =============================================================================
// HELPERS
// =============================================================================

function calculateTruckUrgency(schedule: MaintenanceSchedule): {
  urgency: 'overdue' | 'due_soon' | 'ok';
  issues: string[];
} {
  const issues: string[] = [];
  let hasOverdue = false;
  let hasDueSoon = false;
  
  const currentMileage = schedule.current_mileage || 0;
  
  const milesSinceOil = currentMileage - (schedule.last_oil_change_mileage || 0);
  if (milesSinceOil >= schedule.oil_change_interval_miles) {
    issues.push('Oil');
    hasOverdue = true;
  } else if (milesSinceOil >= schedule.oil_change_interval_miles * 0.8) {
    issues.push('Oil');
    hasDueSoon = true;
  }
  
  const milesSinceTireRotation = currentMileage - (schedule.last_tire_rotation_mileage || 0);
  if (milesSinceTireRotation >= schedule.tire_rotation_interval_miles) {
    issues.push('Rotation');
    hasOverdue = true;
  } else if (milesSinceTireRotation >= schedule.tire_rotation_interval_miles * 0.8) {
    issues.push('Rotation');
    hasDueSoon = true;
  }
  
  const milesSinceTireReplacement = currentMileage - (schedule.last_tire_replacement_mileage || 0);
  if (milesSinceTireReplacement >= schedule.tire_replacement_interval_miles) {
    issues.push('Tires');
    hasOverdue = true;
  } else if (milesSinceTireReplacement >= schedule.tire_replacement_interval_miles * 0.8) {
    issues.push('Tires');
    hasDueSoon = true;
  }
  
  return { urgency: hasOverdue ? 'overdue' : hasDueSoon ? 'due_soon' : 'ok', issues };
}

async function generateAiSummary(truckNumber: string, forceRegenerate = false): Promise<AiSummaryResponse> {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError || !session) {
    throw new Error('Not authenticated');
  }
  
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) throw new Error('Supabase URL not configured');
  
  const response = await fetch(
    `${supabaseUrl}/functions/v1/generate-maintenance-summary`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        truck_number: truckNumber.toUpperCase().trim(),
        force_regenerate: forceRegenerate,
      }),
    }
  );
  
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Failed to generate summary');
  return result;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function FleetAiSummary() {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  
  const [selectedTruck, setSelectedTruck] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [currentSummary, setCurrentSummary] = useState<AiSummaryResponse | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchSchedules = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error: fetchError } = await supabase
        .from('maintenance_schedules')
        .select('*')
        .order('truck_number');
      
      if (fetchError) throw fetchError;
      setSchedules(data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      logger.error('Failed to fetch maintenance schedules:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const fleetStats = useMemo((): FleetStats => {
    let overdueCount = 0, dueSoonCount = 0, healthyCount = 0;
    const priorityTrucks: FleetStats['priorityTrucks'] = [];

    for (const schedule of schedules) {
      const { urgency, issues } = calculateTruckUrgency(schedule);
      
      if (urgency === 'overdue') {
        overdueCount++;
        priorityTrucks.push({
          truckNumber: schedule.truck_number,
          urgency: 'overdue',
          issues,
          mileage: schedule.current_mileage || 0,
          aiSummary: schedule.ai_summary,
          aiSummaryGeneratedAt: schedule.ai_summary_generated_at,
        });
      } else if (urgency === 'due_soon') {
        dueSoonCount++;
        priorityTrucks.push({
          truckNumber: schedule.truck_number,
          urgency: 'due_soon',
          issues,
          mileage: schedule.current_mileage || 0,
          aiSummary: schedule.ai_summary,
          aiSummaryGeneratedAt: schedule.ai_summary_generated_at,
        });
      } else {
        healthyCount++;
      }
    }

    priorityTrucks.sort((a, b) => {
      if (a.urgency === 'overdue' && b.urgency !== 'overdue') return -1;
      if (a.urgency !== 'overdue' && b.urgency === 'overdue') return 1;
      return a.truckNumber.localeCompare(b.truckNumber);
    });

    return { totalTrucks: schedules.length, overdueCount, dueSoonCount, healthyCount, priorityTrucks: priorityTrucks.slice(0, 5) };
  }, [schedules]);

  const handleTruckSelect = useCallback((truckNumber: string) => {
    if (selectedTruck === truckNumber) {
      setSelectedTruck(null);
      setCurrentSummary(null);
      setSummaryError(null);
    } else {
      setSelectedTruck(truckNumber);
      setSummaryError(null);
      const truck = fleetStats.priorityTrucks.find(t => t.truckNumber === truckNumber);
      if (truck?.aiSummary) {
        setCurrentSummary({
          success: true,
          summary: truck.aiSummary,
          cached: true,
          generated_at: truck.aiSummaryGeneratedAt || new Date().toISOString(),
        });
      } else {
        setCurrentSummary(null);
      }
    }
  }, [selectedTruck, fleetStats.priorityTrucks]);

  const handleGenerateSummary = useCallback(async (forceRegenerate = false) => {
    if (!selectedTruck) return;
    setIsGenerating(true);
    setSummaryError(null);
    
    try {
      const result = await generateAiSummary(selectedTruck, forceRegenerate);
      setCurrentSummary(result);
      await fetchSchedules();
    } catch (err) {
      setSummaryError(err instanceof Error ? err.message : 'Failed to generate');
      logger.error('AI summary generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  }, [selectedTruck, fetchSchedules]);

  const handleCopy = useCallback(async () => {
    if (!currentSummary?.summary || !selectedTruck) return;
    try {
      await navigator.clipboard.writeText(`${selectedTruck}: ${currentSummary.summary}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      logger.error('Failed to copy');
    }
  }, [currentSummary, selectedTruck]);

  const formatTimeAgo = (dateString: string) => {
    const diffMs = Date.now() - new Date(dateString).getTime();
    const mins = Math.floor(diffMs / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins}m`;
    if (hours < 24) return `${hours}h`;
    return `${days}d`;
  };

  const toggleInfo = useCallback(() => {
    setShowInfo(prev => !prev);
  }, []);

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px]">
      {/* Container */}
      <div className="relative border border-line-dark bg-surface-1 overflow-hidden">
        <FrameTicks />
        
        {/* Header - Compact */}
        <div className="relative flex items-center justify-between gap-3 px-5 py-4 sm:px-8 border-b border-line-dark">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center">
              <Brain className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-bone-2" />
            </div>
            <div>
              <h3 className="type-novel flex items-center gap-1.5 text-2xl text-bone">
                Fleet <AnimatedAiText>AI</AnimatedAiText>
              </h3>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-bone-3 flex items-center gap-1">
                <Zap className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-bone-2" />
                <span className="hidden sm:inline">Maintenance tracking</span>
                <span className="sm:hidden">Tracking</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleInfo}
            className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-2 sm:p-2.5   transition-colors motion-reduce:transition-none ${
              showInfo 
                ? 'border border-ember bg-ember/10 text-ember'
                : 'border border-line-dark bg-void text-bone-2 hover:bg-surface-2'
            }`}
            aria-label={showInfo ? 'Hide info' : 'Show info'}
            aria-expanded={showInfo}
          >
            {showInfo ? <X className="w-4 h-4" /> : <Info className="w-4 h-4" />}
          </button>
        </div>

        {/* Info Panel */}
        <AnimatePresence>
          {showInfo && (
            <motion.div key="fleet-info"
              initial={reduceMotion ? false : { height: 0, opacity: 0 }}
              animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0.1 : 0.2 }}
              className="overflow-hidden"
            >
              <div className="px-5 sm:px-8 py-4 bg-blueprint/10 border-b border-line-dark">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-bone-2 mt-0.5 flex-shrink-0" />
                  <div className="text-xs sm:text-sm text-bone-2 space-y-1.5">
                    <p className="font-semibold text-bone">
                      How does Fleet <AnimatedAiText className="text-xs sm:text-sm">AI</AnimatedAiText> work?
                    </p>
                    <p className="leading-relaxed">
                      Analyzes DVIR data to track maintenance. 
                      <span className="text-bone-2 font-medium"> Tap any truck</span> to generate an
                      <AnimatedAiText className="text-xs sm:text-sm mx-1">AI</AnimatedAiText> summary.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Content */}
        <div className="relative space-y-4 px-5 py-5 sm:px-8">
          {/* Loading */}
          {isLoading && (
            <div role="status" className="space-y-4 border border-line-dark bg-void p-5">
              <div aria-hidden="true" className="grid grid-cols-3 gap-2 motion-safe:animate-pulse"><div className="h-16 bg-bone/20" /><div className="h-16 bg-bone/10" /><div className="h-16 bg-bone/20" /></div>
              <Loader2 className="w-5 h-5 text-bone-2 animate-spin motion-reduce:animate-none" />
              <span className="text-sm text-bone-2">Loading...</span>
            </div>
          )}

          {/* Error */}
          {error && !isLoading && (
            <div role="alert" className="bg-danger/10 border border-danger/50 p-3 text-center">
              <AlertTriangle className="w-5 h-5 text-danger mx-auto mb-1" />
              <p className="text-xs text-danger">{error}</p>
            </div>
          )}

          {/* Main */}
          {!isLoading && !error && (
            <div className="space-y-3 sm:space-y-4">
              {/* Stats - Compact Grid */}
              <div className="grid grid-cols-3 gap-2">
                {/* Overdue */}
                <motion.div 
                  className="relative overflow-hidden"
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <div className="absolute inset-0 border border-line-light bg-paper" />
                  <div className="relative p-2 sm:p-3 text-center">
                    <AlertCircle className="w-4 h-4 text-[#A92B32] mx-auto mb-1" />
                    <div className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#A92B32]">{fleetStats.overdueCount}</div>
                    <div className="font-mono text-[11px] text-ink-2 uppercase tracking-[0.18em]">Overdue</div>
                  </div>
                </motion.div>

                {/* Due Soon */}
                <motion.div 
                  className="relative overflow-hidden"
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <div className="absolute inset-0 border border-line-light bg-paper" />
                  <div className="relative p-2 sm:p-3 text-center">
                    <Timer className="w-4 h-4 text-ink mx-auto mb-1" />
                    <div className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-ink">{fleetStats.dueSoonCount}</div>
                    <div className="font-mono text-[11px] text-ink-2 uppercase tracking-[0.18em]">Soon</div>
                  </div>
                </motion.div>

                {/* Healthy */}
                <motion.div 
                  className="relative overflow-hidden"
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <div className="absolute inset-0 border border-line-light bg-paper" />
                  <div className="relative p-2 sm:p-3 text-center">
                    <span className="mx-auto mb-1 flex items-center justify-center gap-1.5"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" /><Shield className="h-4 w-4 text-ink-2" /></span>
                    <div className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-ink">{fleetStats.healthyCount}</div>
                    <div className="font-mono text-[11px] text-ink-2 uppercase tracking-[0.18em]">OK</div>
                  </div>
                </motion.div>
              </div>

              {/* Priority Trucks - Compact */}
              {fleetStats.priorityTrucks.length > 0 ? (
                <div className="space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-bone-3 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3 text-bone-2" />
                    Tap truck for <AnimatedAiText className="font-mono text-[11px]">AI</AnimatedAiText> summary
                  </p>
                  <div className="space-y-1.5">
                    {fleetStats.priorityTrucks.map((truck) => (
                      <div key={truck.truckNumber}>
                        <motion.button
                          onClick={() => handleTruckSelect(truck.truckNumber)}
                          aria-expanded={selectedTruck === truck.truckNumber}
                          className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember w-full flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3  border transition-colors motion-reduce:transition-none text-left ${
                            selectedTruck === truck.truckNumber
                              ? 'bg-ember/10 border-ember text-ember'
                              : truck.urgency === 'overdue'
                              ? 'bg-void border-line-dark text-bone hover:bg-surface-2'
                              : 'bg-void border-line-dark text-bone hover:bg-surface-2'
                          }`}
                          whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                        >
                          {/* Icon */}
                          <div className={`w-8 h-8 sm:w-9 sm:h-9  flex items-center justify-center flex-shrink-0 ${
                            selectedTruck === truck.truckNumber
                              ? 'border border-ember bg-ember/10 text-ember'
                              : truck.urgency === 'overdue' 
                              ? 'bg-void text-danger border border-line-dark'
                              : 'bg-void text-bone-2 border border-line-dark'
                          }`}>
                            <Truck className="w-4 h-4" />
                          </div>
                          
                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-sm font-semibold text-inherit break-all">{truck.truckNumber}</span>
                              <span className={`font-mono text-[11px] uppercase font-bold px-1.5 py-0.5  ${
                                truck.urgency === 'overdue'
                                  ? 'border border-danger/50 text-danger'
                                  : 'border border-line-dark text-bone-2'
                              }`}>
                                {truck.urgency === 'overdue' ? 'Overdue' : 'Soon'}
                              </span>
                              {truck.aiSummary && (
                                <span className="font-mono text-[11px] uppercase font-bold px-1.5 py-0.5 border border-line-dark text-bone-2">
                                  <AnimatedAiText className="font-mono text-[11px]">AI</AnimatedAiText>
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-0.5 font-mono text-[11px] text-bone-2">
                              {truck.issues.map((issue, idx) => (
                                <span key={idx} className="flex items-center gap-0.5">
                                  {issue === 'Oil' && <Droplet className="w-2.5 h-2.5 text-bone-2" />}
                                  {issue === 'Rotation' && <RefreshCw className="w-2.5 h-2.5 text-bone-2" />}
                                  {issue === 'Tires' && <Circle className="w-2.5 h-2.5 text-bone-2" />}
                                  {issue}
                                  {idx < truck.issues.length - 1 && <span className="text-bone-3 mx-0.5">·</span>}
                                </span>
                              ))}
                            </div>
                          </div>
                          
                          {/* Chevron */}
                          <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform motion-reduce:transition-none ${
                            selectedTruck === truck.truckNumber ? 'rotate-180 text-bone-2' : 'text-bone0'
                          }`} />
                        </motion.button>
                        
                        {/* AI Summary Panel - Compact */}
                        <AnimatePresence>
                          {selectedTruck === truck.truckNumber && (
                            <motion.div key={truck.truckNumber}
                              initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                              animate={reduceMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                              exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                              transition={{ duration: reduceMotion ? 0.1 : 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-1.5 border border-line-light bg-paper p-3 text-ink [--canopy-disabled-text:#6A6966] sm:p-4">
                                {/* Header */}
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                                  <div className="flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-ink-2" />
                                    <span className="text-xs font-bold text-ink">
                                      <AnimatedAiText className="text-xs">AI</AnimatedAiText> Summary
                                    </span>
                                  </div>
                                  {currentSummary && (
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono text-[11px] text-ink-2">
                                        {formatTimeAgo(currentSummary.generated_at)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={handleCopy}
                                        aria-label={copied ? "Copied" : "Copy summary"}
                                        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-1.5 bg-paper-2 text-ink-2 hover:text-ink-2 active:bg-paper-2 focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
                                      >
                                        {copied ? <Check className="w-3.5 h-3.5 text-ink-2" aria-hidden /> : <Copy className="w-3.5 h-3.5" aria-hidden />}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleGenerateSummary(true)}
                                        disabled={isGenerating}
                                        aria-label={isGenerating ? "Regenerating summary" : "Regenerate summary"}
                                        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-1.5 bg-paper-2 text-ink-2 hover:text-ink-2 active:bg-paper-2 disabled:border-dashed disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
                                      >
                                        <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin motion-reduce:animate-none' : ''}`} aria-hidden />
                                      </button>
                                    </div>
                                  )}
                                </div>
                                
                                {/* States */}
                                {isGenerating && (
                                  <div className="flex items-center gap-2 py-2">
                                    <Loader2 className="w-4 h-4 text-ink-2 animate-spin motion-reduce:animate-none" />
                                    <span className="text-xs text-ink-2">Generating...</span>
                                  </div>
                                )}
                                
                                {summaryError && !isGenerating && (
                                  <div role="alert" className="bg-danger/10 border border-danger/50 p-2 text-xs text-[#A92B32] flex items-center justify-between">
                                    <span>{summaryError}</span>
                                    <button type="button" onClick={() => handleGenerateSummary(true)} aria-label="Retry generating summary" className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember text-[#A92B32] underline ml-2 focus-visible:ring-2 focus-visible:ring-red-400/50 focus-visible:ring-offset-1">
                                      Retry
                                    </button>
                                  </div>
                                )}
                                
                                {currentSummary && !isGenerating && !summaryError && (
                                  <div className="relative pl-3">
                                    <div className="absolute left-0 top-0 bottom-0 w-px bg-ink/20" />
                                    <p className="max-w-[68ch] break-words text-xs sm:text-sm text-ink leading-relaxed">
                                      {currentSummary.summary}
                                    </p>
                                  </div>
                                )}
                                
                                {!currentSummary && !isGenerating && !summaryError && (
                                  <div className="text-center py-2">
                                    <motion.button
                                      onClick={() => handleGenerateSummary(false)}
                                      className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex items-center gap-1.5 border border-ember bg-ember px-4 py-2 text-void hover:bg-ember/90 font-mono text-[11px] uppercase tracking-[0.16em] font-semibold"
                                      whileTap={reduceMotion ? undefined : { scale: 0.95 }}
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      Generate <AnimatedAiText className="text-xs">AI</AnimatedAiText> Summary
                                    </motion.button>
                                  </div>
                                )}
                                
                                {/* Link */}
                                <button
                                  type="button"
                                  onClick={() => navigate(`/mechanic/parts-repairs?truck=${encodeURIComponent(truck.truckNumber)}`)}
                                  aria-label={`View details and log repairs for truck ${truck.truckNumber}`}
                                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember mt-2.5 pt-2.5 border-t border-line-light text-xs text-ink-2 hover:text-ink-2 flex items-center gap-1 w-full focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-1"
                                >
                                  <Wrench className="w-3 h-3" aria-hidden />
                                  View details & log repairs
                                  <ChevronRight className="w-3 h-3 ml-auto" aria-hidden />
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>
                </div>
              ) : fleetStats.totalTrucks > 0 ? (
                <div className="border border-line-dark bg-void p-5 text-center">
                  <CheckCircle2 className="w-6 h-6 text-bone-2 mx-auto mb-1" />
                  <p className="flex items-center justify-center gap-2 text-sm font-bold text-bone"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />All healthy!</p>
                  <p className="text-xs text-bone-2">No maintenance needed</p>
                </div>
              ) : (
                <div className="border border-line-dark bg-void p-5 text-center">
                  <Wrench className="w-6 h-6 text-bone-3 mx-auto mb-1" />
                  <p className="text-sm text-bone-3">No trucks yet</p>
                </div>
              )}

              {/* View All */}
              {fleetStats.totalTrucks > 0 && (
                <motion.button
                  onClick={() => navigate('/mechanic/parts-repairs')}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-void border border-line-dark text-bone-2 font-mono text-[11px] uppercase tracking-[0.18em] hover:border-line-dark hover:bg-surface-1 transition-colors motion-reduce:transition-none"
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <Wrench className="w-4 h-4" />
                  View All {fleetStats.totalTrucks} Trucks
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
