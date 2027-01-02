/**
 * Parts & Repairs Log Page
 * 
 * Comprehensive mechanic dashboard for:
 * - Tracking vehicle maintenance status (oil changes, tire rotations)
 * - Logging repairs, parts, and upgrades
 * - Viewing mileage-based maintenance recommendations
 * - Managing mileage anomalies
 */

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion, useInView } from 'framer-motion';
import {
  Wrench,
  Droplet,
  RefreshCw,
  Circle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Search,
  X,
  Truck,
  Clock,
  Shield,
  Package,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { cn } from '../../lib/utils';

// Local imports
import { useMaintenanceData } from './hooks/useMaintenanceData';
import { useMaintenanceCalculations } from './hooks/useMaintenanceCalculations';
import {
  formatMileage,
  URGENCY_CONFIG,
  MAINTENANCE_TYPE_CONFIG,
  UI_CONFIG,
  getUrgencyConfig,
} from './utils/maintenanceConstants';
import type {
  VehicleMaintenanceInfo,
  UrgencyLevel,
} from './types/maintenance.types';

// Import components
import RepairLogForm from './components/RepairLogForm';
import VehicleMaintenanceDetail from './components/VehicleMaintenanceDetail';
import PartsView from './components/PartsView';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';
const PANEL = 'relative rounded-none border border-line-dark bg-surface-1';

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={cn('pointer-events-none absolute inset-px', paper ? 'text-ink-2' : 'text-bone-2')}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// Presentation stays local; shared maintenance labels and thresholds are unchanged.
function urgencyStyle(urgency: UrgencyLevel) {
  if (urgency === 'overdue') return { chip: 'border-danger text-danger', dot: 'bg-danger' };
  if (urgency === 'due_soon') return { chip: 'border-ember text-ember', dot: 'bg-ember' };
  if (urgency === 'upcoming') return { chip: 'border-blueprint text-blueprint', dot: 'bg-blueprint' };
  return { chip: 'border-line-dark text-bone-2', dot: 'bg-verdant-500' };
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
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      ref={ref}
      initial={prefersReducedMotion ? false : { opacity: 1, y: 16 }}
      animate={prefersReducedMotion ? { opacity: 1 } : isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.45, delay: prefersReducedMotion ? 0 : delay, ease: [0.2, 0.7, 0.2, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// =============================================================================
// STATS CARD COMPONENT
// =============================================================================

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  onClick?: () => void;
}

function StatCard({ label, value, icon, color, onClick }: StatCardProps) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={cn(PANEL, FOCUS, 'min-h-24 min-w-0 p-3 text-left transition-colors duration-150 motion-reduce:transition-none sm:p-5',
        onClick ? 'cursor-pointer hover:border-ember hover:bg-surface-2' : 'cursor-default')}
    >
      <FrameTicks />
      <div className="mb-3 flex items-start gap-2">
        <div aria-hidden="true" className={cn(color, 'h-4 w-4 shrink-0')}>{icon}</div>
        <span className="type-instrument text-bone-2">{label}</span>
      </div>
      <p className="type-novel text-3xl tabular-nums text-bone sm:text-4xl">{value}</p>
    </button>
  );
}

// =============================================================================
// URGENT ALERT CARD COMPONENT
// =============================================================================

interface UrgentAlertCardProps {
  type: 'oil_change' | 'tire_rotation' | 'tire_replacement';
  urgency: UrgencyLevel;
  trucks: string[];
  count: number;
  onClick: () => void;
}

function UrgentAlertCard({ type, urgency, trucks, count, onClick }: UrgentAlertCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const typeConfig = MAINTENANCE_TYPE_CONFIG[type];
  const urgencyConfig = getUrgencyConfig(urgency);
  
  const IconComponent = type === 'oil_change' ? Droplet 
    : type === 'tire_rotation' ? RefreshCw 
    : Circle;
  
  return (
    <motion.button
      initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.15 : 0.45 }}
      onClick={onClick}
      className={cn(PANEL, FOCUS, 'min-h-11 w-full p-4 text-left transition-colors hover:border-ember hover:bg-surface-2 motion-reduce:transition-none')}
    >
      <FrameTicks />
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-line-dark text-bone-2">
          <IconComponent aria-hidden="true" className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="mb-2 flex flex-wrap items-start gap-2">
            <span className="text-sm font-semibold text-bone">
              {count} {count === 1 ? 'truck needs' : 'trucks need'} {typeConfig.shortLabel}
            </span>
            <span className={cn('type-instrument border px-2 py-1', urgencyStyle(urgency).chip)}>
              {urgencyConfig.label}
            </span>
          </div>
          <p className="break-words text-sm text-bone-2">
            {trucks.slice(0, 3).join(', ')}{trucks.length > 3 ? ` +${trucks.length - 3} more` : ''}
          </p>
        </div>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-bone-2" />
      </div>
    </motion.button>
  );
}

