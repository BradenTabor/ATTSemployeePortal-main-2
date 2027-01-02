import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Users } from 'lucide-react';
import { cn } from '../../../lib/utils';
import ConfirmDialog from './ConfirmDialog';
import type { AttendanceStatus } from './types';
import { STATUS_CONFIG, ALL_STATUSES } from './types';

const BULK_CONFIRM_THRESHOLD = 5;

interface BulkActionBarProps {
  selectedCount: number;
  onApplyStatus: (status: AttendanceStatus) => void;
  onClearSelection: () => void;
}

export default function BulkActionBar({
  selectedCount,
  onApplyStatus,
  onClearSelection,
}: BulkActionBarProps) {
  const reduceMotion = useReducedMotion();
  const [pendingStatus, setPendingStatus] = useState<AttendanceStatus | null>(null);

  const handleStatusClick = (status: AttendanceStatus) => {
    if (selectedCount > BULK_CONFIRM_THRESHOLD) {
      setPendingStatus(status);
    } else {
      onApplyStatus(status);
    }
  };

  const handleConfirm = () => {
    if (pendingStatus) {
      onApplyStatus(pendingStatus);
      setPendingStatus(null);
    }
  };

  return createPortal(
    <>
      <AnimatePresence>
        {selectedCount > 0 && (
          <motion.div
            key="bulk-actions"
            className="fixed bottom-0 inset-x-0 z-[999] bg-void px-5 py-3 pb-safe sm:px-8"
            initial={reduceMotion ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: '100%', opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
          >
            <div
              className={cn(
                'relative max-w-[1320px] mx-auto rounded-none bg-surface-1 border border-line-dark p-4'
              )}
            >
              <span aria-hidden="true" className="pointer-events-none absolute inset-px text-bone-3">
                <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
                <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
                <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
                <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
              </span>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 border border-line-dark bg-surface-2 flex items-center justify-center">
                    <Users className="w-4 h-4 text-bone-2" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone">
                    {selectedCount} selected
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="min-h-11 border border-line-dark px-3 text-sm text-bone-2 hover:bg-surface-2 hover:text-bone transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                >
                  Clear
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ALL_STATUSES.map((status) => {
                  const config = STATUS_CONFIG[status];
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleStatusClick(status)}
                      className={cn(
                        'flex min-h-11 items-center justify-center gap-1.5 rounded-none px-2 py-2.5 text-sm font-medium border border-line-dark bg-surface-2 text-bone transition-colors',
                        'hover:border-ember hover:bg-ember/10 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none'
                      )}
                    >
                      {config.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={!!pendingStatus}
        title={`Mark ${selectedCount} employees as ${pendingStatus ? STATUS_CONFIG[pendingStatus].label : ''}?`}
        description={`This will update attendance records for ${selectedCount} employees.`}
        confirmLabel="Confirm"
        onConfirm={handleConfirm}
        onCancel={() => setPendingStatus(null)}
      />
    </>,
    document.body
  );
}
