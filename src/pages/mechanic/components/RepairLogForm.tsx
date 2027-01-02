/**
 * Repair Log Form Component
 * 
 * Form for logging repairs, parts replacements, and maintenance activities.
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wrench,
  Package,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  X,
  DollarSign,
  Calendar,
  ChevronDown,
  FileText,
} from 'lucide-react';
import type { 
  CreateMaintenanceLogInput, 
  MaintenanceType,
  PartUsed,
} from '../types/maintenance.types';
import { 
  MAINTENANCE_TYPE_CONFIG,
  formatMileage,
  normalizeTruckNumber,
} from '../utils/maintenanceConstants';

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

interface RepairLogFormProps {
  truckNumber: string;
  currentMileage: number;
  performedByName: string;
  onSubmit: (data: CreateMaintenanceLogInput) => Promise<void>;
  onCancel: () => void;
}

// =============================================================================
// PART INPUT COMPONENT
// =============================================================================

interface PartInputProps {
  part: PartUsed;
  index: number;
  onChange: (index: number, part: PartUsed) => void;
  onRemove: (index: number) => void;
}

function PartInput({ part, index, onChange, onRemove }: PartInputProps) {
  return (
    <div className="flex gap-1.5 sm:gap-2 items-start">
      <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2">
        <input
          type="text"
          placeholder="Part name"
          value={part.part_name}
          onChange={(e) => onChange(index, { ...part, part_name: e.target.value })}
          className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 col-span-2 sm:col-span-1 bg-paper-2 border border-line-light text-ink text-xs sm:text-sm rounded-none px-2.5 sm:px-3 py-2.5 sm:py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none min-h-[44px]"
        />
        <input
          type="number"
          placeholder="Qty"
          min={1}
          value={part.quantity || ''}
          onChange={(e) => onChange(index, { ...part, quantity: parseInt(e.target.value) || 1 })}
          className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 bg-paper-2 border border-line-light text-ink text-xs sm:text-sm rounded-none px-2.5 sm:px-3 py-2.5 sm:py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none min-h-[44px]"
        />
        <input
          type="text"
          placeholder="Part #"
          value={part.part_number || ''}
          onChange={(e) => onChange(index, { ...part, part_number: e.target.value })}
          className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 bg-paper-2 border border-line-light text-ink text-xs sm:text-sm rounded-none px-2.5 sm:px-3 py-2.5 sm:py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none min-h-[44px]"
        />
      </div>
      <button
        type="button"
        onClick={() => onRemove(index)}
        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 p-2.5 sm:p-2 rounded-none text-danger hover:text-danger active:text-danger hover:bg-danger/10 active:bg-danger/10 transition-colors motion-reduce:transition-none min-h-[44px]"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function RepairLogForm({
  truckNumber,
  currentMileage,
  performedByName,
  onSubmit,
  onCancel,
}: RepairLogFormProps) {
  // Form state
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType>('repair');
  const [description, setDescription] = useState('');
  const [mileageAtService, setMileageAtService] = useState(currentMileage.toString());
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [parts, setParts] = useState<PartUsed[]>([]);
  
  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  
  // Handlers
  const handleAddPart = useCallback(() => {
    setParts(prev => [...prev, { part_name: '', quantity: 1, part_number: '' }]);
  }, []);
  
  const handlePartChange = useCallback((index: number, part: PartUsed) => {
    setParts(prev => {
      const newParts = [...prev];
      newParts[index] = part;
      return newParts;
    });
  }, []);
  
  const handlePartRemove = useCallback((index: number) => {
    setParts(prev => prev.filter((_, i) => i !== index));
  }, []);
  
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Validation
    if (!description.trim()) {
      setError('Please enter a description');
      return;
    }
    
    const mileage = parseFloat(mileageAtService);
    if (isNaN(mileage) || mileage < 0) {
      setError('Please enter a valid mileage');
      return;
    }
    
    if (!serviceDate) {
      setError('Please select a service date');
      return;
    }
    
    // Filter out empty parts
    const validParts = parts.filter(p => p.part_name.trim());
    
    try {
      setIsSubmitting(true);
      
      await onSubmit({
        truck_number: normalizeTruckNumber(truckNumber),
        maintenance_type: maintenanceType,
        description: description.trim(),
        parts_used: validParts,
        mileage_at_service: mileage,
        service_date: serviceDate,
        cost: cost ? parseFloat(cost) : undefined,
        notes: notes.trim() || undefined,
        performed_by_name: performedByName,
      });
      
      setShowSuccess(true);
      setTimeout(() => {
        onCancel();
      }, 1500);
    } catch {
      setError('Failed to save. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    truckNumber, 
    maintenanceType, 
    description, 
    mileageAtService, 
    serviceDate, 
    cost, 
    notes, 
    parts, 
    performedByName, 
    onSubmit,
    onCancel,
  ]);
  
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
      <div className="flex items-center justify-between px-4 py-3 bg-surface-1 border-b border-line-dark">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center">
            <Wrench className="w-4 h-4 text-bone-2" />
          </div>
          <div>
            <span className="type-novel text-xl font-semibold text-bone">Log <em className="type-editorial-alt font-normal">Repair</em></span>
            <span className="text-xs text-bone-2 ml-2">Truck {truckNumber}</span>
          </div>
        </div>
        <button
          onClick={onCancel}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 p-1.5 rounded-none text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none"
          aria-label="Close repair form"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      {/* Success State */}
      <AnimatePresence>
        {showSuccess && (
          <motion.div
            initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-void flex items-center justify-center z-10"
          >
            <div className="text-center">
              <div className="w-16 h-16 rounded-none bg-surface-2 flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-8 h-8 text-bone-2" />
              </div>
              <p className="text-lg font-semibold text-bone">Repair Logged!</p>
              <p className="text-sm text-bone-2">Maintenance schedule updated</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-paper p-4 text-ink sm:p-5 space-y-4">
        {/* Maintenance Type */}
        <div>
          <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1.5 sm:mb-2 font-medium">
            Maintenance Type
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            {(['oil_change', 'tire_rotation', 'tire_replacement', 'repair', 'part_replacement', 'inspection', 'upgrade', 'other'] as MaintenanceType[]).map((type) => {
              const config = MAINTENANCE_TYPE_CONFIG[type];
              const isSelected = maintenanceType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setMaintenanceType(type)}
                  className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 px-1.5 sm:px-2 py-2.5 sm:py-2 rounded-none text-[11px] font-medium transition-colors motion-reduce:transition-none text-center min-h-[44px] ${
                    isSelected
                      ? 'border border-ember bg-ember/10 text-ember'
                      : 'bg-paper-2 border border-line-light text-ink-2 hover:text-ink active:text-ink hover:border-line-light active:bg-paper-2'
                  }`}
                >
                  {config.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
        
        {/* Description */}
        <div>
          <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
            Description *
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What was done? E.g., Replaced front brake pads..."
            rows={2}
            className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none resize-none"
          />
        </div>
        
        {/* Mileage & Date Row */}
        <div className="grid grid-cols-1 min-[440px]:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
              Mileage at Service *
            </label>
            <div className="relative">
              <input
                type="number"
                value={mileageAtService}
                onChange={(e) => setMileageAtService(e.target.value)}
                placeholder="Current odometer"
                className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none pl-3 pr-10 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-2">mi</span>
            </div>
            <p className="text-[11px] text-ink-2 mt-1">
              Current: {formatMileage(currentMileage)}
            </p>
          </div>
          <div>
            <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
              Service Date *
            </label>
            <div className="relative">
              <Calendar aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
              <input
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none pl-9 pr-9 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none [color-scheme:light] [&::-webkit-calendar-picker-indicator]:opacity-0"
              />
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            </div>
          </div>
        </div>
        
        {/* Cost (Optional) */}
        <div>
          <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
            Cost (Optional)
          </label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
            <input
              type="number"
              step="0.01"
              min="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0.00"
              className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none pl-9 pr-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none"
            />
          </div>
        </div>
        
        {/* Parts Used */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 font-medium">
              Parts Used (Optional)
            </label>
            <button
              type="button"
              onClick={handleAddPart}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 inline-flex items-center gap-1 px-2 py-1 rounded-none text-[11px] font-medium text-ink-2 hover:text-ink-2 hover:bg-paper-2 transition-colors motion-reduce:transition-none"
            >
              <Plus className="w-3 h-3" />
              Add Part
            </button>
          </div>
          
          {parts.length > 0 && (
            <div className="space-y-2">
              {parts.map((part, index) => (
                <PartInput
                  key={index}
                  part={part}
                  index={index}
                  onChange={handlePartChange}
                  onRemove={handlePartRemove}
                />
              ))}
            </div>
          )}
          
          {parts.length === 0 && (
            <div className="rounded-none border border-dashed border-line-light p-3 text-center">
              <Package className="w-5 h-5 text-ink-2 mx-auto mb-1" />
              <p className="text-xs text-ink-2">No parts added yet</p>
            </div>
          )}
        </div>
        
        {/* Notes */}
        <div>
          <label className="block text-[11px] uppercase font-mono tracking-[0.12em] text-ink-2 mb-1 font-medium">
            Additional Notes (Optional)
          </label>
          <div className="relative">
            <FileText className="absolute left-3 top-3 w-4 h-4 text-ink-2" />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional details..."
              rows={2}
              className="min-h-11 min-w-0 max-w-full placeholder:text-ink-2 w-full bg-paper-2 border border-line-light text-ink text-sm rounded-none pl-9 pr-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors motion-reduce:transition-none resize-none"
            />
          </div>
        </div>
        
        {/* Error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="alert" className="rounded-none bg-danger/10 border border-danger/40 px-3 py-2 text-xs font-medium text-danger"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Actions */}
        <div className="flex gap-2 sm:gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 flex-1 px-3 sm:px-4 py-3 sm:py-2.5 rounded-none border border-line-light text-ink-2 text-xs sm:text-sm font-medium hover:bg-paper-2 active:bg-paper-2 transition-colors motion-reduce:transition-none min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="cta-ember cta-shape-leaf flex-1 min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 disabled:cursor-not-allowed motion-reduce:transform-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 motion-safe:animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="hidden xs:inline">Save </span>Repair
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
}
