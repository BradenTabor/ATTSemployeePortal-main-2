/**
 * AvatarUpload Component
 * 
 * Full avatar upload experience with:
 * - Click to open file picker
 * - Mobile camera capture support
 * - Image cropping modal
 * - Client-side compression
 * - Upload progress indicator
 * - Remove photo functionality
 * - Offline detection
 * 
 * Square hairline controls matching the CANOPY / ORBITAL design system.
 */

import { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Camera, Trash2, Upload, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { logger } from '../../lib/logger';
import { formToast } from '../../lib/formToast';
import { track } from '../../lib/telemetry';
import ImageCropper from './ImageCropper';

// ============================================================================
// TYPES
// ============================================================================

export interface AvatarUploadProps {
  /** Current avatar URL (from AuthContext) */
  currentAvatarUrl?: string | null;
  /** User's full name for initials fallback */
  name?: string | null;
  /** Called after successful upload */
  onUploadComplete?: () => void;
}

type UploadState = 'idle' | 'selecting' | 'cropping' | 'uploading' | 'success' | 'error';

// ============================================================================
// CONSTANTS
// ============================================================================

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB raw
const MAX_COMPRESSED_SIZE = 500 * 1024; // 500KB compressed
const TARGET_SIZE = 400; // 400x400px output
const MIN_DIMENSION = 100; // Minimum width or height in pixels
const MAX_DIMENSION = 10000; // Maximum width or height in pixels

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get initials from name
 */
function getInitials(name: string | null | undefined): string {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/**
 * Read EXIF orientation from image file (1–8). Returns 1 if none/unused, -1 if not JPEG, -2 if parse error.
 * Uses minimal buffer read; see https://stackoverflow.com/a/32490603
 */
function getOrientation(file: File): Promise<number> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const view = new DataView((e.target?.result as ArrayBuffer) ?? new ArrayBuffer(0));
      if (view.getUint16(0, false) !== 0xffd8) {
        return resolve(-2);
      }
      const length = view.byteLength;
      let offset = 2;
      while (offset < length) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xffe1) {
          if (view.getUint32((offset += 2), false) !== 0x45786966) {
            return resolve(-1);
          }
          const little = view.getUint16((offset += 6), false) === 0x4949;
          offset += view.getUint32(offset + 4, little);
          const tags = view.getUint16(offset, little);
          offset += 2;
          for (let i = 0; i < tags; i++) {
            if (view.getUint16(offset + i * 12, little) === 0x0112) {
              return resolve(view.getUint16(offset + i * 12 + 8, little));
            }
          }
          return resolve(-1);
        }
        if ((marker & 0xff00) !== 0xff00) break;
        offset += view.getUint16(offset, false);
      }
      resolve(-1);
    };
    reader.onerror = () => resolve(-1);
    reader.readAsArrayBuffer(file.slice(0, 64 * 1024));
  });
}

/**
 * Apply EXIF orientation via canvas transform and return corrected image as data URL.
 * Orientation 1 = no change; 2–8 = rotate/mirror. Ignores values less than 1.
 */
function resetOrientation(dataUrl: string, orientation: number): Promise<string> {
  if (orientation < 2) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.width;
      const height = img.height;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }
      if (orientation > 4 && orientation < 9) {
        canvas.width = height;
        canvas.height = width;
      } else {
        canvas.width = width;
        canvas.height = height;
      }
      switch (orientation) {
        case 2:
          ctx.transform(-1, 0, 0, 1, width, 0);
          break;
        case 3:
          ctx.transform(-1, 0, 0, -1, width, height);
          break;
        case 4:
          ctx.transform(1, 0, 0, -1, 0, height);
          break;
        case 5:
          ctx.transform(0, 1, 1, 0, 0, 0);
          break;
        case 6:
          ctx.transform(0, 1, -1, 0, height, 0);
          break;
        case 7:
          ctx.transform(0, -1, -1, 0, height, width);
          break;
        case 8:
          ctx.transform(0, -1, 1, 0, 0, width);
          break;
        default:
          break;
      }
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => reject(new Error('Failed to load image for orientation fix'));
    img.src = dataUrl;
  });
}

/**
 * Compress image blob to target size
 */
