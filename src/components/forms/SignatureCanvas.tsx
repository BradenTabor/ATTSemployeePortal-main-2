/**
 * SignatureCanvas Component
 * 
 * A touch-friendly signature canvas for capturing digital signatures.
 * Supports both drawing and saved signature quick-apply.
 * 
 * Features:
 * - Touch and mouse drawing support
 * - Clear and undo functionality
 * - Save signature for reuse
 * - Use saved signature with one tap
 * - Export as base64 PNG
 */

import { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Pencil,
  Eraser,
  Save,
  Check,
  Trash2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useUserSignature } from '../../hooks/user';

// =============================================================================
// TYPES
// =============================================================================

interface SignatureCanvasProps {
  /** Current signature value (base64 or empty string) */
  value: string;
  /** Callback when signature changes */
  onChange: (value: string) => void;
  /** Optional placeholder text */
  placeholder?: string;
  /** Whether the field is required */
  required?: boolean;
  /** Optional className */
  className?: string;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function getCoordinates(
  e: React.MouseEvent | React.TouchEvent,
  canvas: HTMLCanvasElement
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  if ('touches' in e) {
    const touch = e.touches[0];
    return {
      x: (touch.clientX - rect.left) * scaleX,
      y: (touch.clientY - rect.top) * scaleY,
    };
  }

  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY,
  };
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 text-ink-2">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

export function SignatureCanvas({
  value,
  onChange,
  placeholder = 'Sign here',
  required,
  className,
}: SignatureCanvasProps) {
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [showSavedOption, setShowSavedOption] = useState(true);

  const {
    signature: savedSignature,
    hasSignature,
    saveCanvasSignature,
    isLoading: signatureLoading,
  } = useUserSignature();

  // Initialize canvas with existing value or clear
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size for retina displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    // Style setup
    ctx.strokeStyle = '#272625'; // CANOPY ink on the paper signing surface
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // If there's an existing value, draw it
    if (value && value.startsWith('data:image')) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
        setHasDrawn(true);
      };
      img.src = value;
    } else {
      // Clear canvas
      ctx.fillStyle = 'transparent';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [value]);

  // Drawing handlers
  const startDrawing = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setHasDrawn(true);
    setShowSavedOption(false);

    const { x, y } = getCoordinates(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }, []);

  const draw = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing) return;
      e.preventDefault();

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { x, y } = getCoordinates(e, canvas);
      ctx.lineTo(x, y);
      ctx.stroke();
    },
    [isDrawing]
  );

  const stopDrawing = useCallback(() => {
    if (!isDrawing) return;
    setIsDrawing(false);

    // Export canvas to base64
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    onChange(dataUrl);
  }, [isDrawing, onChange]);

  // Clear canvas
  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
    setShowSavedOption(true);
    onChange('');
  }, [onChange]);

  // Use saved signature
  const useSavedSignature = useCallback(() => {
    if (!savedSignature?.signature_data) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
      setHasDrawn(true);
      setShowSavedOption(false);
      onChange(savedSignature.signature_data);
    };
    img.src = savedSignature.signature_data;
  }, [savedSignature, onChange]);

  // Save current signature for future use
  const saveForReuse = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL('image/png');
    await saveCanvasSignature(dataUrl);
  }, [saveCanvasSignature]);

  return (
    <div className={cn("min-w-0 space-y-3 text-bone", className)}>
      {/* Label */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="type-instrument block text-bone-2">
          Signature {required && <span className="text-danger">*</span>}
        </label>
        {hasDrawn && !signatureLoading && (
          <button
            type="button"
            onClick={saveForReuse}
            className="flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <Save className="w-3 h-3" />
            Save for reuse
          </button>
        )}
      </div>

      {/* Saved Signature Quick-Apply */}
      <AnimatePresence>
        {hasSignature && showSavedOption && !hasDrawn && (
          <motion.button
            key="saved-signature"
            type="button"
            initial={reduceMotion ? false : { opacity: 1, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={useSavedSignature}
            className="min-h-11 w-full rounded-none border border-line-light bg-paper p-4 text-ink transition-colors duration-150 hover:border-ember hover:bg-paper-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <Check className="h-4 w-4 text-ink-2" />
              <span className="text-sm font-medium text-ink">
                Use Saved Signature
              </span>
            </div>
            {savedSignature?.signature_data && (
              <img
                src={savedSignature.signature_data}
                alt="Your saved signature"
                className="mx-auto h-12 max-w-full object-contain [filter:grayscale(1)_brightness(0.25)]"
              />
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Canvas Container */}
      <div
        className={cn(
          "relative overflow-hidden rounded-none border bg-paper transition-colors duration-150 motion-reduce:transition-none",
          isDrawing
            ? "border-ember"
            : hasDrawn
            ? "border-ink-2"
            : "border-line-light"
        )}
      >
        <FrameTicks />
        {/* Placeholder */}
        {!hasDrawn && !isDrawing && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="flex items-center gap-2 text-ink-2">
              <Pencil className="w-4 h-4" />
              <span className="text-sm">{placeholder}</span>
            </div>
          </div>
        )}

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          className="block h-32 w-full touch-none cursor-crosshair [filter:grayscale(1)_brightness(0.25)]"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />

        {/* Clear Button (positioned inside canvas) */}
        {hasDrawn && (
          <motion.button
            type="button"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            onClick={clearCanvas}
            className="absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-none border border-line-light bg-paper-2 p-2 text-ink-2 transition-colors duration-150 hover:border-ink-2 hover:bg-paper-3 hover:text-ink focus-visible:outline-ember motion-reduce:transition-none"
            title="Clear signature"
          >
            <Eraser className="w-4 h-4" />
          </motion.button>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasDrawn && (
            <button
              type="button"
              onClick={clearCanvas}
              className="flex min-h-11 items-center gap-2 rounded-none border border-line-dark px-3 py-2 text-sm text-danger transition-colors duration-150 hover:border-danger hover:bg-danger/10 focus-visible:outline-ember motion-reduce:transition-none"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          )}
        </div>

        {/* Signature status */}
        <div className="flex items-center gap-1 font-mono text-[11px]">
          {hasDrawn ? (
            <span className="flex items-center gap-2 border border-line-dark px-2 py-1 text-bone">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-verdant-500" />
              <Check className="w-3 h-3" />
              Signed
            </span>
          ) : (
            <span className="text-bone-2">
              Draw your signature above
            </span>
          )}
        </div>
      </div>

      {/* Device Info (for audit trail) */}
      {hasDrawn && (
        <p className="text-right font-mono text-[11px] text-bone-2">
          {new Date().toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      )}
    </div>
  );
}

export default SignatureCanvas;
