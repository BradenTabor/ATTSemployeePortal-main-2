/**
 * Export Reports Panel Component
 * 
 * Provides export functionality for fix/parts data:
 * - CSV export (UTF-8 with BOM for Excel compatibility)
 * - Excel export with styled headers and metadata
 * - PDF export with company header
 * - Summary report (text format)
 * - Date range filtering for exports
 */

import { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Calendar,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileDown,
  Table,
} from 'lucide-react';
import { format } from 'date-fns';
import type { UnifiedFix, AssetFixStats } from '../types/maintenance.types';
import {
  DataExporter,
  formatDateForExport,
  formatCurrency,
  formatMileage,
  formatPartsList,
  formatStringArray,
  generateFilename,
  type ExportColumn,
  type ExportMetadata,
} from '../../../lib/exportUtils';
import { useAuth } from '../../../contexts/AuthContext';
import { formToast } from '../../../lib/formToast';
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
// TYPES
// =============================================================================

interface ExportReportsPanelProps {
  fixes: UnifiedFix[];
  assetStats: AssetFixStats[];
  totalCost: number;
  totalEstimatedCost: number;
}

type ExportFormat = 'csv' | 'excel' | 'pdf' | 'summary';

// =============================================================================
// COLUMN DEFINITIONS
// =============================================================================

const fixesColumns: ExportColumn<UnifiedFix>[] = [
  {
    header: 'Date',
    key: 'fix_date',
    format: (value) => formatDateForExport(value as string),
    width: 14,
  },
  {
    header: 'Asset Number',
    key: 'asset_number',
    width: 15,
  },
  {
    header: 'Asset Type',
    key: 'asset_type',
    format: (value) => {
      const types: Record<string, string> = {
        truck: 'Truck',
        chipper: 'Chipper',
        trailer: 'Trailer',
        equipment: 'Equipment',
      };
      return types[value as string] || String(value);
    },
    width: 12,
  },
  {
    header: 'Source',
    key: 'source',
    format: (value) => {
      const sources: Record<string, string> = {
        repairs_log: 'Repairs Log',
        dvir: 'DVIR',
        equipment: 'Equipment',
      };
      return sources[value as string] || String(value);
    },
    width: 14,
  },
  {
    header: 'Description',
    key: 'description',
    format: (value) => (value as string) || 'N/A',
    width: 40,
  },
  {
    header: 'Issues Fixed',
    key: 'deficiencies_corrected',
    format: (value) => formatStringArray(value as string[] | null, 'None'),
    width: 35,
  },
  {
    header: 'Parts Used',
    key: 'parts_used',
    format: (value) =>
      formatPartsList(
        value as Array<{ part_name: string; quantity: number; part_number?: string }> | null
      ),
    width: 40,
  },
  {
    header: 'Cost',
    key: 'cost',
    format: (value, row) => {
      const cost = value as number | null;
      const estimated = row.estimated_cost;
      if (cost != null) return formatCurrency(cost);
      if (estimated != null) return `${formatCurrency(estimated)} (est.)`;
      return '$0.00';
    },
    width: 14,
  },
  {
    header: 'Mileage',
    key: 'mileage_at_fix',
    format: (value) => formatMileage(value as number | null),
    width: 12,
  },
  {
    header: 'Performed By',
    key: 'performed_by',
    format: (value) => (value as string) || 'Unknown',
    width: 20,
  },
];

// =============================================================================
// SUMMARY REPORT GENERATOR (Specialized Text Format)
// =============================================================================

