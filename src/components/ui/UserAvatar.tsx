/**
 * UserAvatar Component
 * 
 * A unified, accessible avatar component that displays:
 * - User's uploaded photo when available
 * - Initials fallback on a framed CANOPY surface
 * - Loading skeleton state while images load
 * 
 * Supports multiple size variants for different UI contexts.
 */

import { memo, useMemo, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { getInitials } from '../../lib/getInitials';

// ============================================================================
// TYPES
// ============================================================================

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface UserAvatarProps {
  /** Public URL to the user's avatar image */
  avatarUrl?: string | null;
  /** User's full name (used for initials and alt text) */
  name?: string | null;
  /** User's email (fallback for initials) */
  email?: string | null;
  /** Size variant */
  size?: AvatarSize;
  /** Additional CSS classes */
  className?: string;
  /** Show loading skeleton while image loads */
  showLoadingState?: boolean;
  /** Optional click handler */
  onClick?: () => void;
}

// ============================================================================
// SIZE CONFIGURATION
// ============================================================================

const sizeConfig: Record<AvatarSize, {
  container: string;
  text: string;
  dimensions: number;
}> = {
  xs: {
    container: 'w-6 h-6',
    text: 'text-[10px]',
    dimensions: 24,
  },
  sm: {
    container: 'w-8 h-8',
    text: 'text-xs',
    dimensions: 32,
  },
  md: {
    container: 'w-10 h-10',
    text: 'text-sm',
    dimensions: 40,
  },
  lg: {
    container: 'w-16 h-16',
    text: 'text-xl',
    dimensions: 64,
  },
  xl: {
    container: 'w-28 h-28',
    text: 'text-4xl',
    dimensions: 112,
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// ============================================================================
// LOADING SKELETON COMPONENT
// ============================================================================

const AvatarSkeleton = memo(function AvatarSkeleton({ 
  size 
}: { 
  size: AvatarSize 
}) {
  const config = sizeConfig[size];
  
  return (
    <div 
      className={`${config.container} rounded-none border border-line-dark bg-bone/20 motion-safe:animate-pulse`}
    />
  );
});

// ============================================================================
// INITIALS AVATAR COMPONENT
// ============================================================================

const InitialsAvatar = memo(function InitialsAvatar({ 
  initials, 
  size,
  onClick,
}: { 
  initials: string;
  size: AvatarSize;
  onClick?: () => void;
}) {
  const config = sizeConfig[size];
  
  const Component = onClick ? motion.button : motion.div;
  
  return (
    <Component
      onClick={onClick}
      className={`
        relative ${config.container} shrink-0 rounded-none flex items-center justify-center
        border border-line-dark bg-surface-2 overflow-hidden
        ${onClick ? 'min-h-11 min-w-11 cursor-pointer hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember' : ''}
      `}
      whileHover={onClick ? { opacity: 0.9 } : undefined}
      whileTap={onClick ? { opacity: 0.8 } : undefined}
      transition={{ duration: 0.15 }}
      role="img"
      aria-label={`User avatar showing initials ${initials}`}
      {...(onClick && { type: 'button' })}
    >
      {/* Initials text */}
      <span 
        className={`
          relative ${config.text} font-mono font-medium text-bone
        `}
      >
        {initials}
      </span>
      {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
        <span key={corner} aria-hidden="true" className={`pointer-events-none absolute h-1.5 w-1.5 border-bone/50 ${corner}`} />
      ))}
    </Component>
  );
});

// ============================================================================
// IMAGE AVATAR COMPONENT
// ============================================================================

const ImageAvatar = memo(function ImageAvatar({ 
  src, 
  alt, 
  size,
  onError,
  onClick,
}: { 
  src: string;
  alt: string;
  size: AvatarSize;
  onError: () => void;
  onClick?: () => void;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const config = sizeConfig[size];
  
  const handleLoad = useCallback(() => {
    setIsLoaded(true);
  }, []);
  
  const Component = onClick ? 'button' : 'div';
  
  return (
    <Component
      onClick={onClick}
      className={`
        relative ${config.container} shrink-0 rounded-none overflow-hidden
        border border-line-dark bg-surface-2
        ${onClick ? 'min-h-11 min-w-11 cursor-pointer hover:border-bone/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember' : ''}
      `}
      {...(onClick && { type: 'button' as const })}
    >
      {/* Loading skeleton (shown until image loads) */}
      {!isLoaded && (
        <div 
          className="absolute inset-0 bg-bone/20 motion-safe:animate-pulse"
        />
      )}
      
      {/* Actual image */}
      <img
        src={src}
        alt={alt}
        onLoad={handleLoad}
        onError={onError}
        loading="lazy"
        className={`
          w-full h-full object-cover transition-opacity duration-150 motion-reduce:transition-none
          ${isLoaded ? 'opacity-100' : 'opacity-0'}
        `}
      />
      
      {['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'left-0 bottom-0 border-l border-b', 'right-0 bottom-0 border-r border-b'].map((corner) => (
        <span key={corner} aria-hidden="true" className={`pointer-events-none absolute h-1.5 w-1.5 border-bone/50 ${corner}`} />
      ))}
    </Component>
  );
});

// ============================================================================
// MAIN USER AVATAR COMPONENT
// ============================================================================

function UserAvatarComponent({
  avatarUrl,
  name,
  email,
  size = 'md',
  className = '',
  showLoadingState = true,
  onClick,
}: UserAvatarProps) {
  const [imageError, setImageError] = useState(false);
  
  const initials = useMemo(() => getInitials(name, email), [name, email]);
  const altText = name || email || 'User avatar';
  
  // Reset error state if avatarUrl changes
  const handleImageError = useCallback(() => {
    setImageError(true);
  }, []);
  
  // Determine what to render
  const hasValidImage = avatarUrl && !imageError;
  
  return (
    <div className={`relative ${className}`}>
      {hasValidImage ? (
        <ImageAvatar
          src={avatarUrl}
          alt={altText}
          size={size}
          onError={handleImageError}
          onClick={onClick}
        />
      ) : showLoadingState && avatarUrl && !imageError ? (
        <AvatarSkeleton size={size} />
      ) : (
        <InitialsAvatar
          initials={initials}
          size={size}
          onClick={onClick}
        />
      )}
    </div>
  );
}

// Export memoized component
export const UserAvatar = memo(UserAvatarComponent);
export default UserAvatar;
