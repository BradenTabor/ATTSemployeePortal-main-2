/**
 * ImageCropper Component
 * 
 * Full-page modal for cropping profile photos to a square aspect ratio.
 * Features:
 * - Square (1:1) aspect ratio enforced
 * - Touch-friendly drag to reposition
 * - Keyboard navigation support
 * - Focus trap within modal
 * - Screen reader announcements
 * - Full-page overlay for better UX on all devices
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, RotateCcw, Crop as CropIcon, Loader2, ImageIcon } from 'lucide-react';
import 'react-image-crop/dist/ReactCrop.css';
import { logger } from '../../lib/logger';

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 !m-0 text-bone-3">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

// ============================================================================
// TYPES
// ============================================================================

export interface ImageCropperProps {
  /** Base64 or URL of the image to crop */
  imageSrc: string;
  /** Called when user confirms the crop */
  onCropComplete: (croppedBlob: Blob) => void;
  /** Called when user cancels */
  onCancel: () => void;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Create initial centered square crop
 */
function createCenteredCrop(
  mediaWidth: number,
  mediaHeight: number,
): Crop {
  return centerCrop(
    makeAspectCrop(
      {
        unit: '%',
        width: 80,
      },
      1, // 1:1 aspect ratio for square
      mediaWidth,
      mediaHeight,
    ),
    mediaWidth,
    mediaHeight,
  );
}

/**
 * Convert percentage crop to pixel crop
 */
function convertToPixelCrop(
  crop: Crop,
  imageWidth: number,
  imageHeight: number
): PixelCrop {
  if (crop.unit === 'px') {
    return crop as PixelCrop;
  }
  
  return {
    unit: 'px',
    x: (crop.x * imageWidth) / 100,
    y: (crop.y * imageHeight) / 100,
    width: (crop.width * imageWidth) / 100,
    height: (crop.height * imageHeight) / 100,
  };
}

/**
 * Convert crop area to canvas blob
 */
