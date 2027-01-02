/**
 * ResultsList Component
 * 
 * Scrollable list of search results with keyboard navigation.
 * Part of the LocationPickerModal.
 */

import { useRef, useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { MapPin, Star, Clock, Building2, MapPinOff, Search, ArrowUp } from 'lucide-react';
import { cn } from '../../../lib/utils';
import type { PlaceLocation } from '../../../types/location.types';

interface ResultsListProps {
  results: PlaceLocation[];
  recentLocations: PlaceLocation[];
  selectedLocation: PlaceLocation | null;
  onSelectLocation: (location: PlaceLocation) => void;
  isSearching: boolean;
  error: string | null;
  showRecent: boolean;
}

// Check if error is a location permission denial
function isPermissionDeniedError(error: string | null): boolean {
  return error?.toLowerCase().includes('permission denied') || false;
}

export function ResultsList({
  results,
  recentLocations,
  selectedLocation,
  onSelectLocation,
  isSearching,
  error,
  showRecent,
}: ResultsListProps) {
  const reduceMotion = useReducedMotion();
  const listRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  // Scroll selected item into view
  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [selectedLocation, reduceMotion]);

  // Show recent locations when no search
  const displayResults = showRecent && results.length === 0 && !error
    ? recentLocations
    : results;

  const isShowingRecent = showRecent && results.length === 0 && recentLocations.length > 0 && !error;

  if (isSearching) {
    return (
      <div className="flex h-full min-h-36 flex-1 items-center justify-center border border-line-light bg-paper px-4 py-8" role="status">
        <div className="w-full space-y-3 text-ink-2">
          <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
            <div className="h-10 border border-line-light bg-paper-3" />
            <div className="h-10 border border-line-light bg-paper-2" />
          </div>
          <p className="type-instrument text-center">Searching...</p>
        </div>
      </div>
    );
  }

  // Special handling for permission denied errors - more helpful UX
  if (error && isPermissionDeniedError(error)) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col items-center gap-4 overflow-y-auto border border-line-light bg-paper px-4 py-6 text-ink" role="alert">
        {/* Permission denied notice */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="relative">
            <div className="border border-danger/40 bg-paper-2 p-3">
              <MapPinOff className="h-6 w-6 text-[#AD232A]" />
            </div>
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium text-ink">Location Access Blocked</p>
            <p className="max-w-[200px] text-sm text-ink-2">
              Enable in browser settings or search below
            </p>
          </div>
        </div>

        {/* Search prompt */}
        <div className="flex flex-col items-center gap-2 mt-2">
          <div className="flex items-center gap-2 border border-line-light bg-paper-2 px-4 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-ink-2" />
            <span className="text-sm font-medium text-ink">
              Search for a hospital or clinic
            </span>
          </div>
          <ArrowUp className="h-4 w-4 text-ink-2" />
          <p className="type-instrument text-center text-ink-2">
            Type above to search
          </p>
        </div>
      </div>
    );
  }

  // Standard error display
  if (error) {
    return (
      <div className="flex h-full min-h-0 flex-1 items-center justify-center overflow-y-auto border border-danger/40 bg-paper py-8" role="alert">
        <div className="flex flex-col items-center gap-2 text-center px-4">
          <MapPin className="h-8 w-8 text-[#AD232A]" />
          <p className="break-words text-sm text-[#AD232A]">{error}</p>
        </div>
      </div>
    );
  }

  if (displayResults.length === 0) {
    return (
      <div className="flex h-full min-h-0 flex-1 items-center justify-center overflow-y-auto border border-line-light bg-paper py-8">
        <div className="flex flex-col items-center gap-2 text-center px-4">
          <Building2 className="h-8 w-8 text-ink-2" />
          <p className="text-sm text-ink-2">
            Search for a location above or use your current location
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      className={cn(
        "h-full min-w-0 space-y-2 overflow-y-auto bg-surface-1 pr-1",
        "overscroll-contain", // Prevent scroll chaining
        "[-webkit-overflow-scrolling:touch]" // Smooth scroll on iOS
      )}
      role="listbox"
      aria-label="Location search results"
    >
      {isShowingRecent && (
        <p className="type-instrument px-2 py-2 text-bone-2">
          Recent Selections
        </p>
      )}
      
      {displayResults.map((location, index) => {
        const isSelected = selectedLocation?.placeId === location.placeId;
        
        return (
          <button
            key={location.placeId || index}
            ref={isSelected ? selectedRef : null}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => onSelectLocation(location)}
            className={cn(
              "w-full min-w-0 rounded-none border p-3 text-left transition-colors duration-150 motion-reduce:transition-none",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
              "hover:border-ember/60 active:border-ember",
              "min-h-[56px]", // Touch-friendly minimum height
              isSelected
                ? "border-ember bg-ember/10 text-ember"
                : "border-line-light bg-paper text-ink hover:bg-paper-2"
            )}
          >
            <div className="flex items-start gap-3">
              <div className={cn(
                "mt-0.5 shrink-0 border p-2",
                isSelected ? "border-ember/40" : "border-line-light bg-paper-2"
              )}>
                <MapPin className={cn(
                  "h-5 w-5 sm:h-4 sm:w-4",
                  isSelected ? "text-ember" : "text-ink-2"
                )} />
              </div>
              
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "font-medium text-sm truncate",
                  isSelected ? "text-ember" : "text-ink"
                )}>
                  {location.name}
                </p>
                <p className={cn("mt-1 break-words text-sm", isSelected ? "text-bone-2" : "text-ink-2")}>
                  {location.address}
                </p>
                
                {/* Additional info */}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {location.rating && (
                    <span className={cn("flex items-center gap-1 font-mono text-[11px]", isSelected ? "text-bone-2" : "text-ink-2")}>
                      <Star className="h-3.5 w-3.5 sm:h-3 sm:w-3 fill-current" />
                      {location.rating.toFixed(1)}
                    </span>
                  )}
                  {location.isOpen !== undefined && (
                    <span className={cn(
                      "flex items-center gap-1 border px-1.5 py-1 font-mono text-[11px]",
                      isSelected ? "border-line-dark text-bone" : "border-line-light text-ink"
                    )}>
                      <Clock className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0 rounded-full", location.isOpen ? "bg-verdant-500" : "bg-danger")} />
                      {location.isOpen ? 'Open' : 'Closed'}
                    </span>
                  )}
                </div>
              </div>
              
              {isSelected && (
                <div className="flex-shrink-0 self-center">
                  <div className="h-2.5 w-2.5 border border-ember" />
                </div>
              )}
            </div>
          </button>
        );
      })}
      
      {/* Aria live region for screen readers */}
      <div className="sr-only" aria-live="polite">
        {displayResults.length} results found
      </div>
    </div>
  );
}

