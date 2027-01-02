/**
 * Vehicle Maintenance Detail Component
 * 
 * Shows comprehensive maintenance information for a selected vehicle:
 * - Current status and mileage
 * - Maintenance status cards (oil, tires)
 * - Mileage history chart
 * - Service timeline
 * - AI-powered recommendations
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Truck,
  Droplet,
  RefreshCw,
  Circle,
  AlertTriangle,
  Plus,
  TrendingUp,
  History,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  RefreshCcw,
  AlertCircle,
  Copy,
  Check,
  Download,
  FileSpreadsheet,
  Table,
  FileDown,
} from 'lucide-react';
import type {
  VehicleMaintenanceInfo,
  MaintenanceLogEntry,
  MileageHistoryEntry,
} from '../types/maintenance.types';
import {
  formatMileage,
  formatDate,
  getUrgencyConfig,
  MAINTENANCE_TYPE_CONFIG,
} from '../utils/maintenanceConstants';
import { 
  fetchMileageHistory, 
  fetchMaintenanceLogs,
  generateAiSummary,
  isAiSummaryStale,
  type AiSummaryResponse,
} from '../hooks/useMaintenanceData';
import { logger } from '../../../lib/logger';
import {
  DataExporter,
  formatDateForExport,
  formatCurrency,
  formatMileage as formatMileageExport,
  formatPartsList,
  generateFilename,
  type ExportColumn,
  type ExportMetadata,
} from '../../../lib/exportUtils';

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
// EXPORT COLUMN DEFINITIONS
// =============================================================================

const serviceLogColumns: ExportColumn<MaintenanceLogEntry>[] = [
  {
    header: 'Service Date',
    key: 'service_date',
    format: (value) => formatDateForExport(value as string),
    width: 14,
  },
  {
    header: 'Type',
    key: 'maintenance_type',
    format: (value) => {
      const config = MAINTENANCE_TYPE_CONFIG[value as keyof typeof MAINTENANCE_TYPE_CONFIG];
      return config?.label || String(value);
    },
    width: 18,
  },
  {
    header: 'Description',
    key: 'description',
    format: (value) => (value as string) || 'N/A',
    width: 40,
  },
  {
    header: 'Parts Used',
    key: 'parts_used',
    format: (value) =>
      formatPartsList(
        value as Array<{ part_name: string; quantity: number; part_number?: string }> | null
      ),
    width: 35,
  },
  {
    header: 'Mileage',
    key: 'mileage_at_service',
    format: (value) => formatMileageExport(value as number | null),
    width: 12,
  },
  {
    header: 'Cost',
    key: 'cost',
    format: (value) => formatCurrency(value as number | null),
    width: 12,
  },
  {
    header: 'Performed By',
    key: 'performed_by_name',
    format: (value) => (value as string) || 'Unknown',
    width: 20,
  },
  {
    header: 'Notes',
    key: 'notes',
    format: (value) => (value as string) || 'N/A',
    width: 30,
  },
];

// =============================================================================
// MILEAGE HISTORY CHART
// =============================================================================

interface MileageHistoryChartProps {
  history: MileageHistoryEntry[];
  isLoading: boolean;
}

function MileageHistoryChart({ history, isLoading }: MileageHistoryChartProps) {
  if (isLoading) {
    return (
      <div className="h-32 flex items-center justify-center">
        <Loader2 className="w-5 h-5 motion-safe:animate-spin text-bone-2" />
      </div>
    );
  }
  
  if (history.length === 0) {
    return (
      <div className="h-32 flex items-center justify-center text-bone-2 text-xs">
        No mileage history available
      </div>
    );
  }
  
  // Sort by date ascending for chart
  const sortedHistory = [...history].reverse();
  
  // Calculate chart bounds
  const mileages = sortedHistory.map(h => h.mileage);
  const minMileage = Math.min(...mileages);
  const maxMileage = Math.max(...mileages);
  const range = maxMileage - minMileage || 1;
  
  // Generate points for SVG path
  const width = 100;
  const height = 60;
  const padding = 4;
  
  const points = sortedHistory.map((entry, index) => {
    const x = padding + ((width - 2 * padding) / (sortedHistory.length - 1 || 1)) * index;
    const y = height - padding - ((entry.mileage - minMileage) / range) * (height - 2 * padding);
    return { x, y, entry };
  });
  
  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  
  // Flat technical area fill
  const areaPath = `${pathD} L ${points[points.length - 1].x} ${height - padding} L ${padding} ${height - padding} Z`;
  
  return (
    <div className="relative">
      {/* Chart */}
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32" preserveAspectRatio="none">
        
        {/* Area fill */}
        <path id="mileageGradient" d={areaPath} fill="var(--blueprint)" fillOpacity="0.1" />
        
        {/* Line */}
        <path
          d={pathD}
          fill="none"
          stroke="var(--blueprint)"
          strokeWidth="1.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        
        {/* Points */}
        {points.map((point, index) => (
          <circle
            key={index}
            cx={point.x}
            cy={point.y}
            r="2"
            fill="var(--blueprint)"
            className="hover:r-3 transition-colors motion-reduce:transition-none"
          />
        ))}
      </svg>
      
      {/* Labels */}
      <div className="flex justify-between mt-1 text-[11px] text-bone-2">
        <span>{formatDate(sortedHistory[0]?.created_at)}</span>
        <span>{formatMileage(maxMileage)} mi</span>
      </div>
    </div>
  );
}

