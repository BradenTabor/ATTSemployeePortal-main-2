/**
 * Maintenance Calendar View Component (Phase 3)
 * 
 * Shows a calendar view of scheduled maintenance across the fleet.
 * Helps mechanics plan shop time and parts ordering.
 */

import { useState, useMemo } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Droplet,
  RefreshCw,
} from 'lucide-react';
import type { VehicleMaintenanceInfo } from '../types/maintenance.types';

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

interface MaintenanceCalendarViewProps {
  vehicles: VehicleMaintenanceInfo[];
}

interface CalendarDay {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  scheduledMaintenance: ScheduledItem[];
}

interface ScheduledItem {
  truckNumber: string;
  type: 'oil_change' | 'tire_rotation' | 'tire_replacement';
  urgency: 'overdue' | 'due_soon' | 'upcoming';
  estimatedDate: Date;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getMonthDays(year: number, month: number): CalendarDay[] {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const days: CalendarDay[] = [];
  
  // Add days from previous month to fill first week
  const firstDayOfWeek = firstDay.getDay();
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const date = new Date(year, month, -i);
    days.push({
      date,
      isCurrentMonth: false,
      isToday: date.getTime() === today.getTime(),
      scheduledMaintenance: [],
    });
  }
  
  // Add days of current month
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year, month, day);
    days.push({
      date,
      isCurrentMonth: true,
      isToday: date.getTime() === today.getTime(),
      scheduledMaintenance: [],
    });
  }
  
  // Add days from next month to complete last week
  const remainingDays = 7 - (days.length % 7);
  if (remainingDays < 7) {
    for (let i = 1; i <= remainingDays; i++) {
      const date = new Date(year, month + 1, i);
      days.push({
        date,
        isCurrentMonth: false,
        isToday: date.getTime() === today.getTime(),
        scheduledMaintenance: [],
      });
    }
  }
  
  return days;
}

