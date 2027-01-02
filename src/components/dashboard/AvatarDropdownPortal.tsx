/**
 * AvatarDropdownPortal Component
 * 
 * A themed, portal-based avatar dropdown that escapes all parent overflow constraints.
 * Supports multiple theme variants for different dashboard contexts.
 * 
 * UX Philosophy:
 * - Profile access should be instantly available
 * - Dropdown should never be clipped by parent containers
 * - Theme-consistent with the current dashboard
 */

import { memo, useMemo, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Settings,
  LogOut,
  ChevronDown,
  Trophy,
} from 'lucide-react';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

// ============================================================================
// TYPES
// ============================================================================

export type AvatarTheme = 'emerald' | 'gold' | 'ember' | 'purple' | 'blue' | 'redwhite';

interface AvatarDropdownPortalProps {
  email?: string;
  role: string | null;
  fullName: string;
  avatarUrl?: string | null;
  rewardPoints?: number;
  theme?: AvatarTheme;
  onSignOut: () => void;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getInitials(name: string, email?: string): string {
  if (name && name !== email) {
    const parts = name.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
  if (email) {
    return email.substring(0, 2).toUpperCase();
  }
  return 'U';
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function AvatarDropdownPortalComponent({
  email,
  role,
  fullName,
  avatarUrl,
  rewardPoints = 0,
  theme = 'emerald',
  onSignOut,
}: AvatarDropdownPortalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right?: number; left?: number }>({ top: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  const initials = getInitials(fullName, email);
  const hasAvatar = avatarUrl && !imageError;

  useEffect(() => {
    const updateConnectivity = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateConnectivity);
    window.addEventListener('offline', updateConnectivity);
    updateConnectivity();
    return () => {
      window.removeEventListener('online', updateConnectivity);
      window.removeEventListener('offline', updateConnectivity);
    };
  }, []);

  // Calculate menu position when opening - handles all screen sizes
  useEffect(() => {
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const menuWidth = 256; // w-64 = 16rem = 256px
      const padding = 16; // Minimum padding from edges
      const viewportWidth = window.innerWidth;
      
      // On small screens (mobile), center the menu
      if (viewportWidth < 400) {
        setMenuPosition({
          top: rect.bottom + 8,
          left: Math.max(padding, (viewportWidth - menuWidth) / 2),
          right: undefined,
        });
        return;
      }
      
      // Calculate ideal right position (align right edge of menu with right edge of button)
      let rightPos = viewportWidth - rect.right;
      
      // Check if menu would overflow left side of viewport
      const leftEdge = viewportWidth - rightPos - menuWidth;
      if (leftEdge < padding) {
        // Shift menu right to prevent left overflow
        rightPos = viewportWidth - menuWidth - padding;
      }
      
      // Ensure minimum padding from right edge
      rightPos = Math.max(padding, rightPos);
      
      // Final check: ensure menu stays within viewport
      // If viewport is too narrow, limit rightPos so menu doesn't overflow left
      const maxRight = viewportWidth - menuWidth - padding;
      rightPos = Math.min(rightPos, Math.max(padding, maxRight));
      
      setMenuPosition({
        top: rect.bottom + 8,
        right: rightPos,
        left: undefined,
      });
    }
  }, [isOpen]);

  // Close on scroll
  useEffect(() => {
    if (!isOpen) return;
    
    const handleScroll = () => setIsOpen(false);
    const handleResize = () => setIsOpen(false);
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen]);

  return (
    <div className="relative" data-theme={theme}>
      <motion.button
        ref={buttonRef}
        whileHover={caps.prefersReducedMotion ? undefined : { scale: 1.02 }}
        whileTap={caps.prefersReducedMotion ? undefined : { scale: 0.97 }}
        onClick={() => setIsOpen(!isOpen)}
        className="flex min-h-[48px] min-w-[48px] touch-manipulation items-center gap-2 rounded-none border border-line-dark p-2 text-bone transition-colors duration-150 hover:border-ember hover:bg-surface-2 active:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
        aria-label="Open profile menu"
        aria-expanded={isOpen}
        aria-haspopup="menu"
      >
        {/* Avatar with tap hint ring */}
        <div className="relative">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-line-dark bg-surface-2 text-sm font-bold text-bone">
            {hasAvatar ? (
              <img
                src={avatarUrl}
                alt={fullName || 'Profile'}
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          {/* Connectivity indicator */}
          <div
            className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 border-2 border-void ${isOnline ? 'rounded-full bg-verdant-500' : 'rounded-none bg-bone-3'}`}
            role="status"
            aria-label={isOnline ? 'Online' : 'Offline'}
            aria-live="polite"
          />
        </div>
        
        {/* Dropdown indicator - always visible on mobile for clarity */}
        <ChevronDown aria-hidden className={`w-4 h-4 text-bone-2 transition-transform duration-150 motion-reduce:transform-none motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </motion.button>

      {/* Portal-rendered dropdown */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isOpen && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998]"
                style={{ background: 'rgba(4,6,5,0.72)' }}
              />
              
              {/* Menu */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed z-[9999] w-64 max-w-[calc(100vw-2rem)] rounded-none border border-line-dark bg-surface-1 text-bone before:pointer-events-none before:absolute before:-left-px before:-top-px before:h-2 before:w-2 before:border-l before:border-t before:border-bone-2 after:pointer-events-none after:absolute after:-bottom-px after:-right-px after:h-2 after:w-2 after:border-b after:border-r after:border-bone-2"
                style={{
                  top: menuPosition.top,
                  ...(menuPosition.left !== undefined 
                    ? { left: menuPosition.left, right: 'auto' } 
                    : { right: menuPosition.right, left: 'auto' }
                  ),
                }}
              >
                <span aria-hidden className="pointer-events-none absolute -right-px -top-px h-2 w-2 border-r border-t border-bone-2" />
                <span aria-hidden className="pointer-events-none absolute -bottom-px -left-px h-2 w-2 border-b border-l border-bone-2" />
                {/* User info header */}
                <div className="border-b border-line-dark p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-dark bg-surface-2 text-lg font-bold text-bone">
                      {hasAvatar ? (
                        <img
                          src={avatarUrl}
                          alt={fullName || 'Profile'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="type-novel truncate text-base text-bone">{fullName || email}</p>
                      <p className="type-instrument mt-1 break-words text-bone-2">{role?.replace(/_/g, ' ')}</p>
                    </div>
                  </div>
                  
                  {/* Reward points badge */}
                  {rewardPoints > 0 && (
                    <div className="mt-3 flex items-center gap-2 border-t border-line-dark pt-3">
                      <Trophy className="h-4 w-4 text-bone-2" aria-hidden />
                      <span className="type-instrument text-bone-2">{rewardPoints} reward points</span>
                    </div>
                  )}
                </div>
                
                {/* Menu items */}
                <div className="p-2">
                  <Link
                    to="/profile"
                    onClick={() => setIsOpen(false)}
                    className="group flex min-h-11 items-center gap-3 rounded-none px-3 py-2.5 text-bone-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex h-8 w-8 items-center justify-center">
                      <User className="h-4 w-4" aria-hidden />
                    </div>
                    <span className="text-sm">View Profile</span>
                  </Link>
                  
                  <Link
                    to="/settings"
                    onClick={() => setIsOpen(false)}
                    className="group flex min-h-11 items-center gap-3 rounded-none px-3 py-2.5 text-bone-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex h-8 w-8 items-center justify-center">
                      <Settings className="h-4 w-4" aria-hidden />
                    </div>
                    <span className="text-sm">Settings</span>
                  </Link>
                  
                  <div className="mx-3 my-1 h-px bg-line-dark" />
                  
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onSignOut();
                    }}
                    className="group flex min-h-11 w-full items-center gap-3 rounded-none px-3 py-2.5 text-bone-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex h-8 w-8 items-center justify-center">
                      <LogOut className="h-4 w-4" aria-hidden />
                    </div>
                    <span className="text-sm">Sign Out</span>
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}

export const AvatarDropdownPortal = memo(AvatarDropdownPortalComponent);
export default AvatarDropdownPortal;
