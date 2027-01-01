import { useEffect, useState, useCallback, memo, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Search, Filter, Mail, Calendar, Shield, X, Clock, Award, Ban, CheckCircle, Trash2, UserCog, ChevronDown } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { subscribeToTableChanges } from "../../lib/realtime";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { toast } from "../../lib/toast";
import { logger } from "../../lib/logger";
import { getDeviceCapabilities } from "../../lib/mobilePerf";
import { UserAvatar } from "../../components/ui/UserAvatar";
import { differenceInMonths } from "date-fns";
import { Z } from "@/lib/zIndex";

const CONTROL =
  "inline-flex min-h-11 min-w-11 max-w-full shrink-0 items-center justify-center gap-1.5 border px-3 py-2 text-xs font-semibold " +
  "transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember " +
  "disabled:cursor-not-allowed disabled:border-dashed disabled:!border-line-light disabled:!bg-transparent disabled:!text-ink-2 " +
  "disabled:!transform-none motion-reduce:!transform-none motion-reduce:transition-none";
const SECONDARY = CONTROL + " rounded-none border-line-light bg-paper text-ink hover:bg-paper-3 hover:border-ink/40 active:bg-paper-2";
const DESTRUCTIVE = CONTROL + " rounded-none border-danger/50 bg-paper text-danger hover:border-danger hover:bg-danger/10 active:bg-danger/15";
const PRIMARY = CONTROL + " cta-ember rounded-none";
const FIELD =
  "min-h-11 min-w-0 w-full rounded-none border border-line-light bg-paper-2 px-3 py-3 text-sm text-ink " +
  "[color-scheme:light] accent-ember placeholder:text-ink-2 focus:border-ember focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember " +
  "disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent disabled:text-ink-2 motion-reduce:transition-none";
const PAPER_FRAME = "relative rounded-none border border-line-light bg-paper text-ink";
const MODAL_FRAME = PAPER_FRAME + " w-full min-w-0 max-w-md max-h-[min(90dvh,36rem)] overflow-y-auto overscroll-contain p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.55)]";

