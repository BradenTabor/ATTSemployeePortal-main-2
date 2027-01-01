import { useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Plus, Gift, AlertTriangle, RefreshCw, Upload, X, Loader2, ChevronLeft, ChevronRight, ImageIcon } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import { toast } from '../../lib/toast';
import {
  useAllMonthlyRewards,
  useUpsertMonthlyReward,
  useUploadRewardImage,
  useTriggerDrawing,
  DrawingConflictError,
  type MonthlyReward,
  type UpsertRewardInput,
} from '../../hooks/safetyRewards';
import { createPortal } from 'react-dom';
import { Z } from "@/lib/zIndex";
import { useModalOverlay } from '../../hooks/useModalOverlay';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember';
const DISABLED = 'disabled:cursor-not-allowed disabled:border-dashed disabled:!bg-transparent disabled:!text-ink-2 disabled:!border-line-light disabled:!transform-none';
const BUTTON = `inline-flex min-h-11 min-w-11 max-w-full items-center justify-center gap-2 whitespace-nowrap border text-sm [&_svg]:shrink-0 motion-reduce:transition-none ${FOCUS} ${DISABLED}`;
const SECONDARY_BUTTON = `${BUTTON} rounded-none border-line-light bg-transparent px-3 py-2 font-medium text-ink transition-colors hover:border-ink-2 hover:bg-ink/5`;
const DARK_SECONDARY_BUTTON = `${BUTTON} rounded-none border-line-dark bg-transparent px-3 py-2 font-medium text-bone-2 transition-colors hover:border-bone/40 hover:bg-surface-3 hover:text-bone`;
const PRIMARY_BUTTON = `${BUTTON} cta-ember cta-shape-leaf px-4 py-2 font-semibold`;
const FIELD = `min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus:border-ember ${FOCUS}`;

function FrameTicks({ paperBottom = false }: { paperBottom?: boolean }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className={`absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current ${paperBottom ? 'text-ink' : ''}`} />
      <span className={`absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current ${paperBottom ? 'text-ink' : ''}`} />
    </span>
  );
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type RewardStatus = 'not-set' | 'active' | 'drawing-complete' | 'no-drawing';

function getRewardStatus(
  reward: MonthlyReward | undefined,
  hasDrawing: boolean,
  now: Date,
): RewardStatus {
  if (!reward) return 'not-set';
  const monthEnd = new Date(reward.year, reward.month, 0);
  const isPast = now > monthEnd;
  if (isPast && hasDrawing) return 'drawing-complete';
  if (isPast && !hasDrawing) return 'no-drawing';
  return 'active';
}

const STATUS_BADGES: Record<RewardStatus, { label: string; cls: string }> = {
  'not-set': { label: 'Not Set', cls: 'border-line-dark text-bone-2' },
  active: { label: 'Active', cls: 'border-line-dark text-bone' },
  'drawing-complete': { label: 'Drawing Complete', cls: 'border-line-dark text-bone' },
  'no-drawing': { label: 'No Drawing', cls: 'border-line-dark text-bone-2' },
};

function StatusBadge({ status }: { status: RewardStatus }) {
  const cfg = STATUS_BADGES[status];
  return (
    <span className={`type-instrument inline-flex max-w-full items-center gap-1.5 border px-2 py-1 leading-relaxed ${cfg.cls}`}>
      {status === 'active' && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />}
      {cfg.label}
    </span>
  );
}

// ─── Month Card ────────────────────────────────────────────────────────────
interface MonthCardProps {
  year: number;
  month: number;
  reward?: MonthlyReward;
  hasDrawing: boolean;
  now: Date;
  onEdit: (year: number, month: number, reward?: MonthlyReward) => void;
  onDraw: (year: number, month: number) => void;
}

