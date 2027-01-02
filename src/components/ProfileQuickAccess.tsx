/**
 * ProfileQuickAccess Component
 *
 * A minimal, non-intrusive profile access button that appears in the header.
 * Shows user's avatar photo or initials fallback.
 */

import { memo, useMemo, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { getDeviceCapabilities } from '../lib/mobilePerf';

interface ProfileQuickAccessProps {
  /** Theme variant for different dashboard contexts */
  theme?: 'emerald' | 'amber' | 'blue' | 'ember';
}

const neutralConfig = {
  border: 'border-line-dark',
  hoverBorder: 'hover:border-ember',
  text: 'text-bone',
};
const themeConfig = {
  emerald: neutralConfig,
  amber: neutralConfig,
  blue: neutralConfig,
  ember: neutralConfig,
};

/**
 * Get initials from name or email
 */
function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  if (name && name.trim()) {
    const parts = name.trim().split(' ').filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }

  if (email) {
    return email.slice(0, 1).toUpperCase();
  }

  return '?';
}

function ProfileQuickAccessComponent({ theme = 'emerald' }: ProfileQuickAccessProps) {
  const { fullName, user, avatarUrl } = useAuth();
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const config = themeConfig[theme];
  const [imageError, setImageError] = useState(false);

  const initials = useMemo(() => getInitials(fullName, user?.email), [fullName, user?.email]);
  const hasAvatar = avatarUrl && !imageError;

  const handleImageError = useCallback(() => {
    setImageError(true);
  }, []);

  return (
    <motion.div
      whileHover={caps.prefersReducedMotion ? undefined : { opacity: 0.85 }}
      whileTap={caps.prefersReducedMotion ? undefined : { opacity: 0.7 }}
    >
      <Link
        to="/profile"
        className={`
          relative flex items-center justify-center
          w-11 h-11 bg-surface-1 overflow-hidden
          border ${config.border} ${config.hoverBorder}
          transition-colors duration-150 motion-reduce:transition-none
          group
        `}
        aria-label="Go to profile"
        title="My Profile"
      >
        {/* Avatar Image or Initials */}
        {hasAvatar ? (
          <img
            src={avatarUrl}
            alt={fullName || 'Profile'}
            onError={handleImageError}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className={`relative font-mono text-[11px] font-medium ${config.text}`}>
            {initials}
          </span>
        )}
      </Link>
    </motion.div>
  );
}

export const ProfileQuickAccess = memo(ProfileQuickAccessComponent);
export default ProfileQuickAccess;