function SelectChevron() {
  return <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />;
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-current opacity-50">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

interface AppUser {
  id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  created_at: string;
  hire_date: string | null;
  experience_level: 'apprentice' | 'journeyman' | 'expert' | null;
  status?: string;
  manager_id: string | null;
}

interface TenureInfo {
  months: number;
  isNewHire: boolean;
  displayText: string;
}

function getTenure(hireDate: string | null): TenureInfo | null {
  if (!hireDate) return null;
  const months = differenceInMonths(new Date(), new Date(hireDate));
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  return {
    months,
    isNewHire: months < 12,
    displayText: months < 12 ? `New Hire (${months}mo)` : `${years}y ${remainingMonths}mo`
  };
}

const getExperienceBadgeClass = (level: string | null): string => {
  switch (level) {
    case 'expert':
      return 'bg-paper-2 text-ink border border-line-light';
    case 'journeyman':
      return 'bg-paper-2 text-ink border border-line-light';
    case 'apprentice':
      return 'bg-paper-2 text-ink border border-line-light';
    default:
      return 'bg-paper-2 text-ink border border-line-light';
  }
};

const getRoleBadgeClass = (role: string): string => {
  const badgeClasses: Record<string, string> = {
    // Existing roles
    admin: "bg-paper-2 text-ink border border-line-light",
    mechanic: "bg-paper-2 text-ink border border-line-light",
    employee: "bg-paper-2 text-ink border border-line-light",
    manager: "bg-paper-2 text-ink border border-line-light",
    // Role labels share the neutral document chip treatment
    general_foreman: "bg-paper-2 text-ink border border-line-light",
    safety_officer: "bg-paper-2 text-ink border border-line-light",
    foreman: "bg-paper-2 text-ink border border-line-light",
  };
  return badgeClasses[role] || "bg-paper-2 text-ink border border-line-light";
};

const formatJoinedDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

const formatJoinedTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

interface MobileUserCardProps {
  user: AppUser;
  editingRoleUserId: string | null;
  pendingRole: string;
  savingRole: boolean;
  onEditRole: (userId: string, currentRole: string) => void;
  onSaveRole: (userId: string, email: string) => void;
  onCancelEdit: () => void;
  onRoleChange: (role: string) => void;
  onEditExperience: (user: AppUser) => void;
  onEditManager: (user: AppUser) => void;
  managerNameMap: Record<string, string>;
  authUserId: string | undefined;
  onUnblock: (user: AppUser) => void;
  setBlockModalUser: (user: AppUser | null) => void;
  setDeleteModalUser: (user: AppUser | null) => void;
  unblockPending: boolean;
}

const MobileUserCard = ({
  user,
  editingRoleUserId,
  pendingRole,
  savingRole,
  onEditRole,
  onSaveRole,
  onCancelEdit,
  onRoleChange,
  onEditExperience,
  onEditManager,
  managerNameMap,
  authUserId,
  onUnblock,
  setBlockModalUser,
  setDeleteModalUser,
  unblockPending,
}: MobileUserCardProps) => {
  const tenure = getTenure(user.hire_date);
  const canAct = user.user_id !== authUserId;

  return (
    <motion.article
      initial={false}
      animate={{ opacity: 1 }}
      className={PAPER_FRAME + " anim-lift space-y-3 p-4"}
    >
      <FrameTicks />
      {/* User Avatar & Email */}
      <div className="flex items-start gap-2.5 sm:gap-3">
        <UserAvatar
          avatarUrl={user.avatar_url}
          name={user.full_name}
          email={user.email}
          size="sm"
        />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-ink text-sm break-words">
            {user.full_name || user.email}
          </p>
          {user.full_name && (
            <p className="text-xs text-ink-2 break-all">{user.email}</p>
          )}
          <p className="type-instrument text-ink-2">ID: {user.id.slice(0, 8)}…</p>
        </div>
      </div>

      {/* Role Section */}
      <div className="space-y-1.5 border-t border-line-light pt-3">
        <p className="type-instrument text-ink-2">Role</p>

        {editingRoleUserId === user.id ? (
          <div className="space-y-2" data-testid="edit-user-form">
            {/* Role Dropdown */}
            <div className="relative min-w-0">
            <select
              value={pendingRole}
              onChange={(e) => onRoleChange(e.target.value)}
              disabled={savingRole}
              className={FIELD + " appearance-none pr-9"}
            >
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="mechanic">Mechanic</option>
              <option value="general_foreman">General Foreman</option>
              <option value="safety_officer">Safety Officer</option>
              <option value="foreman">Foreman</option>
            </select>
            <SelectChevron />
            </div>

            {/* Save/Cancel Buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => onSaveRole(user.id, user.email)}
                disabled={savingRole}
                className={PRIMARY + " flex-1"}
              >
                {savingRole ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={onCancelEdit}
                disabled={savingRole}
                className={SECONDARY + " flex-1"}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`inline-flex items-center px-2 sm:px-3 py-1 sm:py-1.5 rounded-none font-mono text-[11px] ${getRoleBadgeClass(user.role)}`}>
                {user.role.charAt(0).toUpperCase() + user.role.slice(1).replace('_', ' ')}
              </span>
              {user.status === 'blocked' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-none font-mono text-[11px] bg-paper-2 text-ink border border-line-light">
                  <Ban className="w-3 h-3" /> Blocked
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="edit-user"
              onClick={() => onEditRole(user.id, user.role)}
              className={SECONDARY}
            >
              Edit
            </button>
          </div>
        )}
      </div>

      {/* Manager Section */}
      <div className="space-y-1.5 border-t border-line-light pt-3">
        <p className="type-instrument text-ink-2">Manager</p>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <span className="min-w-0 break-words text-sm text-ink">
            {user.manager_id ? (managerNameMap[user.manager_id] ?? "—") : "—"}
          </span>
          <button
            onClick={() => onEditManager(user)}
            className={SECONDARY}
          >
            {user.manager_id ? "Change" : "Set manager"}
          </button>
        </div>
      </div>

      {/* Experience Section */}
      <div className="space-y-1.5 border-t border-line-light pt-3">
        <p className="type-instrument text-ink-2">Experience</p>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {tenure && (
              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-none font-mono text-[11px] ${
                tenure.isNewHire
                  ? 'bg-ember/10 text-ember border border-ember'
                  : 'bg-paper-2 text-ink border border-line-light'
              }`}>
                <Clock className="w-3 h-3" />
                {tenure.displayText}
              </span>
            )}
            {user.experience_level && (
              <span className={`inline-flex items-center px-2 py-1 rounded-none font-mono text-[11px] ${getExperienceBadgeClass(user.experience_level)}`}>
                {user.experience_level.charAt(0).toUpperCase() + user.experience_level.slice(1)}
              </span>
            )}
            {!tenure && !user.experience_level && (
              <span className="text-[11px] text-ink-2">Not set</span>
            )}
          </div>
          <button
            onClick={() => onEditExperience(user)}
            className={SECONDARY}
          >
            Edit
          </button>
        </div>
      </div>

      {/* Block / Unblock / Delete (not self) */}
      {canAct && (
        <div className="space-y-1.5 border-t border-line-light pt-3">
          <p className="type-instrument text-ink-2">Actions</p>
          <div className="flex flex-wrap gap-2">
            {user.status === 'blocked' ? (
              <button
                onClick={() => onUnblock(user)}
                disabled={unblockPending}
                className={SECONDARY}
              >
                <CheckCircle className="w-3 h-3" /> Unblock
              </button>
            ) : (
              <button
                onClick={() => setBlockModalUser(user)}
                className={SECONDARY}
              >
                <Ban className="w-3 h-3" /> Block
              </button>
            )}
            <button
              onClick={() => setDeleteModalUser(user)}
              className={DESTRUCTIVE + " ml-auto"}
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Joined Date */}
      <div className="pt-1.5 sm:pt-2 border-t border-line-light">
        <p className="text-[11px] sm:text-xs text-ink">{formatJoinedDate(user.created_at)}</p>
        <p className="text-[11px] sm:text-xs text-ink-2">{formatJoinedTime(user.created_at)}</p>
      </div>
    </motion.article>
  );
};

const MobileLoadingSkeleton = () => (
  <div className="grid grid-cols-1 gap-3 bg-void p-3 text-bone sm:grid-cols-2 xl:hidden" aria-hidden="true">
    {Array.from({ length: 4 }).map((_, index) => (
      <div key={index} className="relative min-h-[500px] space-y-4 border border-line-dark bg-surface-1 p-4">
        <FrameTicks />
        <div className="flex gap-3">
          <div className="h-10 w-10 rounded-full bg-surface-2" />
          <div className="flex-1 space-y-2"><div className="h-4 w-3/4 bg-surface-2" /><div className="h-3 w-1/2 bg-surface-2" /></div>
        </div>
        {Array.from({ length: 4 }).map((_, row) => (
          <div key={row} className="space-y-3 border-t border-line-dark py-3">
            <div className="h-3 w-20 bg-surface-2" />
            <div className="flex justify-between gap-4"><div className="h-8 w-1/2 bg-surface-2" /><div className="h-11 w-20 bg-surface-2" /></div>
          </div>
        ))}
      </div>
    ))}
  </div>
);

// Experience Edit Modal
interface ExperienceEditModalProps {
  user: AppUser;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, hireDate: string | null, experienceLevel: 'apprentice' | 'journeyman' | 'expert' | null) => Promise<void>;
  saving: boolean;
}

const ExperienceEditModal = ({ user, isOpen, onClose, onSave, saving }: ExperienceEditModalProps) => {
  const [hireDate, setHireDate] = useState(user.hire_date || '');
  const [experienceLevel, setExperienceLevel] = useState<'apprentice' | 'journeyman' | 'expert' | ''>(user.experience_level || '');

  useEffect(() => {
    // Defer state updates to avoid cascading renders during effect execution
    requestAnimationFrame(() => {
      setHireDate(user.hire_date || '');
      setExperienceLevel(user.experience_level || '');
    });
  }, [user]);

  const handleSave = async () => {
    await onSave(
      user.id,
      hireDate || null,
      experienceLevel as 'apprentice' | 'journeyman' | 'expert' | null
    );
  };

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div style={{ zIndex: Z.modal }}
        key="experience-modal"
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-void/75" />
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className={MODAL_FRAME}
        >
          <FrameTicks />
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-line-light pb-4 mb-4 [&>div]:min-w-0 [&>div>div]:min-w-0 [&_p]:break-words">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-2 text-ink">
                  <Award className="w-5 h-5 text-ink" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold leading-tight text-ink">Edit Experience</h3>
                  <p className="text-xs text-ink-2">{user.full_name || user.email}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className={SECONDARY}
                aria-label="Close user form"
              >
                <X className="w-5 h-5 text-ink-2" />
              </button>
            </div>

            {/* Form */}
            <div className="space-y-4">
              {/* Hire Date */}
              <div>
                <label className="type-instrument mb-2 block text-ink-2">
                  Hire Date
                </label>
                <input
                  type="date"
                  value={hireDate}
                  onChange={(e) => setHireDate(e.target.value)}
                  className={FIELD}
                />
                {hireDate && (
                  <p className="mt-1.5 text-xs text-ink-2">
                    Tenure: {getTenure(hireDate)?.displayText || 'N/A'}
                  </p>
                )}
              </div>

              {/* Experience Level */}
              <div>
                <label className="type-instrument mb-2 block text-ink-2">
                  Experience Level
                </label>
                <div className="relative min-w-0">
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value as 'apprentice' | 'journeyman' | 'expert' | '')}
                  className={FIELD + " appearance-none pr-9"}
                >
                  <option value="">Not Set</option>
                  <option value="apprentice">Apprentice (&lt;1 year)</option>
                  <option value="journeyman">Journeyman (1-5 years)</option>
                  <option value="expert">Expert (5+ years)</option>
                </select>
                <SelectChevron />
                </div>
                <p className="mt-1.5 text-xs text-ink-2">
                  Used for Safety Forecast crew risk scoring
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 mt-6">
              <button
                onClick={onClose}
                disabled={saving}
                className={SECONDARY + " flex-1"}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className={PRIMARY + " flex-1"}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
};

// Manager picker modal
interface ManagerEditModalProps {
  user: AppUser;
  isOpen: boolean;
  onClose: () => void;
  onSave: (userId: string, managerId: string | null) => Promise<void>;
  saving: boolean;
  pickerUsers: AppUser[];
  loadingPicker: boolean;
}

const ManagerEditModal = ({
  user,
  isOpen,
  onClose,
  onSave,
  saving,
  pickerUsers,
  loadingPicker,
}: ManagerEditModalProps) => {
  const [managerId, setManagerId] = useState<string>(user.manager_id ?? '');

  const handleSave = async () => {
    await onSave(user.id, managerId.trim() || null);
  };

  // Exclude current user from picker (can't be own manager)
  const options = pickerUsers.filter((u) => u.id !== user.id);

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div style={{ zIndex: Z.modal }}
        key="manager-modal"
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-void/75" />
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className={MODAL_FRAME}
        >
          <FrameTicks />
            <div className="flex items-start justify-between gap-2 border-b border-line-light pb-4 mb-4 [&>div]:min-w-0 [&>div>div]:min-w-0 [&_p]:break-words">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-2 text-ink">
                  <UserCog className="w-5 h-5 text-ink" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold leading-tight text-ink">Assign Manager</h3>
                  <p className="text-xs text-ink-2">{user.full_name || user.email}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className={SECONDARY}
                aria-label="Close manager picker"
              >
                <X className="w-5 h-5 text-ink-2" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="type-instrument mb-2 block text-ink-2">
                  Manager
                </label>
                {loadingPicker ? (
                  <p className="flex min-h-11 items-center border border-line-light bg-paper-2 px-3 text-sm text-ink-2">Loading users…</p>
                ) : (
                  <div className="relative min-w-0">
                  <select
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    disabled={saving}
                    className={FIELD + " appearance-none pr-9"}
                  >
                    <option value="">No manager</option>
                    {options.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name?.trim() || u.email} {u.role !== 'employee' ? `(${u.role})` : ''}
                      </option>
                    ))}
                  </select>
                  <SelectChevron />
                  </div>
                )}
                <p className="mt-1.5 text-xs text-ink-2">
                  Used for compliance notifications and reporting
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={onClose}
                disabled={saving}
                className={SECONDARY + " flex-1"}
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving || loadingPicker}
                className={PRIMARY + " flex-1"}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
};

const BlockUserModal = ({
  user,
  isOpen,
  onClose,
  onConfirm,
  pending,
}: {
  user: AppUser;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  pending: boolean;
}) => {
  const [reason, setReason] = useState('');

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div style={{ zIndex: Z.modal }}
        key="block-modal"
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-void/75" />
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className={MODAL_FRAME}
        >
          <FrameTicks />
          <div className="flex items-start justify-between gap-2 border-b border-line-light pb-4 mb-4 [&>div]:min-w-0 [&>div>div]:min-w-0 [&_p]:break-words">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-2 text-ink">
                <Ban className="w-5 h-5 text-ink" />
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold leading-tight text-ink">Block User</h3>
                <p className="text-xs text-ink-2">{user.full_name || user.email}</p>
              </div>
            </div>
            <button onClick={onClose} className={SECONDARY} aria-label="Close">
              <X className="w-5 h-5 text-ink-2" />
            </button>
          </div>
          <p className="text-sm text-ink-2 mb-4">
            This will prevent the user from logging in. Their data will be preserved and the account can be unblocked later.
          </p>
          <div>
            <label className="type-instrument mb-2 block text-ink-2">Reason (optional)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Policy violation, Suspicious activity..."
              rows={3}
              className={FIELD + " resize-none"}
            />
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={onClose}
              disabled={pending}
              className={SECONDARY + " flex-1"}
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(reason)}
              disabled={pending}
              className={PRIMARY + " flex-1"}
            >
              {pending ? 'Blocking...' : 'Block User'}
            </button>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
};

const DELETE_CONFIRM_PHRASE = 'Confirm-user-delete';

const DeleteUserModal = ({
  user,
  isOpen,
  onClose,
  onConfirm,
  pending,
}: {
  user: AppUser;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  pending: boolean;
}) => {
  const [reason, setReason] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const isValid = confirmPhrase.trim() === DELETE_CONFIRM_PHRASE && reason.trim().length > 0;

  const handleCopyPhrase = () => {
    void navigator.clipboard.writeText(DELETE_CONFIRM_PHRASE);
    toast.success('Copied. Paste into the field below.');
  };

  const content = (
    <AnimatePresence>
      {isOpen && (
      <motion.div style={{ zIndex: Z.modal }}
        key="delete-modal"
        initial={false}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div className="absolute inset-0 bg-void/75" />
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className={MODAL_FRAME}
        >
          <FrameTicks />
          <div className="flex items-start justify-between gap-2 border-b border-line-light pb-4 mb-4 [&>div]:min-w-0 [&>div>div]:min-w-0 [&_p]:break-words">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light bg-paper-2 text-ink">
                <Trash2 className="w-5 h-5 text-danger" />
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold leading-tight text-ink">Permanently Delete User</h3>
                <p className="text-xs text-ink-2 mt-0.5">{user.email}</p>
              </div>
            </div>
            <button onClick={onClose} className={SECONDARY} aria-label="Close">
              <X className="w-5 h-5 text-ink-2" />
            </button>
          </div>
          <p className="text-sm text-ink-2 mb-4">
            This action <strong>cannot be undone</strong>. The user will be removed from Supabase and all app access. Consider blocking instead if the ban might be temporary.
          </p>
          <div className="space-y-4">
            <div>
              <label className="type-instrument mb-2 block text-ink-2">Reason (required)</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. GDPR deletion request, Spam account..."
                rows={2}
                className={FIELD + " resize-none"}
              />
            </div>
            <div>
              <label className="type-instrument mb-2 block text-ink-2">
                Type <span className="text-ink-2 font-normal select-all" title="Select to copy">{DELETE_CONFIRM_PHRASE}</span> to confirm
                <button
                  type="button"
                  onClick={handleCopyPhrase}
                  className={SECONDARY + " ml-2"}
                >
                  Copy
                </button>
              </label>
              <input
                type="text"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder={DELETE_CONFIRM_PHRASE}
                className={FIELD}
                spellCheck={false}
              />
            </div>
          </div>
          <div className="flex gap-3 mt-6">
            <button
              onClick={onClose}
              disabled={pending}
              className={SECONDARY + " flex-1"}
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(reason)}
              disabled={pending || !isValid}
              className={PRIMARY + " flex-1"}
            >
              {pending ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
};

interface AdminUsersProps {
  /** When true, render only inner content (no layout). Used by AdminUsersHub. */
  embedded?: boolean;
}

function AdminUsers({ embedded = false }: AdminUsersProps) {
  const { role: currentUserRole, user: authUser } = useAuth();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string | null>(null);
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const pageSize = 25;

  // Role editing state
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<string>("");
  const [savingRole, setSavingRole] = useState(false);

  // Experience editing state
  const [experienceModalUser, setExperienceModalUser] = useState<AppUser | null>(null);
  const [savingExperience, setSavingExperience] = useState(false);
  // Manager picker state
  const [managerNameMap, setManagerNameMap] = useState<Record<string, string>>({});
  const [managerModalUser, setManagerModalUser] = useState<AppUser | null>(null);
  const [savingManager, setSavingManager] = useState(false);
  const [pickerUsers, setPickerUsers] = useState<AppUser[]>([]);
  const [loadingPicker, setLoadingPicker] = useState(false);
  const [blockModalUser, setBlockModalUser] = useState<AppUser | null>(null);
  const [deleteModalUser, setDeleteModalUser] = useState<AppUser | null>(null);
  const [blockPending, setBlockPending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [unblockPending, setUnblockPending] = useState(false);

  const totalPages =
    totalUsers && totalUsers > 0 ? Math.max(1, Math.ceil(totalUsers / pageSize)) : 1;

  const anyModalOpen = !!(experienceModalUser || managerModalUser || blockModalUser || deleteModalUser);

  // Load all users for manager picker when modal opens
  useEffect(() => {
    if (!managerModalUser) {
      setPickerUsers([]);
      return;
    }
    let cancelled = false;
    setLoadingPicker(true);
    supabase
      .from("user_profiles")
      .select("id, user_id, email, full_name, role, avatar_url, created_at, hire_date, experience_level, status, manager_id")
      .order("full_name", { ascending: true, nullsFirst: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        setLoadingPicker(false);
        if (error) {
          logger.error("[AdminUsers] Failed to load picker users:", error);
          toast.error("Failed to load users for manager picker");
          return;
        }
        const rows = (data || []) as Array<{
          id: string;
          user_id: string;
          email: string | null;
          full_name: string | null;
          role: string;
          avatar_url: string | null;
          created_at: string;
          hire_date: string | null;
          experience_level: string | null;
          status: string | null;
          manager_id: string | null;
        }>;
        setPickerUsers(
          rows.map((u) => ({
            id: u.id,
            user_id: u.user_id,
            email: u.email || "N/A",
            full_name: u.full_name,
            role: u.role,
            avatar_url: null,
            created_at: u.created_at,
            hire_date: u.hire_date,
            experience_level: u.experience_level as AppUser["experience_level"],
            status: u.status ?? "active",
            manager_id: u.manager_id ?? null,
          }))
        );
      });
    return () => {
      cancelled = true;
    };
  }, [managerModalUser]);

  // Lock body and layout scroll when any modal (Experience, Block, Delete) is open
  useEffect(() => {
    if (!anyModalOpen) return;
    const body = document.body;
    const scrollEl = document.querySelector('[data-scroll-container]') as HTMLElement | null;
    const prevBody = body.style.overflow;
    const prevScroll = scrollEl?.style.overflow ?? '';
    body.style.overflow = 'hidden';
    if (scrollEl) scrollEl.style.overflow = 'hidden';
    return () => {
      body.style.overflow = prevBody;
      if (scrollEl) scrollEl.style.overflow = prevScroll;
    };
  }, [anyModalOpen]);

  // Device capabilities for animation decisions
  const caps = useMemo(() => getDeviceCapabilities(), []);
  const enableAnimations = !caps.prefersReducedMotion && !caps.isMobile;

  // Update user role function
  const updateUserRole = useCallback(
    async (
      userId: string,
      newRole: string,
      targetEmail: string
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        // Safety check: prevent self-demotion from admin
        if (authUser?.email === targetEmail && newRole !== 'admin') {
          return {
            success: false,
            error: 'You cannot demote yourself from admin role',
          };
        }

        const { error } = await supabase
          .from('app_users')
          .update({ role: newRole })
          .eq('id', userId);

        if (error) {
          logger.error('Failed to update user role:', error);
          return { success: false, error: error.message };
        }

        logger.info('Admin role change', {
          adminEmail: authUser?.email,
          targetUserId: userId,
          targetEmail,
          newRole,
        });

        return { success: true };
      } catch (err) {
        logger.error('Unexpected error updating role:', err);
        return { success: false, error: 'Unexpected error occurred' };
      }
    },
    [authUser?.email]
  );

  // Handle role change with save
  const handleRoleChange = useCallback(
    async (userId: string, email: string) => {
      const currentRole = users.find(u => u.id === userId)?.role;
      if (!pendingRole || pendingRole === currentRole) {
        setEditingRoleUserId(null);
        setPendingRole("");
        return;
      }

      setSavingRole(true);
      const result = await updateUserRole(userId, pendingRole, email);
      setSavingRole(false);

      if (result.success) {
        toast.success(`Role updated to ${pendingRole.replace('_', ' ')}`);
        setEditingRoleUserId(null);
        setPendingRole("");
      } else {
        toast.error(result.error || 'Failed to update role');
      }
    },
    [pendingRole, users, updateUserRole]
  );

  // Handle experience update
  const handleExperienceUpdate = useCallback(
    async (userId: string, hireDate: string | null, experienceLevel: 'apprentice' | 'journeyman' | 'expert' | null) => {
      setSavingExperience(true);
      try {
        const { error } = await supabase
          .from('app_users')
          .update({
            hire_date: hireDate || null,
            experience_level: experienceLevel || null
          })
          .eq('id', userId);

        if (error) {
          logger.error('Failed to update experience:', error);
          toast.error(error.message || 'Failed to update experience');
          return;
        }

        toast.success('Experience updated successfully');
        setExperienceModalUser(null);
      } catch (err) {
        logger.error('Unexpected error updating experience:', err);
        toast.error('Unexpected error occurred');
      } finally {
        setSavingExperience(false);
      }
    },
    []
  );

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);

      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from("user_profiles")
        .select("id, user_id, email, full_name, role, avatar_url, created_at, hire_date, experience_level, status, manager_id", { count: "exact" })
        .order("created_at", { ascending: false });

      if (debouncedSearchQuery.trim()) {
        query = query.ilike("email", `%${debouncedSearchQuery}%`);
      }

      if (roleFilter) {
        query = query.eq("role", roleFilter);
      }

      const { data, error, count } = await query.range(from, to);

      if (error) {
        logger.error("[AdminUsers] Supabase error:", error.message, error.details);
        toast.error(error.message || "Failed to load users");
        setUsers([]);
        return;
      }

      type SupabaseUserRow = {
        id: string;
        user_id: string;
        email: string | null;
        full_name: string | null;
        role: string;
        avatar_url: string | null;
        created_at: string;
        hire_date: string | null;
        experience_level: 'apprentice' | 'journeyman' | 'expert' | null;
        status: string | null;
        manager_id: string | null;
      };

      // Helper to convert avatar storage path to public URL
      const getAvatarPublicUrl = (avatarPath: string | null): string | null => {
        if (!avatarPath) return null;
        const { data } = supabase.storage.from('avatars').getPublicUrl(avatarPath);
        return data.publicUrl ?? null;
      };

      const formattedUsers = (data || []).map((user: SupabaseUserRow) => ({
        id: user.id,
        user_id: user.user_id,
        email: user.email || "N/A",
        full_name: user.full_name,
        role: user.role,
        avatar_url: getAvatarPublicUrl(user.avatar_url),
        created_at: user.created_at,
        hire_date: user.hire_date,
        experience_level: user.experience_level,
        status: user.status ?? 'active',
        manager_id: user.manager_id ?? null,
      }));

      setUsers(formattedUsers);

      // Resolve manager display names for current page
      const managerIds = [...new Set((data || []).map((u: SupabaseUserRow) => u.manager_id).filter(Boolean))] as string[];
      if (managerIds.length > 0) {
        const { data: managerProfiles } = await supabase
          .from("user_profiles")
          .select("id, full_name, email")
          .in("id", managerIds);
        const map: Record<string, string> = {};
        (managerProfiles || []).forEach((m: { id: string; full_name: string | null; email: string | null }) => {
          map[m.id] = m.full_name?.trim() || m.email || "Unknown";
        });
        setManagerNameMap(map);
      } else {
        setManagerNameMap({});
      }
      if (typeof count === "number") {
        setTotalUsers(count);
      }
    } catch (err: unknown) {
      logger.error("[AdminUsers] Unexpected error:", err);
      toast.error("Unexpected error loading users");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, debouncedSearchQuery, roleFilter]);

  const handleManagerUpdate = useCallback(
    async (userId: string, managerId: string | null) => {
      setSavingManager(true);
      try {
        const { error } = await supabase
          .from("app_users")
          .update({ manager_id: managerId })
          .eq("id", userId);

        if (error) {
          logger.error("Failed to update manager:", error);
          toast.error(error.message || "Failed to update manager");
          return;
        }

        toast.success(managerId ? "Manager assigned" : "Manager cleared");
        setManagerModalUser(null);
        await fetchUsers();
      } catch (err) {
        logger.error("Unexpected error updating manager:", err);
        toast.error("Unexpected error occurred");
      } finally {
        setSavingManager(false);
      }
    },
    [fetchUsers]
  );

  const handleBlock = useCallback(
    async (u: AppUser, reason: string) => {
      setBlockPending(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          toast.error('Session expired. Please sign in again.');
          return;
        }
        const { data, error } = await supabase.functions.invoke<{ success?: boolean; error?: string; details?: string }>('block-user', {
          body: { userId: u.user_id, reason: reason.trim() || undefined },
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (error) throw error;
        if (data?.error) {
          toast.error(data.details || data.error);
          return;
        }
        toast.success('User blocked');
        setBlockModalUser(null);
        await fetchUsers();
      } catch (err) {
        logger.error('Block user error:', err);
        let message = (err as Error)?.message ?? 'Failed to block user';
        if (err instanceof FunctionsHttpError && err.context && typeof (err.context as Response).json === 'function') {
          try {
            const body = (await (err.context as Response).json()) as { error?: string; details?: string };
            if (body?.details) message = body.details;
            else if (body?.error) message = body.error;
          } catch {
            /* use default message */
          }
        }
        toast.error(message);
      } finally {
        setBlockPending(false);
      }
    },
    [fetchUsers]
  );

  const handleUnblock = useCallback(
    async (u: AppUser) => {
      setUnblockPending(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          toast.error('Session expired. Please sign in again.');
          return;
        }
        const { data, error } = await supabase.functions.invoke<{ success?: boolean; error?: string; details?: string }>('unblock-user', {
          body: { userId: u.user_id },
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (error) throw error;
        if (data?.error) {
          toast.error(data.details || data.error);
          return;
        }
        toast.success('User unblocked');
        await fetchUsers();
      } catch (err) {
        logger.error('Unblock user error:', err);
        let message = (err as Error)?.message ?? 'Failed to unblock user';
        if (err instanceof FunctionsHttpError && err.context && typeof (err.context as Response).json === 'function') {
          try {
            const body = (await (err.context as Response).json()) as { error?: string; details?: string };
            if (body?.details) message = body.details;
            else if (body?.error) message = body.error;
          } catch {
            /* use default message */
          }
        }
        toast.error(message);
      } finally {
        setUnblockPending(false);
      }
    },
    [fetchUsers]
  );

  const handleDelete = useCallback(
    async (u: AppUser, reason: string) => {
      setDeletePending(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) {
          toast.error('Session expired. Please sign in again.');
          return;
        }
        const { data, error } = await supabase.functions.invoke<{ success?: boolean; error?: string; details?: string }>('delete-user', {
          body: { userId: u.user_id, reason: reason.trim() || undefined },
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (error) throw error;
        if (data?.error) {
          toast.error(data.details || data.error);
          return;
        }
        toast.success('User deleted');
        setDeleteModalUser(null);
        await fetchUsers();
      } catch (err) {
        logger.error('Delete user error:', err);
        let message = (err as Error)?.message ?? 'Failed to delete user';
        if (err instanceof FunctionsHttpError && err.context && typeof (err.context as Response).json === 'function') {
          try {
            const body = (await (err.context as Response).json()) as { error?: string; details?: string };
            if (body?.details) message = body.details;
            else if (body?.error) message = body.error;
          } catch {
            /* use default message */
          }
        }
        toast.error(message);
      } finally {
        setDeletePending(false);
      }
    },
    [fetchUsers]
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (cancelled) return;
      await fetchUsers();
    };

    load();

    const unsubscribe = subscribeToTableChanges({
      channelName: "app-users-admin",
      table: "app_users",
      onInsert: () => {
        if (!cancelled) fetchUsers();
      },
      onUpdate: () => {
        if (!cancelled) fetchUsers();
      },
      onDelete: () => {
        if (!cancelled) fetchUsers();
      },
      onError: (error) => {
        logger.error("[AdminUsers] Realtime subscription error:", error);
      },
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [fetchUsers]);

  if (currentUserRole !== "admin") {
    if (embedded) return null;
    return (
      <div className="flex min-h-screen items-center justify-center bg-void p-5 text-bone">
        <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-6 text-center">
          <FrameTicks />
          <Shield className="mx-auto mb-4 h-12 w-12 text-danger" />
          <h2 className="type-novel mb-2 text-2xl text-bone">Access Denied</h2>
          <p className="text-bone-2">You do not have permission to view this page.</p>
        </div>
      </div>
    );
  }

  const inner = (
    <>
      <div className={"w-full min-w-0 bg-void text-bone " + (embedded ? "" : "pb-[var(--canopy-dock-clearance)] pt-5 sm:pt-8")}>
        <header className={"relative mb-4 " + (embedded ? "" : "border border-line-dark bg-surface-1 p-4 sm:p-6 ") + (enableAnimations ? "anim-stagger" : "")}>
          {!embedded && <FrameTicks />}
          <div className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="type-instrument text-bone-2">Admin • Directory</span>
                <span className="type-instrument inline-flex items-center gap-2 text-bone-2">
                  <span aria-hidden="true" className={"h-1.5 w-1.5 rounded-full " + (debouncedSearchQuery ? "bg-bone-3" : "bg-verdant")} />
                  {debouncedSearchQuery ? "Filtered" : "Live"} view
                </span>
              </div>
              {!embedded && (
                <h1 className="type-novel text-[clamp(1.75rem,3.5vw,3rem)] text-bone">User Management <span className="type-editorial-alt">Console</span></h1>
              )}
              <p className={(embedded ? "" : "mt-2 ") + "max-w-xl text-sm leading-relaxed text-bone-2"}>Search, filter, and audit every account from one control surface</p>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2 lg:shrink-0">
              <dl className="grid min-w-0 grid-cols-2 border border-line-dark bg-surface-2 lg:min-w-56">
                <div className="min-w-0 border-r border-line-dark px-3 py-2">
                  <dt className="type-instrument text-bone-2">Users</dt>
                  <dd className="type-numeric mt-1 break-all text-xl text-bone">{loading ? "—" : totalUsers ?? 0}</dd>
                </div>
                <div className="min-w-0 px-3 py-2">
                  <dt className="type-instrument text-bone-2">Page</dt>
                  <dd className="type-numeric mt-1 text-xl text-bone">{currentPage}<span className="ml-1 font-mono text-xs text-bone-2">/ {totalPages}</span></dd>
                </div>
              </dl>
              <Link to="/admin/email-recipients" className={CONTROL + " cta-paper whitespace-nowrap rounded-none"}>
                <Mail className="h-4 w-4" /> Email Recipients
              </Link>
            </div>
          </div>
        </header>

        <div className="min-w-0 space-y-3 sm:space-y-4">
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={PAPER_FRAME + " flex flex-col gap-3 p-4"}
          >
            <FrameTicks />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
              <div className="relative">
                <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by email..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={FIELD + " pl-10 pr-9"}
                />
              </div>
              <div className="relative">
                <Filter className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-ink-2 absolute left-3 sm:left-4 top-1/2 -translate-y-1/2" />
                <select
                  value={roleFilter || ""}
                  onChange={(e) => {
                    setRoleFilter(e.target.value || null);
                    setCurrentPage(1);
                  }}
                  className={FIELD + " appearance-none pl-10 pr-9" + (roleFilter ? " !border-ember !bg-ember/10 !text-ember" : "")}
                >
                  <option value="">All Roles</option>
                  <option value="employee">Employee</option>
                  <option value="mechanic">Mechanic</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                  <option value="general_foreman">General Foreman</option>
                  <option value="safety_officer">Safety Officer</option>
                  <option value="foreman">Foreman</option>
                </select>
                <SelectChevron />
              </div>
            </div>
            {(searchQuery || roleFilter) && (
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                className="flex min-w-0 flex-wrap gap-2 pt-1"
              >
                {searchQuery && (
                  <span className="inline-flex min-w-0 max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 text-xs text-ember">
                    <span className="min-w-0 truncate max-w-[160px] sm:max-w-[28rem]">Email: {searchQuery}</span>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className={SECONDARY}
                    >
                      ✕
                    </button>
                  </span>
                )}
                {roleFilter && (
                  <span className="inline-flex min-w-0 max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 text-xs text-ember">
                    <span className="min-w-0 break-words">Role: {roleFilter.replace('_', ' ')}</span>
                    <button
                      type="button"
                      onClick={() => setRoleFilter(null)}
                      className={SECONDARY}
                    >
                      ✕
                    </button>
                  </span>
                )}
              </motion.div>
            )}
          </motion.div>

          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }}
            className={PAPER_FRAME + " min-w-0"}
          >
            <FrameTicks />
            {loading ? (
              <>
                <div className="hidden xl:block">
                  <div aria-hidden="true" className="bg-void p-4 text-bone">
                    <div className="h-12 border border-line-dark bg-surface-2" />
                    {Array.from({ length: 6 }).map((_, row) => (
                      <div key={row} className="grid min-h-[176px] grid-cols-6 items-center gap-4 border-x border-b border-line-dark bg-surface-1 p-4">
                        {Array.from({ length: 6 }).map((_, col) => <div key={col} className="h-8 bg-surface-2" />)}
                      </div>
                    ))}
                  </div>
                </div>
                <MobileLoadingSkeleton />
              </>
            ) : users.length === 0 ? (
              <div className="space-y-3 px-5 py-12 text-center sm:py-16">
                <div className="mx-auto inline-flex h-14 w-14 items-center justify-center border border-line-light bg-paper-2">
                  <Users className="w-7 h-7 text-ink" />
                </div>
                <h3 className="type-novel text-2xl text-ink">No Users Found</h3>
                <p className="text-sm text-ink-2 max-w-sm mx-auto">
                  {searchQuery || roleFilter
                    ? "Adjust your filters or keywords to see additional records."
                    : "No users are currently registered."}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden min-w-0 xl:block">
                  <table className="w-full table-fixed [&_th:first-child]:w-[23%] [&_th:last-child]:w-[23%]" data-testid="user-list">
                    <thead className="border-b border-line-light bg-paper-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
                      <tr>
                        <th className="px-3 py-4 text-left align-top font-medium">
                          <span className="inline-flex items-center gap-2">
                            <Mail className="w-4 h-4" />
                            Email
                          </span>
                        </th>
                        <th className="px-3 py-4 text-left align-top font-medium">Role</th>
                        <th className="px-3 py-4 text-left align-top font-medium">
                          <span className="inline-flex items-center gap-2">
                            <UserCog className="w-4 h-4" />
                            Manager
                          </span>
                        </th>
                        <th className="px-3 py-4 text-left align-top font-medium">
                          <span className="inline-flex items-center gap-2">
                            <Award className="w-4 h-4" />
                            Experience
                          </span>
                        </th>
                        <th className="px-3 py-4 text-left align-top font-medium">
                          <span className="inline-flex items-center gap-2">
                            <Calendar className="w-4 h-4" />
                            Joined
                          </span>
                        </th>
                        <th className="px-3 py-4 text-left align-top font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-light text-sm text-ink">
                      {users.map((user) => (
                        <motion.tr
                          key={user.id}
                          data-testid="user-row"
                          initial={false}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.15 }}
                          className="transition-colors hover:bg-paper-2 motion-reduce:transition-none"
                        >
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                avatarUrl={user.avatar_url}
                                name={user.full_name}
                                email={user.email}
                                size="md"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-ink">
                                  {user.full_name || user.email}
                                </p>
                                {user.full_name && (
                                  <p className="text-[11px] text-ink-2">{user.email}</p>
                                )}
                                <p className="type-instrument text-ink-2">ID: {user.id.slice(0, 8)}…</p>
                              </div>
                            </div>
                          </td>
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center px-3 py-1.5 rounded-none font-mono text-[11px] ${getRoleBadgeClass(
                                  user.role
                                )}`}
                              >
                                {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                              </span>
                              {user.status === 'blocked' && (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-none font-mono text-[11px] bg-paper-2 text-ink border border-line-light">
                                  <Ban className="w-3 h-3" /> Blocked
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            <div className="flex flex-col gap-1.5">
                              <span className="text-ink">
                                {user.manager_id ? (managerNameMap[user.manager_id] ?? "—") : "—"}
                              </span>
                              <button
                                onClick={() => setManagerModalUser(user)}
                                className={SECONDARY + " w-fit"}
                              >
                                {user.manager_id ? "Change" : "Set manager"}
                              </button>
                            </div>
                          </td>
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            {(() => {
                              const tenure = getTenure(user.hire_date);
                              return (
                                <div className="flex flex-col gap-1.5">
                                  {tenure && (
                                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-none font-mono text-[11px] w-fit ${
                                      tenure.isNewHire
                                        ? 'bg-ember/10 text-ember border border-ember'
                                        : 'bg-paper-2 text-ink border border-line-light'
                                    }`}>
                                      <Clock className="w-3 h-3" />
                                      {tenure.displayText}
                                    </span>
                                  )}
                                  {user.experience_level && (
                                    <span className={`inline-flex items-center px-2 py-1 rounded-none font-mono text-[11px] w-fit ${getExperienceBadgeClass(user.experience_level)}`}>
                                      {user.experience_level.charAt(0).toUpperCase() + user.experience_level.slice(1)}
                                    </span>
                                  )}
                                  {!tenure && !user.experience_level && (
                                    <span className="text-xs text-ink-2">Not set</span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            <p className="text-ink">
                              {formatJoinedDate(user.created_at)}
                            </p>
                            <p className="text-xs text-ink-2">
                              {formatJoinedTime(user.created_at)}
                            </p>
                          </td>
                          {/* Actions Column */}
                          <td className="break-words px-3 py-4 align-top [overflow-wrap:anywhere]">
                            {editingRoleUserId === user.id ? (
                              <div className="flex flex-wrap items-center gap-2" data-testid="edit-user-form">
                                {/* Role Dropdown */}
                                <div className="relative min-w-0 w-full">
                                <select
                                  value={pendingRole}
                                  onChange={(e) => setPendingRole(e.target.value)}
                                  disabled={savingRole}
                                  className={FIELD + " appearance-none pr-9"}
                                >
                                  <option value="employee">Employee</option>
                                  <option value="admin">Admin</option>
                                  <option value="manager">Manager</option>
                                  <option value="mechanic">Mechanic</option>
                                  <option value="general_foreman">General Foreman</option>
                                  <option value="safety_officer">Safety Officer</option>
                                  <option value="foreman">Foreman</option>
                                </select>
                                <SelectChevron />
                                </div>

                                {/* Save Button */}
                                <button
                                  onClick={() => handleRoleChange(user.id, user.email)}
                                  disabled={savingRole}
                                  className={PRIMARY}
                                >
                                  {savingRole ? 'Saving...' : 'Save'}
                                </button>

                                {/* Cancel Button */}
                                <button
                                  onClick={() => {
                                    setEditingRoleUserId(null);
                                    setPendingRole("");
                                  }}
                                  disabled={savingRole}
                                  className={SECONDARY}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex max-w-full items-center gap-1 whitespace-nowrap" role="group" aria-label="User actions">
                                <button
                                  type="button"
                                  data-testid="edit-user"
                                  onClick={() => {
                                    setEditingRoleUserId(user.id);
                                    setPendingRole(user.role);
                                  }}
                                  className={SECONDARY}
                                  title="Edit Role"
                                >
                                  <UserCog className="h-4 w-4" aria-hidden />
                                  <span className="sr-only">Edit Role</span>
                                </button>
                                <button
                                  onClick={() => setExperienceModalUser(user)}
                                  className={SECONDARY}
                                  title="Edit Experience"
                                >
                                  <Award className="h-4 w-4" aria-hidden />
                                  <span className="sr-only">Edit Experience</span>
                                </button>
                                {user.user_id !== authUser?.id && (
                                  <>
                                    {user.status === 'blocked' ? (
                                      <button
                                        onClick={() => handleUnblock(user)}
                                        disabled={unblockPending}
                                        className={SECONDARY}
                                        title="Unblock"
                                      >
                                        <CheckCircle className="h-4 w-4" aria-hidden />
                                        <span className="sr-only">Unblock</span>
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => setBlockModalUser(user)}
                                        className={SECONDARY}
                                        title="Block"
                                      >
                                        <Ban className="h-4 w-4" aria-hidden />
                                        <span className="sr-only">Block</span>
                                      </button>
                                    )}
                                    <span className="ml-1 border-l border-line-light pl-2">
                                      <button
                                        onClick={() => setDeleteModalUser(user)}
                                        className={DESTRUCTIVE}
                                        title="Delete"
                                      >
                                        <Trash2 className="h-4 w-4" aria-hidden />
                                        <span className="sr-only">Delete</span>
                                      </button>
                                    </span>
                                  </>
                                )}
                              </div>
                            )}
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid grid-cols-1 items-start gap-3 bg-paper-2 p-3 sm:grid-cols-2 xl:hidden">
                  {users.map((user) => (
                    <MobileUserCard
                      key={user.id}
                      user={user}
                      editingRoleUserId={editingRoleUserId}
                      pendingRole={pendingRole}
                      savingRole={savingRole}
                      onEditRole={(userId, currentRole) => {
                        setEditingRoleUserId(userId);
                        setPendingRole(currentRole);
                      }}
                      onSaveRole={handleRoleChange}
                      onCancelEdit={() => {
                        setEditingRoleUserId(null);
                        setPendingRole("");
                      }}
                      onRoleChange={setPendingRole}
                      onEditExperience={setExperienceModalUser}
                      onEditManager={setManagerModalUser}
                      managerNameMap={managerNameMap}
                      authUserId={authUser?.id}
                      onUnblock={handleUnblock}
                      setBlockModalUser={setBlockModalUser}
                      setDeleteModalUser={setDeleteModalUser}
                      unblockPending={unblockPending}
                    />
                  ))}
                </div>
                <div className="border-t border-line-light bg-paper-2">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-ink">
                    <div className="text-[11px] sm:text-sm">
                      <span className="text-ink">{(currentPage - 1) * pageSize + 1}</span> –
                      <span className="text-ink">
                        {" "}
                        {Math.min(currentPage * pageSize, totalUsers || 0)}
                      </span>{" "}
                      of
                      <span className="text-ink"> {totalUsers || 0}</span> users
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        disabled={currentPage === 1 || loading}
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        className={SECONDARY}
                      >
                        <span className="hidden xs:inline">←</span> Prev
                      </button>
                      <span className="text-[11px] sm:text-xs text-ink-2 px-1 sm:px-2">
                        {currentPage} / {totalPages}
                      </span>
                      <button
                        disabled={currentPage >= totalPages || loading}
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        className={SECONDARY}
                      >
                        Next <span className="hidden xs:inline">→</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </div>
      </div>

      {/* Experience Edit Modal */}
      {experienceModalUser && (
        <ExperienceEditModal
          user={experienceModalUser}
          isOpen={!!experienceModalUser}
          onClose={() => setExperienceModalUser(null)}
          onSave={handleExperienceUpdate}
          saving={savingExperience}
        />
      )}

      {/* Manager Picker Modal */}
      {managerModalUser && (
        <ManagerEditModal
          key={managerModalUser?.id ?? 'closed'}
          user={managerModalUser}
          isOpen={!!managerModalUser}
          onClose={() => setManagerModalUser(null)}
          onSave={handleManagerUpdate}
          saving={savingManager}
          pickerUsers={pickerUsers}
          loadingPicker={loadingPicker}
        />
      )}

      {/* Block User Modal */}
      {blockModalUser && (
        <BlockUserModal
          user={blockModalUser}
          isOpen={!!blockModalUser}
          onClose={() => setBlockModalUser(null)}
          onConfirm={(reason) => handleBlock(blockModalUser, reason)}
          pending={blockPending}
        />
      )}

      {/* Delete User Modal */}
      {deleteModalUser && (
        <DeleteUserModal
          key={deleteModalUser.id}
          user={deleteModalUser}
          isOpen={!!deleteModalUser}
          onClose={() => setDeleteModalUser(null)}
          onConfirm={(reason) => handleDelete(deleteModalUser, reason)}
          pending={deletePending}
        />
      )}
    </>
  );

  if (embedded) return inner;
  return <DashboardLayout>{inner}</DashboardLayout>;
}

export default memo(AdminUsers);
