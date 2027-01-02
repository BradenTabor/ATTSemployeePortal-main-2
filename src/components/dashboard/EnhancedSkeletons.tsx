/**
 * EnhancedSkeletons Component Collection
 * 
 * Framed skeleton loaders that match actual card layouts.
 * Provides a polished loading experience with subtle animations.
 * 
 * UX Philosophy:
 * - Skeletons should match final content layout
 * - Lit flat blocks provide visual feedback that loading is happening
 * - Subtle animations reduce perceived wait time
 */

import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { getDeviceCapabilities } from '../../lib/mobilePerf';
import { DashboardFrameTicks } from './DashboardGrid';

// ============================================================================
// STATIC FRAME REVEAL
// ============================================================================

const ShimmerOverlay = memo(function ShimmerOverlay() {
  const caps = useMemo(() => getDeviceCapabilities(), []);
  
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      initial={caps.prefersReducedMotion ? false : { opacity: 0.6 }}
      animate={{ opacity: 1 }}
      transition={{ duration: caps.prefersReducedMotion ? 0 : 0.45 }}
    >
      <DashboardFrameTicks />
    </motion.div>
  );
});

// ============================================================================
// WELCOME HEADER SKELETON
// ============================================================================

export const WelcomeHeaderSkeleton = memo(function WelcomeHeaderSkeleton() {
  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none"
      style={{
        background: 'var(--surface-1)',
      }}
    >
      <ShimmerOverlay />
      <div className="px-4 py-4 sm:px-5 sm:py-4 md:px-7 md:py-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            {/* Accent line */}
            <div className="w-1 h-12 sm:h-14 rounded-none bg-bone/15" />
            
            {/* Text content */}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-6 sm:h-8 w-40 max-w-full sm:w-64 bg-bone/25 rounded-none" />
              <div className="h-3 sm:h-4 w-28 max-w-full sm:w-40 max-w-full bg-bone/15 rounded-none" />
              <div className="flex gap-2 mt-2">
                <div className="h-5 w-20 bg-bone/15 rounded-none" />
              </div>
            </div>
          </div>
          
          {/* Avatar */}
          <div className="w-10 h-10 shrink-0 sm:w-11 sm:h-11 rounded-none bg-bone/15" />
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// MISSION CONTROL SKELETON
// ============================================================================

export const MissionControlSkeleton = memo(function MissionControlSkeleton() {
  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none"
      style={{
        background: 'var(--surface-1)',
      }}
    >
      <ShimmerOverlay />
      <div className="p-4">
        <div className="flex items-center gap-4">
          {/* Progress ring placeholder */}
          <div className="w-14 h-14 shrink-0 sm:w-[72px] sm:h-[72px] rounded-none bg-bone/15 border border-line-dark" />
          
          {/* Status text */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-none bg-bone/15" />
              <div className="h-4 w-28 max-w-full bg-bone/25 rounded-none" />
            </div>
            <div className="h-3 w-24 max-w-full bg-bone/15 rounded-none" />
            <div className="h-2.5 w-36 max-w-full bg-bone/15 rounded-none" />
          </div>
          
          {/* Rewards badge */}
          <div className="w-12 h-12 shrink-0 sm:w-16 sm:h-16 rounded-none bg-bone/15 border border-line-dark" />
        </div>
        
        {/* Expand button placeholder */}
        <div className="mt-3 pt-3 border-t border-line-dark">
          <div className="h-4 w-24 max-w-full bg-bone/15 rounded-none" />
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// QUICK ACTIONS SKELETON - Instrument Rail
// ============================================================================

const skeletonColors = Array.from({ length: 5 }, () => ({
  bg: 'bg-surface-2', border: 'border-line-dark', glow: 'bg-bone/15',
}));

const skeletonWidths = ['110px', '135px', '95px', '100px', '125px'];

export const QuickActionsSkeleton = memo(function QuickActionsSkeleton() {
  return (
    <div className="relative min-w-0 overflow-hidden border border-line-dark bg-surface-1">
      <ShimmerOverlay />
      
      <div className="flex items-center gap-4 overflow-hidden py-3 px-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div 
            key={i} 
            className={`flex-shrink-0 h-[54px] rounded-none ${skeletonColors[i].bg} ${skeletonColors[i].border} border animate-pulse motion-reduce:animate-none flex items-center gap-3 px-5`}
            style={{ 
              width: skeletonWidths[i],
              animationDelay: `${i * 150}ms`,
            }}
          >
            {/* Icon placeholder */}
            <div className={`w-9 h-9 rounded-none ${skeletonColors[i].glow} flex-shrink-0`}>
              <div className="w-full h-full rounded-none bg-bone/25" />
            </div>
            {/* Label placeholder */}
            <div className="h-4 flex-1 rounded-none bg-bone/25" />
          </div>
        ))}
      </div>
    </div>
  );
});

// ============================================================================
// JOB CARD SKELETON (Enhanced)
// ============================================================================

export const EnhancedJobCardSkeleton = memo(function EnhancedJobCardSkeleton() {
  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none"
      style={{
        background: 'var(--surface-1)',
      }}
    >
      <ShimmerOverlay />
      <div className="p-3 md:p-4">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-5 w-40 max-w-full bg-bone/25 rounded-none" />
            <div className="h-3 w-24 max-w-full bg-bone/15 rounded-none" />
          </div>
          <div className="h-8 w-14 bg-bone/15 rounded-none" />
        </div>
        <div className="h-2 bg-bone/15 rounded-none" />
      </div>
    </div>
  );
});

// ============================================================================
// JOBS SECTION SKELETON
// ============================================================================

export const JobsSectionSkeleton = memo(function JobsSectionSkeleton() {
  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none"
      style={{
        background: 'var(--surface-1)',
      }}
    >
      <ShimmerOverlay />
      <div className="p-3 sm:p-4 md:p-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="h-6 w-24 max-w-full bg-bone/15 rounded-none" />
            <div className="w-4 h-4 rounded-none bg-bone/15" />
          </div>
        </div>
        
        {/* Job cards */}
        <div className="space-y-2 sm:space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <EnhancedJobCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// ANNOUNCEMENT CARD SKELETON (Enhanced)
// ============================================================================

export const EnhancedAnnouncementSkeleton = memo(function EnhancedAnnouncementSkeleton() {
  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none"
      style={{
        background: 'var(--surface-1)',
      }}
    >
      <ShimmerOverlay />
      <div className="p-4 sm:p-6">
        {/* Badge and date */}
        <div className="flex items-center gap-3 mb-3">
          <div className="h-6 w-20 bg-bone/15 rounded-none" />
          <div className="h-3 w-24 max-w-full bg-bone/15 rounded-none" />
        </div>
        
        {/* Title */}
        <div className="h-6 sm:h-7 w-3/4 bg-bone/25 rounded-none mb-2" />
        
        {/* Preview text */}
        <div className="space-y-2 mb-4">
          <div className="h-4 w-full bg-bone/15 rounded-none" />
          <div className="h-4 w-2/3 bg-bone/15 rounded-none" />
        </div>
        
        {/* Footer */}
        <div className="pt-3 border-t border-line-dark">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-none bg-bone/15" />
            <div className="space-y-1">
              <div className="h-3 w-20 bg-bone/25 rounded-none" />
              <div className="h-2 w-14 bg-bone/15 rounded-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// NAV CARDS SKELETON (Enhanced)
// ============================================================================

export const EnhancedNavCardsSkeleton = memo(function EnhancedNavCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3 w-full">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="relative min-w-0 overflow-hidden rounded-none border border-line-dark animate-pulse motion-reduce:animate-none h-28 md:h-32"
          style={{
            background: 'var(--surface-1)',
          }}
        >
          <ShimmerOverlay />
          <div className="p-4 h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-none bg-bone/15" />
              <div className="w-5 h-5 rounded-none bg-bone/15" />
            </div>
            <div className="space-y-1.5">
              <div className="h-4 w-24 max-w-full bg-bone/25 rounded-none" />
              <div className="h-3 w-32 max-w-full bg-bone/15 rounded-none" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
});