function MonthCard({ year, month, reward, hasDrawing, now, onEdit, onDraw }: MonthCardProps) {
  const status = getRewardStatus(reward, hasDrawing, now);
  const isCurrent =
    now.getFullYear() === year && now.getMonth() + 1 === month;

  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1 }}
      className={`anim-lift relative flex min-w-0 flex-col border text-bone ${
        isCurrent ? 'border-ember bg-ember/10 hover:!border-ember' : 'border-line-dark bg-surface-1'
      }`}
    >
      <FrameTicks paperBottom />
      <div className="flex min-h-[88px] flex-wrap items-center justify-between gap-2 p-4">
        <div className="min-w-0 flex-1 basis-32">
          <p className={`type-novel text-lg leading-tight ${isCurrent ? 'text-ember' : 'text-bone'}`}>
            {MONTHS[month - 1]} <span className="font-mono text-[11px] font-medium tracking-normal">{year}</span>
          </p>
          {reward && (
            <p className="mt-1 truncate text-sm text-bone-2" title={reward.grand_prize_name}>
              {reward.grand_prize_name}
            </p>
          )}
        </div>
        <StatusBadge status={status} />
      </div>

      {reward?.grand_prize_image_url ? (
        <div className="h-24 w-full overflow-hidden border-y border-line-light bg-paper">
          <img
            src={reward.grand_prize_image_url}
            alt={reward.grand_prize_name}
            className="w-full h-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-24 w-full items-center justify-center border-y border-line-light bg-paper">
          <span className="flex h-11 w-11 items-center justify-center rounded-none border border-line-light bg-surface-1 text-ember">
            <Trophy aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
          </span>
        </div>
      )}

      <div className="mt-auto flex flex-wrap gap-2 bg-paper p-3 text-ink">
        {status !== 'drawing-complete' && (
          <button
            onClick={() => onEdit(year, month, reward)}
            className={`${SECONDARY_BUTTON} flex-1 basis-24`}
          >
            {reward ? 'Edit' : 'Set Up'}
          </button>
        )}
        {status === 'drawing-complete' && (
          <button
            onClick={() => onEdit(year, month, reward)}
            className={`${SECONDARY_BUTTON} flex-1 basis-24`}
            disabled
          >
            View
          </button>
        )}
        {(status === 'no-drawing' || status === 'active') && reward && (
          <button
            onClick={() => onDraw(year, month)}
            className={SECONDARY_BUTTON}
          >
            Draw
          </button>
        )}
        {status === 'drawing-complete' && (
          <button
            onClick={() => onDraw(year, month)}
            className={SECONDARY_BUTTON}
          >
            Re-draw
          </button>
        )}
      </div>
    </motion.div>
  );
}

// ─── Reward Edit Modal ─────────────────────────────────────────────────────
interface RewardFormData {
  grand_prize_name: string;
  grand_prize_description: string;
  grand_prize_image_url: string;
  runner_up_1_name: string;
  runner_up_1_description: string;
  runner_up_1_image_url: string;
  runner_up_2_name: string;
  runner_up_2_description: string;
  runner_up_2_image_url: string;
}

function toFormData(reward?: MonthlyReward): RewardFormData {
  return {
    grand_prize_name: reward?.grand_prize_name ?? '',
    grand_prize_description: reward?.grand_prize_description ?? '',
    grand_prize_image_url: reward?.grand_prize_image_url ?? '',
    runner_up_1_name: reward?.runner_up_1_name ?? '',
    runner_up_1_description: reward?.runner_up_1_description ?? '',
    runner_up_1_image_url: reward?.runner_up_1_image_url ?? '',
    runner_up_2_name: reward?.runner_up_2_name ?? '',
    runner_up_2_description: reward?.runner_up_2_description ?? '',
    runner_up_2_image_url: reward?.runner_up_2_image_url ?? '',
  };
}

interface EditModalProps {
  year: number;
  month: number;
  existing?: MonthlyReward;
  onClose: () => void;
}

