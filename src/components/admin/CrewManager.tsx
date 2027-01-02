/**
 * CrewManager Component
 * 
 * Main UI for managing crews in the Operations Hub.
 * Displays crew list and handles create/edit/delete operations.
 */

import { useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  ChevronDown,
  ChevronUp,
  UserPlus,
} from 'lucide-react';
import { useCrews, useCrewDetails, type Crew, type CrewFormData } from '../../hooks/useCrews';
import { useCrewMembers } from '../../hooks/jobs';
import { CrewMemberSelector } from './CrewMemberSelector';
import { toast } from '../../lib/toast';
import { Z } from "@/lib/zIndex";

interface CrewManagerProps {
  userId: string;
}

// Empty state
function EmptyState({ onAdd }: { onAdd: () => void }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 1, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0.1 : 0.25 }}
      className="relative flex flex-col items-start justify-center border border-dashed border-line-dark bg-surface-1 px-5 py-12 sm:px-8"
    >
      <div className="mb-5 flex h-12 w-12 items-center justify-center border border-line-dark bg-surface-2">
        <Users aria-hidden="true" className="h-6 w-6 text-bone-2" />
      </div>
      <h3 className="type-novel mb-2 text-2xl text-bone">No crews <span className="italic">yet</span></h3>
      <p className="mb-6 max-w-md text-sm leading-relaxed text-bone-2">
        Create named crews to organize your team members. Crews can be assigned to work sites and jobs.
      </p>
      <button
        onClick={onAdd}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-dark bg-surface-2 px-5 py-3 text-sm font-medium text-bone transition-colors hover:bg-surface-3 motion-reduce:transition-none"
      >
        <Plus aria-hidden="true" className="w-4 h-4" />
        Create First Crew
      </button>
    </motion.div>
  );
}

