/**
 * SearchBar Component
 * 
 * Search input with debouncing and "Use Current Location" button.
 * Part of the LocationPickerModal.
 */

import { Search, MapPin, Loader2, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onGetCurrentLocation: () => void;
  isSearching: boolean;
  isGettingLocation: boolean;
  placeholder: string;
  disabled?: boolean;
}

export function SearchBar({
  value,
  onChange,
  onGetCurrentLocation,
  isSearching,
  isGettingLocation,
  placeholder,
  disabled,
}: SearchBarProps) {
  return (
    <div className="min-w-0 space-y-3">
      {/* Search Input - Touch optimized */}
      <div className="relative bg-paper text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]">
        <div className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-2">
          {isSearching ? (
            <Loader2 className="h-5 w-5 motion-safe:animate-spin" />
          ) : (
            <Search className="h-5 w-5" />
          )}
        </div>
        
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            "w-full min-w-0 rounded-none border border-line-light bg-paper [color-scheme:light]",
            "pl-12 pr-14 py-3.5 text-base sm:text-sm text-ink placeholder:text-ink-2",
            "focus:border-ember focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
            "transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed",
            "min-h-[48px]", // Touch-friendly height
            disabled && "cursor-not-allowed"
          )}
          aria-label="Search for locations"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          enterKeyHint="search"
        />
        
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className={cn(
              "absolute right-2 top-1/2 -translate-y-1/2",
              "rounded-none p-2 text-ink-2 hover:bg-paper-3 hover:text-ink active:bg-paper-2 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-ember",
              "min-w-[44px] min-h-[44px] flex items-center justify-center"
            )}
            aria-label="Clear search"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Use Current Location Button - Touch optimized */}
      <button
        type="button"
        onClick={onGetCurrentLocation}
        disabled={disabled || isGettingLocation}
        className={cn(
          "flex w-full items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-4 py-3 sm:w-auto",
          "text-sm text-bone hover:border-bone/40 hover:bg-surface-3",
          "active:bg-void transition-colors duration-150 motion-reduce:transition-none disabled:border-dashed",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember",
          "min-h-[44px] justify-center sm:justify-start",
          (disabled || isGettingLocation) && "cursor-not-allowed"
        )}
        aria-label="Use my current location"
      >
        {isGettingLocation ? (
          <Loader2 className="h-5 w-5 motion-safe:animate-spin" />
        ) : (
          <MapPin className="h-5 w-5" />
        )}
        <span className="font-medium">
          {isGettingLocation ? 'Getting location...' : 'Use my current location'}
        </span>
      </button>
    </div>
  );
}

