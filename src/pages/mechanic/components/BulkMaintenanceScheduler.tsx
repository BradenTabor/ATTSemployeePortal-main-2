/**
 * Bulk Maintenance Scheduler Component (Phase 3)
 * 
 * Allows mechanics to schedule maintenance for multiple trucks at once.
 * Useful for planning shop time and parts ordering.
 */

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  CheckSquare,
  Square,
  Droplet,
  RefreshCw,
  Circle,
  Loader2,
  CheckCircle2,
  X,
  ChevronDown,
} from 'lucide-react';
import type { VehicleMaintenanceInfo } from '../types/maintenance.types';
import { formatMileage, getUrgencyConfig, MAINTENANCE_TYPE_CONFIG } from '../utils/maintenanceConstants';
import { Z } from "@/lib/zIndex";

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

interface BulkMaintenanceSchedulerProps {
  vehicles: VehicleMaintenanceInfo[];
  onSchedule: (scheduleData: ScheduleData) => Promise<void>;
  onClose: () => void;
}

interface ScheduleData {
  trucks: string[];
  maintenanceType: 'oil_change' | 'tire_rotation' | 'tire_replacement';
  scheduledDate: string;
  notes?: string;
}

type MaintenanceOption = 'oil_change' | 'tire_rotation' | 'tire_replacement';

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function BulkMaintenanceScheduler({
  vehicles,
  onSchedule,
  onClose,
}: BulkMaintenanceSchedulerProps) {
  const reduceMotion = useReducedMotion();
  const [selectedTrucks, setSelectedTrucks] = useState<Set<string>>(new Set());
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceOption>('oil_change');
  const [scheduledDate, setScheduledDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const dialog = dialogRef.current;
    const getControls = () => Array.from(dialog?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex="0"]'
    ) ?? []);
    getControls()[0]?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key === 'Tab') {
        const controls = getControls();
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [onClose]);
  
  // Filter vehicles that need the selected maintenance type
  const eligibleVehicles = useMemo(() => {
    return vehicles.filter(v => {
      switch (maintenanceType) {
        case 'oil_change':
          return v.oilChangeStatus.urgency !== 'ok';
        case 'tire_rotation':
          return v.tireRotationStatus.urgency !== 'ok';
        case 'tire_replacement':
          return v.tireReplacementStatus.urgency !== 'ok';
      }
    }).sort((a, b) => {
      // Sort by urgency
      const aStatus = maintenanceType === 'oil_change' 
        ? a.oilChangeStatus 
        : maintenanceType === 'tire_rotation'
        ? a.tireRotationStatus
        : a.tireReplacementStatus;
      const bStatus = maintenanceType === 'oil_change' 
        ? b.oilChangeStatus 
        : maintenanceType === 'tire_rotation'
        ? b.tireRotationStatus
        : b.tireReplacementStatus;
      
      const urgencyOrder = { overdue: 0, due_soon: 1, upcoming: 2, ok: 3 };
      return urgencyOrder[aStatus.urgency] - urgencyOrder[bStatus.urgency];
    });
  }, [vehicles, maintenanceType]);
  
  // Handlers
  const toggleTruck = useCallback((truckNumber: string) => {
    setSelectedTrucks(prev => {
      const next = new Set(prev);
      if (next.has(truckNumber)) {
        next.delete(truckNumber);
      } else {
        next.add(truckNumber);
      }
      return next;
    });
  }, []);
  
  const selectAll = useCallback(() => {
    setSelectedTrucks(new Set(eligibleVehicles.map(v => v.truckNumber)));
  }, [eligibleVehicles]);
  
  const selectNone = useCallback(() => {
    setSelectedTrucks(new Set());
  }, []);
  
  const handleSubmit = useCallback(async () => {
    if (selectedTrucks.size === 0) {
      setError('Please select at least one truck');
      return;
    }
    
    if (!scheduledDate) {
      setError('Please select a date');
      return;
    }
    
    try {
      setIsSubmitting(true);
      setError(null);
      
      await onSchedule({
        trucks: Array.from(selectedTrucks),
        maintenanceType,
        scheduledDate,
        notes: notes.trim() || undefined,
      });
      
      setShowSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch {
      setError('Failed to schedule. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedTrucks, maintenanceType, scheduledDate, notes, onSchedule, onClose]);
  
  const getMaintenanceIcon = (type: MaintenanceOption) => {
    switch (type) {
      case 'oil_change':
        return Droplet;
      case 'tire_rotation':
        return RefreshCw;
      case 'tire_replacement':
        return Circle;
    }
  };
  
  return createPortal(
    <motion.div style={{ zIndex: Z.modal }}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 flex items-center justify-center bg-void/80 p-5 sm:p-8"
      onClick={onClose}
    >
      <motion.div
        ref={dialogRef}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Bulk Schedule"
        className="relative flex max-h-[calc(100dvh-2.5rem)] w-full min-w-0 max-w-lg flex-col border border-line-dark bg-surface-1 text-bone"
      >
        <FrameTicks />
        {/* Success Overlay */}
        <AnimatePresence>
          {showSuccess && (
            <motion.div key="schedule-success"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              role="status"
              className="absolute inset-0 bg-void flex items-center justify-center z-10"
            >
              <div className="text-center">
                <div className="w-16 h-16 bg-surface-2 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-8 h-8 text-bone-2" />
                </div>
                <p className="text-lg font-semibold text-bone">Scheduled!</p>
                <p className="text-sm text-bone-3">
                  {selectedTrucks.size} truck{selectedTrucks.size !== 1 ? 's' : ''} scheduled
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-line-dark">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-bone-2" />
            <h2 className="type-novel text-xl text-bone">Bulk <span className="type-editorial-alt">Schedule</span></h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-1.5 text-bone-3 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none"
            aria-label="Close scheduler"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        
        <div className="min-h-0 space-y-5 overflow-y-auto bg-paper p-5 text-ink [--canopy-disabled-text:#6A6966] sm:p-6">
          {/* Maintenance Type Selector */}
          <div>
            <label className="block font-mono text-[11px] uppercase text-ink-2 mb-2 font-medium tracking-[0.12em]">
              Maintenance Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['oil_change', 'tire_rotation', 'tire_replacement'] as const).map((type) => {
                const config = MAINTENANCE_TYPE_CONFIG[type];
                const Icon = getMaintenanceIcon(type);
                const isSelected = maintenanceType === type;
                return (
                  <button
                    key={type}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setMaintenanceType(type);
                      setSelectedTrucks(new Set());
                    }}
                    className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember flex min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs sm:flex-row sm:px-3 font-medium transition-colors motion-reduce:transition-none ${
                      isSelected
                        ? 'border border-ember bg-ember/10 text-ember'
                        : 'border border-line-light bg-paper text-ink hover:bg-paper-3'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {config.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
          
          {/* Date Selector */}
          <div>
            <label htmlFor="bulk-maintenance-date" className="block font-mono text-[11px] uppercase text-ink-2 mb-1.5 font-medium tracking-[0.12em]">
              Scheduled Date
            </label>
            <div className="relative">
              <input
              id="bulk-maintenance-date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="min-h-11 w-full min-w-0 appearance-none border border-line-light bg-paper px-3 py-2 pr-9 text-sm text-ink [color-scheme:light] [&::-webkit-calendar-picker-indicator]:relative [&::-webkit-calendar-picker-indicator]:z-10 [&::-webkit-calendar-picker-indicator]:opacity-0"
            />
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            </div>
          </div>
          
          {/* Truck Selection */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <label className="font-mono text-[11px] uppercase text-ink-2 font-medium tracking-[0.12em]">
                Select Trucks ({eligibleVehicles.length} need {MAINTENANCE_TYPE_CONFIG[maintenanceType].shortLabel})
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={selectAll}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember font-mono text-[11px] text-ink-2 hover:text-ink-2 transition-colors motion-reduce:transition-none"
                >
                  All
                </button>
                <span className="text-ink-2">|</span>
                <button
                  onClick={selectNone}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember font-mono text-[11px] text-ink-2 hover:text-ink-2 transition-colors motion-reduce:transition-none"
                >
                  None
                </button>
              </div>
            </div>
            
            {eligibleVehicles.length === 0 ? (
              <div className="bg-paper-2 border border-line-light p-4 text-center">
                <CheckCircle2 className="w-6 h-6 text-ink-2 mx-auto mb-1" />
                <p className="text-xs text-ink-2">All trucks are up to date!</p>
              </div>
            ) : (
              <div className="space-y-1 max-h-48 overflow-y-auto border border-line-light bg-paper p-2">
                {eligibleVehicles.map((vehicle) => {
                  const isSelected = selectedTrucks.has(vehicle.truckNumber);
                  const status = maintenanceType === 'oil_change'
                    ? vehicle.oilChangeStatus
                    : maintenanceType === 'tire_rotation'
                    ? vehicle.tireRotationStatus
                    : vehicle.tireReplacementStatus;
                  const urgencyConfig = getUrgencyConfig(status.urgency);
                  
                  return (
                    <button
                      key={vehicle.truckNumber}
                      aria-pressed={isSelected}
                      onClick={() => toggleTruck(vehicle.truckNumber)}
                      className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember w-full flex items-center gap-2 px-2.5 py-2  text-left transition-colors motion-reduce:transition-none ${
                        isSelected
                          ? 'bg-ember/10 border border-ember text-ember'
                          : 'hover:bg-paper-3 border border-line-light text-ink'
                      }`}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-ember flex-shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-ink-2 flex-shrink-0" />
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="break-words text-sm font-medium text-inherit">
                            {vehicle.truckNumber}
                          </span>
                          <span className={`border px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase ${status.urgency === 'overdue' ? 'border-danger/50 text-[#A92B32]' : 'border-line-light text-ink-2'}`}>
                            {urgencyConfig.label}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-ink-2">
                          {formatMileage(status.milesSinceLast)} mi since last • {status.message}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            
            {selectedTrucks.size > 0 && (
              <p className="font-mono text-[11px] text-ink-2 mt-1.5">
                {selectedTrucks.size} truck{selectedTrucks.size !== 1 ? 's' : ''} selected
              </p>
            )}
          </div>
          
          {/* Notes */}
          <div>
            <label htmlFor="bulk-maintenance-notes" className="block font-mono text-[11px] uppercase text-ink-2 mb-1.5 font-medium tracking-[0.12em]">
              Notes (Optional)
            </label>
            <textarea
              id="bulk-maintenance-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special instructions..."
              rows={2}
              className="min-h-11 w-full bg-paper border border-line-light text-ink text-sm px-3 py-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-ember transition-colors motion-reduce:transition-none resize-none"
            />
          </div>
          
          {/* Error */}
          {error && (
            <div role="alert" className="bg-danger/10 border border-danger/50 px-3 py-2 text-xs text-[#A92B32]">
              {error}
            </div>
          )}
        </div>
        
        {/* Footer */}
        <div className="flex shrink-0 gap-3 border-t border-line-dark bg-surface-1 p-5">
          <button
            onClick={onClose}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember flex-1 px-4 py-2.5 border border-line-dark text-bone-2 text-sm font-medium hover:bg-surface-2 transition-colors motion-reduce:transition-none"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || selectedTrucks.size === 0}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember flex-1 inline-flex items-center justify-center gap-2 border border-ember bg-ember px-3 py-2.5 text-sm font-semibold text-void hover:bg-ember/90 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                Scheduling...
              </>
            ) : (
              <>
                <Calendar className="w-4 h-4" />
                Schedule {selectedTrucks.size > 0 ? `(${selectedTrucks.size})` : ''}
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body
  );
}
