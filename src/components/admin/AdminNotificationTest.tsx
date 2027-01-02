/**
 * AdminNotificationTest Component
 * 
 * Secure admin-only panel for testing the notification system.
 * 
 * SECURITY:
 * - Component only renders if user has 'admin' role
 * - Calls admin-create-notification Edge Function (which handles auth server-side)
 * - NEVER includes INTERNAL_SECRET or any server secrets
 */

import { useState, useCallback, memo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Send, CheckCircle, AlertTriangle, Users, User, Briefcase, ChevronDown, Loader2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabaseClient';
import { toast } from '../../lib/toast';
import { logger } from '../../lib/logger';
import {
  type NotificationCategory,
  type NotificationSeverity,
  type NotificationTargetType,
  type CreateNotificationRequest,
  type CreateNotificationResponse,
  type CreateNotificationErrorResponse,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  NOTIFICATION_TARGET_TYPES,
  TARGETABLE_ROLES,
} from '../../types/notifications';

interface FormState {
  title: string;
  body: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  targetType: NotificationTargetType;
  targetRef: string;
}

const initialFormState: FormState = {
  title: '',
  body: '',
  category: 'announcement',
  severity: 'low',
  targetType: 'user',
  targetRef: '',
};

function AdminNotificationTestComponent() {
  const reduce = useReducedMotion();
  const { role, user } = useAuth();
  const isAdmin = role === 'admin';

  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    type: 'success' | 'error';
    message: string;
    eventId?: string;
    dispatched?: number;
    skipped?: number;
  } | null>(null);

  // Update form field
  const updateField = useCallback(<K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormState(prev => ({ ...prev, [field]: value }));
    setResult(null); // Clear previous result when form changes
  }, []);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formState.title.trim()) {
      toast.error('Title is required');
      return;
    }

    // Validate target_ref for role and crew targets
    if ((formState.targetType === 'role' || formState.targetType === 'crew') && !formState.targetRef) {
      toast.error(`Please select a ${formState.targetType === 'role' ? 'role' : 'job'} to target`);
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      // Build request payload
      const payload: CreateNotificationRequest = {
        category: formState.category,
        severity: formState.severity,
        target_type: formState.targetType,
        title: formState.title.trim(),
        body: formState.body.trim() || undefined,
        url: '/dashboard', // Default to dashboard
      };

      // Add target_ref based on target type
      if (formState.targetType === 'user') {
        // "Just Me" - use current user's ID
        payload.target_ref = user?.id;
      } else if (formState.targetType === 'role' || formState.targetType === 'crew') {
        payload.target_ref = formState.targetRef;
      }
      // 'all' doesn't need target_ref

      logger.info('[AdminNotificationTest] Sending notification:', payload);

      // Call the secure admin Edge Function
      const { data, error } = await supabase.functions.invoke<CreateNotificationResponse | CreateNotificationErrorResponse>(
        'admin-create-notification',
        { body: payload }
      );

      if (error) {
        logger.error('[AdminNotificationTest] Edge Function error:', error);
        throw new Error(error.message || 'Failed to send notification');
      }

      if (!data) {
        throw new Error('No response from server');
      }

      // Check if response indicates failure
      if ('success' in data && data.success === false) {
        const errorData = data as CreateNotificationErrorResponse;
        throw new Error(errorData.error || 'Unknown error');
      }

      // Success!
      const successData = data as CreateNotificationResponse;
      logger.info('[AdminNotificationTest] Success:', successData);

      setResult({
        type: 'success',
        message: `Notification sent successfully!`,
        eventId: successData.event_id,
        dispatched: successData.dispatched,
        skipped: successData.skipped,
      });

      toast.success('Notification sent!', `Dispatched to ${successData.dispatched} user(s)`);

      // Reset form on success
      setFormState(initialFormState);

    } catch (err) {
      logger.error('[AdminNotificationTest] Error:', err);
      const message = err instanceof Error ? err.message : 'An unexpected error occurred';
      
      setResult({
        type: 'error',
        message,
      });

      toast.error('Failed to send notification', message);
    } finally {
      setLoading(false);
    }
  }, [formState, user?.id]);

  // Don't render for non-admins (security gate at component level)
  if (!isAdmin) {
    return null;
  }

  // Get target type icon
  const getTargetIcon = (type: NotificationTargetType) => {
    switch (type) {
      case 'user': return <User aria-hidden="true" className="w-4 h-4" />;
      case 'all': return <Users aria-hidden="true" className="w-4 h-4" />;
      case 'role': return <Users aria-hidden="true" className="w-4 h-4" />;
      case 'crew': return <Briefcase aria-hidden="true" className="w-4 h-4" />;
      default: return null;
    }
  };

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1320px] border border-line-dark bg-surface-1 px-5 py-6 text-bone sm:px-8">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      <div className="mb-6 border-b border-line-dark pb-5">
        <p className="type-instrument mb-2 text-bone-2">Admin / Notifications</p>
        <h3 className="type-novel text-2xl text-bone">Notification <span className="italic">test</span></h3>
      </div>
      {/* Form Container */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Title Input */}
        <div className="space-y-2">
          <label 
            htmlFor="notification-title" 
            className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
          >
            Title <span className="text-bone">*</span>
          </label>
          <input
            id="notification-title"
            type="text"
            value={formState.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="Enter notification title..."
            required
            maxLength={100}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:text-sm [color-scheme:light]"
          />
        </div>

        {/* Body Textarea */}
        <div className="space-y-2">
          <label 
            htmlFor="notification-body" 
            className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
          >
            Body <span className="text-bone-2">(optional)</span>
          </label>
          <textarea
            id="notification-body"
            value={formState.body}
            onChange={(e) => updateField('body', e.target.value)}
            placeholder="Enter notification message..."
            rows={3}
            maxLength={500}
            className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:text-sm [color-scheme:light] resize-none"
          />
        </div>

        {/* Category and Severity Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Category Select */}
          <div className="space-y-2">
            <label 
              htmlFor="notification-category" 
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
            >
              Category
            </label>
            <div className="relative">
              <select
                id="notification-category"
                value={formState.category}
                onChange={(e) => updateField('category', e.target.value as NotificationCategory)}
                className="min-h-11 w-full min-w-0 cursor-pointer appearance-none rounded-none border border-line-light bg-paper px-4 py-3 pr-9 text-base text-ink focus-visible:outline-ember sm:text-sm [color-scheme:light]"
              >
                {NOTIFICATION_CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            </div>
          </div>

          {/* Severity Select */}
          <div className="space-y-2">
            <label 
              htmlFor="notification-severity" 
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
            >
              Severity
            </label>
            <div className="relative">
              <select
                id="notification-severity"
                value={formState.severity}
                onChange={(e) => updateField('severity', e.target.value as NotificationSeverity)}
                className="min-h-11 w-full min-w-0 cursor-pointer appearance-none rounded-none border border-line-light bg-paper px-4 py-3 pr-9 text-base text-ink focus-visible:outline-ember sm:text-sm [color-scheme:light]"
              >
                {NOTIFICATION_SEVERITIES.map(sev => (
                  <option key={sev.value} value={sev.value}>
                    {sev.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            </div>
          </div>
        </div>

        {/* Target Type Selection */}
        <div className="space-y-2">
          <label className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">
            Send To
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {NOTIFICATION_TARGET_TYPES.map(target => (
              <button
                key={target.value}
                type="button"
                aria-pressed={formState.targetType === target.value}
                onClick={() => {
                  updateField('targetType', target.value);
                  updateField('targetRef', ''); // Reset target ref when type changes
                }}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-none border px-2 py-3 transition-colors motion-reduce:transition-none ${
                  formState.targetType === target.value
                    ? 'border-ember bg-ember/10 text-ember'
                    : 'border-line-dark bg-surface-2 text-bone-2 hover:border-bone/40 hover:bg-surface-3'
                }`}
              >
                {getTargetIcon(target.value)}
                <span className="text-sm font-medium">{target.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Conditional Target Ref Input */}
        {formState.targetType === 'role' && (
          <motion.div 
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className="space-y-2"
          >
            <label 
              htmlFor="notification-role" 
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
            >
              Select Role
            </label>
            <div className="relative">
              <select
                id="notification-role"
                value={formState.targetRef}
                onChange={(e) => updateField('targetRef', e.target.value)}
                required
                className="min-h-11 w-full min-w-0 cursor-pointer appearance-none rounded-none border border-line-light bg-paper px-4 py-3 pr-9 text-base text-ink focus-visible:outline-ember sm:text-sm [color-scheme:light]"
              >
                <option value="">Choose a role...</option>
                {TARGETABLE_ROLES.map(role => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            </div>
          </motion.div>
        )}

        {formState.targetType === 'crew' && (
          <motion.div 
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1 }}
            className="space-y-2"
          >
            <label 
              htmlFor="notification-job" 
              className="block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2"
            >
              Job ID
            </label>
            <input
              id="notification-job"
              type="text"
              value={formState.targetRef}
              onChange={(e) => updateField('targetRef', e.target.value)}
              placeholder="Enter job UUID..."
              required
              className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper px-4 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:text-sm [color-scheme:light]"
            />
            <p className="text-xs text-bone-2">
              Enter the UUID of the job whose crew should receive this notification
            </p>
          </motion.div>
        )}

        {/* Result Message */}
        {result && (
          <motion.div
            role={result.type === 'error' ? 'alert' : 'status'}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.1 }}
            className={`border p-4 ${
              result.type === 'success'
                ? 'border-line-dark bg-surface-2 text-bone'
                : 'border-danger/40 bg-danger/10 text-danger'
            }`}
          >
            <div className="flex items-start gap-3">
              {result.type === 'success' ? (
                <CheckCircle aria-hidden="true" className="w-5 h-5 flex-shrink-0 mt-0.5 text-bone-2" />
              ) : (
                <AlertTriangle aria-hidden="true" className="w-5 h-5 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <p className="break-words font-medium [overflow-wrap:anywhere]">{result.message}</p>
                {result.type === 'success' && (
                  <div className="mt-2 space-y-2 text-sm text-bone-2">
                    <p>Event ID: <code className="break-all border border-line-dark bg-void px-1.5 py-0.5 font-mono text-[11px] text-bone-2">{result.eventId}</code></p>
                    <p>Dispatched: {result.dispatched} | Skipped: {result.skipped}</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading || !formState.title.trim()}
          className="cta-ember cta-shape-leaf flex min-h-11 w-full items-center justify-center gap-2 border px-6 py-3.5 font-semibold focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transition-none"
        >
          {loading ? (
            <>
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
              <span>Sending...</span>
            </>
          ) : (
            <>
              <Send aria-hidden="true" className="w-5 h-5" />
              <span>Send Test Notification</span>
            </>
          )}
        </button>

        {/* Security Notice */}
        <p className="text-xs leading-relaxed text-bone-2">
          This notification will be processed through the secure admin gateway.
          All actions are logged for audit purposes.
        </p>
      </form>
    </div>
  );
}

export const AdminNotificationTest = memo(AdminNotificationTestComponent);
export default AdminNotificationTest;