function EditModal({ year, month, existing, onClose }: EditModalProps) {
  const [form, setForm] = useState<RewardFormData>(() => toFormData(existing));
  const [showRunnerUp1, setShowRunnerUp1] = useState(!!existing?.runner_up_1_name);
  const [showRunnerUp2, setShowRunnerUp2] = useState(!!existing?.runner_up_2_name);
  const upsertMutation = useUpsertMonthlyReward();
  const { uploadImage } = useUploadRewardImage();
  const [uploading, setUploading] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploadTarget, setUploadTarget] = useState<string>('');

  const handleField = useCallback(
    (field: keyof RewardFormData, value: string) => {
      setForm((prev) => ({ ...prev, [field]: value }));
    },
    [],
  );

  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !uploadTarget) return;

      setUploading(uploadTarget);
      try {
        const url = await uploadImage(file, year, month, uploadTarget);
        handleField(uploadTarget as keyof RewardFormData, url);
        toast.success('Image uploaded');
      } catch {
        toast.error('Failed to upload image');
      } finally {
        setUploading(null);
        if (fileRef.current) fileRef.current.value = '';
      }
    },
    [uploadTarget, year, month, uploadImage, handleField],
  );

  const triggerUpload = useCallback((slot: string) => {
    setUploadTarget(slot);
    setTimeout(() => fileRef.current?.click(), 0);
  }, []);

  const handleSave = useCallback(async () => {
    if (!form.grand_prize_name.trim()) {
      toast.error('Grand prize name is required');
      return;
    }

    const input: UpsertRewardInput = {
      year,
      month,
      grand_prize_name: form.grand_prize_name.trim(),
      grand_prize_description: form.grand_prize_description.trim() || null,
      grand_prize_image_url: form.grand_prize_image_url || null,
      runner_up_1_name: form.runner_up_1_name.trim() || null,
      runner_up_1_description: form.runner_up_1_description.trim() || null,
      runner_up_1_image_url: form.runner_up_1_image_url || null,
      runner_up_2_name: form.runner_up_2_name.trim() || null,
      runner_up_2_description: form.runner_up_2_description.trim() || null,
      runner_up_2_image_url: form.runner_up_2_image_url || null,
    };

    if (existing?.id) {
      input.id = existing.id;
    }

    try {
      await upsertMutation.mutateAsync(input);
      toast.success('Reward saved');
      onClose();
    } catch {
      toast.error('Failed to save reward');
    }
  }, [form, year, month, existing, upsertMutation, onClose]);

  const isSaving = upsertMutation.isPending;
  const { modalRef } = useModalOverlay({ isOpen: true, onClose, zIndex: Z.modal });

  return createPortal(
    <div style={{ zIndex: Z.modal }} className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-4">
      <div
        className="absolute inset-0"
        onClick={onClose}
      />
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-edit-title"
        tabIndex={-1}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-none border border-line-light bg-paper p-5 text-ink shadow-2xl sm:p-6"
      >
        <FrameTicks />
        <div className="mb-5 flex items-start justify-between gap-3 border-b border-line-light pb-4">
          <h2 id="reward-edit-title" className="type-novel min-w-0 text-xl leading-tight text-ink">
            {MONTHS[month - 1]} {year} — {existing ? 'Edit' : 'Set Up'} Reward
          </h2>
          <button onClick={onClose} aria-label="Close reward editor" className={`${SECONDARY_BUTTON} shrink-0 p-2`}>
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleImageUpload}
        />

        {/* Grand Prize */}
        <div className="space-y-3">
          <label className="block">
            <span className="type-instrument text-ink-2">Grand Prize Name *</span>
            <input
              type="text"
              value={form.grand_prize_name}
              onChange={(e) => handleField('grand_prize_name', e.target.value)}
              className={`${FIELD} mt-1`}
              placeholder="e.g. $100 Gift Card"
            />
          </label>

          <label className="block">
            <span className="type-instrument text-ink-2">Description</span>
            <textarea
              value={form.grand_prize_description}
              onChange={(e) => handleField('grand_prize_description', e.target.value)}
              rows={2}
              className={`${FIELD} mt-1 resize-y`}
              placeholder="Optional description"
            />
          </label>

          <div>
            <span className="type-instrument text-ink-2">Prize Image</span>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              {form.grand_prize_image_url ? (
                <img
                  src={form.grand_prize_image_url}
                  alt="Grand prize"
                  className="h-16 w-16 shrink-0 border border-line-light object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center border border-line-light bg-paper-2">
                  <ImageIcon aria-hidden="true" className="h-5 w-5 text-ink-2" />
                </div>
              )}
              <button
                onClick={() => triggerUpload('grand_prize_image_url')}
                disabled={!!uploading}
                className={SECONDARY_BUTTON}
              >
                {uploading === 'grand_prize_image_url' ? (
                  <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload aria-hidden="true" className="w-3.5 h-3.5" />
                )}
                Upload
              </button>
            </div>
          </div>
        </div>

        {/* Runner-up 1 */}
        <div className="mt-5 border-t border-line-light pt-4">
          {!showRunnerUp1 ? (
            <button
              onClick={() => setShowRunnerUp1(true)}
              className={SECONDARY_BUTTON}
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add runner-up prize
            </button>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="type-novel text-lg text-ink">Runner-up Prize 1</span>
                <button
                  onClick={() => {
                    setShowRunnerUp1(false);
                    setShowRunnerUp2(false);
                    handleField('runner_up_1_name', '');
                    handleField('runner_up_1_description', '');
                    handleField('runner_up_1_image_url', '');
                    handleField('runner_up_2_name', '');
                    handleField('runner_up_2_description', '');
                    handleField('runner_up_2_image_url', '');
                  }}
                  className={`min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-none px-2 text-sm text-ink-2 hover:text-danger ${FOCUS}`}
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                value={form.runner_up_1_name}
                onChange={(e) => handleField('runner_up_1_name', e.target.value)}
                aria-label="Runner-up prize 1 name"
                className={FIELD}
                placeholder="Prize name"
              />
              <textarea
                value={form.runner_up_1_description}
                onChange={(e) => handleField('runner_up_1_description', e.target.value)}
                aria-label="Runner-up prize 1 description"
                rows={2}
                className={`${FIELD} resize-y`}
                placeholder="Optional description"
              />
              <button
                onClick={() => triggerUpload('runner_up_1_image_url')}
                disabled={!!uploading}
                className={SECONDARY_BUTTON}
              >
                {uploading === 'runner_up_1_image_url' ? (
                  <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload aria-hidden="true" className="w-3.5 h-3.5" />
                )}
                {form.runner_up_1_image_url ? 'Replace Image' : 'Upload Image'}
              </button>
            </div>
          )}
        </div>

        {/* Runner-up 2 */}
        {showRunnerUp1 && (
          <div className="mt-4 border-t border-line-light pt-4">
            {!showRunnerUp2 ? (
              <button
                onClick={() => setShowRunnerUp2(true)}
                className={SECONDARY_BUTTON}
              >
                <Plus aria-hidden="true" className="w-3.5 h-3.5" /> Add second runner-up
              </button>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="type-novel text-lg text-ink">Runner-up Prize 2</span>
                  <button
                    onClick={() => {
                      setShowRunnerUp2(false);
                      handleField('runner_up_2_name', '');
                      handleField('runner_up_2_description', '');
                      handleField('runner_up_2_image_url', '');
                    }}
                    className={`min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-none px-2 text-sm text-ink-2 hover:text-danger ${FOCUS}`}
                  >
                    Remove
                  </button>
                </div>
                <input
                  type="text"
                  value={form.runner_up_2_name}
                  onChange={(e) => handleField('runner_up_2_name', e.target.value)}
                  aria-label="Runner-up prize 2 name"
                  className={FIELD}
                  placeholder="Prize name"
                />
                <textarea
                  value={form.runner_up_2_description}
                  onChange={(e) => handleField('runner_up_2_description', e.target.value)}
                  aria-label="Runner-up prize 2 description"
                  rows={2}
                  className={`${FIELD} resize-y`}
                  placeholder="Optional description"
                />
                <button
                  onClick={() => triggerUpload('runner_up_2_image_url')}
                  disabled={!!uploading}
                  className={SECONDARY_BUTTON}
                >
                  {uploading === 'runner_up_2_image_url' ? (
                    <Loader2 aria-hidden="true" className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload aria-hidden="true" className="w-3.5 h-3.5" />
                  )}
                  {form.runner_up_2_image_url ? 'Replace Image' : 'Upload Image'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-3 border-t border-line-light pt-4 sm:flex-row">
          <button
            onClick={onClose}
            className={`${SECONDARY_BUTTON} flex-1`}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving || !form.grand_prize_name.trim()}
            className={`${PRIMARY_BUTTON} flex-1`}
          >
            {isSaving && <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />}
            Save Reward
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

// ─── Drawing Confirmation Modal ────────────────────────────────────────────
interface DrawModalProps {
  year: number;
  month: number;
  isRedraw: boolean;
  onClose: () => void;
}

function DrawModal({ year, month, isRedraw, onClose }: DrawModalProps) {
  const [confirmText, setConfirmText] = useState('');
  const drawMutation = useTriggerDrawing();
  const { modalRef } = useModalOverlay({ isOpen: true, onClose, zIndex: Z.modal });

  const handleDraw = useCallback(async () => {
    if (isRedraw && confirmText !== 'REDRAW') return;

    try {
      const result = await drawMutation.mutateAsync({
        year,
        month,
        force: isRedraw,
      });

      const winnerName =
        result.winners.grandPrize?.name ?? 'No eligible participants';
      toast.success(`Drawing complete! Grand prize: ${winnerName}`);
      onClose();
    } catch (err) {
      if (err instanceof DrawingConflictError) {
        toast.error('A drawing already exists. Use Re-draw to override.');
      } else {
        toast.error(
          err instanceof Error ? err.message : 'Drawing failed',
        );
      }
    }
  }, [year, month, isRedraw, confirmText, drawMutation, onClose]);

  return createPortal(
    <div style={{ zIndex: Z.modal }} className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-4">
      <div
        className="absolute inset-0"
        onClick={onClose}
      />
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reward-draw-title"
        tabIndex={-1}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto overscroll-contain rounded-none border border-line-light bg-paper p-5 text-ink shadow-2xl sm:p-6"
      >
        <FrameTicks />
        <div className="mb-4 flex items-start gap-3 border-b border-line-light pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-light bg-surface-1 text-ember">
            {isRedraw ? (
              <RefreshCw aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
            ) : (
              <Trophy aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
            )}
          </span>
          <h2 id="reward-draw-title" className="type-novel min-w-0 text-xl leading-tight text-ink">
            {isRedraw ? 'Re-draw' : 'Run Drawing'} — {MONTHS[month - 1]} {year}
          </h2>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-ink-2">
          {isRedraw
            ? 'This will replace the existing drawing results. The previous winners will be overwritten.'
            : 'This will randomly select winners from all participants. This action cannot be undone (but you can re-draw if needed).'}
        </p>

        {isRedraw && (
          <div className="mb-4">
            <label htmlFor="reward-redraw-confirmation" className="type-instrument mb-2 block text-ink-2">
              Type <span className="font-mono text-ink">REDRAW</span> to confirm
            </label>
            <input
              id="reward-redraw-confirmation"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              className={`${FIELD} font-mono`}
              placeholder="REDRAW"
            />
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={onClose}
            className={`${SECONDARY_BUTTON} flex-1`}
          >
            Cancel
          </button>
          <button
            onClick={handleDraw}
            disabled={
              drawMutation.isPending ||
              (isRedraw && confirmText !== 'REDRAW')
            }
            className={`${PRIMARY_BUTTON} flex-1`}
          >
            {drawMutation.isPending && <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />}
            {isRedraw ? 'Re-draw Winners' : 'Draw Winners'}
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────
function AdminSafetyRewardsPage() {
  const { data: rewards, isLoading, error, refetch } = useAllMonthlyRewards();
  const now = useMemo(() => new Date(), []);

  const [editTarget, setEditTarget] = useState<{
    year: number;
    month: number;
    reward?: MonthlyReward;
  } | null>(null);
  const [drawTarget, setDrawTarget] = useState<{
    year: number;
    month: number;
    isRedraw: boolean;
  } | null>(null);

  const rewardsMap = useMemo(() => {
    const map = new Map<string, MonthlyReward>();
    for (const r of rewards ?? []) {
      map.set(`${r.year}-${r.month}`, r);
    }
    return map;
  }, [rewards]);

  const [selectedYear, setSelectedYear] = useState(() => now.getFullYear());

  const monthSlots = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => ({
      year: selectedYear,
      month: i + 1,
    }));
  }, [selectedYear]);

  const handleEdit = useCallback(
    (year: number, month: number, reward?: MonthlyReward) => {
      setEditTarget({ year, month, reward });
    },
    [],
  );

  return (
    <DashboardLayout title="Safety Rewards Management" pageHeading>
      <div className="mx-auto w-full min-w-0 max-w-[1320px] space-y-4 bg-void pb-8 text-bone sm:space-y-6">
        {/* Header */}
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          className="relative flex items-center gap-3 border border-line-dark bg-surface-1 p-4 sm:gap-6 sm:p-6"
        >
          <FrameTicks />
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark text-ember">
            <Trophy aria-hidden="true" className="h-5 w-5" strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <h1 className="type-novel text-[clamp(1.6rem,4vw,3rem)] text-bone">Safety <span className="type-editorial-alt">Rewards</span></h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-bone-2">
              Manage monthly raffle prizes and run drawings
            </p>
          </div>
        </motion.div>

        {/* Year Selector */}
        <div className="relative flex items-center justify-between gap-3 border border-line-dark bg-surface-2 px-4 py-3 text-bone">
          <FrameTicks />
          <button
            onClick={() => setSelectedYear((y) => y - 1)}
            aria-label="Previous year"
            className={DARK_SECONDARY_BUTTON}
          >
            <ChevronLeft aria-hidden="true" className="w-5 h-5" />
          </button>
          <span className="type-numeric min-w-0 text-center text-xl text-bone sm:text-2xl" aria-live="polite">
            {selectedYear}
          </span>
          <button
            onClick={() => setSelectedYear((y) => y + 1)}
            aria-label="Next year"
            className={DARK_SECONDARY_BUTTON}
          >
            <ChevronRight aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        {/* Loading */}
        {isLoading && (
          <div role="status" aria-label="Loading monthly rewards" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="relative min-w-0 border border-line-dark bg-surface-1 text-bone"
              >
                <FrameTicks paperBottom />
                <div className="flex min-h-[88px] items-center justify-between gap-2 p-4">
                  <div className="h-5 w-28 bg-surface-3" />
                  <div className="h-6 w-16 border border-line-dark bg-surface-2" />
                </div>
                <div className="flex h-24 items-center justify-center border-y border-line-light bg-paper">
                  <div className="h-8 w-8 bg-ink/10" />
                </div>
                <div className="bg-paper p-3">
                  <div className="h-11 border border-line-light bg-ink/10" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error */}
        {error && !isLoading && (
          <div role="alert" className="relative flex flex-wrap items-center gap-3 border border-danger/50 bg-surface-1 p-4 text-danger">
            <FrameTicks />
            <AlertTriangle aria-hidden="true" className="h-5 w-5 shrink-0 text-danger" />
            <div className="min-w-0 flex-1 basis-40">
              <p className="text-sm font-medium text-danger">
                Failed to load rewards
              </p>
              <p className="mt-1 break-words text-sm text-bone-2 [overflow-wrap:anywhere]">
                {error instanceof Error
                  ? error.message
                  : typeof error === 'object' && error !== null && 'message' in error
                    ? String((error as { message: unknown }).message)
                    : 'Unknown error'}
              </p>
            </div>
            <button
              onClick={() => refetch()}
              className={DARK_SECONDARY_BUTTON}
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && rewards?.length === 0 && (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            className="relative border border-line-light bg-paper px-5 py-6 text-ink sm:py-10"
          >
            <FrameTicks />
            <Gift aria-hidden="true" className="mb-3 h-8 w-8 text-ink-2" />
            <h3 className="type-novel mb-2 text-2xl text-ink">
              No rewards yet
            </h3>
            <p className="mb-4 max-w-md text-sm leading-relaxed text-ink-2">
              Set up your first monthly prize to get started with the safety raffle.
            </p>
            <button
              onClick={() => handleEdit(now.getFullYear(), now.getMonth() + 1)}
              className={PRIMARY_BUTTON}
            >
              <Plus aria-hidden="true" className="w-4 h-4" /> Add Reward
            </button>
          </motion.div>
        )}

        {/* Month Grid */}
        {!isLoading && !error && (
          <div className="anim-stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {monthSlots.map(({ year, month }) => {
              const key = `${year}-${month}`;
              const reward = rewardsMap.get(key);
              // We don't query drawings individually here; the MonthCard
              // shows "Draw" or "Re-draw" based on status. The draw modal
              // itself handles the 409 conflict if a drawing already exists.
              return (
                <MonthCard
                  key={key}
                  year={year}
                  month={month}
                  reward={reward}
                  hasDrawing={false}
                  now={now}
                  onEdit={handleEdit}
                  onDraw={(y, m) => {
                    // Try drawing; if 409, the mutation surfaces the conflict
                    setDrawTarget({ year: y, month: m, isRedraw: false });
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Quick-add next year */}
        {!isLoading && !error && selectedYear === now.getFullYear() && (
          <div className="flex justify-center">
            <button
              onClick={() => setSelectedYear((y) => y + 1)}
              className={DARK_SECONDARY_BUTTON}
            >
              <ChevronRight aria-hidden="true" className="w-4 h-4" /> View {selectedYear + 1}
            </button>
          </div>
        )}
      </div>

      {/* Modals */}
      <AnimatePresence>
        {editTarget && (
          <EditModal
            key="edit"
            year={editTarget.year}
            month={editTarget.month}
            existing={editTarget.reward}
            onClose={() => setEditTarget(null)}
          />
        )}
        {drawTarget && (
          <DrawModal
            key="draw"
            year={drawTarget.year}
            month={drawTarget.month}
            isRedraw={drawTarget.isRedraw}
            onClose={() => setDrawTarget(null)}
          />
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}

export default AdminSafetyRewardsPage;
