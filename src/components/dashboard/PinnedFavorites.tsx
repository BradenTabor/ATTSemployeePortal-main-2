/**
 * PinnedFavorites — "Quick access" shelf of the user's pinned destinations.
 *
 * ORBITAL edition: neutral destination tiles with hairlines and corner ticks.
 *
 * Behaviour retained:
 * - Pins persist via usePinnedFavorites (localStorage)
 * - Long-press (mobile) / right-click (desktop) reveals the unpin overlay
 * - Empty state suggests the highest-value shortcuts
 */

import { memo, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Pin,
  PinOff,
  ArrowUpRight,
  Briefcase,
  FileText,
  History,
  Megaphone,
  BookOpen,
  Siren,
  Mail,
  UserRound,
  Settings,
  Wrench,
  HardHat,
  Users,
  ShieldCheck,
  Crown,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { usePinnedFavorites, MAX_PINNED } from '../../hooks/usePinnedFavorites';
import { type LeafTone } from '../canopy/LeafGlyph';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// ============================================================================
// THEME (kept for API compatibility — both render in Canopy tones)
// ============================================================================

export type PinnedFavoritesTheme = 'emerald' | 'blue';

// ============================================================================
// NAV ITEMS
// ============================================================================

interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  tone: LeafTone;
  description?: string;
  roles?: string[];
}

const allNavItems: NavItem[] = [
  { id: 'jobs', label: 'My Jobs', path: '/assigned-jobs', icon: Briefcase, tone: 'verdant', description: 'View assigned work' },
  { id: 'forms', label: 'Company Forms', path: '/forms', icon: FileText, tone: 'verdant', description: 'Submit required forms' },
  { id: 'history', label: 'Forms History', path: '/forms-history', icon: History, tone: 'glacier', description: 'Past submissions' },
  { id: 'announcements', label: 'Announcements', path: '/announcements', icon: Megaphone, tone: 'lime', description: 'Company updates' },
  { id: 'resources', label: 'Resources', path: '/resources', icon: BookOpen, tone: 'glacier', description: 'Training materials' },
  { id: 'emergency', label: 'Emergency Action Plan', path: '/emergency-action-plan', icon: Siren, tone: 'safety', description: '911, contacts, evacuation, OSHA' },
  { id: 'contact', label: 'Contact', path: '/contact', icon: Mail, tone: 'platinum', description: 'Reach management' },
  { id: 'profile', label: 'My Profile', path: '/profile', icon: UserRound, tone: 'platinum', description: 'Account settings' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: Settings, tone: 'platinum', description: 'Saved data & preferences' },
  { id: 'mechanic', label: 'Mechanic', path: '/mechanic-dashboard', icon: Wrench, tone: 'sap', description: 'DVIR queue', roles: ['mechanic', 'admin'] },
  { id: 'foreman', label: 'Foreman', path: '/foreman-dashboard', icon: HardHat, tone: 'glacier', description: 'Crew management', roles: ['foreman', 'admin'] },
  { id: 'general-foreman', label: 'General Foreman', path: '/general-foreman-dashboard', icon: Users, tone: 'moss', description: 'Crew oversight', roles: ['general_foreman', 'admin'] },
  { id: 'safety-officer', label: 'Safety Officer', path: '/safety-officer-dashboard', icon: ShieldCheck, tone: 'safety', description: 'Safety compliance', roles: ['safety_officer', 'admin'] },
  { id: 'admin', label: 'Admin', path: '/admin', icon: Crown, tone: 'platinum', description: 'System admin', roles: ['admin'] },
];

// ============================================================================
// PINNED ITEM
// ============================================================================

interface PinnedItemProps {
  item: NavItem;
  onUnpin: () => void;
}

const PinnedItem = memo(function PinnedItem({ item, onUnpin }: PinnedItemProps) {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const [showUnpin, setShowUnpin] = useState(false);
  const [pressTimer, setPressTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const Icon = item.icon;

  const handleTouchStart = useCallback(() => {
    const timer = setTimeout(() => {
      setShowUnpin(true);
      if ('vibrate' in navigator) navigator.vibrate(10);
    }, 500);
    setPressTimer(timer);
  }, []);

  const handleTouchEnd = useCallback(() => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      setPressTimer(null);
    }
  }, [pressTimer]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setShowUnpin(true);
  }, []);

  return (
    <motion.div
      layout={!caps.prefersReducedMotion}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: caps.prefersReducedMotion ? 0.1 : 0.2 }}
      className="group relative"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onContextMenu={handleContextMenu}
    >
      <Link
        to={item.path}
        className="relative flex items-center gap-3 overflow-hidden rounded-none border border-line-dark bg-surface-1 px-3 py-2.5 transition-colors duration-150 ease-canopy hover:border-ember/60 hover:bg-surface-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 sm:px-3.5 sm:py-3"
      >
        <FrameTicks />
        <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2">
          <Icon className="h-4 w-4" strokeWidth={2.2} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-bone-2">{item.label}</span>
          {item.description && !caps.isMobile && (
            <span className="mt-0.5 block truncate text-[11px] text-bone-2">{item.description}</span>
          )}
        </span>

        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-bone-2 motion-reduce:transform-none motion-reduce:transition-none transition-colors duration-300 ease-canopy motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5 group-hover:text-bone-2"
          aria-hidden
        />

      </Link>

      {/* Pin badge */}
      <span
        aria-hidden
        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-none border border-line-dark bg-surface-2 "
      >
        <Pin className="h-2.5 w-2.5 text-bone" strokeWidth={2.6} />
      </span>

      {/* Unpin overlay */}
      <AnimatePresence>
        {showUnpin && (
          <motion.div
            key="unpin-overlay"
            transition={{ duration: 0.1 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 flex items-center justify-center rounded-none border border-line-dark bg-surface-1"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <FrameTicks />
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onUnpin();
                setShowUnpin(false);
              }}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember inline-flex min-h-11 items-center gap-1.5 rounded-none border border-danger/40 bg-danger/10 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.15em] text-danger transition-colors hover:bg-danger/10"
            >
              <PinOff className="h-3 w-3" aria-hidden />
              Unpin
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowUnpin(false);
              }}
              className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-none bg-surface-2 text-bone-2 transition-colors hover:bg-surface-2"
            >
              <span className="sr-only">Cancel</span>
              <X className="h-3 w-3" aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
});

