/**
 * Admin Work Sites Management Page
 * 
 * Manage GPS-enabled work sites for the Safety Forecast feature.
 * Sites are used to fetch location-specific weather data.
 */

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { GoogleMap, Marker } from "@react-google-maps/api";
import { 
  MapPin, 
  Search, 
  Plus, 
  Pencil, 
  Trash2, 
  X, 
  Check, 
  MapPinOff,
  Navigation,
  Loader2,
  RefreshCw,
  CloudSun,
  Building2,
  Crosshair,
  Map
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { toast } from "../../lib/toast";
import { logger } from "../../lib/logger";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useGoogleMaps, darkMapStyles } from "../../hooks/useGoogleMaps";
import { Z } from "@/lib/zIndex";

const PRIMARY_BUTTON = "cta-ember rounded-none inline-flex min-h-11 items-center justify-center gap-2 border px-4 py-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:bg-transparent motion-reduce:transition-none";
const SECONDARY_BUTTON = "cta-paper rounded-none inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:bg-transparent motion-reduce:transition-none";
const FIELD = "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-sm text-ink placeholder:text-ink-2 focus-visible:border-ember focus-visible:outline-ember [color-scheme:light]";
const LABEL = "type-instrument mb-1.5 block text-ink-2";
const PAPER_FRAME = "relative rounded-none border border-line-light bg-paper text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";
const STATUS_BUTTON = "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-none border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-ember motion-reduce:transition-none";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function SiteListSkeleton() {
  return (
    <div role="status" aria-label="Loading work sites" className="relative border border-line-dark bg-surface-1 text-bone lg:p-4">
      <FrameTicks />
      <span className="sr-only">Loading work sites</span>
      <div aria-hidden="true" className="space-y-3 lg:space-y-0 lg:divide-y lg:divide-line-dark">
        <div className="hidden h-12 items-center gap-12 bg-surface-2 px-3 lg:flex">
          <span className="h-3 w-20 bg-bone/15" />
          <span className="h-3 w-24 bg-bone/10" />
          <span className="h-3 w-28 bg-bone/10" />
        </div>
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex min-h-[208px] flex-col justify-between gap-3 border border-line-dark bg-surface-2 p-4 lg:min-h-[69px] lg:flex-row lg:items-center lg:border-0 lg:bg-transparent lg:px-0 lg:py-3">
            <div className="h-5 w-32 bg-bone/15" />
            <div className="h-4 w-40 max-w-full bg-bone/10" />
            <div className="h-4 w-28 bg-bone/10" />
            <div className="h-11 w-24 bg-bone/15" />
          </div>
        ))}
      </div>
    </div>
  );
}

interface WorkSite {
  id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  region: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface WorkSiteFormData {
  name: string;
  address: string;
  latitude: string;
  longitude: string;
}


// Default center for DFW area
const DFW_CENTER = { lat: 32.7767, lng: -96.7970 };

// Google Maps container style for the preview
const mapContainerStyle = {
  width: '100%',
  height: '200px',
  borderRadius: '0px',
};

// Map options for dark theme - clickableIcons enables POI clicks
const mapOptions: google.maps.MapOptions = {
  disableDefaultUI: true,
  zoomControl: true,
  styles: darkMapStyles,
  gestureHandling: 'cooperative',
  clickableIcons: true, // Allow clicking on POIs (businesses, landmarks)
};

// Place prediction type
interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

// Format coordinates for display
function formatCoords(lat: number, lon: number): string {
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

// Empty state component
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className={`${PAPER_FRAME} flex flex-col items-start justify-center px-5 py-8 sm:px-8 sm:py-10`}>
      <FrameTicks />
      <MapPinOff aria-hidden="true" className="mb-4 h-8 w-8 text-ink-2" />
      <h3 className="type-novel mb-2 text-2xl">No Work Sites Yet</h3>
      <p className="mb-6 max-w-md text-sm leading-relaxed text-ink-2">
        Add work sites with GPS coordinates to enable location-specific weather forecasting 
        in your daily Safety Forecast emails.
      </p>
      <button
        onClick={onAdd}
        className={PRIMARY_BUTTON}
      >
        <Plus aria-hidden="true" className="w-4 h-4" />
        Add First Site
      </button>
    </div>
  );
}

