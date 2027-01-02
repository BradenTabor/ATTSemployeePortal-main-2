/**
 * SignaturePad: canvas signature with validation and optional storage path.
 * Uses SignatureCanvas for drawing; validates (min bounding box, min ink) and
 * uploads to Supabase Storage. Outputs storage path for form submission.
 */

import { useCallback, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { SignatureCanvas } from './SignatureCanvas';
import { validateSignatureFromDataUrl } from '../../lib/signatureValidation';
import { useSignatureUpload } from '../../hooks/useSignatureUpload';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { Pencil } from 'lucide-react';

const BUCKET = 'signatures';

export interface SignaturePadProps {
  /** Current value: storage path or empty */
  value: string;
  /** Callback with storage path after validate + upload */
  onChange: (path: string) => void;
  /** Form type for storage path (userId/formType/timestamp.png) */
  formType: 'jsa' | 'dvir' | 'equipment';
  /** Whether the field is required */
  required?: boolean;
  /** Optional validation error from parent */
  error?: string;
  className?: string;
}

export function SignaturePad({
  value,
  onChange,
  formType,
  required,
  error,
  className,
}: SignaturePadProps) {
  const { user } = useAuth();
  const { uploadSignature } = useSignatureUpload();
  const [dataUrl, setDataUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleCanvasChange = useCallback(
    async (newDataUrl: string) => {
      setDataUrl(newDataUrl);
      setValidationError(null);

      if (!newDataUrl || !user?.id) {
        onChange('');
        return;
      }

      const validation = await validateSignatureFromDataUrl(newDataUrl);
      if (!validation.valid) {
        setValidationError(validation.error ?? 'Invalid signature');
        onChange('');
        return;
      }

      setUploading(true);
      try {
        const path = await uploadSignature(newDataUrl, formType, user.id);
        onChange(path);
      } catch {
        setValidationError('Upload failed. Try again.');
        onChange('');
      } finally {
        setUploading(false);
      }
    },
    [onChange, formType, user?.id, uploadSignature]
  );

  const handleClear = useCallback(() => {
    setDataUrl('');
    setValidationError(null);
    onChange('');
  }, [onChange]);

  const publicUrl = value
    ? supabase.storage.from(BUCKET).getPublicUrl(value).data.publicUrl
    : null;

  if (value && publicUrl) {
    return (
      <div className={cn('min-w-0 space-y-3 text-bone', className)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="type-instrument block text-bone-2">
            Signature {required && <span className="text-danger">*</span>}
          </label>
          <button
            type="button"
            onClick={handleClear}
            className="flex min-h-11 items-center gap-2 rounded-none border border-line-dark bg-surface-2 px-3 py-2 text-sm text-bone transition-colors duration-150 hover:border-bone/40 hover:bg-surface-3 focus-visible:outline-ember motion-reduce:transition-none"
          >
            <Pencil className="w-3 h-3" />
            Change
          </button>
        </div>
        <div className="relative rounded-none border border-line-light bg-paper p-3">
          <span aria-hidden="true" className="pointer-events-none absolute inset-px text-ink-2">
            <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
            <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
            <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
            <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
          </span>
          <img
            src={publicUrl}
            alt="Your signature"
            className="mx-auto h-20 max-w-full object-contain [filter:grayscale(1)_brightness(0.25)]"
          />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <div className={cn('min-w-0 space-y-3 text-bone', className)}>
      <SignatureCanvas
        value={dataUrl}
        onChange={handleCanvasChange}
        placeholder="Sign here"
        required={required}
      />
      {uploading && (
        <p className="type-instrument border-l border-blueprint pl-3 text-bone-2" role="status">Uploading signature…</p>
      )}
      {validationError && (
        <p className="text-sm text-danger">{validationError}</p>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