// Crew Form Modal
function CrewFormModal({
  crew,
  initialMemberIds = [],
  onSave,
  onClose,
  isLoading,
}: {
  crew: Crew | null;
  initialMemberIds?: string[];
  onSave: (data: CrewFormData) => void;
  onClose: () => void;
  isLoading: boolean;
}) {
  const reduce = useReducedMotion();
  const isEdit = !!crew;
  const { crewMembers: availableUsers, loading: usersLoading } = useCrewMembers();
  
  const [name, setName] = useState(crew?.name || '');
  const [description, setDescription] = useState(crew?.description || '');
  const [memberIds, setMemberIds] = useState<string[]>(initialMemberIds);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      toast.error('Crew name is required');
      return;
    }

    onSave({
      name: name.trim(),
      description: description.trim(),
      member_ids: memberIds,
    });
  };

  const loading = usersLoading;

  return (
    <motion.div style={{ zIndex: Z.modal }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1 }}
      className="fixed inset-0 flex items-center justify-center overflow-hidden bg-void/80 px-5 py-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Edit crew' : 'Create crew'}
    >
      <motion.div
        initial={reduce ? false : { opacity: 1, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduce ? 0.1 : 0.25 }}
        onClick={(e) => e.stopPropagation()}
        className="relative my-auto max-h-[90dvh] w-full min-w-0 max-w-lg overflow-y-auto overflow-x-hidden rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </span>
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line-dark px-5 py-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark bg-surface-2">
              {isEdit ? <Pencil aria-hidden="true" className="w-5 h-5 text-bone-2" /> : <UserPlus aria-hidden="true" className="w-5 h-5 text-bone-2" />}
            </div>
            <div className="min-w-0">
              <h3 className="type-novel text-xl text-bone">{isEdit ? 'Edit' : 'Create'} <span className="italic">Crew</span></h3>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">Named team for assignments</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-line-dark bg-surface-2 p-2 text-bone-2 transition-colors hover:bg-surface-3 motion-reduce:transition-none"
            aria-label="Close modal"
          >
            <X aria-hidden="true" className="w-5 h-5 text-bone-2" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 aria-hidden="true" className="w-6 h-6 text-bone-2 animate-spin motion-reduce:animate-none" />
            </div>
          ) : (
            <>
              {/* Name */}
              <div>
                <label className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Crew Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Crew A, North Team"
                  className="min-h-11 w-full rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:text-sm [color-scheme:light]"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-2 block font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description..."
                  rows={2}
                  className="min-h-11 w-full resize-none rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember [color-scheme:light]"
                />
              </div>

              {/* Members */}
              <CrewMemberSelector
                availableUsers={availableUsers}
                selectedIds={memberIds}
                onChange={setMemberIds}
                loading={usersLoading}
                label="Crew Members"
              />

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-none border border-line-dark bg-surface-2 px-3 py-3 text-sm font-medium text-bone-2 transition-colors hover:bg-surface-3 motion-reduce:transition-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="cta-ember cta-shape-leaf flex min-h-11 flex-1 items-center justify-center gap-2 border px-3 py-3 text-sm font-semibold disabled:border-dashed motion-reduce:transition-none"
                >
                  {isLoading ? (
                    <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin motion-reduce:animate-none" />
                  ) : (
                    <>
                      <Check aria-hidden="true" className="w-4 h-4" />
                      {isEdit ? 'Save Changes' : 'Create Crew'}
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </motion.div>
    </motion.div>
  );
}

// Crew Card with expandable member list
function CrewCard({
  crew,
  onEdit,
  onDelete,
  onToggleActive,
}: {
  crew: Crew;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
}) {
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const { crew: crewDetails, loading } = useCrewDetails(expanded ? crew.id : null);

  return (
    <motion.div
      layout={!reduce}
      initial={reduce ? false : { opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.1 : 0.25 }}
      className={`relative min-w-0 rounded-none border ${
        crew.is_active
          ? 'border-line-dark bg-surface-1'
          : 'border-dashed border-line-dark bg-void'
      }`}
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      {/* Header */}
      <div className="p-4">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center border border-line-dark ${
              crew.is_active ? 'bg-surface-2' : 'bg-surface-2'
            }`}>
              <Users aria-hidden="true" className={`w-5 h-5 ${crew.is_active ? 'text-bone-2' : 'text-bone-2'}`} />
            </div>
            <div className="min-w-0">
              <h4 className="type-novel text-xl text-bone">{crew.name}</h4>
              <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-bone-2">
                <span>{crew.member_count || 0} member{(crew.member_count || 0) !== 1 ? 's' : ''}</span>
                {crew.description && (
                  <>
                    <span>•</span>
                    <span className="truncate max-w-[150px]">{crew.description}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onToggleActive}
            className={`inline-flex min-h-11 items-center gap-2 rounded-none px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors motion-reduce:transition-none ${
              crew.is_active
                ? 'border border-line-dark bg-surface-2 text-bone hover:bg-surface-3'
                : 'border border-dashed border-line-dark bg-void text-bone-2 hover:bg-surface-2'
            }`}
          >
            <span aria-hidden="true" className={crew.is_active ? 'h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500' : 'h-1.5 w-1.5 shrink-0 rounded-full bg-bone-3'} />
            {crew.is_active ? 'Active' : 'Inactive'}
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 border border-line-dark bg-surface-2 px-2 py-2 text-xs font-medium text-bone-2 transition-colors hover:bg-surface-3 motion-reduce:transition-none"
          >
            {expanded ? <ChevronUp aria-hidden="true" className="w-3 h-3" /> : <ChevronDown aria-hidden="true" className="w-3 h-3" />}
            {expanded ? 'Hide' : 'Show'} Members
          </button>
          <button
            onClick={onEdit}
            className="flex min-h-11 items-center justify-center gap-1.5 border border-line-dark bg-surface-2 px-3 py-2 text-xs font-medium text-bone-2 transition-colors hover:bg-surface-3 motion-reduce:transition-none"
          >
            <Pencil aria-hidden="true" className="w-3 h-3" />
            Edit
          </button>
          <button
            onClick={onDelete}
            className="flex min-h-11 min-w-11 items-center justify-center border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger/20 motion-reduce:transition-none"
            aria-label="Delete crew"
          >
            <Trash2 aria-hidden="true" className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Expanded Members */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            key={crew.id}
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0.1 : 0.25 }}
            className="overflow-hidden border-t border-line-dark"
          >
            <div className="bg-void p-4">
              {loading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 aria-hidden="true" className="w-5 h-5 text-bone-2 animate-spin motion-reduce:animate-none" />
                </div>
              ) : crewDetails?.members && crewDetails.members.length > 0 ? (
                <div className="space-y-2">
                  {crewDetails.members.map((member) => (
                    <div
                      key={member.id}
                      className="flex min-w-0 items-center gap-3 border-b border-line-dark bg-surface-1 p-3"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark bg-surface-2 font-mono text-xs text-bone">
                        {(member.full_name?.[0] || member.email?.[0] || '?').toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-bone truncate">
                          {member.full_name || member.email}
                        </p>
                        <p className="text-xs text-bone-2 truncate">
                          {member.email} • <span className="capitalize">{member.role}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-bone-2 text-center py-4">No members assigned</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Main Component
export function CrewManager({ userId }: CrewManagerProps) {
  const {
    crews,
    loading,
    createCrew,
    updateCrew,
    deleteCrew,
    toggleCrewActive,
    setCrewMembers,
    getCrewMembers,
  } = useCrews();

  const [showModal, setShowModal] = useState(false);
  const [editingCrew, setEditingCrew] = useState<Crew | null>(null);
  const [initialMemberIds, setInitialMemberIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(false);

  const filteredCrews = showInactive ? crews : crews.filter(c => c.is_active);

  // Lock body and dashboard scroll when crew modal is open
  useEffect(() => {
    if (!showModal) return;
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
  }, [showModal]);

  // Open edit modal with crew members loaded
  const handleEditCrew = useCallback(async (crew: Crew) => {
    setEditingCrew(crew);
    setLoadingMembers(true);
    setShowModal(true);
    
    // Load crew members
    const members = await getCrewMembers(crew.id);
    setInitialMemberIds(members.map(m => m.user_id));
    setLoadingMembers(false);
  }, [getCrewMembers]);

  // Open create modal with empty members
  const handleCreateCrew = useCallback(() => {
    setEditingCrew(null);
    setInitialMemberIds([]);
    setShowModal(true);
  }, []);

  const handleSave = useCallback(async (data: CrewFormData) => {
    setSaving(true);
    try {
      if (editingCrew) {
        // Update crew
        const result = await updateCrew(editingCrew.id, {
          name: data.name,
          description: data.description,
        });
        
        if (result.success) {
          // Update members
          await setCrewMembers(editingCrew.id, data.member_ids, userId);
          toast.success('Crew updated successfully');
          setShowModal(false);
          setEditingCrew(null);
        } else {
          toast.error(result.error || 'Failed to update crew');
        }
      } else {
        // Create crew
        const result = await createCrew(data, userId);
        if (result.success) {
          toast.success('Crew created successfully');
          setShowModal(false);
        } else {
          toast.error(result.error || 'Failed to create crew');
        }
      }
    } finally {
      setSaving(false);
    }
  }, [editingCrew, updateCrew, setCrewMembers, createCrew, userId]);

  const handleDelete = useCallback(async (crew: Crew) => {
    if (!confirm(`Are you sure you want to delete "${crew.name}"? This cannot be undone.`)) return;
    
    const result = await deleteCrew(crew.id);
    if (result.success) {
      toast.success('Crew deleted');
    } else {
      toast.error(result.error || 'Failed to delete crew');
    }
  }, [deleteCrew]);

  const handleToggleActive = useCallback(async (crew: Crew) => {
    const result = await toggleCrewActive(crew.id, !crew.is_active);
    if (result.success) {
      toast.success(crew.is_active ? 'Crew deactivated' : 'Crew activated');
    } else {
      toast.error(result.error || 'Failed to update status');
    }
  }, [toggleCrewActive]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 aria-hidden="true" className="w-8 h-8 text-bone-2 animate-spin motion-reduce:animate-none" />
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-full min-w-0 max-w-[1320px] space-y-5 border border-line-dark bg-surface-1 px-5 py-6 text-bone sm:px-8">
      <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-bone-3">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
      </span>
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-line-dark pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="border border-line-dark bg-surface-2 p-2">
            <Users aria-hidden="true" className="w-5 h-5 text-bone-2" />
          </div>
          <div>
            <h3 className="type-novel text-2xl text-bone">Crew <span className="italic">directory</span></h3>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2">{filteredCrews.length} crew{filteredCrews.length !== 1 ? 's' : ''}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowInactive(!showInactive)}
            aria-pressed={showInactive}
            className={`min-h-11 rounded-none border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors motion-reduce:transition-none ${
              showInactive
                ? 'border-ember bg-ember/10 text-ember'
                : 'border-line-dark text-bone-2 hover:bg-surface-2 hover:text-bone'
            }`}
          >
            {showInactive ? 'Hide' : 'Show'} Inactive
          </button>
          <button
            onClick={handleCreateCrew}
            className="cta-ember cta-shape-leaf flex min-h-11 items-center justify-center gap-2 border px-4 py-3 text-sm font-semibold motion-reduce:transition-none"
          >
            <Plus aria-hidden="true" className="w-4 h-4" />
            New Crew
          </button>
        </div>
      </div>

      {/* Content */}
      {filteredCrews.length === 0 && !showInactive ? (
        <EmptyState onAdd={handleCreateCrew} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filteredCrews.map((crew) => (
              <CrewCard
                key={crew.id}
                crew={crew}
                onEdit={() => handleEditCrew(crew)}
                onDelete={() => handleDelete(crew)}
                onToggleActive={() => handleToggleActive(crew)}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modal — portaled to body and scroll locked so overlay is above layout and page doesn't scroll behind */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showModal && (
            <CrewFormModal
              key={editingCrew?.id ?? 'new'}
              crew={editingCrew}
              initialMemberIds={initialMemberIds}
              onSave={handleSave}
              onClose={() => {
                setShowModal(false);
                setEditingCrew(null);
                setInitialMemberIds([]);
              }}
              isLoading={saving || loadingMembers}
            />
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