// Site card for mobile view
function MobileSiteCard({ 
  site, 
  onEdit, 
  onToggleActive, 
  onDelete 
}: { 
  site: WorkSite; 
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className={`${PAPER_FRAME} anim-lift min-h-[208px] min-w-0 p-4`}
    >
      <FrameTicks />
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <MapPin aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-ink-2" />
          <div className="min-w-0">
            <h4 className="break-words text-base font-semibold leading-snug">{site.name}</h4>
          </div>
        </div>
        <button
          onClick={onToggleActive}
          aria-pressed={site.is_active}
          className={`${STATUS_BUTTON} ${
            site.is_active
              ? 'border-ember bg-ember/10 text-ember hover:bg-ember/15'
              : 'border-line-light bg-transparent text-ink-2 hover:bg-paper-3'
          }`}
        >
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${site.is_active ? 'bg-verdant-500' : 'bg-ink-3'}`} />
          {site.is_active ? 'Active' : 'Inactive'}
        </button>
      </div>

      {site.address && (
        <p className="mb-3 line-clamp-2 break-words text-sm text-ink-2">{site.address}</p>
      )}

      <div className="mb-3 flex min-w-0 items-center gap-2 font-mono text-[11px] text-ink-2">
        <Navigation aria-hidden="true" className="h-3 w-3 shrink-0" />
        <span className="break-all">{formatCoords(site.latitude, site.longitude)}</span>
      </div>

      <div className="flex items-center gap-2 border-t border-line-light pt-3">
        <button
          onClick={onEdit}
          className={`${SECONDARY_BUTTON} flex-1`}
        >
          <Pencil aria-hidden="true" className="w-3.5 h-3.5" />
          Edit
        </button>
        <button
          onClick={onDelete}
          aria-label={`Delete ${site.name}`}
          className={`${SECONDARY_BUTTON} text-danger hover:!text-danger`}
        >
          <Trash2 aria-hidden="true" className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}

// Add/Edit Modal with Google Maps Integration
function SiteFormModal({
  site,
  onSave,
  onClose,
  isLoading
}: {
  site: WorkSite | null;
  onSave: (data: WorkSiteFormData) => void;
  onClose: () => void;
  isLoading: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const handleDialogKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const controls = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [tabindex="0"]'
      );
      if (!controls?.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleDialogKey);
    return () => {
      document.removeEventListener('keydown', handleDialogKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);
  const isEdit = !!site;
  const { isLoaded, isApiKeyMissing } = useGoogleMaps();
  
  const [form, setForm] = useState<WorkSiteFormData>({
    name: site?.name || '',
    address: site?.address || '',
    latitude: site?.latitude?.toString() || '',
    longitude: site?.longitude?.toString() || '',
  });
  
  // Google Places state
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [gettingCurrentLocation, setGettingCurrentLocation] = useState(false);
  
  // Refs for Google services
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize Google services when API is loaded
  useEffect(() => {
    if (!isLoaded || isApiKeyMissing) return;
    
    const initServices = () => {
      if (window.google?.maps?.places) {
        autocompleteService.current = new window.google.maps.places.AutocompleteService();
        const div = document.createElement('div');
        placesService.current = new window.google.maps.places.PlacesService(div);
        sessionToken.current = new window.google.maps.places.AutocompleteSessionToken();
        return true;
      }
      return false;
    };

    if (!initServices()) {
      const interval = setInterval(() => {
        if (initServices()) clearInterval(interval);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [isLoaded, isApiKeyMissing]);

  // Derive if we have valid coordinates (avoids useEffect setState pattern)
  const hasValidCoordinates = useMemo(() => {
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
  }, [form.latitude, form.longitude]);

  // Current map center based on form or default
  const mapCenter = useMemo(() => {
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
    return DFW_CENTER;
  }, [form.latitude, form.longitude]);

  // Handle address input change with autocomplete
  const handleAddressChange = useCallback((value: string) => {
    setForm(prev => ({ ...prev, address: value }));
    
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }
    
    if (!value.trim() || !autocompleteService.current) {
      setPredictions([]);
      setShowPredictions(false);
      return;
    }

    setIsSearching(true);
    searchTimeout.current = setTimeout(() => {
      autocompleteService.current?.getPlacePredictions(
        {
          input: value,
          sessionToken: sessionToken.current || undefined,
          componentRestrictions: { country: 'us' },
        },
        (results, status) => {
          setIsSearching(false);
          if (status === window.google.maps.places.PlacesServiceStatus.OK && results) {
            setPredictions(results.slice(0, 5) as PlacePrediction[]);
            setShowPredictions(true);
          } else {
            setPredictions([]);
            setShowPredictions(false);
          }
        }
      );
    }, 300);
  }, []);

  // Handle selecting a prediction
  const handleSelectPrediction = useCallback((prediction: PlacePrediction) => {
    setShowPredictions(false);
    setPredictions([]);
    setForm(prev => ({ ...prev, address: prediction.description }));

    // Get place details for coordinates
    if (!placesService.current) return;
    
    setIsSearching(true);
    placesService.current.getDetails(
      {
        placeId: prediction.place_id,
        fields: ['geometry', 'formatted_address', 'name'],
        sessionToken: sessionToken.current || undefined,
      },
      (place, status) => {
        setIsSearching(false);
        if (status === window.google.maps.places.PlacesServiceStatus.OK && place?.geometry?.location) {
          const lat = place.geometry.location.lat();
          const lng = place.geometry.location.lng();
          
          setForm(prev => ({
            ...prev,
            address: place.formatted_address || prediction.description,
            latitude: lat.toFixed(6),
            longitude: lng.toFixed(6),
            // Auto-fill name if empty
            name: prev.name || place.name || prediction.structured_formatting.main_text || '',
          }));
          
          setShowMap(true);
          toast.success('Location found! Coordinates auto-filled.');
          
          // Reset session token
          sessionToken.current = new window.google.maps.places.AutocompleteSessionToken();
        } else {
          toast.error('Could not get location details');
        }
      }
    );
  }, []);

  // Get current location
  const handleGetCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported');
      return;
    }

    setGettingCurrentLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        
        setForm(prev => ({
          ...prev,
          latitude: lat.toFixed(6),
          longitude: lng.toFixed(6),
        }));
        setShowMap(true);
        setGettingCurrentLocation(false);
        toast.success('Current location captured!');
        
        // Reverse geocode to get address
        if (window.google?.maps) {
          const geocoder = new window.google.maps.Geocoder();
          geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === 'OK' && results?.[0]) {
              setForm(prev => ({
                ...prev,
                address: results[0].formatted_address,
              }));
            }
          });
        }
      },
      (error) => {
        setGettingCurrentLocation(false);
        logger.error('[Location] Error:', error);
        toast.error('Could not get location. Check permissions.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  // Handle map click to set coordinates - supports both POI clicks and arbitrary clicks
  const handleMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (!e.latLng) return;
    
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    
    // Check if a Place of Interest (POI) was clicked
    // The placeId property exists when clicking on a business/landmark on the map
    const placeId = (e as google.maps.MapMouseEvent & { placeId?: string }).placeId;
    
    if (placeId && placesService.current) {
      // User clicked on a POI - fetch full place details
      setIsSearching(true);
      placesService.current.getDetails(
        {
          placeId: placeId,
          fields: ['geometry', 'formatted_address', 'name', 'types'],
        },
        (place, status) => {
          setIsSearching(false);
          if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
            const placeLat = place.geometry?.location?.lat() || lat;
            const placeLng = place.geometry?.location?.lng() || lng;
            
            setForm(prev => ({
              ...prev,
              name: prev.name || place.name || '',
              address: place.formatted_address || '',
              latitude: placeLat.toFixed(6),
              longitude: placeLng.toFixed(6),
            }));
            
            toast.success(`Selected: ${place.name || 'Location'}`);
          } else {
            // Fallback to just using coordinates
            setForm(prev => ({
              ...prev,
              latitude: lat.toFixed(6),
              longitude: lng.toFixed(6),
            }));
          }
        }
      );
      return;
    }
    
    // No POI clicked - use coordinates directly and reverse geocode
    setForm(prev => ({
      ...prev,
      latitude: lat.toFixed(6),
      longitude: lng.toFixed(6),
    }));
    
    // Reverse geocode to get address
    if (window.google?.maps) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results?.[0]) {
          setForm(prev => ({
            ...prev,
            address: results[0].formatted_address,
          }));
          toast.success('Location set from map');
        }
      });
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.name.trim()) {
      toast.error('Site name is required');
      return;
    }
    if (!form.latitude || !form.longitude) {
      toast.error('Coordinates are required');
      return;
    }

    onSave(form);
  };

  // Close predictions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowPredictions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return createPortal(
    <motion.div style={{ zIndex: Z.modal }}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
      className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-3 sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
        onClick={(e) => e.stopPropagation()}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="work-site-form-title"
        tabIndex={-1}
        className={`${PAPER_FRAME} my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto shadow-[0_24px_80px_rgba(0,0,0,0.55)]`}
      >
        <FrameTicks />
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-bone/20 bg-surface-1 px-4 py-4 text-bone sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-bone/20 bg-surface-2">
              {isEdit ? <Pencil aria-hidden="true" className="h-5 w-5 text-bone" /> : <Plus aria-hidden="true" className="h-5 w-5 text-bone" />}
            </div>
            <div>
              <h3 id="work-site-form-title" className="type-novel text-xl text-bone">{isEdit ? 'Edit Work Site' : 'Add Work Site'}</h3>
              <p className="mt-1 text-xs text-bone-2">
                {isLoaded && !isApiKeyMissing ? 'Search or click map to set location' : 'Enter GPS coordinates'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="cta-ink rounded-none inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-bone/20 text-bone focus-visible:outline-ember"
            aria-label="Close work site form"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
          {/* Name */}
          <div>
            <label htmlFor="work-site-name" className={LABEL}>Site Name *</label>
            <input
              id="work-site-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Dallas Main Yard"
              className={FIELD}
            />
          </div>

          {/* Address with Google Places Autocomplete */}
          <div className="relative" ref={inputRef}>
            <label htmlFor="work-site-address" className={LABEL}>
              Address
              {isLoaded && !isApiKeyMissing && (
                <span className="ml-2 inline-block text-ink-2">(Google Maps enabled)</span>
              )}
            </label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  id="work-site-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => handleAddressChange(e.target.value)}
                  onFocus={() => predictions.length > 0 && setShowPredictions(true)}
                  placeholder="Start typing to search..."
                  className={`${FIELD} pr-10`}
                />
                {isSearching && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin text-ink-2 motion-reduce:animate-none" />
                  </div>
                )}
                
                {/* Predictions dropdown */}
                <AnimatePresence>
                  {showPredictions && predictions.length > 0 && (
                    <motion.div style={{ zIndex: Z.dropdown }}
                      key="address-predictions"
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.12 }}
                      className="absolute left-0 right-0 top-full mt-1 overflow-hidden rounded-none border border-line-light bg-paper text-ink shadow-lg"
                    >
                      {predictions.map((prediction) => (
                        <button
                          key={prediction.place_id}
                          type="button"
                          onClick={() => handleSelectPrediction(prediction)}
                          className="flex min-h-11 w-full items-start gap-2 border-b border-line-light px-3 py-3 text-left transition-colors last:border-0 hover:bg-paper-3 focus-visible:bg-paper-3 focus-visible:outline-ember motion-reduce:transition-none"
                        >
                          <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" />
                          <div className="min-w-0">
                            <p className="break-words text-sm font-medium text-ink">
                              {prediction.structured_formatting.main_text}
                            </p>
                            <p className="break-words text-xs text-ink-2">
                              {prediction.structured_formatting.secondary_text}
                            </p>
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              {/* Current location button */}
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={gettingCurrentLocation}
                className={`${SECONDARY_BUTTON} shrink-0`}
                title="Use current location"
              >
                {gettingCurrentLocation ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Crosshair aria-hidden="true" className="w-4 h-4" />
                )}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-ink-2">
              {isLoaded && !isApiKeyMissing 
                ? 'Type to search or use current location' 
                : 'Enter address manually'}
            </p>
          </div>

          {/* Map Preview */}
          {isLoaded && !isApiKeyMissing && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="type-instrument flex items-center gap-1.5 text-ink-2">
                  <Map aria-hidden="true" className="w-3.5 h-3.5 text-blueprint" />
                  Map Preview
                </label>
                {!showMap && !hasValidCoordinates && (
                  <button
                    type="button"
                    onClick={() => setShowMap(true)}
                    className={SECONDARY_BUTTON}
                  >
                    Show map
                  </button>
                )}
              </div>
              
              <AnimatePresence>
                {(showMap || hasValidCoordinates) && (
                  <motion.div
                    key="map-preview"
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className="relative overflow-hidden rounded-none border border-bone/20 bg-surface-1 text-bone"
                  >
                    <GoogleMap
                      mapContainerStyle={mapContainerStyle}
                      center={mapCenter}
                      zoom={14}
                      options={mapOptions}
                      onClick={handleMapClick}
                    >
                      {form.latitude && form.longitude && (
                        <Marker
                          position={{
                            lat: parseFloat(form.latitude),
                            lng: parseFloat(form.longitude),
                          }}
                          icon={{
                            path: google.maps.SymbolPath.CIRCLE,
                            scale: 10,
                            fillColor: '#00A1FF',
                            fillOpacity: 1,
                            strokeColor: '#040605',
                            strokeWeight: 2,
                          }}
                        />
                      )}
                    </GoogleMap>
                    <FrameTicks />
                    <p className="border-t border-bone/20 bg-surface-1 px-3 py-2 text-center text-xs text-bone-2">
                      Click a place or anywhere on the map to auto-fill location
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Coordinates */}
          <div className="grid min-w-0 grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="work-site-latitude" className={LABEL}>Latitude *</label>
              <input
                id="work-site-latitude"
                type="text"
                value={form.latitude}
                onChange={(e) => setForm(prev => ({ ...prev, latitude: e.target.value }))}
                placeholder="32.7767"
                className={`${FIELD} font-mono`}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="work-site-longitude" className={LABEL}>Longitude *</label>
              <input
                id="work-site-longitude"
                type="text"
                value={form.longitude}
                onChange={(e) => setForm(prev => ({ ...prev, longitude: e.target.value }))}
                placeholder="-96.7970"
                className={`${FIELD} font-mono`}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`${SECONDARY_BUTTON} flex-1`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className={`${PRIMARY_BUTTON} flex-1`}
            >
              {isLoading ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <>
                  <Check aria-hidden="true" className="w-4 h-4" />
                  {isEdit ? 'Save Changes' : 'Add Site'}
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>,
    document.body
  );
}

export default function AdminWorkSites() {
  const { role } = useAuth();
  const isAdmin = role === "admin";

  const [sites, setSites] = useState<WorkSite[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  
  const [showModal, setShowModal] = useState(false);
  const [editingSite, setEditingSite] = useState<WorkSite | null>(null);
  const [saving, setSaving] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  // Fetch sites
  const fetchSites = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('work_sites')
        .select('*')
        .order('name');

      if (error) throw error;
      setSites(data || []);
    } catch (error) {
      logger.error('[AdminWorkSites] Failed to fetch:', error);
      toast.error('Failed to load work sites');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSites();
  }, [fetchSites]);

  // Filter sites
  const filteredSites = useMemo(() => {
    let result = sites;
    
    if (!showInactive) {
      result = result.filter(s => s.is_active);
    }
    
    if (debouncedSearch) {
      const query = debouncedSearch.toLowerCase();
      result = result.filter(s => 
        s.name.toLowerCase().includes(query) ||
        s.address?.toLowerCase().includes(query)
      );
    }
    
    return result;
  }, [sites, debouncedSearch, showInactive]);

  // Save site (add or update)
  const handleSave = async (formData: WorkSiteFormData) => {
    setSaving(true);
    try {
      const siteData = {
        name: formData.name.trim(),
        address: formData.address.trim() || null,
        latitude: parseFloat(formData.latitude),
        longitude: parseFloat(formData.longitude),
      };

      if (editingSite) {
        // Update
        const { error } = await supabase
          .from('work_sites')
          .update(siteData)
          .eq('id', editingSite.id);
        
        if (error) throw error;
        toast.success('Site updated successfully');
      } else {
        // Insert
        const { error } = await supabase
          .from('work_sites')
          .insert([{ ...siteData, is_active: true }]);
        
        if (error) throw error;
        toast.success('Site added successfully');
      }

      setShowModal(false);
      setEditingSite(null);
      fetchSites();
    } catch (error) {
      logger.error('[AdminWorkSites] Save failed:', error);
      toast.error('Failed to save site');
    } finally {
      setSaving(false);
    }
  };

  // Toggle active status
  const handleToggleActive = async (site: WorkSite) => {
    try {
      const { error } = await supabase
        .from('work_sites')
        .update({ is_active: !site.is_active })
        .eq('id', site.id);

      if (error) throw error;
      toast.success(site.is_active ? 'Site deactivated' : 'Site activated');
      fetchSites();
    } catch (error) {
      logger.error('[AdminWorkSites] Toggle failed:', error);
      toast.error('Failed to update site');
    }
  };

  // Delete site
  const handleDelete = async (site: WorkSite) => {
    if (!confirm(`Are you sure you want to delete "${site.name}"?`)) return;

    try {
      const { error } = await supabase
        .from('work_sites')
        .delete()
        .eq('id', site.id);

      if (error) throw error;
      toast.success('Site deleted');
      fetchSites();
    } catch (error) {
      logger.error('[AdminWorkSites] Delete failed:', error);
      toast.error('Failed to delete site');
    }
  };

  // Authorization check
  if (!isAdmin) {
    return (
      <DashboardLayout title="Work Sites">
        <div role="alert" className="relative mx-auto mt-6 max-w-xl border border-danger/40 bg-surface-1 p-6 text-sm text-bone">
          <FrameTicks />
          You do not have permission to view this page.
        </div>
      </DashboardLayout>
    );
  }

  const activeCount = sites.filter(s => s.is_active).length;

  return (
    <DashboardLayout title="Work Sites" pageHeading>
      <div className="w-full min-w-0 space-y-4 bg-void py-3 text-bone sm:space-y-6 sm:py-6">
        {/* Header */}
        <header className="relative border border-line-dark bg-surface-1 p-4 sm:p-6">
          <FrameTicks />
          <div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="type-instrument mb-3 flex items-center gap-2 text-bone-2">
                <Building2 aria-hidden="true" className="h-3.5 w-3.5" />
                Field operations / Locations
              </p>
              <h1 className="type-novel text-[clamp(2rem,7vw,3.5rem)] text-bone">
                Work <span className="type-editorial-alt">Sites</span>
              </h1>
              <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-bone-2">
                <CloudSun aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-blueprint" />
                <span>{activeCount} active site{activeCount !== 1 ? 's' : ''} for weather forecasting</span>
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
              <button
                onClick={() => {
                  setEditingSite(null);
                  setShowModal(true);
                }}
                className={`${PRIMARY_BUTTON} flex-1 whitespace-nowrap sm:flex-none`}
              >
                <Plus aria-hidden="true" className="w-4 h-4" />
                Add Site
              </button>
              <button
                onClick={fetchSites}
                aria-label="Refresh work sites"
                className={`${SECONDARY_BUTTON} flex-1 whitespace-nowrap sm:flex-none`}
              >
                <RefreshCw aria-hidden="true" className="w-4 h-4" />
                Refresh
              </button>
            </div>
          </div>
          <dl className="anim-stagger mt-4 grid grid-cols-2 border-t border-line-dark pt-4 sm:mt-6 sm:pt-5">
            <div className="min-w-0 border-r border-line-dark pr-4">
              <dt className="type-instrument text-bone-2">Active sites</dt>
              <dd className="type-numeric mt-2 min-h-8 text-[clamp(1.5rem,4vw,2.25rem)] sm:min-h-9">
                {loading ? <span aria-label="Loading" className="block h-8 w-16 bg-surface-2 sm:h-9" /> : activeCount}
              </dd>
            </div>
            <div className="min-w-0 pl-4 sm:pl-6">
              <dt className="type-instrument text-bone-2">All sites</dt>
              <dd className="type-numeric mt-2 min-h-8 text-[clamp(1.5rem,4vw,2.25rem)] sm:min-h-9">
                {loading ? <span aria-label="Loading" className="block h-8 w-16 bg-surface-2 sm:h-9" /> : sites.length}
              </dd>
            </div>
          </dl>
        </header>

        {/* Search & Filters */}
        <div className={`${PAPER_FRAME} flex min-w-0 flex-col gap-3 p-3 sm:flex-row sm:p-4`}>
          <FrameTicks />
          <div className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              aria-label="Search sites"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sites..."
              className={`${FIELD} pl-10 pr-4`}
            />
          </div>
          
          <div className="flex shrink-0 gap-2">
            <button
              onClick={() => setShowInactive(!showInactive)}
              aria-pressed={showInactive}
              className={`rounded-none min-h-11 flex-1 whitespace-nowrap border px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-ember motion-reduce:transition-none ${
                showInactive
                  ? 'border-ember bg-ember/10 text-ember hover:bg-ember/15'
                  : 'border-line-light bg-paper text-ink hover:bg-paper-3'
              }`}
            >
              {showInactive ? 'Hide' : 'Show'} Inactive
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <SiteListSkeleton />
        ) : filteredSites.length === 0 && !debouncedSearch ? (
          <EmptyState onAdd={() => setShowModal(true)} />
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="anim-stagger min-w-0 space-y-3 lg:hidden">
              <AnimatePresence>
                {filteredSites.map((site) => (
                  <MobileSiteCard
                    key={site.id}
                    site={site}
                    onEdit={() => {
                      setEditingSite(site);
                      setShowModal(true);
                    }}
                    onToggleActive={() => handleToggleActive(site)}
                    onDelete={() => handleDelete(site)}
                  />
                ))}
              </AnimatePresence>
            </div>

            {/* Desktop Table */}
            <div className={`${PAPER_FRAME} hidden lg:block`}>
              <FrameTicks />
              <table className="w-full table-fixed text-ink">
                <thead className="border-b border-line-light bg-paper-2">
                  <tr className="type-instrument text-left text-ink-2">
                    <th scope="col" className="w-[22%] px-4 py-4 font-medium">Site</th>
                    <th scope="col" className="w-[24%] px-4 py-4 font-medium">Address</th>
                    <th scope="col" className="w-[23%] px-4 py-4 font-medium">Coordinates</th>
                    <th scope="col" className="w-[16%] px-4 py-4 font-medium">Status</th>
                    <th scope="col" className="w-[15%] px-4 py-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  <AnimatePresence>
                    {filteredSites.map((site) => (
                      <motion.tr
                        key={site.id}
                        initial={false}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.12 }}
                        className="bg-paper transition-colors hover:bg-paper-2 motion-reduce:transition-none"
                      >
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-start gap-2">
                            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ink-2" />
                            <span className="min-w-0 break-words text-sm font-medium text-ink">{site.name}</span>
                          </div>
                        </td>
                        <td className="break-words px-4 py-3 text-sm text-ink-2">
                          {site.address || '—'}
                        </td>
                        <td className="break-words px-4 py-3 font-mono text-[11px] text-ink-2">
                          {formatCoords(site.latitude, site.longitude)}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            onClick={() => handleToggleActive(site)}
                            aria-pressed={site.is_active}
                            className={`${STATUS_BUTTON} ${
                              site.is_active
                                ? 'border-ember bg-ember/10 text-ember hover:bg-ember/15'
                                : 'border-line-light bg-transparent text-ink-2 hover:bg-paper-3'
                            }`}
                          >
                            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${site.is_active ? 'bg-verdant-500' : 'bg-ink-3'}`} />
                            {site.is_active ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setEditingSite(site);
                                setShowModal(true);
                              }}
                              className={SECONDARY_BUTTON}
                              title="Edit"
                              aria-label={`Edit ${site.name}`}
                            >
                              <Pencil aria-hidden="true" className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(site)}
                              className={`${SECONDARY_BUTTON} text-danger hover:!text-danger`}
                              title="Delete"
                              aria-label={`Delete ${site.name}`}
                            >
                              <Trash2 aria-hidden="true" className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {filteredSites.length === 0 && debouncedSearch && (
              <div role="status" className={`${PAPER_FRAME} p-6 text-sm sm:p-8`}>
                <FrameTicks />
                No sites match "{debouncedSearch}"
              </div>
            )}
          </>
        )}

        {/* Info Card */}
        <aside className="relative border border-line-dark bg-surface-2 p-4 text-bone sm:p-5">
          <FrameTicks />
          <div className="flex items-start gap-3">
            <CloudSun aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-blueprint" />
            <div className="space-y-2 text-sm leading-relaxed text-bone-2">
              <p className="type-instrument text-bone">How Work Sites Are Used</p>
              <p>Active work sites are included in the daily <strong>Safety Forecast</strong> email at 6:30 AM.</p>
              <p>Each site gets its own weather forecast with risk scoring based on wind, heat, and precipitation.</p>
            </div>
          </div>
        </aside>
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <SiteFormModal
            key={editingSite?.id ?? 'new-site'}
            site={editingSite}
            onSave={handleSave}
            onClose={() => {
              setShowModal(false);
              setEditingSite(null);
            }}
            isLoading={saving}
          />
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
