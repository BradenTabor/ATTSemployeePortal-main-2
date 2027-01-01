/**
 * Admin Operations Hub
 * 
 * Unified page combining Work Sites, Crews, and Job Progress Tracker.
 * Enables admins to manage all operational elements from one interface.
 */

import { useState, useMemo, useCallback, useEffect, memo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleMap, Marker } from '@react-google-maps/api';
import {
  Briefcase,
  MapPin,
  Users,
  Plus,
  Shield,
  AlertTriangle,
  Search,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  RefreshCw,
  MapPinOff,
  Crosshair,
  Map,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useJobs, useCrewMembers } from '../../hooks/jobs';
import { useCrews } from '../../hooks/useCrews';
import { useGoogleMaps, darkMapStyles } from '../../hooks/useGoogleMaps';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { calculateJobProgress } from '../../lib/jobProgressUtils';
import {
  useWorkSitesQuery,
  useWorkSitesActiveCountQuery,
  useCreateWorkSite,
  useUpdateWorkSite,
  useToggleWorkSiteActive,
  useDeleteWorkSite,
  type WorkSite,
} from '../../hooks/queries/useWorkSites';
import { toast } from '../../lib/toast';
import { JobList, JobCreationForm, JobTrackerErrorBoundary } from '../../components/jobs';
import { AdminSegmentedControl, type SegmentTab } from '../../components/admin/AdminSegmentedControl';
import { CrewManager } from '../../components/admin/CrewManager';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import TableSkeleton from '../../components/skeletons/TableSkeleton';
import type { JobFormData, JobStatus } from '../../types/jobs';

// =============================================================================
// TYPES
// =============================================================================

interface WorkSiteFormData {
  name: string;
  address: string;
  latitude: string;
  longitude: string;
}

interface PlacePrediction {
  place_id: string;
  description: string;
  structured_formatting: {
    main_text: string;
    secondary_text: string;
  };
}

// =============================================================================
// CONSTANTS
// =============================================================================

const PANEL = "relative rounded-none border border-bone/25 bg-surface-1";
const PRIMARY = "cta-ember cta-shape-leaf inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border px-4 py-2.5 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const SECONDARY = "cta-ink cta-shape-tab inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border px-3 py-2.5 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const PAPER_SECONDARY = "cta-shape-tab inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap border border-line-light bg-paper px-3 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-paper-3 active:bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const FIELD = "min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper-2 px-3 py-2.5 text-sm text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";

// Grid the tabs' immediate parent, including the shared control's inner row.
// Keep shared tab behavior; paint selection on the tab, never its inner layers.
const OPERATIONS_TABS =
  "[&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!backdrop-blur-none [&_*]:!bg-none [&_*]:!bg-transparent " +
  "max-sm:[&_div]:!w-full max-sm:[&_div]:!min-w-0 max-sm:[&_div]:!max-w-full max-sm:[&_div]:!overflow-visible " +
  "max-sm:[&_[role='tablist']]:!p-0 " +
  "max-sm:[&_div:has(>[role='tab'])]:!grid max-sm:[&_div:has(>[role='tab'])]:!grid-cols-3 " +
  "max-sm:[&_div:has(>[role='tab'])]:!gap-1 max-sm:[&_div:has(>[role='tab'])]:!p-0 " +
  "max-sm:[&_[role='tab']]:!w-full max-sm:[&_[role='tab']]:!flex-none max-sm:[&_[role='tab']_svg]:!hidden " +
  "max-sm:[&_[role='tab']_.text-xs]:!min-w-0 max-sm:[&_[role='tab']_.text-xs]:!max-w-[4ch] " +
  "max-sm:[&_[role='tab']_.text-xs]:!truncate max-sm:[&_[role='tab']_.text-xs]:!px-1 max-sm:[&_[role='tab']_.text-xs]:!text-[10px] " +
  "[&_[role='tab']]:!min-h-11 [&_[role='tab']]:!min-w-0 [&_[role='tab']]:!justify-center " +
  "max-sm:[&_[role='tab']]:!gap-1 [&_[role='tab']]:!whitespace-nowrap [&_[role='tab']]:!border " +
  "[&_[role='tab']]:!border-line-dark max-sm:[&_[role='tab']]:!px-1 [&_[role='tab']]:!py-2.5 " +
  "[&_[role='tab']]:!text-sm [&_[role='tab']]:!text-bone-2 " +
  "[&_[role='tab']:hover]:!bg-surface-3 [&_[role='tab']:hover]:!text-bone " +
  "[&_[role='tab'][aria-selected='true']]:!border-ember [&_[role='tab'][aria-selected='true']]:!bg-ember/10 " +
  "[&_[role='tab'][aria-selected='true']]:!text-ember [&_[role='tab']_*]:!text-inherit " +
  "[&_[role='tab']_*]:!border-0 [&_[role='tab']_svg]:!shrink-0 [&_[role='tab']]:focus-visible:!outline-ember " +
  "[&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transition-none";

