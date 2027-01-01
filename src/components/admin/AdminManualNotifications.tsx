/**
 * AdminManualNotifications Component
 * 
 * Premium admin panel for sending manual push notifications to users.
 * Supports targeting all users, specific roles, job crews, or individual users.
 * 
 * SECURITY:
 * - Component only renders if user has 'admin' role
 * - Calls admin-create-notification Edge Function (auth handled server-side)
 * - All actions are logged for audit purposes
 */

import { useState, useCallback, memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send,
  Check,
  CheckCircle, 
  AlertTriangle, 
  Users, 
  User, 
  Briefcase,
  Megaphone,
  ShieldAlert,
  Calendar,
  Clock,
  AlertCircle,
  Zap,
  ChevronRight,
  Award,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from '../../lib/toast';
import { useCreateNotification } from '../../hooks/admin';
import {
  type NotificationCategory,
  type NotificationSeverity,
  type NotificationTargetType,
  type CreateNotificationRequest,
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
  severity: 'medium',
  targetType: 'all',
  targetRef: '',
};

// Category icons mapping
const CATEGORY_ICONS: Record<NotificationCategory, React.ReactNode> = {
  announcement: <Megaphone className="w-4 h-4" />,
  safety_alert: <ShieldAlert className="w-4 h-4" />,
  job_update: <Briefcase className="w-4 h-4" />,
  schedule: <Calendar className="w-4 h-4" />,
  rto_decision: <Clock className="w-4 h-4" />,
  admin_notice: <AlertCircle className="w-4 h-4" />,
  certification_expiry: <Award className="w-4 h-4" />,
  certification_expiry_digest: <Award className="w-4 h-4" />,
};

const OPTION_CARD =
  'relative min-h-11 rounded-none border px-3 py-3 text-sm transition-colors duration-150 ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none';
const OPTION_SELECTED = 'border-ember bg-ember/10 text-bone';
const OPTION_IDLE = 'border-line-dark bg-void text-bone-2 hover:border-ember hover:bg-surface-2';
const FIELD =
  'min-h-11 w-full rounded-none border border-line-dark bg-void px-4 py-3.5 text-base text-bone ' +
  'placeholder:text-[rgba(224,222,215,0.55)] focus:border-ember focus-visible:outline focus-visible:outline-2 ' +
  'focus-visible:outline-offset-2 focus-visible:outline-ember transition-colors duration-150 motion-reduce:transition-none';

function AdminManualNotificationsComponent() {
  const { role, user } = useAuth();
  const isAdmin = role === 'admin';

  const [formState, setFormState] = useState<FormState>(initialFormState);
  const [result, setResult] = useState<{
    type: 'success' | 'error';
    message: string;
    eventId?: string;
    dispatched?: number;
    skipped?: number;
  } | null>(null);

  // Custom hook for notification creation
  const { createNotification, loading } = useCreateNotification();

  // Computed values
  const categoryIcon = useMemo(() => CATEGORY_ICONS[formState.category], [formState.category]);

  // Update form field
  const updateField = useCallback(<K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormState(prev => ({ ...prev, [field]: value }));
    setResult(null);
  }, []);

  // Handle form submission
  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formState.title.trim()) {
      toast.error('Title is required');
      return;
    }

    if ((formState.targetType === 'role' || formState.targetType === 'crew') && !formState.targetRef) {
      toast.error(`Please select a ${formState.targetType === 'role' ? 'role' : 'job'} to target`);
      return;
    }

    setResult(null);

    const payload: CreateNotificationRequest = {
      category: formState.category,
      severity: formState.severity,
      target_type: formState.targetType,
      title: formState.title.trim(),
      body: formState.body.trim() || undefined,
      url: '/dashboard',
    };

    // Add target_ref based on target type
    if (formState.targetType === 'user') {
      payload.target_ref = user?.id;
    } else if (formState.targetType === 'role' || formState.targetType === 'crew') {
      payload.target_ref = formState.targetRef;
    }

    const successData = await createNotification(payload);

    if (successData) {
      setResult({
        type: 'success',
        message: `Notification delivered successfully!`,
        eventId: successData.event_id,
        dispatched: successData.dispatched,
        skipped: successData.skipped,
      });

      toast.success('Notification sent!', `Delivered to ${successData.dispatched || 0} user${successData.dispatched !== 1 ? 's' : ''}`);
      setFormState(initialFormState);
    } else {
      setResult({
        type: 'error',
        message: 'Failed to send notification',
      });
    }
  }, [formState, user?.id, createNotification]);

  // Don't render for non-admins
  if (!isAdmin) {
    return null;
  }

  // Get target type icon
  const getTargetIcon = (type: NotificationTargetType) => {
    switch (type) {
      case 'user': return <User className="w-4 h-4" />;
      case 'all': return <Users className="w-4 h-4" />;
      case 'role': return <Users className="w-4 h-4" />;
      case 'crew': return <Briefcase className="w-4 h-4" />;
      default: return null;
    }
  };

  // Get target label
  const getTargetLabel = (type: NotificationTargetType): string => {
    switch (type) {
      case 'user': return 'Preview (Just Me)';
      case 'all': return 'All Users';
      case 'role': return 'By Role';
      case 'crew': return 'Job Crew';
      default: return '';
    }
  };

  return (
    <div className="relative space-y-6 text-bone">
      {/* Current selection summary */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line-dark pb-5 text-[13px] text-bone-2">
        <div className="inline-flex items-center gap-2">
          <Zap className="h-4 w-4 text-ember" aria-hidden />
          <span className="font-semibold uppercase tracking-wider">{formState.severity} Priority</span>
        </div>
        <div className="inline-flex items-center gap-2">
          <span aria-hidden>{categoryIcon}</span>
          <span>{NOTIFICATION_CATEGORIES.find(c => c.value === formState.category)?.label}</span>
        </div>
        <div className="inline-flex items-center gap-2">
          <span aria-hidden>{getTargetIcon(formState.targetType)}</span>
          <span>{getTargetLabel(formState.targetType)}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="notification-title" className="flex items-center gap-2 text-sm font-semibold text-bone">
            <span>Notification Title</span>
            <span className="text-bone">*</span>
          </label>
          <input
            id="notification-title"
            type="text"
            value={formState.title}
            onChange={(e) => updateField('title', e.target.value)}
            placeholder="Enter a clear, concise title..."
            required
            maxLength={100}
            className={FIELD}
          />
          <p className="text-[13px] text-bone-2">{formState.title.length}/100 characters</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="notification-body" className="flex items-center gap-2 text-sm font-semibold text-bone">
            <span>Message Body</span>
            <span className="text-[13px] font-normal text-bone-2">(optional)</span>
          </label>
          <textarea
            id="notification-body"
            value={formState.body}
            onChange={(e) => updateField('body', e.target.value)}
            placeholder="Add additional details or context..."
            rows={3}
            maxLength={500}
            className={`${FIELD} resize-y`}
          />
          <p className="text-[13px] text-bone-2">{formState.body.length}/500 characters</p>
        </div>

        <fieldset className="min-w-0 space-y-3">
          <legend className="text-sm font-semibold text-bone">Category</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {NOTIFICATION_CATEGORIES.map(cat => (
              <button
                key={cat.value}
                type="button"
                onClick={() => updateField('category', cat.value)}
                aria-pressed={formState.category === cat.value}
                className={`${OPTION_CARD} flex items-center gap-2 text-left ${formState.category === cat.value ? OPTION_SELECTED : OPTION_IDLE}`}
              >
                <span aria-hidden>{CATEGORY_ICONS[cat.value]}</span>
                <span className="min-w-0 flex-1 font-medium">{cat.label}</span>
                <Check className={`h-4 w-4 shrink-0 text-ember ${formState.category === cat.value ? '' : 'invisible'}`} aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-3">
          <legend className="text-sm font-semibold text-bone">Priority Level</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {NOTIFICATION_SEVERITIES.map(sev => {
              const isSelected = formState.severity === sev.value;
              return (
                <button
                  key={sev.value}
                  type="button"
                  onClick={() => updateField('severity', sev.value)}
                  aria-pressed={isSelected}
                  className={`${OPTION_CARD} flex items-center justify-between gap-2 text-left ${isSelected ? OPTION_SELECTED : OPTION_IDLE}`}
                >
                  <span className="flex flex-col gap-1">
                    <span className="font-semibold">{sev.label}</span>
                    {sev.value === 'critical' && (
                      <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Urgent</span>
                    )}
                  </span>
                  <Check className={`h-4 w-4 shrink-0 text-ember ${isSelected ? '' : 'invisible'}`} aria-hidden />
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-3">
          <legend className="text-sm font-semibold text-bone">Target Audience</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {NOTIFICATION_TARGET_TYPES.map(target => (
              <button
                key={target.value}
                type="button"
                onClick={() => {
                  updateField('targetType', target.value);
                  updateField('targetRef', '');
                }}
                aria-pressed={formState.targetType === target.value}
                className={`${OPTION_CARD} flex items-center gap-2 text-left ${formState.targetType === target.value ? OPTION_SELECTED : OPTION_IDLE}`}
              >
                <span aria-hidden>{getTargetIcon(target.value)}</span>
                <span className="min-w-0 flex-1 font-medium">{getTargetLabel(target.value)}</span>
                <Check className={`h-4 w-4 shrink-0 text-ember ${formState.targetType === target.value ? '' : 'invisible'}`} aria-hidden />
              </button>
            ))}
          </div>
        </fieldset>

        <AnimatePresence mode="wait">
          {formState.targetType === 'role' && (
            <motion.fieldset
              key="role-select"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="min-w-0 space-y-3"
            >
              <legend className="text-sm font-semibold text-bone">Select Role</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {TARGETABLE_ROLES.map(roleOption => (
                  <button
                    key={roleOption.value}
                    type="button"
                    onClick={() => updateField('targetRef', roleOption.value)}
                    aria-pressed={formState.targetRef === roleOption.value}
                    className={`${OPTION_CARD} flex items-center justify-between gap-2 text-left ${formState.targetRef === roleOption.value ? OPTION_SELECTED : OPTION_IDLE}`}
                  >
                    {roleOption.label}
                    <Check className={`h-4 w-4 shrink-0 text-ember ${formState.targetRef === roleOption.value ? '' : 'invisible'}`} aria-hidden />
                  </button>
                ))}
              </div>
            </motion.fieldset>
          )}

          {formState.targetType === 'crew' && (
            <motion.div
              key="crew-input"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="space-y-2"
            >
              <label htmlFor="notification-job" className="block text-sm font-semibold text-bone">Job ID</label>
              <input
                id="notification-job"
                type="text"
                value={formState.targetRef}
                onChange={(e) => updateField('targetRef', e.target.value)}
                placeholder="Enter job UUID..."
                required
                className={FIELD}
              />
              <p className="text-[13px] leading-relaxed text-bone-2">
                All crew members assigned to this job will receive the notification
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key="result"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              role={result.type === 'success' ? 'status' : 'alert'}
              className={`border-l-2 bg-surface-2 p-5 ${result.type === 'success' ? 'border-bone-2' : 'border-danger'}`}
            >
              <div className="flex items-start gap-4">
                {result.type === 'success' ? (
                  <CheckCircle className="h-5 w-5 shrink-0 text-bone" aria-hidden />
                ) : (
                  <AlertTriangle className="h-5 w-5 shrink-0 text-danger" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-bone">{result.message}</p>
                  {result.type === 'success' && (
                    <div className="mt-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-3 text-sm text-bone-2">
                        <span className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-verdant-500" aria-hidden />
                          <Users className="h-4 w-4" aria-hidden />
                          <strong>{result.dispatched}</strong> delivered
                        </span>
                        <span className="text-bone-2">|</span>
                        <span>{result.skipped} skipped</span>
                      </div>
                      <p className="font-mono text-xs text-bone-2">Event: {result.eventId?.slice(0, 8)}...</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={loading || !formState.title.trim()}
          aria-busy={loading}
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-none border border-ember bg-ember px-6 py-4 text-sm font-bold text-void transition-colors duration-150 hover:border-bone hover:bg-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-bone-2 disabled:bg-surface-2 disabled:text-bone-2 motion-reduce:transition-none"
        >
          {loading ? (
            <>
              <span className="h-2 w-2 bg-bone-2" aria-hidden />
              <span>Sending Notification...</span>
            </>
          ) : (
            <>
              <Send className="h-5 w-5" aria-hidden />
              <span>Send Push Notification</span>
              <ChevronRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </button>

        <p className="border-t border-line-dark pt-4 text-[13px] leading-relaxed text-bone-2">
          Notifications are delivered instantly via push. All actions are logged for audit purposes.
          <br />
          Users with notifications disabled will not receive this message.
        </p>
      </form>
    </div>
  );
}

export const AdminManualNotifications = memo(AdminManualNotificationsComponent);
export default AdminManualNotifications;