async function compressImage(blob: Blob, maxSize: number = MAX_COMPRESSED_SIZE): Promise<Blob> {
  // If already small enough, return as-is
  if (blob.size <= maxSize) {
    return blob;
  }
  
  // Create image from blob
  const img = new Image();
  const url = URL.createObjectURL(blob);
  
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
  
  URL.revokeObjectURL(url);
  
  // Compress using canvas
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) throw new Error('Canvas context not available');
  
  canvas.width = TARGET_SIZE;
  canvas.height = TARGET_SIZE;
  
  ctx.drawImage(img, 0, 0, TARGET_SIZE, TARGET_SIZE);
  
  // Try different quality levels
  let quality = 0.85;
  let compressed: Blob | null = null;
  
  while (quality > 0.3) {
    compressed = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', quality);
    });
    
    if (compressed && compressed.size <= maxSize) {
      return compressed;
    }
    
    quality -= 0.1;
  }
  
  // Return best effort
  return compressed || blob;
}

/**
 * Delete old avatar from storage
 */
async function deleteOldAvatar(avatarPath: string): Promise<void> {
  try {
    const { error } = await supabase.storage
      .from('avatars')
      .remove([avatarPath]);
    
    if (error) {
      logger.warn('[AvatarUpload] Failed to delete old avatar:', error);
    }
  } catch (err) {
    logger.warn('[AvatarUpload] Error deleting old avatar:', err);
  }
}

/**
 * Extract avatar path from full URL (public or signed).
 * Strips query string (?token=... or ?v=...) so path is suitable for storage delete.
 */