function generateSummaryReport(
  fixes: UnifiedFix[],
  assetStats: AssetFixStats[],
  totalCost: number,
  totalEstimatedCost: number,
  dateFrom?: string,
  dateTo?: string
): string {
  const now = format(new Date(), "EEEE, MMMM do, yyyy 'at' h:mm a");
  
  // Calculate stats
  const bySource = fixes.reduce((acc, f) => {
    acc[f.source] = (acc[f.source] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const byAssetType = fixes.reduce((acc, f) => {
    acc[f.asset_type] = (acc[f.asset_type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const partsCount = fixes.reduce((sum, f) => sum + (f.parts_used?.length || 0), 0);
  
  const topAssets = assetStats.slice(0, 10);
  
  // Common issues
  const issueMap = new Map<string, number>();
  for (const fix of fixes) {
    for (const issue of fix.deficiencies_corrected || []) {
      issueMap.set(issue, (issueMap.get(issue) || 0) + 1);
    }
  }
  const topIssues = Array.from(issueMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  
  const dateRange = dateFrom && dateTo 
    ? `${formatDateForExport(dateFrom)} to ${formatDateForExport(dateTo)}`
    : dateFrom 
    ? `From ${formatDateForExport(dateFrom)}`
    : dateTo 
    ? `Through ${formatDateForExport(dateTo)}`
    : 'All Time';
  
  return `
================================================================================
                    ATTS FLEET MAINTENANCE REPORT
================================================================================

Generated: ${now}
Date Range: ${dateRange}

================================================================================
                           EXECUTIVE SUMMARY
================================================================================

Total Fixes Recorded:    ${fixes.length}
Total Recorded Cost:     ${formatCurrency(totalCost)}
Total Estimated Cost:    ${formatCurrency(totalEstimatedCost)}
Parts Used:              ${partsCount} items

--------------------------------------------------------------------------------
                           BREAKDOWN BY SOURCE
--------------------------------------------------------------------------------

Repairs Log:             ${bySource.repairs_log || 0} fixes
DVIR Corrections:        ${bySource.dvir || 0} fixes
Equipment Fixes:         ${bySource.equipment || 0} fixes

--------------------------------------------------------------------------------
                         BREAKDOWN BY ASSET TYPE
--------------------------------------------------------------------------------

Trucks:                  ${byAssetType.truck || 0} fixes
Chippers:                ${byAssetType.chipper || 0} fixes
Trailers:                ${byAssetType.trailer || 0} fixes
Other Equipment:         ${byAssetType.equipment || 0} fixes

================================================================================
                    TOP 10 MOST EXPENSIVE ASSETS
================================================================================

${topAssets.length > 0 ? topAssets.map((a, i) => 
  `${(i + 1).toString().padStart(2)}. ${a.asset_number.padEnd(15)} ${a.asset_type.padEnd(10)} ${a.total_fixes.toString().padStart(3)} fixes   ${formatCurrency(a.total_cost + a.estimated_cost).padStart(12)}`
).join('\n') : '(No data available)'}

================================================================================
                       TOP 10 COMMON ISSUES
================================================================================

${topIssues.length > 0 ? topIssues.map((issue, i) => 
  `${(i + 1).toString().padStart(2)}. ${issue[0].substring(0, 40).padEnd(42)} ${issue[1].toString().padStart(4)} occurrences`
).join('\n') : '(No issues recorded)'}

================================================================================
                            DETAILED LOG
================================================================================

${fixes.map(f => `
Date: ${formatDateForExport(f.fix_date)}
Asset: ${f.asset_number} (${f.asset_type})
Source: ${f.source === 'repairs_log' ? 'Repairs Log' : f.source === 'dvir' ? 'DVIR' : 'Equipment'}
Description: ${f.description || 'N/A'}
Issues Fixed: ${f.deficiencies_corrected?.join(', ') || 'N/A'}
Parts Used: ${f.parts_used?.map(p => `${p.part_name} (x${p.quantity})`).join(', ') || 'None'}
Cost: ${f.cost ? formatCurrency(f.cost) : 'Not recorded'} ${f.estimated_cost ? `(Est: ${formatCurrency(f.estimated_cost)})` : ''}
Mileage: ${f.mileage_at_fix?.toLocaleString() || 'N/A'}
${f.performed_by ? `Performed By: ${f.performed_by}` : ''}
---`).join('\n')}

================================================================================
                           END OF REPORT
================================================================================
`.trim();
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function ExportReportsPanel({
  fixes,
  assetStats,
  totalCost,
  totalEstimatedCost,
}: ExportReportsPanelProps) {
  const reduceMotion = useReducedMotion();
  const { user } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  
  // Filter fixes by date range
  const filteredFixes = useMemo(() => {
    let result = fixes;
    if (dateFrom) {
      result = result.filter(f => f.fix_date >= dateFrom);
    }
    if (dateTo) {
      result = result.filter(f => f.fix_date <= dateTo);
    }
    return result;
  }, [fixes, dateFrom, dateTo]);
  
  // Build metadata for exports
  const buildMetadata = useCallback((): ExportMetadata => {
    const filters: Record<string, string> = {};
    if (dateFrom) filters['From'] = formatDateForExport(dateFrom);
    if (dateTo) filters['To'] = formatDateForExport(dateTo);
    
    return {
      reportType: 'ATTS Fleet Fixes Report',
      generatedAt: new Date(),
      exportedBy: user?.email || 'Unknown User',
      filters,
      totalRecords: filteredFixes.length,
    };
  }, [dateFrom, dateTo, filteredFixes.length, user?.email]);
  
  const handleExport = useCallback(async (exportFormat: ExportFormat) => {
    setIsExporting(true);
    setExportSuccess(null);
    
    try {
      // Brief processing delay for UX
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const exporter = new DataExporter<UnifiedFix>();
      const metadata = buildMetadata();
      const dateContext = dateFrom || dateTo 
        ? `${dateFrom || 'start'}_to_${dateTo || 'now'}`
        : undefined;
      
      switch (exportFormat) {
        case 'csv': {
          const filename = generateFilename('ATTS_Fixes_Export', dateContext, 'csv');
          exporter.exportCSV({
            data: filteredFixes,
            columns: fixesColumns,
            filename,
            metadata,
          });
          setExportSuccess('CSV exported successfully!');
          break;
        }
        
        case 'excel': {
          const filename = generateFilename('ATTS_Fixes_Export', dateContext, 'xlsx');
          exporter.exportExcel({
            data: filteredFixes,
            columns: fixesColumns,
            filename,
            metadata,
          });
          setExportSuccess('Excel file exported successfully!');
          break;
        }
        
        case 'pdf': {
          const filename = generateFilename('ATTS_Fixes_Export', dateContext, 'pdf');
          exporter.exportPDF({
            data: filteredFixes,
            columns: fixesColumns,
            filename,
            metadata,
            companyName: 'All Terrain Tree Service',
            subtitle: dateFrom || dateTo 
              ? `Date Range: ${formatDateForExport(dateFrom) || 'Start'} to ${formatDateForExport(dateTo) || 'Present'}`
              : 'All Time Data',
            orientation: 'landscape',
          });
          setExportSuccess('PDF exported successfully!');
          break;
        }
        
        case 'summary': {
          const report = generateSummaryReport(
            filteredFixes,
            assetStats,
            totalCost,
            totalEstimatedCost,
            dateFrom || undefined,
            dateTo || undefined
          );
          const filename = generateFilename('ATTS_Maintenance_Report', dateContext, 'txt');
          downloadTextFile(report, filename);
          setExportSuccess('Summary report exported successfully!');
          break;
        }
      }
      
      setTimeout(() => setExportSuccess(null), 3000);
    } catch (error) {
      logger.error('[ExportReportsPanel] Export failed:', error);
      formToast.error('Export Failed', 'Export failed. Please try again.');
      setExportSuccess(null);
    } finally {
      setIsExporting(false);
    }
  }, [filteredFixes, assetStats, totalCost, totalEstimatedCost, dateFrom, dateTo, buildMetadata]);
  
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.1 : 0.4 }}
      className="relative mx-auto mb-4 w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 sm:mb-5"
    >
      <FrameTicks />
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember w-full flex items-center justify-between px-5 sm:px-8 py-4 hover:bg-surface-2 active:bg-surface-2 transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[60px]"
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-9 h-9 border border-line-dark bg-void flex items-center justify-center flex-shrink-0">
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2" />
          </div>
          <div className="text-left min-w-0">
            <h3 className="type-novel text-xl text-bone">Export <span className="type-editorial-alt">Reports</span></h3>
            <p className="font-mono text-[11px] text-bone-3 truncate">CSV, Excel, PDF, Summary</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {exportSuccess && (
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
              className="font-mono text-[11px] text-bone-2 flex items-center gap-1 hidden xs:flex"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span className="hidden sm:inline">{exportSuccess}</span>
              <span className="sm:hidden">Done</span>
            </motion.span>
          )}
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-bone-3" />
          ) : (
            <ChevronDown className="w-4 h-4 text-bone-3" />
          )}
        </div>
      </button>
      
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
            <div className="space-y-4 border-t border-line-light bg-paper px-5 py-5 text-ink [--canopy-disabled-text:#6A6966] sm:px-8">
              {/* Date Range Filter */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="export-fixes-from" className="block font-mono text-[11px] uppercase text-ink-2 mb-1 font-medium tracking-[0.12em]">
                    From Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-2 sm:left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2" aria-hidden="true" />
                    <input
                      id="export-fixes-from"
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="min-w-0 w-full appearance-none bg-paper border border-line-light pl-7 sm:pl-9 pr-9 py-2.5 sm:py-2 text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ember [color-scheme:light] [&::-webkit-calendar-picker-indicator]:relative [&::-webkit-calendar-picker-indicator]:z-10 [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11"
                    />
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  </div>
                </div>
                <div>
                  <label htmlFor="export-fixes-to" className="block font-mono text-[11px] uppercase text-ink-2 mb-1 font-medium tracking-[0.12em]">
                    To Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-2 sm:left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2" aria-hidden="true" />
                    <input
                      id="export-fixes-to"
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="min-w-0 w-full appearance-none bg-paper border border-line-light pl-7 sm:pl-9 pr-9 py-2.5 sm:py-2 text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ember [color-scheme:light] [&::-webkit-calendar-picker-indicator]:relative [&::-webkit-calendar-picker-indicator]:z-10 [&::-webkit-calendar-picker-indicator]:opacity-0 min-h-11"
                    />
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                  </div>
                </div>
              </div>
              
              {/* Record Count */}
              <p className="font-mono text-[11px] sm:text-xs text-ink-2">
                {filteredFixes.length} fixes
                {(dateFrom || dateTo) && ` (of ${fixes.length})`}
              </p>
              
              {/* Export Buttons - Grid Layout */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
                {/* CSV Export */}
                <button
                  onClick={() => handleExport('csv')}
                  disabled={isExporting || filteredFixes.length === 0}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2.5 sm:py-3 bg-paper border border-line-light text-ink font-mono text-[11px] sm:text-xs font-medium hover:bg-paper-2 active:bg-paper-2 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[64px]"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                  <span>CSV</span>
                </button>
                
                {/* Excel Export */}
                <button
                  onClick={() => handleExport('excel')}
                  disabled={isExporting || filteredFixes.length === 0}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2.5 sm:py-3 bg-paper border border-line-light text-ink font-mono text-[11px] sm:text-xs font-medium hover:bg-paper-2 active:bg-paper-2 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[64px]"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <Table className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                  <span>Excel</span>
                </button>
                
                {/* PDF Export */}
                <button
                  onClick={() => handleExport('pdf')}
                  disabled={isExporting || filteredFixes.length === 0}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2.5 sm:py-3 bg-paper border border-line-light text-ink font-mono text-[11px] sm:text-xs font-medium hover:bg-paper-3 active:bg-paper-3 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[64px]"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <FileDown className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                  <span>PDF</span>
                </button>
                
                {/* Summary Report Export */}
                <button
                  onClick={() => handleExport('summary')}
                  disabled={isExporting || filteredFixes.length === 0}
                  className="min-h-11 min-w-11 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember inline-flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2.5 sm:py-3 bg-paper border border-line-light text-ink font-mono text-[11px] sm:text-xs font-medium hover:bg-paper-2 active:bg-paper-2 disabled:border-dashed disabled:opacity-60 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none min-h-[56px] sm:min-h-[64px]"
                >
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                  <span>Summ</span>
                </button>
              </div>
              
              {/* Export format descriptions */}
              <div className="block font-mono text-[11px] text-ink-2 space-y-1">
                <p>• <strong>CSV:</strong> Spreadsheet-compatible with formatted data</p>
                <p>• <strong>Excel:</strong> Styled spreadsheet with metadata sheet</p>
                <p>• <strong>PDF:</strong> Print-ready document with company header</p>
                <p>• <strong>Summary:</strong> Text report with statistics and analysis</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