// =============================================================================
// SERVICE TIMELINE
// =============================================================================

interface ServiceTimelineProps {
  logs: MaintenanceLogEntry[];
  isLoading: boolean;
}

function ServiceTimeline({ logs, isLoading }: ServiceTimelineProps) {
  const [expanded, setExpanded] = useState(false);
  const displayLogs = expanded ? logs : logs.slice(0, 3);
  
  if (isLoading) {
    return (
      <div className="py-4 flex items-center justify-center">
        <Loader2 className="w-5 h-5 motion-safe:animate-spin text-ink-2" />
      </div>
    );
  }
  
  if (logs.length === 0) {
    return (
      <div className="py-6 text-center">
        <History className="w-8 h-8 text-ink-2 mx-auto mb-2" />
        <p className="text-xs text-ink-2">No service history yet</p>
      </div>
    );
  }
  
  return (
    <div>
      <div className="space-y-3">
        {displayLogs.map((log, index) => {
          const typeConfig = MAINTENANCE_TYPE_CONFIG[log.maintenance_type];
          return (
            <motion.div
              key={log.id}
              initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
              animate={{ opacity: 1 }}
              className="flex min-w-0 gap-3 border-b border-line-light pb-1"
            >
              {/* Timeline dot */}
              <div className="flex flex-col items-center">
                <div className={`w-2.5 h-2.5 rounded-none border border-ink-2 bg-paper-3`} />
                {index < displayLogs.length - 1 && (
                  <div className="w-px flex-1 bg-line-light my-1" />
                )}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0 pb-3 break-words">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-ink">
                    {typeConfig.label}
                  </span>
                  <span className="text-[11px] text-ink-2">
                    {formatDate(log.service_date)}
                  </span>
                </div>
                <p className="text-[11px] text-ink-2 line-clamp-2">
                  {log.description}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 font-mono text-[11px] text-ink-2">
                  <span>{formatMileage(log.mileage_at_service)} mi</span>
                  {log.cost && <span>${log.cost.toFixed(2)}</span>}
                  <span>{log.performed_by_name}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      
      {logs.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-label={expanded ? "Show less logs" : `Show ${logs.length - 3} more logs`}
          aria-expanded={expanded}
          className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full mt-2 py-2 text-xs text-ink-2 hover:text-ink-2 flex items-center justify-center gap-1 transition-colors motion-reduce:transition-none rounded-none"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden />
              Show less
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden />
              Show {logs.length - 3} more
            </>
          )}
        </button>
      )}
    </div>
  );
}

// =============================================================================
// MAINTENANCE STATUS CARD
// =============================================================================

interface MaintenanceStatusCardProps {
  status: VehicleMaintenanceInfo['oilChangeStatus'];
  icon: typeof Droplet;
  label: string;
}

function MaintenanceStatusCard({ status, icon: Icon, label }: MaintenanceStatusCardProps) {
  const config = getUrgencyConfig(status.urgency);
  
  return (
    <div className="relative rounded-none border border-line-light bg-paper p-4 text-ink">
      <FrameTicks />
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Icon className={`w-4 h-4 text-ink-2`} />
          <span className="text-sm font-medium text-ink">{label}</span>
        </div>
        <span className={`border border-line-light px-2 py-1 rounded-none text-[11px] font-bold uppercase font-mono tracking-[0.12em] text-ink-2`}>
          <span aria-hidden="true" className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${status.urgency === 'overdue' ? 'bg-danger' : status.urgency === 'due_soon' ? 'bg-ember' : 'bg-verdant-500'}`} />
          {config.label}
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <span className="text-ink-2">Miles since last</span>
          <span className="text-ink-2">{formatMileage(status.milesSinceLast)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-ink-2">Last service</span>
          <span className="text-ink-2">{formatDate(status.lastServiceDate) || 'Never'}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-ink-2">Interval</span>
          <span className="text-ink-2">{formatMileage(status.intervalMiles)} mi</span>
        </div>
      </div>
      {/* Progress bar */}
      <div className="mt-3 h-1.5 bg-paper-2 rounded-none overflow-hidden">
        <div 
          className={`h-full rounded-none transition-colors motion-reduce:transition-none ${
            status.urgency === 'overdue' ? 'bg-danger' :
            status.urgency === 'due_soon' ? 'bg-ember' :
            'bg-ink-2'
          }`}
          style={{ width: `${Math.min(status.percentageUsed, 100)}%` }}
        />
      </div>
      <p className={`mt-1 text-[11px] text-ink-2`}>{status.message}</p>
    </div>
  );
}

// =============================================================================
// AI SUMMARY SECTION
// =============================================================================

interface AiSummarySectionProps {
  truckNumber: string;
  existingSummary?: string | null;
  summaryGeneratedAt?: string | null;
  lastMaintenanceDate?: string | null;
}

function AiSummarySection({ 
  truckNumber, 
  existingSummary, 
  summaryGeneratedAt,
  lastMaintenanceDate,
}: AiSummarySectionProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<AiSummaryResponse | null>(
    existingSummary ? {
      success: true,
      summary: existingSummary,
      cached: true,
      generated_at: summaryGeneratedAt || new Date().toISOString(),
    } : null
  );
  const [copied, setCopied] = useState(false);
  
  // Check if summary is stale
  const isStale = summary && isAiSummaryStale(summary.generated_at, lastMaintenanceDate);
  
  // Format time ago
  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };
  
  const handleGenerate = async (forceRegenerate = false) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const result = await generateAiSummary(truckNumber, forceRegenerate);
      setSummary(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate summary';
      setError(message);
      logger.error('AI summary generation failed:', err);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopy = async () => {
    if (!summary?.summary) return;
    
    const formattedText = `Maintenance Summary - Truck ${truckNumber}
Generated: ${new Date(summary.generated_at).toLocaleString()}

${summary.summary}`;
    
    try {
      await navigator.clipboard.writeText(formattedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      logger.error('Failed to copy to clipboard');
    }
  };
  
  return (
    <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone overflow-hidden">
      <FrameTicks />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-line-dark">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-bone-2" />
          </div>
          <span className="type-novel text-lg font-semibold text-bone">AI Maintenance <em className="type-editorial-alt font-normal">Summary</em></span>
        </div>
        
        {summary && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-bone-2">
              {summary.cached && '📦 '}
              {formatTimeAgo(summary.generated_at)}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? "Copied" : "Copy summary"}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 p-1.5 rounded-none text-bone-2 hover:text-bone-2 hover:bg-surface-2 transition-colors motion-reduce:transition-none"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-bone-2" aria-hidden />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleGenerate(true)}
              disabled={isLoading}
              aria-label={isLoading ? "Refreshing summary" : "Refresh summary"}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 p-1.5 rounded-none text-bone-2 hover:text-bone-2 hover:bg-surface-2 transition-colors motion-reduce:transition-none"
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${isLoading ? 'motion-safe:animate-spin' : ''}`} aria-hidden />
            </button>
          </div>
        )}
      </div>
      
      {/* Content */}
      <div className="px-4 py-3">
        {/* Loading State */}
        {isLoading && (
          <div className="flex items-center gap-3 py-4">
            <Loader2 className="w-5 h-5 motion-safe:animate-spin text-bone-2" />
            <span className="text-sm text-bone-2">Generating AI summary...</span>
          </div>
        )}
        
        {/* Error State */}
        {error && !isLoading && (
          <div role="alert" className="rounded-none bg-danger/10 border border-danger/40 p-3">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-danger" />
              <span className="text-sm font-medium text-danger">Generation Failed</span>
            </div>
            <p className="text-xs text-danger mb-3">{error}</p>
            <button
              type="button"
              onClick={() => handleGenerate(true)}
              aria-label="Try again to generate summary"
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 text-xs text-danger hover:text-danger underline rounded-none"
            >
              Try again
            </button>
          </div>
        )}
        
        {/* Staleness Warning */}
        {summary && isStale && !isLoading && !error && (
          <div className="rounded-none bg-surface-2 border border-line-dark p-2.5 mb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-bone-2">
                ⚠️ Summary may be outdated
              </span>
              <button
                type="button"
                onClick={() => handleGenerate(true)}
                aria-label="Refresh AI summary"
                className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 text-xs text-bone-2 hover:text-bone-2 underline rounded-none"
              >
                Refresh
              </button>
            </div>
          </div>
        )}
        
        {/* Summary Display */}
        {summary && !isLoading && !error && (
          <p className="text-xs text-bone-2 leading-relaxed">
            {summary.summary}
          </p>
        )}
        
        {/* No Summary State */}
        {!summary && !isLoading && !error && (
          <div className="text-center py-4">
            <Sparkles className="w-8 h-8 text-bone-2 mx-auto mb-2" />
            <p className="text-xs text-bone-2 mb-3">
              Generate an AI-powered maintenance recommendation
            </p>
            <button
              type="button"
              onClick={() => handleGenerate(false)}
              aria-label="Generate AI maintenance summary"
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 inline-flex items-center gap-2 px-4 py-2 rounded-none border border-line-dark bg-surface-2 text-bone hover:border-ember text-xs font-semibold transition-colors motion-reduce:transition-none"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden />
              Generate Summary
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

interface VehicleMaintenanceDetailProps {
  vehicle: VehicleMaintenanceInfo;
  onLogRepair: () => void;
}

export default function VehicleMaintenanceDetail({ vehicle, onLogRepair }: VehicleMaintenanceDetailProps) {
  const [mileageHistory, setMileageHistory] = useState<MileageHistoryEntry[]>([]);
  const [serviceLogs, setServiceLogs] = useState<MaintenanceLogEntry[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [showAllStatuses, setShowAllStatuses] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  
  // Export handler
  const handleExport = useCallback(async (exportFormat: 'csv' | 'excel' | 'pdf') => {
    if (serviceLogs.length === 0) return;
    
    setIsExporting(true);
    setExportSuccess(null);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const exporter = new DataExporter<MaintenanceLogEntry>();
      const metadata: ExportMetadata = {
        reportType: `Service History - Truck ${vehicle.truckNumber}`,
        generatedAt: new Date(),
        exportedBy: 'Mechanic Portal',
        filters: {
          'Truck': vehicle.truckNumber,
          'Current Mileage': formatMileage(vehicle.currentMileage),
        },
        totalRecords: serviceLogs.length,
      };
      
      const filename = generateFilename('Service_History', vehicle.truckNumber);
      
      switch (exportFormat) {
        case 'csv':
          exporter.exportCSV({
            data: serviceLogs,
            columns: serviceLogColumns,
            filename,
            metadata,
          });
          setExportSuccess('Service history exported to CSV!');
          break;
        case 'excel':
          exporter.exportExcel({
            data: serviceLogs,
            columns: serviceLogColumns,
            filename: filename.replace('.csv', '.xlsx'),
            metadata,
          });
          setExportSuccess('Service history exported to Excel!');
          break;
        case 'pdf':
          exporter.exportPDF({
            data: serviceLogs,
            columns: serviceLogColumns,
            filename: filename.replace('.csv', '.pdf'),
            metadata,
            companyName: 'All Terrain Tree Service',
            subtitle: `Current Mileage: ${formatMileage(vehicle.currentMileage)}`,
            orientation: 'landscape',
          });
          setExportSuccess('Service history exported to PDF!');
          break;
      }
      
      setTimeout(() => setExportSuccess(null), 3000);
    } catch (err) {
      logger.error('Export failed:', err);
    } finally {
      setIsExporting(false);
    }
  }, [serviceLogs, vehicle.truckNumber, vehicle.currentMileage]);
  
  // Fetch mileage history callback
  const loadMileageHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const data = await fetchMileageHistory(vehicle.truckNumber, 10);
      setMileageHistory(data);
    } catch (err) {
      logger.error('Failed to fetch mileage history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [vehicle.truckNumber]);
  
  // Fetch service logs callback
  const loadServiceLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const { data } = await fetchMaintenanceLogs({ truck_number: vehicle.truckNumber }, 1, 20);
      setServiceLogs(data);
    } catch (err) {
      logger.error('Failed to fetch service logs:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [vehicle.truckNumber]);
  
  // Load data on mount and when truck changes
  useEffect(() => {
    loadMileageHistory();
    loadServiceLogs();
  }, [loadMileageHistory, loadServiceLogs]);
  
  return (
    <motion.div
      initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="mx-auto w-full max-w-[1320px] min-w-0 space-y-4"
    >
      {/* Header Card */}
      <div className="relative min-w-0 rounded-none border border-line-dark bg-surface-1 text-bone">
        <FrameTicks />
        <div className="bg-surface-1 border-b border-line-dark px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-none bg-surface-1 border border-line-dark flex items-center justify-center flex-shrink-0">
                <Truck className="w-5 h-5 text-bone-2" />
              </div>
              <div className="min-w-0">
                <h3 className="type-novel text-2xl font-semibold text-bone break-words">
                  Truck <em className="type-editorial-alt font-normal">{vehicle.truckNumber}</em>
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-bone-2">
                  <span>{formatMileage(vehicle.currentMileage)} mi</span>
                  {vehicle.currentMileageDate && (
                    <>
                      <span className="text-bone-2">•</span>
                      <span>Updated {formatDate(vehicle.currentMileageDate)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Export Dropdown */}
              <div className="relative group">
                <button
                  type="button"
                  disabled={isExporting || isLoadingLogs || serviceLogs.length === 0}
                  aria-label={isExporting ? "Exporting..." : "Export service logs"}
                  aria-haspopup="menu"
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-none bg-surface-2 border border-line-dark text-bone-2 text-xs font-medium hover:bg-surface-2 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none"
                >
                  {isExporting ? <Loader2 className="w-3 h-3 motion-safe:animate-spin" aria-hidden /> : <Download className="w-3 h-3" aria-hidden />}
                  Export
                </button>
                <div className="absolute right-0 top-full w-32 bg-surface-1 border border-line-dark rounded-none opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-colors motion-reduce:transition-none z-20">
                  <button type="button" onClick={() => handleExport('csv')} disabled={isExporting} aria-label="Export as CSV" className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full flex items-center gap-2 px-3 py-2 text-xs text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none rounded-none min-h-[44px]">
                    <FileSpreadsheet className="w-3 h-3" aria-hidden /> CSV
                  </button>
                  <button type="button" onClick={() => handleExport('excel')} disabled={isExporting} aria-label="Export as Excel" className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full flex items-center gap-2 px-3 py-2 text-xs text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none min-h-[44px]">
                    <Table className="w-3 h-3" aria-hidden /> Excel
                  </button>
                  <button type="button" onClick={() => handleExport('pdf')} disabled={isExporting} aria-label="Export as PDF" className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full flex items-center gap-2 px-3 py-2 text-xs text-bone-2 hover:text-bone hover:bg-surface-2 transition-colors motion-reduce:transition-none rounded-none min-h-[44px]">
                    <FileDown className="w-3 h-3" aria-hidden /> PDF
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogRepair}
                aria-label="Log repair"
                className="cta-ember cta-shape-leaf min-h-11 inline-flex items-center justify-center gap-2 border px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transform-none"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden />
                Log Repair
              </button>
            </div>
          </div>
          {/* Export Success Message */}
          <AnimatePresence>
            {exportSuccess && (
              <motion.div initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-2 text-[11px] text-bone-2 flex items-center gap-1">
                <Check className="w-3 h-3" /> {exportSuccess}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Mileage Chart */}
        <div className="p-4 border-b border-line-dark">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-bone-2" />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Mileage History</span>
            <span className="text-[11px] text-bone-2">
              ({mileageHistory.length} records)
            </span>
          </div>
          <MileageHistoryChart history={mileageHistory} isLoading={isLoadingHistory} />
          
          {/* Recent readings */}
          {mileageHistory.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-2">
{mileageHistory.slice(0, 3).map((entry) => (
                <div
                  key={entry.dvir_id}
                  className="rounded-none bg-surface-2 border border-line-dark px-2 py-1.5 text-center"
                >
                  <p className="text-xs font-medium text-bone">{formatMileage(entry.mileage)}</p>
                  <p className="text-[11px] text-bone-2">{formatDate(entry.created_at)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
        
        {/* Maintenance Statuses */}
        <div className="p-4">
          <div className="space-y-3">
            <MaintenanceStatusCard 
              status={vehicle.oilChangeStatus} 
              icon={Droplet} 
              label="Oil Change" 
            />
            <MaintenanceStatusCard 
              status={vehicle.tireRotationStatus} 
              icon={RefreshCw} 
              label="Tire Rotation" 
            />
            
            {/* Tire Replacement - Collapsible */}
            <AnimatePresence>
              {showAllStatuses && (
                <motion.div
                  initial={{ opacity: 1 }}
      transition={{ duration: 0.15 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <MaintenanceStatusCard 
                    status={vehicle.tireReplacementStatus} 
                    icon={Circle} 
                    label="Tire Replacement" 
                  />
                </motion.div>
              )}
            </AnimatePresence>
            
            <button
              type="button"
              onClick={() => setShowAllStatuses(!showAllStatuses)}
              aria-label={showAllStatuses ? "Show less statuses" : "Show tire replacement statuses"}
              aria-expanded={showAllStatuses}
              className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:opacity-50 w-full py-2 text-xs text-bone-2 hover:text-bone-2 flex items-center justify-center gap-1 transition-colors motion-reduce:transition-none rounded-none"
            >
              {showAllStatuses ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden />
                  Show less
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden />
                  Show tire replacement
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      
      {/* Recent DVIR Failures */}
      {vehicle.recentDvirFailures.length > 0 && (
        <div className="rounded-none border border-danger/40 bg-danger/10 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-danger" />
            <span className="text-sm font-medium text-danger">Recent DVIR Failures</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {vehicle.recentDvirFailures.map((failure, idx) => (
              <span 
                key={idx}
                className="px-2 py-0.5 rounded-none bg-danger/10 border border-danger/40 text-[11px] text-danger"
              >
                {failure}
              </span>
            ))}
          </div>
        </div>
      )}
      
      {/* AI Summary Section */}
      <AiSummarySection
        truckNumber={vehicle.truckNumber}
        existingSummary={vehicle.aiSummary}
        summaryGeneratedAt={vehicle.aiSummaryGeneratedAt}
        lastMaintenanceDate={serviceLogs[0]?.service_date}
      />
      
      {/* Service Timeline */}
      <div className="relative rounded-none border border-line-light bg-paper p-4 text-ink sm:p-5">
        <FrameTicks />
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <History className="w-4 h-4 text-ink-2" />
          <span className="type-novel text-xl font-semibold text-ink">Service History</span>
          <span className="text-[11px] text-ink-2">({serviceLogs.length} records)</span>
        </div>
        <ServiceTimeline logs={serviceLogs} isLoading={isLoadingLogs} />
      </div>
    </motion.div>
  );
}
