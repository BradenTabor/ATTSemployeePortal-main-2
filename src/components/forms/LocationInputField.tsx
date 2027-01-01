/**
 * LocationInputField Component
 *
 * Enhanced input field with map picker button for selecting
 * hospitals and clinics from Google Maps.
 */

import { lazy, Suspense, useState } from 'react';
import { MapPin, Map } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { LocationType } from '../../types/location.types';

// The picker pulls in @react-google-maps/api (~31 KB) and, on mount, injects
// the Google Maps script itself. Fetch it only when the user actually opens the
// map — most JSA submissions type the hospital name and never touch it.
const LocationPickerModal = lazy(() =>
  import('./LocationPickerModal').then((m) => ({ default: m.LocationPickerModal }))
);

interface LocationInputFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  locationType: LocationType;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function LocationInputField({
  label,
  value,
  onChange,
  locationType,
  placeholder,
  required,
  className,
}: LocationInputFieldProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpenModal = () => {
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleSelectLocation = (location: { formattedValue: string }) => {
    onChange(location.formattedValue);
    setIsModalOpen(false);
  };

  return (
    <>
      <div className={cn("min-w-0 bg-paper text-ink [--canopy-disabled-text:var(--ink-2)]", className)}>
        <label className="block text-xs font-medium text-ink mb-1 uppercase font-mono tracking-[0.14em]">
          {label}
          {required && <span className="text-ember ml-0.5">*</span>}
        </label>
        <div className="relative flex gap-2">
          {/* Input field */}
          <div className="relative min-w-0 flex-1">
            <MapPin aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              required={required}
              className={cn(
                "w-full min-h-11 min-w-0 rounded-none border border-line-light bg-paper px-3 py-2.5 text-base sm:text-sm text-ink",
                "placeholder:text-ink-2 focus-visible:outline-none focus-visible:ring-1",
                "focus-visible:ring-ember focus-visible:border-ember transition-colors motion-reduce:transition-none",
                "pl-9"
              )}
            />
          </div>

          {/* Map picker button */}
          <button
            type="button"
            onClick={handleOpenModal}
            className={cn(
              "flex items-center justify-center",
              "w-11 h-11 min-w-[44px] min-h-[44px]", // 44x44px touch target
              "rounded-none border border-line-light bg-paper",
              "text-ink-2 hover:text-ink",
              "hover:bg-paper-3 hover:border-ink",
              "transition-colors motion-reduce:transition-none duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember"
            )}
            aria-label={`Open map to select ${locationType}`}
            title={`Search for ${locationType} on map`}
          >
            <Map aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">
          Type manually or click the map icon to search
        </p>
      </div>

      {/* Location Picker Modal — chunk + Maps script load on first open */}
      {isModalOpen && (
        <Suspense fallback={null}>
          <LocationPickerModal
            isOpen={isModalOpen}
            onClose={handleCloseModal}
            onSelect={handleSelectLocation}
            locationType={locationType}
          />
        </Suspense>
      )}
    </>
  );
}

