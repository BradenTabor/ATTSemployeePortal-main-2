/**
 * WelcomeHeader Component
 * 
 * A unified header that combines:
 * - Dynamic, contextual welcome messages
 * - User avatar with profile access
 * - Time-of-day awareness
 * - Compliance/job context awareness
 * 
 * UX Philosophy:
 * - Personalized experience increases engagement
 * - Quick access to profile without scrolling
 * - Context-aware messaging creates relevance
 */

import { Fragment, memo, useMemo, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Settings,
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  Trophy,
  Shield,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { EASE_CANOPY } from '../../motion/presets';
import { WidgetFrameTicks } from './WidgetHeader';
import { CertStatusChip } from './CertStatusChip';

// ============================================================================
// TYPES
// ============================================================================

type WelcomeHeaderTheme = 'emerald' | 'blue' | 'purple' | 'redwhite';

interface WelcomeHeaderProps {
  /** Theme variant - emerald (default), blue, purple, or redwhite */
  theme?: WelcomeHeaderTheme;
  /** Whether all compliance forms are complete */
  allFormsComplete?: boolean;
  /** Number of active jobs */
  activeJobsCount?: number;
  /** Current job name if there's an active one */
  currentJobName?: string;
  /** User's reward points */
  rewardPoints?: number;
  /** Sign out handler */
  onSignOut: () => void;
  /** Optional custom subtitle - overrides dynamic message */
  subtitle?: string;
  /** Optional role badge text - shows role badge with custom text */
  roleBadgeText?: string;
}

// ============================================================================
// THEME CONFIG
// ============================================================================

// Role names remain API-compatible; dashboard chrome shares one neutral palette.
const headerTheme = {
  subtitleColor: 'text-bone-2',
  avatarBg: 'bg-surface-3',
  onlineIndicatorBorder: 'border-surface-1',
  dropdownBorder: 'border-line-dark',
  dropdownBg: '#0B100D',
  menuItemHover: 'hover:bg-surface-3',
  menuItemBg: 'bg-surface-2',
  menuItemBorder: 'border-line-dark',
  menuItemIcon: 'text-bone-2',
};
const themeConfig = {
  emerald: headerTheme,
  blue: headerTheme,
  purple: headerTheme,
  redwhite: headerTheme,
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function getTimeOfDay(): 'morning' | 'afternoon' | 'evening' | 'night' {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function getGreeting(timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night'): string {
  switch (timeOfDay) {
    case 'morning':
      return 'Good morning';
    case 'afternoon':
      return 'Good afternoon';
    case 'evening':
      return 'Good evening';
    case 'night':
      return 'Hey there';
  }
}

function getDynamicMessage(
  firstName: string,
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night',
  allFormsComplete: boolean,
  activeJobsCount: number,
  currentJobName?: string
): { greeting: string; subtitle: string } {
  const baseGreeting = getGreeting(timeOfDay);
  
  // Context-aware messaging
  if (allFormsComplete && activeJobsCount === 0) {
    return {
      greeting: `All caught up, ${firstName}!`,
      subtitle: 'You\'re fully compliant. Great job! 🎉',
    };
  }
  
  if (allFormsComplete && activeJobsCount > 0) {
    return {
      greeting: `${baseGreeting}, ${firstName}`,
      subtitle: currentJobName 
        ? `Let's finish ${currentJobName} strong.`
        : `You have ${activeJobsCount} active job${activeJobsCount > 1 ? 's' : ''} waiting.`,
    };
  }
  
  if (timeOfDay === 'morning' && !allFormsComplete) {
    return {
      greeting: `Rise and grind, ${firstName}!`,
      subtitle: 'Your daily forms await. Let\'s get compliant.',
    };
  }
  
  if (timeOfDay === 'afternoon' && !allFormsComplete) {
    return {
      greeting: `${baseGreeting}, ${firstName}`,
      subtitle: 'Don\'t forget your daily forms before 9 AM tomorrow.',
    };
  }
  
  return {
    greeting: `${baseGreeting}, ${firstName}`,
    subtitle: 'Your command center awaits.',
  };
}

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
// AVATAR DROPDOWN COMPONENT
// ============================================================================

interface AvatarDropdownProps {
  email?: string;
  role: string | null;
  fullName: string;
  avatarUrl?: string | null;
  rewardPoints?: number;
  onSignOut: () => void;
  themeStyles: typeof themeConfig.emerald;
}

const AvatarDropdown = memo(function AvatarDropdown({
  email,
  role,
  fullName,
  avatarUrl,
  rewardPoints = 0,
  onSignOut,
  themeStyles,
}: AvatarDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right?: number; left?: number }>({ top: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const initials = getInitials(fullName, email);
  const hasAvatar = avatarUrl && !imageError;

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
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isOpen]);

  return (
    <div className="relative">
      <motion.button
        ref={buttonRef}
        whileHover={caps.prefersReducedMotion ? undefined : { scale: 1.05 }}
        whileTap={caps.prefersReducedMotion ? undefined : { scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open profile menu"
        aria-expanded={isOpen}
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark p-1 text-bone transition-colors hover:border-ember hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
      >
        {/* Avatar */}
        <div className="relative">
          <div className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-none ${themeStyles.avatarBg} font-mono text-xs text-bone sm:h-11 sm:w-11 sm:text-sm`}>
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
          {/* Online indicator */}
          <div aria-hidden="true" className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-verdant-500 border-[1.5px] sm:border-2 ${themeStyles.onlineIndicatorBorder}`} />
        </div>
        
        {/* Dropdown indicator - hidden on mobile */}
        <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-bone-2 hidden sm:block transition-transform duration-150 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} />
      </motion.button>

      {/* Dropdown menu - Rendered via Portal to escape all overflow constraints */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isOpen && (
            <Fragment key="profile-menu">
              {/* Backdrop - fixed to viewport */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 z-[9998]"
                transition={{ duration: 0.15 }}
                style={{ background: 'rgba(4,6,5,0.72)' }}
              />
              
              {/* Menu - fixed position calculated from button */}
              <motion.div
                initial={caps.prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                animate={caps.prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className={`fixed z-[9999] w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-none border ${themeStyles.dropdownBorder}`}
                style={{
                  top: menuPosition.top,
                  ...(menuPosition.left !== undefined 
                    ? { left: menuPosition.left, right: 'auto' } 
                    : { right: menuPosition.right, left: 'auto' }
                  ),
                  background: themeStyles.dropdownBg,
                }}
              >
                <WidgetFrameTicks />
                
                {/* User info header */}
                <div className="border-b border-line-dark p-4">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-none border border-line-dark ${themeStyles.avatarBg} font-mono text-lg text-bone`}>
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
                      <p className="truncate text-sm font-semibold text-bone">{fullName || email}</p>
                      <p className={`text-xs capitalize ${themeStyles.subtitleColor}`}>{role?.replace(/_/g, ' ')}</p>
                    </div>
                  </div>
                  
                  {/* Reward points badge */}
                  {rewardPoints > 0 && (
                    <div className="mt-3 flex items-center gap-2 border border-line-dark bg-surface-2 px-3 py-2">
                      <Trophy aria-hidden="true" className="w-4 h-4 text-bone-2" />
                      <span className="font-mono text-[11px] text-bone">{rewardPoints} reward points</span>
                    </div>
                  )}
                </div>
                
                {/* Menu items */}
                <div className="p-2">
                  <Link
                    to="/profile"
                    onClick={() => setIsOpen(false)}
                    className={`group flex min-h-11 items-center gap-3 rounded-none px-3 py-2.5 ${themeStyles.menuItemHover} transition-colors focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none`}
                  >
                    <div className={`h-8 w-8 rounded-none ${themeStyles.menuItemBg} border ${themeStyles.menuItemBorder} flex items-center justify-center group-hover:opacity-80 transition-colors`}>
                      <User aria-hidden="true" className={`w-4 h-4 ${themeStyles.menuItemIcon}`} />
                    </div>
                    <span className="text-sm text-bone-2 group-hover:text-bone">View Profile</span>
                  </Link>
                  
                  <Link
                    to="/settings"
                    onClick={() => setIsOpen(false)}
                    className="group flex min-h-11 items-center gap-3 rounded-none px-3 py-2.5 transition-colors hover:bg-surface-3 focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-none border border-line-dark bg-surface-2">
                      <Settings aria-hidden="true" className="w-4 h-4 text-bone-2" />
                    </div>
                    <span className="text-sm text-bone-2 group-hover:text-bone">Settings</span>
                  </Link>
                  
                  <div className="mx-3 my-1 h-px bg-line-dark" />
                  
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onSignOut();
                    }}
                    className="group flex min-h-11 w-full items-center gap-3 rounded-none px-3 py-2.5 transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-none border border-danger/40 bg-danger/10">
                      <LogOut aria-hidden="true" className="w-4 h-4 text-danger" />
                    </div>
                    <span className="text-sm text-danger">Sign Out</span>
                  </button>
                </div>
              </motion.div>
            </Fragment>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function WelcomeHeaderComponent({
  theme = 'emerald',
  allFormsComplete = false,
  activeJobsCount = 0,
  currentJobName,
  rewardPoints = 0,
  onSignOut,
  subtitle,
  roleBadgeText,
}: WelcomeHeaderProps) {
  const { user, fullName, role, avatarUrl } = useAuth();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;
  const themeStyles = themeConfig[theme];
  
  // Get dynamic content - timeOfDay is stable since it's based on the current hour
  const timeOfDay = useMemo(() => getTimeOfDay(), []);
  
  // Extract first name - using user object for simplicity
  const firstName = useMemo(() => {
    if (fullName) {
      return fullName.split(' ')[0];
    }
    if (user?.email) {
      return user.email.split('@')[0];
    }
    return 'there';
  }, [fullName, user]);
  
  // Get contextual message - use subtitle prop override if provided
  const message = useMemo(() => {
    const dynamicMsg = getDynamicMessage(firstName, timeOfDay, allFormsComplete, activeJobsCount, currentJobName);
    if (subtitle) {
      return { greeting: dynamicMsg.greeting, subtitle };
    }
    return dynamicMsg;
  }, [firstName, timeOfDay, allFormsComplete, activeJobsCount, currentJobName, subtitle]);

  const words = message.greeting.replace(/[!.]$/, '').split(' ');
  const TimeIcon = timeOfDay === 'morning' ? Sunrise : timeOfDay === 'afternoon' ? Sun : timeOfDay === 'evening' ? Sunset : Moon;

  return (
    <motion.div
      initial={enableAnimations ? { opacity: 1, y: 16 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: enableAnimations ? 0.45 : 0.15, ease: EASE_CANOPY }}
      className="relative mx-auto w-full max-w-[1320px] min-w-0 border border-line-dark bg-void px-5 py-6 sm:px-8 sm:py-8"
    >
      <WidgetFrameTicks />
      <div className="relative flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <p className="type-instrument flex items-start gap-2 text-bone-2">
            <TimeIcon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
            <span>{timeOfDay} · {roleBadgeText ?? 'Employee Hub'}</span>
          </p>

          <h1 className="type-novel mt-4 max-w-3xl text-balance text-[clamp(1.75rem,5.5vw,4rem)] text-bone [overflow-wrap:anywhere]">
            {words.map((w, i) => (
              <motion.span
                key={`${w}-${i}`}
                className={i === words.length - 1 ? 'type-editorial-alt' : ''}
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, delay: enableAnimations ? i * 0.07 : 0 }}
              >
                {w}
                {i < words.length - 1 && ' '}
              </motion.span>
            ))}
          </h1>

          <motion.p
            initial={enableAnimations ? { opacity: 1, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: enableAnimations ? 0.45 : 0.15, ease: EASE_CANOPY }}
            className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-bone-2 sm:text-base"
          >
            {message.subtitle}
          </motion.p>

          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className="mt-5 flex min-w-0 flex-wrap items-center gap-2"
          >
            {allFormsComplete && (
              <span className="inline-flex items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-2 py-1.5 text-bone">
                <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden="true" />
                <Shield className="h-3 w-3 text-bone-2" aria-hidden />
                <span className="type-instrument">Compliant</span>
              </span>
            )}
            {activeJobsCount > 0 && (
              <span className="inline-flex items-center gap-2 rounded-none border border-line-dark bg-surface-1 px-2 py-1.5 text-bone">
                <Zap className="h-3 w-3 text-bone-2" aria-hidden />
                <span className="type-instrument">
                  {activeJobsCount} job{activeJobsCount > 1 ? 's' : ''}
                </span>
              </span>
            )}
            <CertStatusChip />
          </motion.div>
        </div>

        <div className="relative z-10 shrink-0">
          <AvatarDropdown
            email={user?.email}
            role={role}
            fullName={fullName || user?.email || ''}
            avatarUrl={avatarUrl}
            rewardPoints={rewardPoints}
            onSignOut={onSignOut}
            themeStyles={themeStyles}
          />
        </div>
      </div>
    </motion.div>
  );
}

export type { WelcomeHeaderTheme };
export const WelcomeHeader = memo(WelcomeHeaderComponent);
export default WelcomeHeader;