// Scope shared job and crew presentation to this page, preserving their behavior.
const EMBEDDED_SURFACE =
  "[&_*]:!shadow-none [&_*]:!backdrop-blur-none [&_*]:!bg-none [&_*]:!rounded-none " +
  "[&_[class*='border-']]:!border-line-dark [&_[class*='bg-']]:!bg-surface-2 " +
  "[&_[class*='text-white']]:!text-bone [&_[class*='text-gray-']]:!text-bone-2 " +
  "[&_[class*='text-emerald-']]:!text-bone [&_[class*='text-green-']]:!text-bone " +
  "[&_[class*='text-[#']]:!text-bone [&_[class*='text-red-']]:!text-danger " +
  "[&_p]:!text-sm [&_.text-xs]:!text-sm [&_button]:min-h-11 [&_button]:min-w-11 " +
  "[&_button]:!whitespace-nowrap max-sm:[&_button]:!shrink-0 max-sm:[&_div:has(>button)]:!flex-wrap " +
  "[&_button]:!text-bone [&_button]:!rounded-tr-[14px] [&_input]:min-h-11 [&_select]:min-h-11 " +
  "[&_input]:!text-bone [&_select]:!text-bone [&_textarea]:!text-bone " +
  "[&_input]:placeholder:!text-bone-2 [&_button]:focus-visible:!outline-ember " +
  "[&_input]:focus-visible:!outline-ember [&_select]:focus-visible:!outline-ember " +
  "[&_button[class*='bg-gradient']]:!bg-ember [&_button[class*='bg-gradient']]:!text-void " +
  "[&_button[class*='bg-gradient']]:!rounded-[16px_4px_16px_4px] " +
  "[&_[role='tab'][aria-selected='true']]:!border-ember [&_[role='tab'][aria-selected='true']]:!text-ember " +
  "[&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transition-none";

const EMBEDDED_PAPER =
  "[&_*]:!rounded-none [&_*]:!shadow-none [&_*]:!backdrop-blur-none [&_*]:!bg-none " +
  "[&_[class*='border-']]:!border-line-light [&_[class*='bg-']]:!bg-paper-2 " +
  "[&_[class*='text-']]:!text-ink [&_p]:!text-sm [&_.text-xs]:!text-sm " +
  "[&_input]:min-h-11 [&_select]:min-h-11 [&_button]:min-h-11 [&_button]:min-w-11 " +
  "[&_button]:!rounded-tr-[14px] [&_input]:placeholder:!text-ink-2 " +
  "[&_button]:focus-visible:!outline-ember [&_input]:focus-visible:!outline-ember [&_select]:focus-visible:!outline-ember " +
  "[&_button[type='submit']]:!bg-ember [&_button[type='submit']]:!border-ember [&_button[type='submit']]:!text-void " +
  "[&_button[type='submit']]:!rounded-[16px_4px_16px_4px] " +
  "[&_[class*='text-red-']]:!text-[#A31D23] [&_*]:motion-reduce:!transform-none [&_*]:motion-reduce:!animate-none [&_*]:motion-reduce:!transition-none";

