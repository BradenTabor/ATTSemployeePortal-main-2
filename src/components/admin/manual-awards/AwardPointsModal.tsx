import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Gift, Loader2, X, CheckCircle2, AlertCircle, ChevronDown } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { useModalOverlay } from '../../../hooks/useModalOverlay';
import { Z } from '../../../lib/zIndex';
import {
  useAwardPoints,
  useAwarderBudgetHint,
} from '../../../hooks/queries/useManualAwards';
import {
  MANUAL_AWARD_CATEGORIES,
  MANUAL_AWARD_CATEGORY_LABELS,
  type ManualAwardCategory,
} from '../../../types/manualAwards';
import {
  AwardRecipientPicker,
  type AwardRecipient,
} from './AwardRecipientPicker';
import { AwardAmountPicker } from './AwardAmountPicker';

interface AwardPointsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Pre-select recipient when opened from a user row */
  initialRecipient?: AwardRecipient | null;
}

type ModalPhase = 'form' | 'success';

export function AwardPointsModal({
  isOpen,
  onClose,
  initialRecipient = null,
}: AwardPointsModalProps) {
  const { user, role } = useAuth();
  const reduceMotion = useReducedMotion();
  const isAdmin = role === 'admin';
  // Stable request_id per recipient per modal session — reused on retry so the
  // server-side dedup on p_request_id prevents double-awards after network blips.
  const requestIdsRef = useRef<Map<string, string>>(new Map());
  const { modalRef } = useModalOverlay({ isOpen, onClose, zIndex: Z.modal });

  const [phase, setPhase] = useState<ModalPhase>('form');
  const [recipients, setRecipients] = useState<AwardRecipient[]>(
    initialRecipient ? [initialRecipient] : []
  );
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState<ManualAwardCategory>('good_performance');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [awardedAmount, setAwardedAmount] = useState(0);
  const [awardedRecipients, setAwardedRecipients] = useState<AwardRecipient[]>([]);
  const [awardProgress, setAwardProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [partialFailureMessage, setPartialFailureMessage] = useState<string | null>(null);

  const { data: budgetHint, isLoading: budgetLoading } = useAwarderBudgetHint(
    user?.id,
    isAdmin
  );
  const awardMutation = useAwardPoints();

  useEffect(() => {
    if (!isOpen) {
      requestIdsRef.current = new Map();
      setPhase('form');
      setRecipients([]);
      setAmount(null);
      setCategory('good_performance');
      setReason('');
      setError(null);
      setAwardedAmount(0);
      setAwardedRecipients([]);
      setAwardProgress(null);
      setPartialFailureMessage(null);
      awardMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset awardMutation only on close
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && initialRecipient) {
      setRecipients([initialRecipient]);
    }
  }, [isOpen, initialRecipient]);

  const isSubmitting = awardMutation.isPending || awardProgress !== null;

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    onClose();
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);

    if (recipients.length === 0) {
      setError('Please select at least one recipient.');
      return;
    }
    if (amount === null || amount === 0) {
      setError('Select a point amount.');
      return;
    }
    if (amount < 0 && !isAdmin) {
      setError('Only admins can deduct points.');
      return;
    }
    if (!reason.trim()) {
      setError('A reason is required.');
      return;
    }

    const succeeded: AwardRecipient[] = [];
    const failures: { recipient: AwardRecipient; message: string }[] = [];

    setAwardProgress({ current: 0, total: recipients.length });

    for (let i = 0; i < recipients.length; i++) {
      const recipient = recipients[i];
      setAwardProgress({ current: i + 1, total: recipients.length });

      let requestId = requestIdsRef.current.get(recipient.user_id);
      if (!requestId) {
        requestId = crypto.randomUUID();
        requestIdsRef.current.set(recipient.user_id, requestId);
      }

      try {
        await awardMutation.mutateAsync({
          recipientId: recipient.user_id,
          amount,
          category,
          reason: reason.trim(),
          requestId,
        });
        succeeded.push(recipient);
      } catch (err) {
        failures.push({
          recipient,
          message: err instanceof Error ? err.message : 'Unable to award points.',
        });
      }
    }

    setAwardProgress(null);

    if (succeeded.length === 0) {
      const first = failures[0];
      setError(
        recipients.length === 1
          ? first.message
          : `Failed to award all ${recipients.length} recipients. ${first.message}`
      );
      return;
    }

    setAwardedAmount(amount);
    setAwardedRecipients(succeeded);
    setPartialFailureMessage(
      failures.length > 0
        ? `Awarded ${succeeded.length} of ${recipients.length}. Failed for: ${failures
          .map((f) => f.recipient.full_name || f.recipient.email)
          .join(', ')}.`
        : null
    );
    setPhase('success');
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="award-points-dialog"
          ref={modalRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.1 : 0.25 }}
          className="fixed inset-0 flex items-center justify-center p-5 text-bone"
          style={{ zIndex: Z.modal }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="award-points-title"
        >
          <div
            className="absolute inset-0 bg-[rgba(4,6,5,0.72)]"
            onClick={handleClose}
            aria-hidden
          />
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: reduceMotion ? 0.1 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
            className="relative flex w-full min-w-0 max-w-lg max-h-[calc(100dvh-40px)] flex-col border border-line-dark bg-void shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
          >
            <span aria-hidden className="pointer-events-none absolute inset-px z-20 text-bone">
              <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
              <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
              <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-ink" />
              <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-ink" />
            </span>
            <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-line-dark bg-surface-1 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Team recognition</p>
                <div className="flex items-center gap-2">
                  <Gift className="w-5 h-5 shrink-0 text-bone" aria-hidden />
                  <h2 id="award-points-title" className="type-novel text-[clamp(1.5rem,6vw,2rem)] text-bone">
                    Award <span className="type-editorial-alt">Points</span>
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-dark text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative min-h-0 overflow-y-auto overscroll-contain break-words bg-paper p-4 text-ink sm:p-5 [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]">
              {phase === 'success' ? (
                <div className="py-6 space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-ink" aria-hidden />
                  <p className="type-novel text-2xl text-ink">
                    {awardedAmount < 0
                      ? `${Math.abs(awardedAmount)} point${Math.abs(awardedAmount) === 1 ? '' : 's'} deducted${awardedRecipients.length > 1
                        ? ` from ${awardedRecipients.length} recipients`
                        : ''
                      }`
                      : `${awardedAmount} point${awardedAmount === 1 ? '' : 's'} awarded${awardedRecipients.length > 1
                        ? ` to ${awardedRecipients.length} recipients`
                        : ''
                      }`}
                    !
                  </p>
                  {partialFailureMessage && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 border border-danger/40 bg-paper-2 px-3 py-3 text-sm text-ink text-left"
                    >
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden />
                      <span>{partialFailureMessage}</span>
                    </div>
                  )}
                  <p className="text-sm text-ink-2">
                    {awardedRecipients.length === 1
                      ? `${awardedRecipients[0].full_name || awardedRecipients[0].email} will see updated totals shortly.`
                      : `${awardedRecipients.length} recipients will see updated totals shortly.`}
                  </p>
                  {awardedRecipients.length > 1 && (
                    <p className="text-xs text-ink-2 max-h-24 overflow-y-auto break-words">
                      {awardedRecipients
                        .map((r) => r.full_name || r.email)
                        .join(' · ')}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-4 min-h-11 w-full border border-line-light bg-paper px-4 py-3 font-semibold text-ink hover:bg-paper-2 focus-visible:outline focus-visible:outline-ember"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <AwardRecipientPicker
                    currentUserId={user?.id ?? ''}
                    selected={recipients}
                    onChange={setRecipients}
                    disabled={isSubmitting}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <AwardAmountPicker
                      value={amount}
                      onChange={setAmount}
                      isAdmin={isAdmin}
                      budgetHint={budgetHint}
                      disabled={isSubmitting || budgetLoading}
                    />
                    <div>
                      <label
                        htmlFor="award-category"
                        className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
                      >
                        Category
                      </label>
                      <div className="relative mt-1.5">
                        <select
                          id="award-category"
                          value={category}
                          onChange={(e) => setCategory(e.target.value as ManualAwardCategory)}
                          disabled={isSubmitting}
                          className="min-h-11 w-full min-w-0 appearance-none [color-scheme:light] border border-line-light bg-paper py-2.5 pl-3 pr-9 text-base text-ink focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                        >
                          {MANUAL_AWARD_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {MANUAL_AWARD_CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                      </div>
                    </div>
                  </div>

                  {!isAdmin && budgetHint && !budgetLoading && (
                    <p className="border border-line-light border-l-blueprint bg-paper-2 px-3 py-3 text-xs leading-relaxed text-ink-2">
                      <span className="font-medium text-ink">Indicative budget: </span>
                      ~{budgetHint.remaining} of {budgetHint.monthlyBudget} pts remaining this month
                      (cap {budgetHint.perAwardCap}/award). Final limits enforced by the server.
                    </p>
                  )}
                  {isAdmin && (
                    <p className="text-xs leading-relaxed text-ink-2">
                      Admin awards are not capped — limits are enforced server-side for grant holders only.
                      Scroll to deduct points with negative presets.
                    </p>
                  )}

                  <div>
                    <label
                      htmlFor="award-reason"
                      className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2"
                    >
                      Reason
                    </label>
                    <textarea
                      id="award-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      rows={3}
                      disabled={isSubmitting}
                      placeholder={
                        amount !== null && amount < 0
                          ? 'Why are you deducting these points?'
                          : 'Why are you awarding these points?'
                      }
                      className="mt-1.5 w-full border border-line-light bg-paper px-3 py-2.5 text-base text-ink placeholder:text-ink-2 resize-y focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                      required
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 border border-danger bg-paper-2 px-3 py-3 text-sm text-ink [&>svg]:text-danger"
                    >
                      <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || amount === null}
                    className="cta-ember cta-shape-leaf min-h-11 w-full flex items-center justify-center gap-2 border px-4 py-3 font-bold transition-colors motion-reduce:transition-none disabled:border-dashed disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-ember"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" aria-hidden />
                        {awardProgress
                          ? `${amount !== null && amount < 0 ? 'Deducting' : 'Awarding'} ${awardProgress.current}/${awardProgress.total}…`
                          : amount !== null && amount < 0
                            ? 'Deducting…'
                            : 'Awarding…'}
                      </>
                    ) : amount !== null && amount < 0 ? (
                      recipients.length > 1
                        ? `Deduct Points (${recipients.length})`
                        : 'Deduct Points'
                    ) : recipients.length > 1 ? (
                      `Award Points (${recipients.length})`
                    ) : (
                      'Award Points'
                    )}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
