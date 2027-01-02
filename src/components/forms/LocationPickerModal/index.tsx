/**
 * LocationPickerModal Component
 * 
 * Full-featured location picker with Google Maps, search, and selection.
 * Accessible, mobile-friendly, with graceful error handling.
 */

import { useCallback } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertCircle, Check } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn } from '../../../lib/utils';
import { useGoogleMaps } from '../../../hooks/useGoogleMaps';
import { useLocationPicker } from '../../../hooks/useLocationPicker';
import { useModalOverlay } from '../../../hooks/useModalOverlay';
import { getSearchPlaceholder, getModalTitle } from '../../../utils/formatLocation';
import type { LocationPickerModalProps } from '../../../types/location.types';

import { SearchBar } from './SearchBar';
import { MapView } from './MapView';
import { ResultsList } from './ResultsList';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 text-bone">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function LocationPickerModal({
  isOpen,
  onClose,
  onSelect,
  locationType,
}: Omit<LocationPickerModalProps, 'initialValue'>) {
  const reduceMotion = useReducedMotion();
  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 100 });
  const { isLoaded, loadError, isApiKeyMissing } = useGoogleMaps();

  const {
    searchQuery,
    results,
    selectedLocation,
    isSearching,
    error,
    recentLocations,
    userLocation,
    isGettingLocation,
    setSearchQuery,
    selectLocation,
    confirmSelection,
    getCurrentLocation,
  } = useLocationPicker({
    locationType,
    onSelect: (value) => {
      onSelect({
        placeId: selectedLocation?.placeId || '',
        name: selectedLocation?.name || '',
        address: selectedLocation?.address || '',
        formattedValue: value,
        coordinates: selectedLocation?.coordinates || { lat: 0, lng: 0 },
        type: locationType,
      });
      onClose();
    },
  });

  // Handle backdrop click
  const handleBackdropClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  // Handle confirm
  const handleConfirm = useCallback(() => {
    confirmSelection();
  }, [confirmSelection]);

  const title = getModalTitle(locationType);
  const placeholder = getSearchPlaceholder(locationType);

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div
        key="location-picker"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center px-5 py-4 sm:px-8 sm:py-8"
        style={{ zIndex }}
        onClick={handleBackdropClick}
        aria-hidden
      >
          {/* Backdrop */}
          <div className="pointer-events-none absolute inset-0 bg-void/80" />

          {/* Opaque framed dialog with a bounded scroll region. */}
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-picker-title"
            initial={reduceMotion ? false : { y: 16, opacity: 1 }}
            animate={{ y: 0, opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { y: 16, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "relative flex w-full min-w-0 max-w-[1320px] flex-col overflow-hidden rounded-none",
              "border border-line-dark bg-surface-1 text-bone",
              "h-[calc(100dvh-2rem)] max-h-[900px] sm:h-[min(85dvh,760px)]"
            )}
          >
            <FrameTicks />
            <div className="flex shrink-0 flex-col border-b border-line-dark">
              
              <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8 sm:py-5">
                <div className="min-w-0">
                <p className="type-instrument mb-2 text-bone-2">Field / <span className="font-sans normal-case italic tracking-normal">Location</span></p>
                <h2
                  id="location-picker-title"
                  className="type-novel text-[clamp(1.25rem,5vw,2rem)] text-bone"
                >
                  {title}
                </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    "shrink-0 rounded-none border border-line-dark bg-surface-2 p-3 text-bone-2 hover:text-bone",
                    "hover:border-bone/40 hover:bg-surface-3 transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
                    "min-w-[44px] min-h-[44px] flex items-center justify-center"
                  )}
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-8 sm:py-5">
              {/* API Error State */}
              {(loadError || isApiKeyMissing) && (
                <div className="flex shrink-0 items-start gap-3 border border-danger/40 bg-surface-2 p-3" role="alert">
                  <AlertCircle className="h-5 w-5 flex-shrink-0 text-danger" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-bone">
                      {isApiKeyMissing
                        ? 'Google Maps API key not configured. You can still enter locations manually.'
                        : 'Unable to load Google Maps. You can still enter locations manually.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Search Bar */}
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                onGetCurrentLocation={getCurrentLocation}
                isSearching={isSearching}
                isGettingLocation={isGettingLocation}
                placeholder={placeholder}
                disabled={!isLoaded}
              />

              {/* Map and Results Grid - Mobile optimized layout */}
              <div className="flex min-h-64 flex-1 flex-col gap-3 sm:grid sm:min-h-0 sm:grid-cols-2 sm:gap-4">
                {/* Map - Smaller on mobile, equal on desktop */}
                <div className="h-[clamp(100px,18dvh,180px)] shrink-0 overflow-hidden rounded-none border border-line-dark bg-void sm:h-full sm:min-h-0">
                  <MapView
                    results={results}
                    selectedLocation={selectedLocation}
                    userLocation={userLocation}
                    onSelectLocation={selectLocation}
                    isLoaded={isLoaded}
                  />
                </div>

                {/* Results List - Scrollable on mobile */}
                <div className="min-h-32 min-w-0 flex-1 overflow-hidden sm:min-h-0">
                  <ResultsList
                    results={results}
                    recentLocations={recentLocations}
                    selectedLocation={selectedLocation}
                    onSelectLocation={selectLocation}
                    isSearching={isSearching}
                    error={error}
                    showRecent={!searchQuery}
                  />
                </div>
              </div>
            </div>

            {/* Footer - Safe area padding for mobile */}
            <div className="flex shrink-0 flex-col items-stretch justify-between gap-3 border-t border-line-dark bg-void px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:px-8">
              {/* Selected location preview - Hidden on very small screens */}
              <div className="hidden sm:block flex-1 min-w-0">
                {selectedLocation ? (
                  <p className="truncate text-sm text-bone">
                    {selectedLocation.name}
                  </p>
                ) : (
                  <p className="text-sm text-bone-2">
                    Select a location from the list or map
                  </p>
                )}
              </div>

              {/* Actions - Full width buttons on mobile */}
              <div className="flex items-center gap-2 sm:gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    "flex-1 rounded-none border border-line-dark bg-surface-2 px-4 py-3 text-sm font-medium sm:flex-none sm:py-2",
                    "text-bone hover:border-bone/40 hover:bg-surface-3",
                    "transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
                    "min-h-[44px]"
                  )}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={!selectedLocation}
                  className={cn(
                    "cta-ember cta-shape-leaf flex flex-1 items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold sm:flex-none sm:py-2",
                    "transition-colors duration-150 motion-reduce:transition-none",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
                    "disabled:cursor-not-allowed disabled:border-dashed",
                    "min-h-[44px]"
                  )}
                  aria-label="Confirm selection"
                >
                  <Check className="h-4 w-4" />
                  Confirm
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}

export default LocationPickerModal;