// ============================================================================
// SUGGESTED PIN
// ============================================================================

interface SuggestedPinItemProps {
  item: NavItem;
  onPin: () => void;
}

const SuggestedPinItem = memo(function SuggestedPinItem({ item, onPin }: SuggestedPinItemProps) {
  const Icon = item.icon;
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      whileTap={{ opacity: 0.8 }}
      transition={{ duration: 0.1 }}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPin();
        if ('vibrate' in navigator) navigator.vibrate(5);
      }}
      className="group relative flex min-h-11 min-w-0 items-center gap-2.5 rounded-none border border-line-dark bg-surface-1 px-3 py-2.5 text-left transition-colors duration-150 ease-canopy hover:border-ember/60 hover:bg-surface-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950"
      aria-label={`Pin ${item.label} to quick access`}
    >
      <FrameTicks />
      <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone-2">
        <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>
      <span className="truncate text-xs font-medium text-bone-2">{item.label}</span>
      <Pin className="ml-auto h-3 w-3 shrink-0 text-bone-2 transition-colors group-hover:text-bone-2" aria-hidden />
    </motion.button>
  );
});

// ============================================================================
// EMPTY STATE
// ============================================================================

interface EmptyPinnedStateProps {
  suggestedItems: NavItem[];
  onPinItem: (itemId: string) => void;
}

const EmptyPinnedState = memo(function EmptyPinnedState({ suggestedItems, onPinItem }: EmptyPinnedStateProps) {
  return (
    <div className="space-y-3">
      <div className="relative flex items-center gap-3 rounded-none border border-line-dark bg-surface-2 px-3.5 py-2.5">
        <FrameTicks />
        <Pin className="h-3.5 w-3.5 shrink-0 text-bone-2" aria-hidden />
        <p className="font-mono text-[11px] uppercase tracking-[0.15em] leading-relaxed text-bone-2">
          <span className="text-bone-2">Add shortcuts</span> · tap below to pin, or long-press in All Tools
        </p>
      </div>

      {suggestedItems.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {suggestedItems.slice(0, 4).map((item) => (
            <SuggestedPinItem key={item.id} item={item} onPin={() => onPinItem(item.id)} />
          ))}
        </div>
      )}
    </div>
  );
});

// ============================================================================
// MAIN
// ============================================================================

interface PinnedFavoritesProps {
  /** Whether to show the section title */
  showTitle?: boolean;
  /** Color theme — retained for API compatibility */
  theme?: PinnedFavoritesTheme;
}

function PinnedFavoritesComponent({ showTitle = true }: PinnedFavoritesProps) {
  const { role, isAdmin, hasMechanicAccess } = useAuth();
  const { pinned, togglePin } = usePinnedFavorites();

  const availableItems = useMemo(() => {
    return allNavItems.filter((item) => {
      if (!item.roles) return true;
      if (item.roles.includes('admin') && isAdmin) return true;
      if (item.roles.includes('mechanic') && hasMechanicAccess) return true;
      return item.roles.includes(role || '');
    });
  }, [role, isAdmin, hasMechanicAccess]);

  const pinnedItems = useMemo(() => {
    return pinned
      .map((id) => availableItems.find((item) => item.id === id))
      .filter((item): item is NavItem => item !== undefined);
  }, [pinned, availableItems]);

  const suggestedItems = useMemo(() => {
    const priorityOrder = ['jobs', 'forms', 'announcements', 'history', 'profile'];
    return availableItems
      .filter((item) => !pinned.includes(item.id))
      .sort((a, b) => {
        const aIndex = priorityOrder.indexOf(a.id);
        const bIndex = priorityOrder.indexOf(b.id);
        if (aIndex === -1 && bIndex === -1) return 0;
        if (aIndex === -1) return 1;
        if (bIndex === -1) return -1;
        return aIndex - bIndex;
      });
  }, [availableItems, pinned]);

  if (pinnedItems.length === 0 && !showTitle) return null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-3 sm:space-y-4">
      {showTitle && (
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">
            <span className="inline-flex items-center gap-2">
              <Pin className="h-3 w-3" aria-hidden />
              Quick <span className="type-editorial-alt normal-case text-base">access</span>
            </span>
          </span>
          {pinnedItems.length > 0 && (
            <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-bone-2">
              {pinnedItems.length}/{MAX_PINNED}
            </span>
          )}
        </div>
      )}

      {pinnedItems.length > 0 ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          <AnimatePresence mode="sync">
            {pinnedItems.map((item) => (
              <PinnedItem key={item.id} item={item} onUnpin={() => togglePin(item.id)} />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <EmptyPinnedState suggestedItems={suggestedItems} onPinItem={togglePin} />
      )}
    </div>
  );
}

export const PinnedFavorites = memo(PinnedFavoritesComponent);
export default PinnedFavorites;