function getAvatarPathFromUrl(url: string): string | null {
  try {
    const match = url.match(/avatars\/([^?]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function AvatarUpload({
  currentAvatarUrl,
  name,
  onUploadComplete,
}: AvatarUploadProps) {
  const { user, refreshAvatar } = useAuth();
  const [state, setState] = useState<UploadState>('idle');
  const [progress, setProgress] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [avatarUrlVersion, setAvatarUrlVersion] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastRetriedUrlRef = useRef<string | null>(null);
  
  const initials = useMemo(() => getInitials(name), [name]);
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const hasAvatar = currentAvatarUrl && !imageError;

  // Reset load error and bump version when avatar URL changes so we retry displaying the new image
  useEffect(() => {
    setImageError(false);
    setAvatarUrlVersion((v) => v + 1);
    lastRetriedUrlRef.current = null;
  }, [currentAvatarUrl]);

  const avatarImgSrc = currentAvatarUrl
    ? `${currentAvatarUrl}${currentAvatarUrl.includes('?') ? '&' : '?'}v=${avatarUrlVersion}`
    : '';
  
  // Handle file selection
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Reset input for re-selection
    e.target.value = '';
    
    setFeedback(null);

    // Validate file type
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFeedback({ kind: 'error', message: 'Please select a JPEG, PNG, or WebP image.' });
      formToast.error('Invalid File', 'Please select a JPEG, PNG, or WebP image.');
      return;
    }
    
    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      setFeedback({ kind: 'error', message: 'Please select an image under 10MB.' });
      formToast.error('File Too Large', 'Please select an image under 10MB.');
      return;
    }
    
    setState('selecting');
    
    void (async () => {
      try {
        const orientation = await getOrientation(file);
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
        
        // Validate image dimensions before cropping
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => {
            // Get actual dimensions (accounting for orientation)
            let width = img.width;
            let height = img.height;
            
            // Adjust for EXIF orientation (rotated images)
            if (orientation >= 5 && orientation <= 8) {
              [width, height] = [height, width];
            }
            
            // Validate dimensions
            if (width < MIN_DIMENSION || height < MIN_DIMENSION) {
              reject(new Error(`Image is too small. Minimum size is ${MIN_DIMENSION}x${MIN_DIMENSION} pixels.`));
              return;
            }
            
            if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
              reject(new Error(`Image is too large. Maximum size is ${MAX_DIMENSION}x${MAX_DIMENSION} pixels.`));
              return;
            }
            
            resolve();
          };
          img.onerror = () => reject(new Error('Failed to load image'));
          img.src = dataUrl;
        });
        
        const imageToCrop = await resetOrientation(dataUrl, orientation);
        setSelectedImage(imageToCrop);
        setState('cropping');
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to read the selected file.';
        setFeedback({ kind: 'error', message: errorMessage });
        formToast.error('Image Error', errorMessage);
        setState('idle');
      }
    })();
  }, []);
  
  // Handle crop complete
  const handleCropComplete = useCallback(async (croppedBlob: Blob) => {
    if (!user?.id) return;
    
    setFeedback(null);
    setState('uploading');
    setProgress(10);
    
    try {
      // Compress image
      setProgress(20);
      const compressedBlob = await compressImage(croppedBlob);
      setProgress(40);
      
      // Generate unique filename
      const timestamp = Date.now();
      const filename = `${user.id}/${timestamp}.jpeg`;
      
      // Upload to storage
      setProgress(50);
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filename, compressedBlob, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg',
        });
      
      if (uploadError) {
        throw uploadError;
      }
      
      setProgress(70);
      
      // Delete old avatar if exists
      if (currentAvatarUrl) {
        const oldPath = getAvatarPathFromUrl(currentAvatarUrl);
        if (oldPath) {
          await deleteOldAvatar(oldPath);
        }
      }
      
      setProgress(80);
      
      // Update database via RPC (allows employees; direct UPDATE is admin-only)
      const { error: dbError } = await supabase.rpc('update_my_avatar_url', {
        p_path: filename,
      });
      
      if (dbError) {
        throw dbError;
      }
      
      setProgress(90);
      
      // Refresh context
      await refreshAvatar();
      
      setProgress(100);
      setState('success');
      
      // Track telemetry
      track('avatar_uploaded', {
        file_size_kb: Math.round(compressedBlob.size / 1024),
        is_replacement: !!currentAvatarUrl,
      });
      
      setFeedback({ kind: 'success', message: 'Your profile photo has been updated!' });
      formToast.success('Photo Updated', 'Your profile photo has been updated!');
      onUploadComplete?.();
      
      // Reset state after delay
      setTimeout(() => {
        setState('idle');
        setSelectedImage(null);
        setProgress(0);
      }, 1500);
      
    } catch (error) {
      logger.error('[AvatarUpload] Upload failed:', error);
      setState('error');
      
      track('avatar_upload_failed', {
        error_type: error instanceof Error ? error.message : 'unknown',
      });
      
      setFeedback({ kind: 'error', message: 'Failed to upload photo. Please try again.' });
      formToast.error('Upload Failed', 'Failed to upload photo. Please try again.');
      
      setTimeout(() => {
        setState('idle');
        setProgress(0);
      }, 2000);
    }
  }, [user?.id, currentAvatarUrl, refreshAvatar, onUploadComplete]);
  
  // Handle cancel crop
  const handleCancelCrop = useCallback(() => {
    setState('idle');
    setSelectedImage(null);
  }, []);
  
  // Handle remove avatar
  const handleRemoveAvatar = useCallback(async () => {
    if (!user?.id || !currentAvatarUrl) return;
    
    setFeedback(null);
    setState('uploading');
    
    try {
      // Get path from URL
      const avatarPath = getAvatarPathFromUrl(currentAvatarUrl);
      
      // Delete from storage
      if (avatarPath) {
        await deleteOldAvatar(avatarPath);
      }
      
      // Update database via RPC (allows employees; direct UPDATE is admin-only)
      const { error: dbError } = await supabase.rpc('update_my_avatar_url', {
        p_path: null,
      });
      
      if (dbError) {
        throw dbError;
      }
      
      // Refresh context
      await refreshAvatar();
      
      // Track telemetry
      track('avatar_removed', {});
      
      setFeedback({ kind: 'success', message: 'Your profile photo has been removed.' });
      formToast.success('Photo Removed', 'Your profile photo has been removed.');
      setState('idle');
      
    } catch (error) {
      logger.error('[AvatarUpload] Remove failed:', error);
      setFeedback({ kind: 'error', message: 'Failed to remove photo. Please try again.' });
      formToast.error('Remove Failed', 'Failed to remove photo. Please try again.');
      setState('idle');
    }
  }, [user?.id, currentAvatarUrl, refreshAvatar]);
  
  // Handle avatar click
  const handleAvatarClick = useCallback(() => {
    if (!isOnline) {
      formToast.error('Offline', "You're offline. Please connect to upload your photo.");
      return;
    }
    
    if (state !== 'idle') return;
    
    fileInputRef.current?.click();
  }, [isOnline, state]);
  
  // Handle image load error: retry once via refreshAvatar (new signed URL) then clear error
  const handleImageError = useCallback(() => {
    const url = currentAvatarUrl ?? '';
    if (url && lastRetriedUrlRef.current !== url) {
      lastRetriedUrlRef.current = url;
      formToast.info('Retrying…', 'Couldn’t load photo. Fetching again…');
      void (async () => {
        await refreshAvatar();
        await new Promise((r) => setTimeout(r, 1500));
        setImageError(false);
        setAvatarUrlVersion((v) => v + 1);
      })();
      return;
    }
    setImageError(true);
    setFeedback({ kind: 'error', message: 'Couldn’t load photo. Please try again.' });
  }, [currentAvatarUrl, refreshAvatar]);
  
  const busy = state !== 'idle';
  const controlStyle = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-[13px] font-medium text-bone transition-colors duration-150 hover:border-ember hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-void disabled:cursor-not-allowed disabled:border-line-dark disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none';

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(',')}
        onChange={handleFileSelect}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <div className="relative min-w-0 border border-line-dark bg-void p-4 text-bone" aria-busy={busy}>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleAvatarClick}
            disabled={busy || !isOnline}
            aria-label={hasAvatar ? 'Change Photo' : 'Upload Photo'}
            className="group relative h-28 w-28 shrink-0 rounded-full border border-line-dark bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember focus-visible:ring-offset-2 focus-visible:ring-offset-void disabled:cursor-not-allowed"
          >
            <span className="absolute inset-0 overflow-hidden rounded-full">
              {hasAvatar ? (
                <img
                  key={currentAvatarUrl ?? 'avatar'}
                  src={avatarImgSrc}
                  alt={name || 'Profile photo'}
                  onError={handleImageError}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center font-display text-4xl font-semibold tracking-[-0.03em]">{initials}</span>
              )}
              <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-void/80 text-bone opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none">
                <Camera className="h-6 w-6" />
              </span>
            </span>
          </button>
          <div className="min-w-0">
            <Camera aria-hidden="true" className="mb-2 h-5 w-5 text-bone-2" />
            <p className="type-instrument text-bone-2">{hasAvatar ? 'Change' : 'Add Photo'}</p>
          </div>
        </div>

        <div className="mt-4 grid min-w-0 grid-cols-1 gap-2">
          <button type="button" onClick={handleAvatarClick} disabled={busy || !isOnline} className={controlStyle}>
            <Upload aria-hidden="true" className="h-4 w-4 shrink-0" />
            {hasAvatar ? 'Change Photo' : 'Upload Photo'}
          </button>
          {hasAvatar && (
            <button type="button" onClick={handleRemoveAvatar} disabled={busy || !isOnline} className={controlStyle}>
              <Trash2 aria-hidden="true" className="h-4 w-4 shrink-0" />Remove
            </button>
          )}
        </div>

        <div className="mt-3 min-h-5 text-[13px] leading-relaxed text-bone-2" role="status" aria-live="polite">
          {state === 'selecting' && <span className="flex items-center gap-2"><Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" />Preparing...</span>}
          {state === 'cropping' && <span>Preview &amp; crop photo</span>}
          {state === 'uploading' && (
            <div>
              <p className="mb-2 flex items-center gap-2"><Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" /><span className="tabular-nums">Uploading… {Math.round(progress)}%</span></p>
              <div role="progressbar" aria-label="Photo upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} className="h-1 w-full bg-surface-3">
                <div className="h-full bg-ember transition-[width] duration-150 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
          {state === 'idle' && !feedback && <span>JPEG, PNG, WebP · Under 10MB</span>}
        </div>

        {feedback && (
          <p role={feedback.kind === 'error' ? 'alert' : 'status'} className={`mt-2 flex items-start gap-2 border p-3 text-[13px] leading-relaxed ${feedback.kind === 'error' ? 'border-danger text-bone' : 'border-line-dark text-bone'}`}>
            {feedback.kind === 'error' ? <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" /> : <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC84]" />}
            <span className="min-w-0 [overflow-wrap:anywhere]">{feedback.message}</span>
          </p>
        )}
        {!isOnline && <p className="mt-3 text-[13px] leading-relaxed text-bone-2">You're offline. Connect to upload photos.</p>}
      </div>

      {state === 'cropping' && selectedImage && (
        <ImageCropper imageSrc={selectedImage} onCropComplete={handleCropComplete} onCancel={handleCancelCrop} />
      )}
    </>
  );
}