function estimateMaintenanceDate(
  currentMileage: number,
  lastServiceMileage: number,
  interval: number,
  avgMilesPerDay: number = 100 // Default estimate
): Date {
  const milesRemaining = interval - (currentMileage - lastServiceMileage);
  const daysUntilDue = Math.max(0, Math.floor(milesRemaining / avgMilesPerDay));
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + daysUntilDue);
  return estimatedDate;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function MaintenanceCalendarView({ vehicles }: MaintenanceCalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedType, setSelectedType] = useState<'all' | 'oil_change' | 'tire_rotation'>('all');
  
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  
  // Calculate scheduled maintenance items
  const scheduledItems = useMemo(() => {
    const items: ScheduledItem[] = [];
    
    for (const vehicle of vehicles) {
      // Oil change
      if (vehicle.oilChangeStatus.urgency !== 'ok') {
        const estimatedDate = estimateMaintenanceDate(
          vehicle.currentMileage,
          vehicle.oilChangeStatus.lastServiceMileage,
          vehicle.oilChangeStatus.intervalMiles
        );
        items.push({
          truckNumber: vehicle.truckNumber,
          type: 'oil_change',
          urgency: vehicle.oilChangeStatus.urgency as 'overdue' | 'due_soon' | 'upcoming',
          estimatedDate,
        });
      }
      
      // Tire rotation
      if (vehicle.tireRotationStatus.urgency !== 'ok') {
        const estimatedDate = estimateMaintenanceDate(
          vehicle.currentMileage,
          vehicle.tireRotationStatus.lastServiceMileage,
          vehicle.tireRotationStatus.intervalMiles
        );
        items.push({
          truckNumber: vehicle.truckNumber,
          type: 'tire_rotation',
          urgency: vehicle.tireRotationStatus.urgency as 'overdue' | 'due_soon' | 'upcoming',
          estimatedDate,
        });
      }
    }
    
    return items;
  }, [vehicles]);
  
  // Get calendar days with scheduled maintenance
  const calendarDays = useMemo(() => {
    const days = getMonthDays(year, month);
    
    // Assign maintenance items to days
    for (const item of scheduledItems) {
      if (selectedType !== 'all' && item.type !== selectedType) continue;
      
      const itemDate = item.estimatedDate;
      const dayIndex = days.findIndex(d => 
        d.date.getFullYear() === itemDate.getFullYear() &&
        d.date.getMonth() === itemDate.getMonth() &&
        d.date.getDate() === itemDate.getDate()
      );
      
      if (dayIndex !== -1) {
        days[dayIndex].scheduledMaintenance.push(item);
      }
    }
    
    return days;
  }, [year, month, scheduledItems, selectedType]);
  
  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
  
  const goToPrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };
  
  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };
  
  const goToToday = () => {
    setCurrentDate(new Date());
  };
  
  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 text-bone">
      <FrameTicks />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-dark px-5 py-5 sm:px-8">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-bone-2" />
          <h3 className="type-novel text-xl text-bone">Maintenance <span className="type-editorial-alt">Calendar</span></h3>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Type Filter */}
          <div className="flex flex-wrap gap-1 bg-void">
            {[
              { id: 'all', label: 'All' },
              { id: 'oil_change', label: 'Oil', icon: Droplet },
              { id: 'tire_rotation', label: 'Tires', icon: RefreshCw },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-pressed={selectedType === id}
                onClick={() => setSelectedType(id as typeof selectedType)}
                className={`min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex items-center gap-1 border px-3 py-1 font-mono text-[11px] font-medium transition-colors motion-reduce:transition-none ${
                  selectedType === id
                    ? 'border-ember bg-ember/10 text-ember'
                    : 'border-line-dark text-bone-2 hover:bg-surface-2'
                }`}
              >
                {Icon && <Icon className="w-3 h-3" />}
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      
      {/* Month Navigation */}
      <div className="flex items-center justify-between gap-2 border-t border-line-dark px-5 py-2 sm:px-8 border-b">
        <button
          aria-label="Previous month"
          onClick={goToPrevMonth}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-1.5 text-bone-3 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        
        <div className="flex min-w-0 flex-col items-center sm:flex-row sm:gap-3">
          <span className="text-sm font-medium text-bone">{monthName}</span>
          <button
            onClick={goToToday}
            className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember px-2 py-0.5 font-mono text-[11px] font-medium text-bone-2 hover:text-bone-2 hover:bg-surface-2 transition-colors motion-reduce:transition-none"
          >
            Today
          </button>
        </div>
        
        <button
          aria-label="Next month"
          onClick={goToNextMonth}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember p-1.5 text-bone-3 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
      
      {/* Calendar Grid */}
      <div className="border-t border-line-light bg-paper px-5 py-4 text-ink sm:px-8">
        {/* Day Headers */}
        <div className="grid grid-cols-7 gap-px mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="text-center font-mono text-[11px] font-medium text-ink-2 py-1">
              {day}
            </div>
          ))}
        </div>
        
        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-px">
          {calendarDays.map((day, index) => {
            const hasItems = day.scheduledMaintenance.length > 0;

            return (
              <div
                key={index}
                className={`relative min-h-[76px] min-w-0 p-0.5 sm:min-h-[100px] sm:p-2 transition-colors motion-reduce:transition-none ${
                  day.isToday 
                    ? 'bg-ember/10 border border-ember'
                    : day.isCurrentMonth 
                      ? 'bg-paper-2 border border-line-light hover:bg-paper-2'
                      : 'border border-line-light bg-paper text-ink-2'
                }`}
              >
                {/* Date Number */}
                <span className={`font-mono text-[11px] font-medium ${
                  day.isToday ? 'text-ember' : 'text-ink-2'
                }`}>
                  {day.date.getDate()}
                </span>
                
                {/* Maintenance Items */}
                {hasItems && (
                  <div className="mt-1 space-y-0.5">
                    {day.scheduledMaintenance.slice(0, 3).map((item, idx) => {
                      const Icon = item.type === 'oil_change' ? Droplet : RefreshCw;
                      return (
                        <div
                          key={idx}
                          title={item.truckNumber}
                          className={`flex min-w-0 items-center gap-0.5 border px-0.5 py-1 font-mono text-[11px] ${item.urgency === 'overdue' ? 'border-danger/50 text-[#A92B32]' : item.urgency === 'due_soon' ? 'border-ink/40 text-ink' : 'border-line-light text-ink-2'}`}
                        >
                          <Icon aria-hidden="true" className="hidden h-2.5 w-2.5 shrink-0 sm:block" />
                          <span className="min-w-0 truncate">{item.truckNumber}</span>
                        </div>
                      );
                    })}
                    {day.scheduledMaintenance.length > 3 && (
                      <span className="block break-words font-mono text-[11px] text-ink-2 sm:px-1">
                        +{day.scheduledMaintenance.length - 3} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Legend */}
      <div className="px-5 sm:px-8 py-3 border-t border-line-dark flex flex-wrap items-center gap-4 font-mono text-[11px]">
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 bg-danger" />
          <span className="text-bone-3">Overdue</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 border border-bone-2" />
          <span className="text-bone-3">Due Soon</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 bg-bone-3" />
          <span className="text-bone-3">Upcoming</span>
        </div>
      </div>
    </div>
  );
}
