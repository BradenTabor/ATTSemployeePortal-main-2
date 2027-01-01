/**
 * SavedLocationPicker Component
 *
 * A horizontal chip picker for user's saved work locations.
 * Selecting a location auto-fills work location, hospital, clinic, and circuit.
 */

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Plus,
  Star,
  Check,
  X,
  Loader2,
  Trash2,
  Settings,
  Navigation,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserSavedLocations, type SavedLocation } from '../../hooks/user';
import { useModalOverlay } from '../../hooks/useModalOverlay';

const FRAME_TICKS = (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 text-ink">
    <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
    <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
    <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
    <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
  </div>
);

// =============================================================================
// TYPES
// =============================================================================

interface SavedLocationPickerProps {
  /** Current form location values */
  currentValues: {
    workLocation: string;
    nearestHospital: string;
    nearestClinic: string;
    circuitNumber: string;
  };
  /** Callback when a location is applied */
  onApply: (values: {
    workLocation: string;
    nearestHospital: string;
    nearestClinic: string;
    circuitNumber: string;
  }) => void;
  /** Optional className */
  className?: string;
}

// =============================================================================
// SAVE LOCATION MODAL
// =============================================================================

interface SaveLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  currentAddress: string;
  isSaving: boolean;
}

function SaveLocationModal({
  isOpen,
  onClose,
  onSave,
  currentAddress,
  isSaving,
}: SaveLocationModalProps) {
  const [name, setName] = useState('');
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 101 });

  const handleSave = async () => {
    if (!name.trim()) return;
    await onSave(name.trim());
    setName('');
  };

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="save-dialog"
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/75 p-4 text-ink [--canopy-disabled-text:var(--ink-2)]"
          style={{ zIndex }}
          onClick={onClose}
          aria-hidden
        >
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-location-modal-title"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={(e) => e.stopPropagation()}
            className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-none border border-line-light bg-paper p-4 text-ink shadow-2xl sm:p-5"
          >
            {FRAME_TICKS}
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="border border-line-light p-2 rounded-none bg-paper-2">
                  <MapPin className="w-4 h-4 text-ink-2" />
                </div>
                <h3 id="save-location-modal-title" className="font-semibold text-ink">Save Location</h3>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light bg-paper hover:bg-paper-3 transition-colors motion-reduce:transition-none"
              >
                <X className="w-4 h-4 text-ink-2" />
              </button>
            </div>

            {/* Current Address Preview */}
            <div className="mb-4 p-3 rounded-none border border-line-light bg-paper-2">
              <p className="text-xs text-ink-2 uppercase mb-1">Address</p>
              <p className="text-sm text-ink">{currentAddress || 'No address entered'}</p>
            </div>

            {/* Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink mb-1.5 uppercase font-mono tracking-[0.14em]">
                  Location Name
                </label>
                <input
                  type="text"
                  aria-label="Location Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Downtown Site, Highway 65 Job"
                  className="w-full min-h-11 rounded-none border border-line-light bg-paper px-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-ink-2 focus:outline-none focus-visible:ring-1 focus-visible:ring-ember"
                  autoFocus
                />
                <p className="mt-1 text-sm text-ink-2">
                  Hospital, clinic, and circuit will also be saved
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-5">
              <button
                onClick={onClose}
                className="min-h-11 flex-1 px-4 py-2.5 rounded-none border border-line-light bg-paper-2 text-sm font-medium text-ink hover:bg-paper-3 transition-colors motion-reduce:transition-none"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!name.trim() || isSaving}
                className={cn(
                  "min-h-11 flex-1 px-4 py-2.5 rounded-none text-sm font-semibold transition-colors motion-reduce:transition-none flex items-center justify-center gap-2",
                  name.trim() && !isSaving
                    ? "border border-ember bg-ember text-void hover:bg-ember/90"
                    : "border border-dashed border-line-light bg-paper-2 text-ink-2 cursor-not-allowed"
                )}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Star className="w-4 h-4" />
                    Save
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function SavedLocationPicker({
  currentValues,
  onApply,
  className,
}: SavedLocationPickerProps) {
  const {
    locations,
    isLoading,
    saveLocation,
    recordUsage,
    deleteLocation,
    isAddressSaved,
  } = useUserSavedLocations();

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [appliedLocationId, setAppliedLocationId] = useState<string | null>(null);
  const [showManage, setShowManage] = useState(false);

  // Check if current location has values worth saving
  const hasLocationToSave = currentValues.workLocation.trim() && !isAddressSaved(currentValues.workLocation);

  const handleApplyLocation = async (location: SavedLocation) => {
    if (showManage) return;

    onApply({
      workLocation: location.address,
      nearestHospital: location.nearest_hospital || '',
      nearestClinic: location.nearest_clinic || '',
      circuitNumber: location.circuit_number || '',
    });

    setAppliedLocationId(location.id);
    await recordUsage(location.id);

    // Clear applied indicator after 2 seconds
    setTimeout(() => setAppliedLocationId(null), 2000);
  };

  const handleSaveLocation = async (name: string) => {
    setIsSaving(true);
    try {
      await saveLocation({
        name,
        address: currentValues.workLocation,
        nearest_hospital: currentValues.nearestHospital,
        nearest_clinic: currentValues.nearestClinic,
        circuit_number: currentValues.circuitNumber,
      });
      setShowSaveModal(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteLocation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Delete this saved location?')) {
      await deleteLocation(id);
    }
  };

  // Don't render if loading
  if (isLoading) {
    return (
      <div className={cn("mb-3 min-w-0 border border-line-light bg-paper-2 p-3 text-ink [--canopy-disabled-text:var(--ink-2)]", className)}>
        <div className="flex items-center gap-2 text-sm text-ink-2">
          <Loader2 className="w-3 h-3 animate-spin motion-reduce:animate-none" />
          Loading saved locations...
        </div>
      </div>
    );
  }

  // Show nothing if no saved locations and no location to save
  if (locations.length === 0 && !hasLocationToSave) {
    return null;
  }

  return (
    <div className={cn("mb-3 min-w-0 border border-line-light bg-paper-2 p-3 text-ink [--canopy-disabled-text:var(--ink-2)]", className)}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-2">
        <div className="flex items-center gap-2">
          <Navigation className="w-3.5 h-3.5 text-ink-2" />
          <p className="text-xs font-medium text-ink-2 uppercase font-mono tracking-[0.14em]">
            Saved Locations
          </p>
        </div>
        {locations.length > 0 && (
          <button
            onClick={() => setShowManage(!showManage)}
            className="min-h-11 shrink-0 border border-line-light px-2.5 text-xs text-ink-2 hover:bg-paper-3 hover:text-ink transition-colors motion-reduce:transition-none flex items-center gap-1.5"
          >
            <Settings className="w-3 h-3" />
            {showManage ? 'Done' : 'Manage'}
          </button>
        )}
      </div>

      {/* Saved location choices */}
      <div className="flex gap-2 overflow-x-auto py-1 scrollbar-hide">
        {locations.map((location) => (
          <div key={location.id} className="flex shrink-0 items-stretch">
            <motion.button
              type="button"
              onClick={() => handleApplyLocation(location)}
              className={cn(
                "min-h-11 flex-shrink-0 px-3 py-2.5 rounded-none border text-sm font-medium transition-colors motion-reduce:transition-none touch-manipulation max-w-[160px]",
                appliedLocationId === location.id
                  ? "border-ember bg-ember/10 text-ink"
                  : "border-line-light bg-paper-2 text-ink hover:bg-paper-3"
              )}
            >
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                {appliedLocationId === location.id && <Check aria-hidden="true" className="text-ember w-3 h-3 flex-shrink-0" />}
                <span className="truncate">{location.name}</span>
              </span>

            </motion.button>

            {/* Delete button (visible in manage mode) */}
            {showManage && (
              <motion.button
                initial={false}
                animate={{ opacity: 1 }}
                onClick={(e) => handleDeleteLocation(location.id, e)}
                type="button"
                aria-label={`Delete ${location.name}`}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-l-0 border-line-light bg-paper text-danger transition-colors motion-reduce:transition-none hover:bg-danger/10"
              >
                <Trash2 className="w-4 h-4 text-danger" />
              </motion.button>
            )}
          </div>
        ))}

        {/* Save Current Button */}
        {hasLocationToSave && (
          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="min-h-11 flex-shrink-0 px-3 py-2.5 rounded-none border border-dashed border-line-light text-sm text-ink-2 hover:border-ink hover:text-ink hover:bg-paper-3 transition-colors motion-reduce:transition-none flex items-center gap-1.5"
          >
            <Plus className="w-3 h-3" />
            Save Current
          </button>
        )}
      </div>

      {/* Helper text */}
      {locations.length === 0 && hasLocationToSave && (
        <p className="text-sm leading-relaxed text-ink-2 mt-2">
          Save this location for quick access next time
        </p>
      )}

      {/* Save Location Modal */}
      <SaveLocationModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSave={handleSaveLocation}
        currentAddress={currentValues.workLocation}
        isSaving={isSaving}
      />
    </div>
  );
}

export default SavedLocationPicker;