function FrameTicks({ paper = false }: { paper?: boolean }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-px !m-0 ${paper ? 'text-ink' : 'text-bone'}`}>
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

const STORAGE_KEY = 'atts:admin:operations:activeTab';
const DFW_CENTER = { lat: 32.7767, lng: -96.7970 };

const mapContainerStyle = {
  width: '100%',
  height: '180px',
  borderRadius: '0px',
};

const mapOptions: google.maps.MapOptions = {
  disableDefaultUI: true,
  zoomControl: true,
  styles: darkMapStyles,
  gestureHandling: 'cooperative',
  clickableIcons: true,
};

// =============================================================================
// TAB CONFIGURATION
// =============================================================================

function getOperationsTabs(sitesCount: number, crewsCount: number, jobsCount: number): SegmentTab[] {
  return [
    { 
      id: 'jobs', 
      label: 'Jobs', 
      shortLabel: 'Jobs',
      icon: <Briefcase className="w-4 h-4" />,
      badgeCount: jobsCount > 0 ? jobsCount : undefined,
    },
    { 
      id: 'sites', 
      label: 'Work Sites', 
      shortLabel: 'Sites',
      icon: <MapPin className="w-4 h-4" />,
      badgeCount: sitesCount > 0 ? sitesCount : undefined,
    },
    { 
      id: 'crews', 
      label: 'Crews', 
      shortLabel: 'Crews',
      icon: <Users className="w-4 h-4" />,
      badgeCount: crewsCount > 0 ? crewsCount : undefined,
    },
  ];
}

// =============================================================================
// HELPERS
// =============================================================================

function formatCoords(lat: number, lon: number): string {
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

function getPersistedTab(): string {
  if (typeof window === 'undefined') return 'jobs';
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ['jobs', 'sites', 'crews'].includes(stored)) return stored;
  } catch { /* ignore */ }
  return 'jobs';
}

function persistTab(tabId: string): void {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(STORAGE_KEY, tabId); } catch { /* ignore */ }
}

// =============================================================================
// WORK SITES COMPONENTS
// =============================================================================

function SitesEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className="flex flex-col items-center justify-center py-12 px-4"
    >
      <div className="w-14 h-14 rounded-none bg-surface-2 border border-line-dark flex items-center justify-center mb-4">
        <MapPinOff className="w-7 h-7 text-bone-2" />
      </div>
      <h3 className="text-base font-semibold text-bone-2 mb-2">No Work Sites Yet</h3>
      <p className="text-sm text-bone-2 text-center max-w-sm mb-5">
        Add GPS locations for weather-based safety forecasting.
      </p>
      <button
        type="button"
        onClick={onAdd}
        aria-label="Add first work site"
        className={PRIMARY}
      >
        <Plus className="w-4 h-4" aria-hidden />
        Add First Site
      </button>
    </motion.div>
  );
}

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
  const isEdit = !!site;
  const { isLoaded, isApiKeyMissing } = useGoogleMaps();
  
  const [form, setForm] = useState<WorkSiteFormData>({
    name: site?.name || '',
    address: site?.address || '',
    latitude: site?.latitude?.toString() || '',
    longitude: site?.longitude?.toString() || '',
  });
  
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [showPredictions, setShowPredictions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [gettingCurrentLocation, setGettingCurrentLocation] = useState(false);
  
  const autocompleteService = useRef<google.maps.places.AutocompleteService | null>(null);
  const placesService = useRef<google.maps.places.PlacesService | null>(null);
  const sessionToken = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  const hasValidCoordinates = useMemo(() => {
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
  }, [form.latitude, form.longitude]);

  const mapCenter = useMemo(() => {
    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    if (!isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
    return DFW_CENTER;
  }, [form.latitude, form.longitude]);

  const handleAddressChange = useCallback((value: string) => {
    setForm(prev => ({ ...prev, address: value }));
    
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    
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

  const handleSelectPrediction = useCallback((prediction: PlacePrediction) => {
    setShowPredictions(false);
    setPredictions([]);
    setForm(prev => ({ ...prev, address: prediction.description }));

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
            name: prev.name || place.name || prediction.structured_formatting.main_text || '',
          }));
          
          setShowMap(true);
          toast.success('Location found!');
          sessionToken.current = new window.google.maps.places.AutocompleteSessionToken();
        }
      }
    );
  }, []);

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
        toast.success('Location captured!');
        
        if (window.google?.maps) {
          const geocoder = new window.google.maps.Geocoder();
          geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === 'OK' && results?.[0]) {
              setForm(prev => ({ ...prev, address: results[0].formatted_address }));
            }
          });
        }
      },
      () => {
        setGettingCurrentLocation(false);
        toast.error('Could not get location');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const handleMapClick = useCallback((e: google.maps.MapMouseEvent) => {
    if (!e.latLng) return;
    
    const lat = e.latLng.lat();
    const lng = e.latLng.lng();
    const placeId = (e as google.maps.MapMouseEvent & { placeId?: string }).placeId;
    
    if (placeId && placesService.current) {
      setIsSearching(true);
      placesService.current.getDetails(
        { placeId, fields: ['geometry', 'formatted_address', 'name', 'types'] },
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
          }
        }
      );
      return;
    }
    
    setForm(prev => ({ ...prev, latitude: lat.toFixed(6), longitude: lng.toFixed(6) }));
    
    if (window.google?.maps) {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results?.[0]) {
          setForm(prev => ({ ...prev, address: results[0].formatted_address }));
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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowPredictions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[rgba(4,6,5,0.72)] px-5 py-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit work site' : 'Add work site'}
    >
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.15 } }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto max-h-[90dvh] w-full max-w-md overflow-y-auto overflow-x-hidden rounded-none border border-line-light bg-paper text-ink shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <FrameTicks paper />
        <div className="px-5 py-4 border-b border-line-light flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 rounded-none border border-line-light bg-paper-2 flex items-center justify-center">
              {isEdit ? <Pencil className="w-5 h-5 text-ink" /> : <Plus className="w-5 h-5 text-ink" />}
            </div>
            <div>
              <h3 className="font-semibold text-ink">{isEdit ? 'Edit Site' : 'Add Work Site'}</h3>
              <p className="text-sm text-ink-2">GPS location for forecasting</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className={PAPER_SECONDARY} aria-label="Close site form">
            <X className="w-5 h-5 text-ink-2" aria-hidden />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[70dvh] space-y-4 overflow-y-auto p-5">
          <div>
            <label className="block text-sm font-medium text-ink-2 mb-1.5">Site Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Main Yard"
              className={FIELD}
            />
          </div>

          <div className="relative" ref={inputRef}>
            <label className="block text-sm font-medium text-ink-2 mb-1.5">Address</label>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => handleAddressChange(e.target.value)}
                  onFocus={() => predictions.length > 0 && setShowPredictions(true)}
                  placeholder="Search address..."
                  className={FIELD}
                />
                {isSearching && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <Loader2 className="w-4 h-4 text-ink motion-safe:animate-spin" />
                  </div>
                )}
                
                <AnimatePresence>
                  {showPredictions && predictions.length > 0 && (
                    <motion.div
                      initial={false}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      className="absolute z-50 top-full left-0 right-0 mt-1 rounded-none border border-line-light bg-paper overflow-hidden"
                    >
                      {predictions.map((prediction) => (
                        <button
                          key={prediction.place_id}
                          type="button"
                          onClick={() => handleSelectPrediction(prediction)}
                          className={`${PAPER_SECONDARY} w-full justify-start text-left`}
                        >
                          <MapPin className="w-4 h-4 text-ink flex-shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm text-ink truncate">{prediction.structured_formatting.main_text}</p>
                            <p className="text-sm text-ink-2 truncate">{prediction.structured_formatting.secondary_text}</p>
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                disabled={gettingCurrentLocation}
                aria-label={gettingCurrentLocation ? "Getting current location..." : "Use current location"}
                className={PAPER_SECONDARY}
                title="Use current location"
              >
                {gettingCurrentLocation ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden /> : <Crosshair className="w-4 h-4" aria-hidden />}
              </button>
            </div>
          </div>

          {isLoaded && !isApiKeyMissing && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-ink-2 flex items-center gap-1.5">
                  <Map className="w-3.5 h-3.5" />
                  Map
                </label>
                {!showMap && !hasValidCoordinates && (
                  <button type="button" onClick={() => setShowMap(true)} aria-label="Show map" className={PAPER_SECONDARY}>
                    Show map
                  </button>
                )}
              </div>
              
              <AnimatePresence>
                {(showMap || hasValidCoordinates) && (
                  <motion.div
                    initial={false}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    className="rounded-none overflow-hidden border border-line-light"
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
                          position={{ lat: parseFloat(form.latitude), lng: parseFloat(form.longitude) }}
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
                    <p className="text-sm text-ink-2 text-center py-1.5 bg-paper-2">
                      Click to set location
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-ink-2 mb-1.5">Latitude *</label>
              <input
                type="text"
                value={form.latitude}
                onChange={(e) => setForm(prev => ({ ...prev, latitude: e.target.value }))}
                placeholder="32.7767"
                className={FIELD}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink-2 mb-1.5">Longitude *</label>
              <input
                type="text"
                value={form.longitude}
                onChange={(e) => setForm(prev => ({ ...prev, longitude: e.target.value }))}
                placeholder="-96.7970"
                className={FIELD}
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel and close form"
              className={PAPER_SECONDARY}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              aria-label={isLoading ? "Saving site..." : isEdit ? "Save site" : "Add site"}
              className={PRIMARY}
            >
              {isLoading ? <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden /> : <><Check className="w-4 h-4" aria-hidden />{isEdit ? 'Save' : 'Add Site'}</>}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

// =============================================================================
// SITES TAB CONTENT
// =============================================================================

function SitesTabContent() {
  const workSitesQuery = useWorkSitesQuery(true);
  const sites = useMemo(() => workSitesQuery.data ?? [], [workSitesQuery.data]);
  const loading = workSitesQuery.isLoading;
  const refetchSites = workSitesQuery.refetch;
  const createWorkSite = useCreateWorkSite();
  const updateWorkSite = useUpdateWorkSite();
  const toggleActive = useToggleWorkSiteActive();
  const deleteWorkSite = useDeleteWorkSite();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  const [showModal, setShowModal] = useState(false);
  const [editingSite, setEditingSite] = useState<WorkSite | null>(null);
  const [saving, setSaving] = useState(false);
  const [showInactive, setShowInactive] = useState(false);

  const filteredSites = useMemo(() => {
    let result = sites;
    if (!showInactive) result = result.filter(s => s.is_active);
    if (debouncedSearch) {
      const query = debouncedSearch.toLowerCase();
      result = result.filter(s => s.name.toLowerCase().includes(query) || s.address?.toLowerCase().includes(query));
    }
    return result;
  }, [sites, debouncedSearch, showInactive]);

  // Lock body and dashboard scroll when site modal is open (see FormSuccessCelebration / AdminUsers pattern)
  useEffect(() => {
    if (!showModal) return;
    const body = document.body;
    const scrollEl = document.querySelector('[data-scroll-container]') as HTMLElement | null;
    const prevBody = body.style.overflow;
    const prevScroll = scrollEl?.style.overflow ?? '';
    body.style.overflow = 'hidden';
    if (scrollEl) scrollEl.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      if (scrollEl) scrollEl.style.overflow = prevScroll;
    };
  }, [showModal]);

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
        await updateWorkSite.mutateAsync({ id: editingSite.id, ...siteData });
      } else {
        await createWorkSite.mutateAsync({ ...siteData, is_active: true });
      }

      setShowModal(false);
      setEditingSite(null);
    } catch {
      // Toast handled in hook
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (site: WorkSite) => {
    try {
      await toggleActive.mutateAsync(site);
    } catch {
      // Toast handled in hook
    }
  };

  const handleDelete = async (site: WorkSite) => {
    if (!confirm(`Delete "${site.name}"?`)) return;
    try {
      await deleteWorkSite.mutateAsync(site.id);
    } catch {
      // Toast handled in hook
    }
  };

  if (loading) return <div className={EMBEDDED_SURFACE}><TableSkeleton rows={4} /></div>;

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-bone-2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sites..."
            className="min-h-11 w-full min-w-0 rounded-none border border-bone/30 bg-void py-2.5 pl-9 pr-3 text-sm text-bone placeholder:text-bone-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember sm:pl-10 sm:pr-4"
          />
        </div>
        <div className="flex gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowInactive(!showInactive)}
            aria-label={showInactive ? "Hide inactive sites" : "Show inactive sites"}
            aria-pressed={showInactive}
            className={`${SECONDARY} ${showInactive ? "!border-ember !text-ember" : ""}`}
          >
            {showInactive ? 'Hide' : 'Show'} Inactive
          </button>
          <button type="button" onClick={() => refetchSites()} className={SECONDARY} aria-label="Refresh work sites">
            <RefreshCw className="w-4 h-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => { setEditingSite(null); setShowModal(true); }}
            aria-label="Add work site"
            className={PRIMARY}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden />
            Add Site
          </button>
        </div>
      </div>

      {filteredSites.length === 0 && !debouncedSearch ? (
        <SitesEmptyState onAdd={() => setShowModal(true)} />
      ) : (
        <div className="relative min-w-0 rounded-none border border-line-light bg-paper text-ink">
          <FrameTicks paper />
          <table className="w-full table-fixed sm:table-auto">
            <thead className="bg-paper-2">
              <tr className="text-left text-[11px] text-ink-2 uppercase font-mono font-medium tracking-[0.12em]">
                <th className="w-[32%] px-2 py-3 sm:w-auto sm:px-4 font-medium">Site</th>
                <th className="px-2 py-3 sm:px-4 font-medium hidden sm:table-cell">Address</th>
                <th className="px-2 py-3 sm:px-4 font-medium hidden md:table-cell">Coordinates</th>
                <th className="px-2 py-3 sm:px-4 font-medium">Status</th>
                <th className="w-[112px] px-2 py-3 sm:w-auto sm:px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-light">
              {filteredSites.map((site) => (
                <tr key={site.id} className={site.is_active ? '' : 'bg-paper-2'}>
                  <td className="px-2 py-3 sm:px-4">
                    <div className="flex items-center gap-2">
                      <MapPin className={`hidden h-4 w-4 shrink-0 sm:block ${site.is_active ? 'text-ink' : 'text-ink-2'}`} />
                      <span className="min-w-0 break-words text-sm font-medium text-ink [overflow-wrap:anywhere]">{site.name}</span>
                    </div>
                  </td>
                  <td className="px-2 py-3 sm:px-4 text-sm text-ink-2 max-w-[200px] truncate hidden sm:table-cell">
                    {site.address || '—'}
                  </td>
                  <td className="px-2 py-3 sm:px-4 text-sm text-ink-2 font-mono hidden md:table-cell">
                    {formatCoords(site.latitude, site.longitude)}
                  </td>
                  <td className="px-2 py-3 sm:px-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(site)}
                      aria-label={site.is_active ? `Mark ${site.name} inactive` : `Mark ${site.name} active`}
                      aria-pressed={site.is_active}
                      className={`${PAPER_SECONDARY} !gap-1 !px-1.5 sm:!px-2 ${site.is_active ? "!border-ember" : ""}`}
                    >
                      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${site.is_active ? "bg-verdant-500" : "bg-ink-2"}`} />
                      {site.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="px-2 py-3 sm:px-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => { setEditingSite(site); setShowModal(true); }}
                        className={`${PAPER_SECONDARY} !px-2`}
                        aria-label={`Edit site ${site.name}`}
                      >
                        <Pencil className="w-4 h-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(site)}
                        className={`${PAPER_SECONDARY} !px-2 hover:!border-danger hover:!text-danger`}
                        aria-label={`Delete site ${site.name}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredSites.length === 0 && debouncedSearch && (
            <div className="py-8 text-center text-ink-2 text-sm">No sites match "{debouncedSearch}"</div>
          )}
        </div>
      )}

      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showModal && (
            <SiteFormModal
              site={editingSite}
              onSave={handleSave}
              onClose={() => { setShowModal(false); setEditingSite(null); }}
              isLoading={saving}
            />
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

// =============================================================================
// JOBS TAB CONTENT
// =============================================================================

function JobsTabContent({ userId }: { userId: string }) {
  const {
    jobs,
    loading: jobsLoading,
    error: jobsError,
    refetch: refetchJobs,
    createJob,
    updateJob,
    deleteJob,
    updateJobStatus,
    toggleMilestone,
    stackJobs,
    unstackJobs,
  } = useJobs();

  const { crewMembers, loading: crewLoading } = useCrewMembers();
  const [showCreateForm, setShowCreateForm] = useState(false);

  const jobStats = useMemo(() => {
    const stats = { active: 0, exceeded: 0 };
    jobs.forEach(job => {
      if (job.status === 'active') stats.active++;
      if (job.status === 'active' && job.tracking_type !== 'job_progress') {
        const progress = calculateJobProgress(job.start_date, job.end_date);
        if (progress.status === 'exceeded') stats.exceeded++;
      }
    });
    return stats;
  }, [jobs]);

  const handleCreateJob = useCallback(async (data: JobFormData) => {
    const result = await createJob(data, userId);
    if (result.success) {
      // Don't close modal here — JobCreationForm shows success celebration, then onCancel closes
      toast.success(`Job "${data.job_name}" created`);
    } else {
      toast.error(result.error || 'Failed to create job');
    }
    return result;
  }, [createJob, userId]);

  const handleUpdateJob = useCallback(async (jobId: string, data: JobFormData) => {
    const result = await updateJob(jobId, data, userId);
    if (result.success) toast.success('Job updated');
    else toast.error(result.error || 'Failed to update');
    return result;
  }, [updateJob, userId]);

  const handleDeleteJob = useCallback(async (jobId: string) => {
    const result = await deleteJob(jobId);
    if (result.success) toast.success('Job deleted');
    else toast.error(result.error || 'Failed to delete');
    return result;
  }, [deleteJob]);

  const handleStatusChange = useCallback(async (jobId: string, status: JobStatus) => {
    const result = await updateJobStatus(jobId, status);
    if (result.success) toast.success(`Status updated to ${status}`);
    else toast.error(result.error || 'Failed to update status');
    return result;
  }, [updateJobStatus]);

  const handleToggleMilestone = useCallback(async (milestoneId: string, isCompleted: boolean) => {
    const result = await toggleMilestone(milestoneId, isCompleted, userId);
    if (result.success) toast.success(isCompleted ? 'Milestone completed' : 'Milestone uncompleted');
    else toast.error(result.error || 'Failed to update milestone');
    return result;
  }, [toggleMilestone, userId]);

  // Lock body and dashboard scroll when job creation modal is open
  useEffect(() => {
    if (!showCreateForm) return;
    const body = document.body;
    const scrollEl = document.querySelector('[data-scroll-container]') as HTMLElement | null;
    const prevBody = body.style.overflow;
    const prevScroll = scrollEl?.style.overflow ?? '';
    body.style.overflow = 'hidden';
    if (scrollEl) scrollEl.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      if (scrollEl) scrollEl.style.overflow = prevScroll;
    };
  }, [showCreateForm]);

  return (
    <JobTrackerErrorBoundary>
      <div className="space-y-3 sm:space-y-4">
        <AnimatePresence>
          {jobsError && (
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              className="rounded-none border border-danger/40 bg-danger/10 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-danger flex-1 min-w-0">{jobsError}</p>
                <button
                  type="button"
                  onClick={() => refetchJobs()}
                  className={SECONDARY}
                >
                  Refresh list
                </button>
              </div>
            </motion.div>
          )}
          {jobStats.exceeded > 0 && (
            <motion.div
              initial={false}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              className="rounded-none border border-danger/40 bg-danger/10 p-3"
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-danger" />
                <div>
                  <p className="text-sm font-semibold text-danger">
                    {jobStats.exceeded} job{jobStats.exceeded !== 1 ? 's' : ''} exceeded timeline
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="p-1.5 sm:p-2 rounded-none bg-surface-2 border border-line-dark flex-shrink-0">
              <Briefcase className="w-4 h-4 sm:w-5 sm:h-5 text-bone" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-bone truncate">All Jobs</h3>
              <p className="text-sm text-bone-2">{jobs.length} job{jobs.length !== 1 ? 's' : ''}</p>
            </div>
          </div>

          <motion.button
            onClick={() => setShowCreateForm(true)}
            className={PRIMARY}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            Create Job
          </motion.button>
        </div>

        <div className={EMBEDDED_SURFACE}>
          <JobList
            jobs={jobs}
            crewMembers={crewMembers}
            crewLoading={crewLoading}
            loading={jobsLoading}
            onUpdate={handleUpdateJob}
            onDelete={handleDeleteJob}
            onStatusChange={handleStatusChange}
            onToggleMilestone={handleToggleMilestone}
            onStackJobs={stackJobs}
            onUnstackJobs={unstackJobs}
            userId={userId}
          />
        </div>

        {typeof document !== 'undefined' && createPortal(
          <AnimatePresence>
            {showCreateForm && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[rgba(4,6,5,0.72)] p-5"
                onClick={() => setShowCreateForm(false)}
                role="dialog"
                aria-modal="true"
                aria-label="Create job"
              >
                <motion.div
                  initial={false}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-none border border-line-light bg-paper p-4 text-ink sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
                >
                  <FrameTicks paper />
                  <div className={EMBEDDED_PAPER}>
                    <JobCreationForm
                      crewMembers={crewMembers}
                      crewLoading={crewLoading}
                      onSubmit={handleCreateJob}
                      onCancel={() => setShowCreateForm(false)}
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
      </div>
    </JobTrackerErrorBoundary>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

function AdminOperationsHub() {
  const { role, user } = useAuth();
  const isAdmin = role === 'admin';
  const userId = user?.id || '';
  const [searchParams, setSearchParams] = useSearchParams();

  // Tab state derived from URL or fallback to persisted
  const urlTab = searchParams.get('tab');
  
  // Derive activeTab: URL takes priority, then persisted value
  const activeTab = useMemo(() => {
    const validTabs = ['jobs', 'sites', 'crews'];
    if (urlTab && validTabs.includes(urlTab)) return urlTab;
    return getPersistedTab();
  }, [urlTab]);

  const handleTabChange = useCallback((tabId: string) => {
    persistTab(tabId);
    setSearchParams({ tab: tabId });
  }, [setSearchParams]);

  // Data for stats
  const { jobs } = useJobs();
  const { crews } = useCrews();
  const { data: sitesCount = 0 } = useWorkSitesActiveCountQuery(true);

  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  const activeJobsCount = jobs.filter(j => j.status === 'active').length;
  const activeCrewsCount = crews.filter(c => c.is_active).length;

  const TABS = useMemo(
    () => getOperationsTabs(sitesCount, activeCrewsCount, activeJobsCount),
    [sitesCount, activeCrewsCount, activeJobsCount]
  );

  if (!isAdmin) {
    return (
      <DashboardLayout title="Operations Hub" pageHeading>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <Shield className="w-16 h-16 text-danger mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-bone mb-2">Access Denied</h2>
            <p className="text-bone-2">You do not have permission to view this page.</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Operations Hub" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-5 text-bone sm:px-8 sm:pt-8 lg:px-12">
        <header className={`${PANEL} mb-4 p-5 sm:mb-6 sm:p-8 ${enableAnimations ? 'anim-ink-in' : ''}`}>
          <FrameTicks />
          <p className="type-instrument mb-3 text-bone-2">Admin Operations</p>
          <h1 className="type-novel text-[clamp(2.25rem,5vw,4rem)] text-balance-safe">
            Operations <span className="type-editorial-alt">Hub</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-bone-2 sm:text-base">Manage work sites, crews, and job assignments</p>
          <div className="mt-5 grid grid-cols-3 divide-x divide-line-dark border-y border-line-dark py-3 sm:py-4">
            <div className="min-w-0 pr-3">
              <p className="type-numeric text-[clamp(1.25rem,4vw,2.25rem)] leading-tight [overflow-wrap:anywhere]">{sitesCount}</p>
              <p className="type-instrument mt-2 flex items-center gap-1.5 text-bone-2"><MapPin className="h-3 w-3 shrink-0" aria-hidden />sites</p>
            </div>
            <div className="min-w-0 px-3 sm:px-5">
              <p className="type-numeric text-[clamp(1.25rem,4vw,2.25rem)] leading-tight [overflow-wrap:anywhere]">{activeCrewsCount}</p>
              <p className="type-instrument mt-2 flex items-center gap-1.5 text-bone-2"><Users className="h-3 w-3 shrink-0" aria-hidden />crews</p>
            </div>
            <div className="min-w-0 pl-3 sm:pl-5">
              <p className="type-numeric text-[clamp(1.25rem,4vw,2.25rem)] leading-tight [overflow-wrap:anywhere]">{activeJobsCount}</p>
              <p className="type-instrument mt-2 flex items-center gap-1.5 text-bone-2"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" aria-hidden />jobs</p>
            </div>
          </div>
          <div className={`mt-4 min-w-0 ${OPERATIONS_TABS}`}>
            <AdminSegmentedControl tabs={TABS} activeTab={activeTab} onChange={handleTabChange} />
          </div>
        </header>

        {/* Tab Content */}
        <div className={`${PANEL} min-h-[280px] min-w-0 p-3 sm:min-h-[400px] sm:p-5`}>
          <FrameTicks />
          <AnimatePresence mode="wait">
            {activeTab === 'jobs' && (
              <motion.div
                key="jobs"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.3 }}
              >
                <JobsTabContent userId={userId} />
              </motion.div>
            )}
            {activeTab === 'sites' && (
              <motion.div
                key="sites"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.3 }}
              >
                <SitesTabContent />
              </motion.div>
            )}
            {activeTab === 'crews' && (
              <motion.div
                key="crews"
                initial={false}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                transition={{ duration: 0.3 }}
              >
                <div className={EMBEDDED_SURFACE}><CrewManager userId={userId} /></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default memo(AdminOperationsHub);