// =============================================================================
// VEHICLE ROW COMPONENT
// =============================================================================

interface VehicleRowProps {
  vehicle: VehicleMaintenanceInfo;
  isSelected: boolean;
  isHighlighted?: boolean;
  onSelect: () => void;
  index: number;
  buttonRef?: React.RefObject<HTMLButtonElement>;
}

function VehicleRow({ vehicle, isSelected, isHighlighted, onSelect, index, buttonRef }: VehicleRowProps) {
  const prefersReducedMotion = useReducedMotion();
  const statusStyle = urgencyStyle(vehicle.overallUrgency);

  return (
    <motion.button
      ref={buttonRef}
      initial={prefersReducedMotion ? false : { opacity: 1, x: -8 }}
      animate={prefersReducedMotion ? { opacity: 1 } : {
        opacity: 1, 
        x: 0,
      }}
      transition={{ 
        delay: prefersReducedMotion ? 0 : Math.min(index * 0.02, 0.15),
        duration: prefersReducedMotion ? 0.15 : 0.25,
      }}
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        FOCUS,
        'group flex min-h-[76px] w-full items-center gap-3 border p-4 text-left transition-colors duration-150 motion-reduce:transition-none',
        isSelected
          ? 'border-ember bg-ember/10 text-ember'
          : 'border-transparent text-ink hover:border-line-light hover:bg-paper-2',
        isHighlighted && 'outline outline-2 -outline-offset-2 outline-ember'
      )}
    >
      {/* Status indicator */}
      <div aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', statusStyle.dot)} />
      
      {/* Truck info */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('break-all font-mono text-sm font-semibold', isSelected ? 'text-ember' : 'text-ink')}>
            {vehicle.truckNumber}
          </span>
          {vehicle.hasUnresolvedAnomalies && (
            <span className="type-instrument inline-flex items-center border border-ember px-1.5 py-0.5 text-ember">
              ⚠️ {vehicle.unresolvedAnomalyCount}
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-[11px] tabular-nums text-ink-2">
            {formatMileage(vehicle.currentMileage)} mi
          </span>
          <span className="text-[11px] text-ink-2">•</span>
          <span className="text-xs text-ink-2">
            {vehicle.urgentItems.length > 0 
              ? `${vehicle.urgentItems.length} item${vehicle.urgentItems.length !== 1 ? 's' : ''} need attention`
              : 'All good'}
          </span>
        </div>
      </div>
      
      {/* Quick status badges */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        {vehicle.oilChangeStatus.urgency !== 'ok' && (
          <div className="flex h-6 w-6 items-center justify-center border border-line-light text-ink">
            <Droplet aria-hidden="true" className="h-3.5 w-3.5" />
          </div>
        )}
        {vehicle.tireRotationStatus.urgency !== 'ok' && (
          <div className="flex h-6 w-6 items-center justify-center border border-line-light text-ink">
            <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
      
      <ChevronRight aria-hidden="true" className={cn(
        'h-4 w-4 shrink-0',
        isSelected ? 'text-ember' : 'text-ink-2 group-hover:text-ink'
      )} />
    </motion.button>
  );
}


// =============================================================================
// MAIN COMPONENT
// =============================================================================

// View mode type for toggle
type ViewMode = 'repairs' | 'parts';

export default function MechanicPartsRepairsLog() {
  const { role, user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const hasAccess = role === 'mechanic' || role === 'admin';
  
  // View mode toggle state
  const [viewMode, setViewMode] = useState<ViewMode>('repairs');
  
  // Data hooks
  const {
    schedules,
    isLoading,
    error,
    createLog,
    anomalyCountsByTruck,
  } = useMaintenanceData();
  
  // Calculation hook
  const {
    vehicles,
    stats,
    batchedAlerts,
  } = useMaintenanceCalculations({
    schedules,
    anomalyCounts: anomalyCountsByTruck,
  });
  
  // URL Parameters for deep linking
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTruck = searchParams.get('truck');
  
  // UI State - initialize selectedTruckNumber from URL param
  const [selectedTruckNumber, setSelectedTruckNumber] = useState<string | null>(() => {
    return urlTruck ? urlTruck.toUpperCase().trim() : null;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery, UI_CONFIG.SEARCH_DEBOUNCE_MS);
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | 'all'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [showRepairForm, setShowRepairForm] = useState(false);
  const [highlightedTruck, setHighlightedTruck] = useState<string | null>(null);
  
  // Ref for scrolling to selected truck
  const selectedTruckRef = useRef<HTMLButtonElement>(null);
  // Track if we've handled the initial URL param
  const hasHandledUrlParam = useRef(false);
  
  // Handle URL parameter when vehicles load - using setTimeout to avoid sync setState in effect
  useEffect(() => {
    if (urlTruck && vehicles.length > 0 && !hasHandledUrlParam.current) {
      hasHandledUrlParam.current = true;
      const normalizedUrlTruck = urlTruck.toUpperCase().trim();
      const truckExists = vehicles.some(v => v.truckNumber === normalizedUrlTruck);
      
      if (truckExists) {
        // Defer state updates to next tick to satisfy linter
        setTimeout(() => {
          setSelectedTruckNumber(normalizedUrlTruck);
          setShowRepairForm(false);
          setHighlightedTruck(normalizedUrlTruck);
        }, 0);
        
        // Clear highlight after animation
        setTimeout(() => setHighlightedTruck(null), 2000);
        
        // Scroll to truck after rendering
        setTimeout(() => {
          selectedTruckRef.current?.scrollIntoView({ 
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'nearest' 
          });
        }, 100);
      } else {
        // Invalid truck - clear the URL param
        setTimeout(() => {
          setSearchParams({}, { replace: true });
        }, 0);
      }
    }
  }, [urlTruck, vehicles, setSearchParams, prefersReducedMotion]);
  
  // Device capabilities
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !prefersReducedMotion && !caps.prefersReducedMotion && !caps.isMobile;
  
  // Filtered vehicles
  const filteredVehicles = useMemo(() => {
    let filtered = vehicles;
    
    // Filter by urgency
    if (urgencyFilter !== 'all') {
      filtered = filtered.filter(v => v.overallUrgency === urgencyFilter);
    }
    
    // Filter by search
    if (debouncedSearch.trim()) {
      const query = debouncedSearch.toLowerCase();
      filtered = filtered.filter(v => 
        v.truckNumber.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }, [vehicles, urgencyFilter, debouncedSearch]);
  
  // Pagination
  const pageSize = UI_CONFIG.PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(filteredVehicles.length / pageSize));
  const paginatedVehicles = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredVehicles.slice(start, start + pageSize);
  }, [filteredVehicles, currentPage, pageSize]);
  
  // Selected vehicle
  const selectedVehicle = useMemo(() => 
    vehicles.find(v => v.truckNumber === selectedTruckNumber) || null,
  [vehicles, selectedTruckNumber]);
  
  // Handlers
  const handleSelectVehicle = useCallback((truckNumber: string) => {
    const newSelection = selectedTruckNumber === truckNumber ? null : truckNumber;
    setSelectedTruckNumber(newSelection);
    setShowRepairForm(false);
    
    // Update URL parameter (replace to avoid cluttering history)
    if (newSelection) {
      setSearchParams({ truck: newSelection }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }, [selectedTruckNumber, setSearchParams]);
  
  const handleLogRepair = useCallback(() => {
    setShowRepairForm(true);
  }, []);
  
  const handleRepairSubmit = useCallback(async (data: Parameters<typeof createLog>[0]) => {
    try {
      await createLog(data);
      setShowRepairForm(false);
    } catch {
      // Error handled in hook
    }
  }, [createLog]);
  
  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setUrgencyFilter('all');
    setCurrentPage(1);
  }, []);
  
  // Access check
  if (!hasAccess) {
    return (
      <DashboardLayout title="Parts & Repairs Log" pageHeading>
        <div className="mx-auto flex min-h-[60vh] w-full max-w-[1320px] items-center justify-center px-5 py-8 sm:px-8">
          <div className={cn(PANEL, 'w-full max-w-lg p-6 text-center sm:p-8')}>
            <FrameTicks />
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center border border-line-dark bg-surface-2">
              <Shield aria-hidden="true" className="h-8 w-8 text-danger" />
            </div>
            <h1 className="type-novel mb-3 text-2xl text-bone">Access Denied</h1>
            <p className="text-sm leading-relaxed text-bone-2">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }
  
  return (
    <DashboardLayout title="Parts & Repairs Log" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] bg-void px-5 pb-8 pt-4 sm:px-8 sm:pt-6">
        <motion.header
          initial={enableAnimations ? { opacity: 1, y: 12 } : false}
          animate={enableAnimations ? { opacity: 1, y: 0 } : { opacity: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.15 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
          className={cn(PANEL, 'mb-6 p-5 sm:mb-8 sm:p-8')}
        >
          <FrameTicks />
          <div className="type-instrument mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-bone-2">
            <span>Mechanics</span>
            <span className="border-l border-line-dark pl-4">Parts &amp; Repairs</span>
          </div>
          <h1 className="type-novel max-w-3xl text-[clamp(2rem,5vw,3.5rem)] text-bone">
            Parts &amp; <span className="type-editorial-alt">Repairs</span> Log
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone-2">
            Track maintenance, log repairs, and manage fleet health
          </p>
        </motion.header>

        {/* View Mode Toggle */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.15 : 0.25 }}
          className="mb-6"
        >
          <div className="grid grid-cols-2 gap-1 border border-line-dark bg-surface-1 p-1 sm:inline-grid">
            <button
              onClick={() => setViewMode('repairs')}
              aria-pressed={viewMode === 'repairs'}
              className={cn(FOCUS,
                'flex min-h-11 min-w-0 items-center justify-center gap-2 border px-4 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                viewMode === 'repairs'
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone'
              )}
            >
              <Wrench aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Repairs Log</span>
              <span className="sm:hidden">Repairs</span>
            </button>
            <button
              onClick={() => setViewMode('parts')}
              aria-pressed={viewMode === 'parts'}
              className={cn(FOCUS,
                'flex min-h-11 min-w-0 items-center justify-center gap-2 border px-4 py-2 text-sm font-medium transition-colors motion-reduce:transition-none',
                viewMode === 'parts'
                  ? 'border-ember bg-ember/10 text-ember'
                  : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone'
              )}
            >
              <Package aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Parts &amp; Fixes</span>
              <span className="sm:hidden">Parts</span>
            </button>
          </div>
        </motion.div>

        {/* Conditional View Rendering */}
        {viewMode === 'parts' ? (
          <PartsView />
        ) : (
          <>
        {/* Stats Summary */}
        <ScrollRevealSection delay={0}>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <StatCard 
              label="Total Vehicles" 
              value={stats.totalVehicles} 
              icon={<Truck className="w-4 h-4" />}
              color="text-bone-2"
            />
            <StatCard 
              label="Overdue" 
              value={stats.overdueCount} 
              icon={<AlertTriangle className="w-4 h-4" />}
              color="text-danger"
              onClick={() => setUrgencyFilter('overdue')}
            />
            <StatCard 
              label="Due Soon" 
              value={stats.dueSoonCount} 
              icon={<Clock className="w-4 h-4" />}
              color="text-bone-2"
              onClick={() => setUrgencyFilter('due_soon')}
            />
            <StatCard 
              label="All Good" 
              value={stats.okCount} 
              icon={<CheckCircle2 className="w-4 h-4" />}
              color="text-bone-2"
              onClick={() => setUrgencyFilter('ok')}
            />
          </div>
        </ScrollRevealSection>
        
        {/* Urgent Alerts */}
        {batchedAlerts.length > 0 && (
          <ScrollRevealSection delay={0.05}>
            <div className="mb-6">
              <h2 className="type-instrument mb-3 text-bone-2">
                Needs Attention
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {batchedAlerts.slice(0, 6).map((alert) => (
                  <UrgentAlertCard
                    key={`${alert.type}-${alert.urgency}`}
                    type={alert.type}
                    urgency={alert.urgency}
                    trucks={alert.trucks}
                    count={alert.count}
                    onClick={() => {
                      setUrgencyFilter(alert.urgency);
                      setCurrentPage(1);
                    }}
                  />
                ))}
              </div>
            </div>
          </ScrollRevealSection>
        )}
        
        {/* Filter Bar */}
        <ScrollRevealSection delay={0.1}>
          <div className={cn(PANEL, 'mb-6 p-3 sm:p-4')}>
            <FrameTicks />
            <div className="relative flex min-w-0 flex-col gap-3 xl:flex-row">
              {/* Urgency Filter */}
              <div className="grid min-w-0 grid-cols-3 gap-1 border border-line-dark bg-void p-1 sm:grid-cols-5">
                {(['all', 'overdue', 'due_soon', 'upcoming', 'ok'] as const).map((level) => {
                  const isSelected = urgencyFilter === level;
                  const config = level === 'all' ? null : URGENCY_CONFIG[level];
                  return (
                    <button
                      key={level}
                      onClick={() => { setUrgencyFilter(level); setCurrentPage(1); }}
                      aria-pressed={isSelected}
                      className={cn(
                        FOCUS,
                        'min-h-11 min-w-0 border px-2 py-2 text-xs font-medium transition-colors motion-reduce:transition-none',
                        isSelected
                          ? 'border-ember bg-ember/10 text-ember'
                          : 'border-transparent text-bone-2 hover:border-line-dark hover:bg-surface-2 hover:text-bone'
                      )}
                    >
                      {level === 'all' ? 'All' : config?.label}
                    </button>
                  );
                })}
              </div>
              
              {/* Search */}
              <div className="relative min-w-0 flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                <input
                  type="text"
                  placeholder="Search by truck number..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  aria-label="Search by truck number"
                  className={cn(FOCUS, 'min-h-11 w-full rounded-none border border-line-light bg-paper py-3 pl-10 pr-12 text-sm text-ink placeholder:text-ink-2 focus:border-ember [color-scheme:light]')}
                />
                {searchQuery && (
                  <button
                    onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                    className={cn(FOCUS, 'absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center text-ink-2 hover:text-ink')}
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                )}
              </div>
              
              {/* Clear filters */}
              {(urgencyFilter !== 'all' || searchQuery) && (
                <button
                  onClick={clearFilters}
                  className={cn(FOCUS, 'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 border border-line-dark bg-surface-2 px-4 py-2 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone motion-reduce:transition-none')}
                >
                  <X className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
          </div>
        </ScrollRevealSection>
        
        {/* Main Content */}
        <ScrollRevealSection delay={0.15}>
          {isLoading && (
            <div role="status" className="relative space-y-3 border border-line-light bg-paper p-4">
              <FrameTicks paper />
              <span className="sr-only">Loading maintenance records...</span>
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} aria-hidden="true" className={cn('min-h-20 items-center gap-4 border border-line-light p-4', index === 4 ? 'hidden lg:flex' : 'flex')}>
                  <div className="h-9 w-9 shrink-0 bg-ink/15" />
                  <div className="flex-1 space-y-3">
                    <div className="h-3 w-1/3 bg-ink/20" />
                    <div className="h-2 w-2/3 bg-ink/10" />
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {error && (
            <div role="alert" className="border border-danger bg-surface-1 px-4 py-4 text-sm text-bone">
              {error}
            </div>
          )}
          
          {!isLoading && !error && (
            <div className="grid min-w-0 gap-4 lg:grid-cols-3">
              {/* Vehicle List */}
              <div className="relative flex min-w-0 flex-col border border-line-light bg-paper text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]">
                <FrameTicks paper />
                {/* Header */}
                <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-line-light px-4 py-3">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Truck aria-hidden="true" className="h-4 w-4 text-ink-2" />
                    <span className="type-instrument text-ink">Fleet Vehicles</span>
                    <span className="font-mono text-[11px] tabular-nums text-ink-2">({filteredVehicles.length})</span>
                  </div>
                  {/* Pagination */}
                  {filteredVehicles.length > 0 && (
                    <div className="flex items-center gap-0.5 sm:gap-1">
                      <button
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        aria-label="Previous page"
                        className={cn(FOCUS, 'flex h-11 w-11 items-center justify-center border border-line-light text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none')}
                      >
                        <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                      <span className="min-w-10 text-center font-mono text-[11px] tabular-nums text-ink-2">
                        {currentPage}/{totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        aria-label="Next page"
                        className={cn(FOCUS, 'flex h-11 w-11 items-center justify-center border border-line-light text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none')}
                      >
                        <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                
                {/* List */}
                <div className="max-h-[500px] flex-1 divide-y divide-line-light overflow-y-auto sm:max-h-[600px]">
                  {paginatedVehicles.length === 0 ? (
                    <div className="px-5 py-10 text-center text-ink-2">
                      <Truck aria-hidden="true" className="mx-auto mb-3 h-8 w-8 text-ink-2" />
                      <p className="text-sm">
                        {searchQuery || urgencyFilter !== 'all' 
                          ? 'No vehicles match your filters' 
                          : 'No vehicles found'}
                      </p>
                    </div>
                  ) : (
                    paginatedVehicles.map((vehicle, index) => (
                      <VehicleRow
                        key={vehicle.truckNumber}
                        vehicle={vehicle}
                        isSelected={vehicle.truckNumber === selectedTruckNumber}
                        isHighlighted={vehicle.truckNumber === highlightedTruck}
                        onSelect={() => handleSelectVehicle(vehicle.truckNumber)}
                        index={index}
                        buttonRef={vehicle.truckNumber === selectedTruckNumber ? selectedTruckRef : undefined}
                      />
                    ))
                  )}
                </div>
              </div>
              
              {/* Detail Panel */}
              <div className="min-w-0 lg:col-span-2">
                <AnimatePresence mode="wait">
                  {!selectedVehicle && !showRepairForm ? (
                    <motion.div
                      key="empty-state"
                      initial={prefersReducedMotion ? false : { opacity: 1, y: 8 }}
                      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: prefersReducedMotion ? 0.15 : 0.25 }}
                      className={cn(PANEL, 'flex h-full min-h-[260px] flex-col items-center justify-center p-6 text-center sm:min-h-[400px]')}
                    >
                      <FrameTicks />
                      <div className="mb-5 inline-flex h-14 w-14 items-center justify-center border border-line-dark bg-surface-2">
                        <Wrench aria-hidden="true" className="h-6 w-6 text-bone-2" />
                      </div>
                      <p className="type-novel mb-3 text-xl text-bone">
                        Select a Vehicle
                      </p>
                      <p className="max-w-xs text-sm leading-relaxed text-bone-2">
                        Choose a truck from the list to view maintenance status and log repairs
                      </p>
                    </motion.div>
                  ) : showRepairForm && selectedVehicle ? (
                    <RepairLogForm
                      key="repair-form"
                      truckNumber={selectedVehicle.truckNumber}
                      currentMileage={selectedVehicle.currentMileage}
                      performedByName={user?.email || ''}
                      onSubmit={handleRepairSubmit}
                      onCancel={() => setShowRepairForm(false)}
                    />
                  ) : selectedVehicle ? (
                    <VehicleMaintenanceDetail
                      key={selectedVehicle.truckNumber}
                      vehicle={selectedVehicle}
                      onLogRepair={handleLogRepair}
                    />
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          )}
        </ScrollRevealSection>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
