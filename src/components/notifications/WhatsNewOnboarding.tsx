/**
 * WhatsNewOnboarding — CANOPY / ORBITAL feature briefing
 * 
 * Full-page onboarding overlay showcasing new app features.
 * Only displays ONCE when user first logs into an updated app version.
 * 
 * Features:
 * - Square instrument frames showing feature previews
 * - Detailed sub-feature breakdowns with icons
 * - Reduced-motion safe reveals and optional completion confetti
 * - Swipeable carousel with progress indicators
 * - "Get Started" celebration on final slide
 * - Remembers completion via localStorage
 * - Respects prefers-reduced-motion
 */

import { memo, useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { 
  ChevronLeft, 
  ChevronRight, 
  X, 
  Sparkles,
  Check,
  ArrowRight,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  APP_VERSION, 
  WHATS_NEW_FEATURES, 
  shouldShowOnboarding, 
  setOnboardingCompleted,
  type WhatsNewFeature,
} from '../../lib/appVersion';
import { getDeviceCapabilities } from '../../lib/mobilePerf';

// Magic UI Components
import { Confetti, ConfettiRef } from '../ui/confetti';

// Feature Previews
import { FeaturePreview, FeaturePreviewType } from './FeaturePreviews';

const PRIMARY_BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-paper hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none';
const SECONDARY_BUTTON = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-1 px-4 py-3 text-sm text-bone-2 transition-colors hover:bg-surface-3 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none';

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

interface FloatingParticlesProps {
  color: string;
}

const FloatingParticles = memo(function FloatingParticles({ color }: FloatingParticlesProps) {
  // Reduce particle count on mobile for performance
  const particleCount = typeof window !== 'undefined' && window.innerWidth < 640 ? 10 : 20;
  
  // Generate random values once on mount using useState with lazy initialization
  // This avoids calling Math.random() during render (React purity rule)
  const [particles] = useState(() => 
    Array.from({ length: particleCount }).map((_, i) => ({
      id: i,
      size: Math.random() * 3 + 1.5,
      initialX: Math.random() * 100,
      initialY: Math.random() * 100,
      duration: 15 + Math.random() * 10,
      delay: Math.random() * 5,
      // Pre-compute the random drift for animation to avoid calling Math.random during render
      driftX: Math.random() * 10 - 5,
    }))
  );

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {particles.map((p) => (
        <span key={p.id} className="absolute opacity-20"
          style={{ left: p.initialX + '%', top: p.initialY + '%', width: p.size, height: 1, backgroundColor: color }} />
      ))}
    </div>
  );
});

interface SubFeatureCardProps {
  icon: string;
  title: string;
  description: string;
  index: number;
  enableAnimations: boolean;
}