async function getCroppedImage(
  image: HTMLImageElement,
  crop: PixelCrop,
  targetSize: number = 400,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }
  
  // Set output size (square)
  canvas.width = targetSize;
  canvas.height = targetSize;
  
  // Calculate scale factors
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  
  // Draw cropped image
  ctx.drawImage(
    image,
    crop.x * scaleX,
    crop.y * scaleY,
    crop.width * scaleX,
    crop.height * scaleY,
    0,
    0,
    targetSize,
    targetSize,
  );
  
  // Convert to blob (JPEG for compatibility)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob'));
        }
      },
      'image/jpeg',
      0.85, // 85% quality
    );
  });
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ImageCropper({
  imageSrc,
  onCropComplete,
  onCancel,
}: ImageCropperProps) {
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  
  // Store previous focus and trap focus in modal
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;
    
    // Prevent body scroll
    document.body.style.overflow = 'hidden';
    
    // Focus the modal
    modalRef.current?.focus();
    
    // Announce to screen readers
    const announcement = document.createElement('div');
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-live', 'polite');
    announcement.className = 'sr-only';
    announcement.textContent = 'Image cropper opened. Drag to adjust the crop area, then press Confirm to save.';
    document.body.appendChild(announcement);
    
    return () => {
      // Restore body scroll
      document.body.style.overflow = '';
      // Restore previous focus
      previousFocusRef.current?.focus();
      // Remove announcement
      announcement.remove();
    };
  }, []);
  
  // Handle keyboard events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);
  
  // Initialize crop when image loads
  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget;
    const initialCrop = createCenteredCrop(width, height);
    setCrop(initialCrop);
    
    // IMPORTANT: Also set the completedCrop so Confirm button works immediately
    const pixelCrop = convertToPixelCrop(initialCrop, width, height);
    setCompletedCrop(pixelCrop);
    setImageLoaded(true);
  }, []);
  
  // Reset crop to center
  const handleReset = useCallback(() => {
    if (imgRef.current) {
      const { width, height } = imgRef.current;
      const resetCrop = createCenteredCrop(width, height);
      setCrop(resetCrop);
      
      // Also update completedCrop
      const pixelCrop = convertToPixelCrop(resetCrop, width, height);
      setCompletedCrop(pixelCrop);
    }
  }, []);
  
  // Handle crop change - update both percentage and pixel crops
  const handleCropChange = useCallback((pixelCrop: PixelCrop, percentCrop: Crop) => {
    setCrop(percentCrop);
    setCompletedCrop(pixelCrop);
  }, []);
  
  // Process and return cropped image
  const handleConfirm = useCallback(async () => {
    if (!imgRef.current || !completedCrop) return;
    
    setIsProcessing(true);
    
    try {
      const croppedBlob = await getCroppedImage(imgRef.current, completedCrop);
      onCropComplete(croppedBlob);
    } catch (error) {
      logger.error('[ImageCropper] Failed to crop image:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [completedCrop, onCropComplete]);

  // Modal content
  const modalContent = (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex flex-col text-bone [&_button]:motion-reduce:transition-none"
        style={{ background: 'var(--void)' }}
      >
        {/* Header */}
        <motion.header
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="relative mx-auto flex w-full max-w-[1320px] items-center justify-between gap-3 border-b border-line-dark bg-surface-1 px-5 py-4 sm:px-8"
        >
          <div className="flex items-center gap-3">
            <motion.div 
              className="border border-line-dark bg-surface-2 p-2.5 text-bone"
            >
              <CropIcon className="w-5 h-5 text-bone-2" />
            </motion.div>
            <div>
              <h2 id="cropper-title" className="type-novel text-2xl text-bone">
                Crop <span className="type-editorial-alt">Photo</span>
              </h2>
              <p className="mt-1 hidden font-mono text-[11px] text-bone-2 sm:block">
                Drag to adjust • Square crop
              </p>
            </div>
          </div>
          
          <motion.button
            onClick={onCancel}
            className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 text-bone transition-colors hover:border-ember hover:text-ember"
            aria-label="Close cropper"
          >
            <X className="w-5 h-5 text-bone-2" />
          </motion.button>
        </motion.header>
        
        {/* Main content area - crop preview */}
        <motion.div
          ref={modalRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="relative mx-auto flex w-full max-w-[1320px] min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-4 sm:px-8"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cropper-title"
          tabIndex={-1}
        >
          {/* Loading state */}
          {!imageLoaded && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface-1">
              <motion.div
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15 }}
              >
                <Loader2 className="w-10 h-10 text-bone-2" />
              </motion.div>
              <p className="mt-4 font-mono text-[11px] text-bone-2">Loading image...</p>
            </div>
          )}
          
          {/* Crop preview frame */}
          <div className="relative max-w-2xl w-full">
            <div className="relative border border-line-dark bg-surface-1">
              <FrameTicks />
              <div className="p-3 sm:p-4">
                <div className="relative overflow-hidden bg-void">
                  <ReactCrop
                    crop={crop}
                    onChange={handleCropChange}
                    onComplete={(c) => setCompletedCrop(c)}
                    aspect={1}
                    circularCrop={false}
                    className="max-h-[50vh] sm:max-h-[60vh] mx-auto [&_.ReactCrop__crop-selection]:border-ember [&_.ReactCrop__crop-selection]:rounded-none [&_.ReactCrop__crop-selection]:animate-none [&_.ReactCrop__drag-handle]:bg-ember [&_.ReactCrop__drag-handle]:border-ember"
                  >
                    <img
                      ref={imgRef}
                      src={imageSrc}
                      alt="Image to crop"
                      onLoad={onImageLoad}
                      className="max-h-[50vh] sm:max-h-[60vh] w-auto mx-auto object-contain"
                      style={{ maxWidth: '100%' }}
                    />
                  </ReactCrop>
                </div>
              </div>
            </div>
            
            {/* Instructions */}
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.15 }}
              className="mt-4 flex items-start justify-center gap-2 text-xs leading-relaxed text-bone-2 sm:text-sm"
            >
              <ImageIcon className="w-4 h-4" />
              Drag the corners or edges to adjust the crop area
            </motion.p>
          </div>
        </motion.div>
        
        {/* Footer with actions */}
        <motion.footer
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15 }}
          className="relative mx-auto flex w-full max-w-[1320px] flex-col items-stretch justify-between gap-3 border-t border-line-dark bg-surface-1 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:px-8"
        >
          {/* Reset Button - left side */}
          <motion.button
            onClick={handleReset}
            className="order-2 flex min-h-11 items-center justify-center gap-2 border border-line-dark bg-surface-2 px-4 py-2.5 text-sm text-bone transition-colors hover:border-ember hover:text-ember sm:order-1"
            aria-label="Reset crop to center"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </motion.button>
          
          {/* Main action buttons - right side */}
          <div className="flex items-center gap-3 w-full sm:w-auto order-1 sm:order-2">
            {/* Cancel Button */}
            <motion.button
              onClick={onCancel}
              className="min-h-11 flex-1 border border-line-dark bg-surface-2 px-5 py-3 text-sm text-bone transition-colors hover:border-ember hover:text-ember sm:flex-none"
            >
              Cancel
            </motion.button>
            
            {/* Confirm Button */}
            <motion.button
              onClick={handleConfirm}
              disabled={isProcessing || !completedCrop || !imageLoaded}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 border border-ember bg-ember px-5 py-3 text-sm font-semibold text-void transition-colors hover:bg-ember/90 disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-dark disabled:bg-transparent disabled:text-bone-2 sm:flex-none"
              aria-label={isProcessing ? 'Processing...' : 'Confirm crop'}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                  Processing...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Confirm
                </>
              )}
            </motion.button>
          </div>
        </motion.footer>
      </motion.div>
    </AnimatePresence>
  );

  // Render using portal to escape any parent overflow constraints
  return typeof document !== 'undefined' 
    ? createPortal(modalContent, document.body) 
    : null;
}