const SubFeatureCard = memo(function SubFeatureCard({ icon, title, description, index, enableAnimations }: SubFeatureCardProps) {
  return (
    <motion.div initial={enableAnimations ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      className="flex min-w-0 items-start gap-3 border border-line-dark bg-surface-1 p-4">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark text-lg">{icon}</span>
      <div className="min-w-0">
        <p className="type-instrument mb-2 text-bone-2">{String(index + 1).padStart(2, '0')} / Feature</p>
        <p className="text-sm font-semibold leading-snug text-bone">{title}</p>
        <p className="mt-2 text-sm leading-relaxed text-bone-2">{description}</p>
      </div>
    </motion.div>
  );
});

interface FeatureSlideProps {
  feature: WhatsNewFeature;
  direction: number;
  enableAnimations: boolean;
}

const FeatureSlide = memo(function FeatureSlide({ feature, direction, enableAnimations }: FeatureSlideProps) {
  return (
    <motion.div key={feature.id} custom={direction}
      initial={enableAnimations ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      className="grid w-full min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)] lg:gap-10">
      <div className="relative mx-auto w-full max-w-[300px] border border-line-dark bg-surface-1 p-3">
        <FrameTicks />
        <p className="type-instrument mb-3 border-b border-line-dark pb-3 text-bone-2">ATTS / Feature preview</p>
        <FeaturePreview type={(feature.screenshotPlaceholder || 'profile') as FeaturePreviewType} />
      </div>
      <div className="min-w-0">
        {feature.highlight && (
          <span className="type-instrument mb-4 inline-flex items-center gap-2 border border-line-dark bg-surface-1 px-3 py-2 text-bone-2">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden />{feature.highlight}
          </span>
        )}
        <h2 className="type-novel flex items-start gap-3 text-[clamp(1.5rem,4vw,2rem)] text-bone">
          <span className="text-2xl" aria-hidden>{feature.icon}</span><span className="min-w-0">{feature.title}</span>
        </h2>
        <p className="mb-5 mt-4 max-w-[68ch] text-sm leading-relaxed text-bone-2 sm:text-base">{feature.description}</p>
        {feature.subFeatures && feature.subFeatures.length > 0 && (
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {feature.subFeatures.map((sub, i) => (
              <SubFeatureCard key={sub.title} icon={sub.icon} title={sub.title} description={sub.description} index={i} enableAnimations={enableAnimations} />
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
});

interface ProgressDotsProps {
  total: number;
  current: number;
  onSelect: (index: number) => void;
  features: WhatsNewFeature[];
  enableAnimations: boolean;
}

const ProgressDots = memo(function ProgressDots({ total, current, onSelect, features, enableAnimations }: ProgressDotsProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-center gap-2">
      {Array.from({ length: total }).map((_, index) => {
        const isActive = index === current;
        return (
          <motion.button key={index} onClick={() => onSelect(index)}
            initial={false} animate={{ opacity: 1 }} transition={{ duration: enableAnimations ? 0.15 : 0 }}
            className={'flex h-11 min-w-11 items-center justify-center rounded-none border px-2 font-mono text-[11px] tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none ' + (isActive ? 'border-ember bg-ember/10 text-ember' : 'border-line-dark bg-surface-1 text-bone-2 hover:bg-surface-3 hover:text-bone')}
            aria-current={isActive ? 'step' : undefined}
            aria-label={ 'Go to feature ' + (index + 1) + ': ' + features[index]?.title }>
            {String(index + 1).padStart(2, '0')}
          </motion.button>
        );
      })}
    </div>
  );
});

// ============================================================================
// MAIN COMPONENT
// ============================================================================

function WhatsNewOnboardingComponent() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isVisible, setIsVisible] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const confettiRef = useRef<ConfettiRef>(null);

  const features = WHATS_NEW_FEATURES;
  const isLastSlide = currentIndex === features.length - 1;

  // Check device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isLowEnd;

  // Check if onboarding should be shown (only after user is logged in)
  useEffect(() => {
    if (user && shouldShowOnboarding()) {
      // Small delay to let the dashboard render first
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const handleNext = useCallback(() => {
    if (currentIndex < features.length - 1) {
      setDirection(1);
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, features.length]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex((prev) => prev - 1);
    }
  }, [currentIndex]);

  const handleSelect = useCallback((index: number) => {
    setDirection(index > currentIndex ? 1 : -1);
    setCurrentIndex(index);
  }, [currentIndex]);

  const handleComplete = useCallback(() => {
    // Fire confetti celebration
    if (confettiRef.current && enableAnimations) {
      confettiRef.current.fire({
        particleCount: 100,
        spread: 70,
        origin: { x: 0.5, y: 0.6 },
        colors: ['#FF3D00', '#EFEEEA', '#E4EAE1', '#A6A39D', '#6A6966'],
      });
    }

    // Mark onboarding as completed
    setOnboardingCompleted(APP_VERSION);
    
    // Delay hiding to show confetti
    setTimeout(() => {
      setIsVisible(false);
      
      // Navigate to the first feature's link if available
      const firstFeatureWithLink = features.find(f => f.linkTo);
      if (firstFeatureWithLink?.linkTo) {
        setTimeout(() => {
          navigate(firstFeatureWithLink.linkTo!);
        }, 300);
      }
    }, enableAnimations ? 1000 : 100);
  }, [features, navigate, enableAnimations]);

  const handleSkip = useCallback(() => {
    setOnboardingCompleted(APP_VERSION);
    setIsVisible(false);
  }, []);

  const handleDragEnd = useCallback((_: unknown, info: PanInfo) => {
    const threshold = 50;
    if (info.offset.x < -threshold && currentIndex < features.length - 1) {
      handleNext();
    } else if (info.offset.x > threshold && currentIndex > 0) {
      handlePrev();
    }
  }, [currentIndex, features.length, handleNext, handlePrev]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') handleNext();
    if (e.key === 'ArrowLeft') handlePrev();
    if (e.key === 'Escape') handleSkip();
    if (e.key === 'Enter' && isLastSlide) handleComplete();
  }, [handleNext, handlePrev, handleSkip, handleComplete, isLastSlide]);

  return createPortal(
    <>
      {isVisible && enableAnimations && <Confetti ref={confettiRef} />}
      <AnimatePresence mode="wait">
        {isVisible && (
          <motion.div key="whats-new"
            initial={enableAnimations ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[90] flex flex-col bg-void text-bone"
            onKeyDown={handleKeyDown} tabIndex={0} role="dialog" aria-modal="true" aria-label="What's New in ATTS Portal">
            {enableAnimations && <FloatingParticles color="#E4EAE1" />}
            <header className="relative z-10 shrink-0 border-b border-line-dark bg-surface-1 pt-[env(safe-area-inset-top,0px)]">
              <div className="mx-auto flex w-full max-w-[1320px] items-start justify-between gap-4 px-5 py-5 sm:px-8 sm:py-6">
                <div className="min-w-0">
                  <p className="type-instrument mb-3 text-bone-2">What's New in v{APP_VERSION}</p>
                  <h1 className="type-novel text-[clamp(1.75rem,4vw,3rem)]">Explore New <span className="type-editorial-alt">Features</span></h1>
                  <p className="mt-3 text-sm leading-relaxed text-bone-2">Swipe or use arrows to explore • {currentIndex + 1} of {features.length}</p>
                </div>
                <motion.button onClick={handleSkip} className={SECONDARY_BUTTON + ' shrink-0'}>
                  Skip<X className="h-4 w-4" aria-hidden />
                </motion.button>
              </div>
            </header>
            <div className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain">
              <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} onDragEnd={handleDragEnd}
                className="mx-auto w-full max-w-[1320px] cursor-grab px-5 py-6 active:cursor-grabbing sm:px-8 sm:py-8">
                <AnimatePresence mode="wait" custom={direction}>
                  <FeatureSlide key={currentIndex} feature={features[currentIndex]} direction={direction} enableAnimations={enableAnimations} />
                </AnimatePresence>
              </motion.div>
            </div>
            <div className="relative z-10 shrink-0 border-t border-line-dark bg-surface-1 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
              <div className="mx-auto w-full max-w-[1320px] space-y-4 px-5 sm:px-8">
                <ProgressDots total={features.length} current={currentIndex} onSelect={handleSelect} features={features} enableAnimations={enableAnimations} />
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <AnimatePresence>
                    {currentIndex > 0 && (
                      <motion.button key="previous" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                        onClick={handlePrev} className={SECONDARY_BUTTON} aria-label="Previous feature"><ChevronLeft className="h-5 w-5" aria-hidden /></motion.button>
                    )}
                  </AnimatePresence>
                  {isLastSlide ? (
                    <button onClick={handleComplete} className={PRIMARY_BUTTON}><Check className="h-4 w-4" aria-hidden />Get Started</button>
                  ) : (
                    <motion.button onClick={handleNext} className={PRIMARY_BUTTON}>Next Feature<ArrowRight className="h-4 w-4" aria-hidden /></motion.button>
                  )}
                  <AnimatePresence>
                    {currentIndex < features.length - 1 && (
                      <motion.button key="next" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
                        onClick={handleNext} className={SECONDARY_BUTTON} aria-label="Next feature"><ChevronRight className="h-5 w-5" aria-hidden /></motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}

export const WhatsNewOnboarding = memo(WhatsNewOnboardingComponent);
export default WhatsNewOnboarding;
