import { useState, useCallback, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, UserPlus, CheckCircle2, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import type { SharedUser } from '../../pages/forms/DailyJSAForm';
import { cn } from '../../lib/utils';
import { logger } from '../../lib/logger';
import { useModalOverlay } from '../../hooks/useModalOverlay';

interface JsaUserSelectorProps {
  selectedUsers: SharedUser[];
  onUsersChange: (users: SharedUser[]) => void;
  isOpen: boolean;
  onClose: () => void;
}

interface UserSearchResult {
  user_id: string;  // UUID from auth.users (what we store in shared_with_users)
  email: string;
  full_name: string | null;
  role: string;
}

export function JsaUserSelector({
  selectedUsers,
  onUsersChange,
  isOpen,
  onClose,
}: JsaUserSelectorProps) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [allUsers, setAllUsers] = useState<UserSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load all relevant users when modal opens
  useEffect(() => {
    if (!isOpen || !user?.id) return;

    const loadUsers = async () => {
      setLoading(true);
      setError(null);

      try {
        // Shareable roles must match app_users_role_check: employee, manager, mechanic, foreman, general_foreman, safety_officer (exclude admin)
        const { data, error: fetchError } = await supabase
          .from('app_users')
          .select('user_id, email, full_name, role')
          .neq('user_id', user.id) // Exclude current user
          .neq('role', 'admin') // Exclude admin users
          .in('role', [
            'employee',
            'manager',
            'mechanic',
            'foreman',
            'general_foreman',
            'safety_officer',
          ])
          .order('full_name', { ascending: true, nullsFirst: false })
          .limit(100); // Load up to 100 users

        if (fetchError) throw fetchError;

        setAllUsers((data || []) as UserSearchResult[]);
      } catch (err) {
        logger.error('Failed to load users:', err);
        const errorMsg = (err as unknown as { message?: string }).message;
        setError(errorMsg || 'Unable to load users. Please check your connection and try again.');
        setAllUsers([]);
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, [isOpen, user?.id]);

  // Reset search when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSearch('');
    }
  }, [isOpen]);

  // Filter users client-side based on search
  const filteredUsers = useMemo(() => {
    if (!search.trim()) {
      return allUsers;
    }

    const query = search.toLowerCase().trim();
    return allUsers.filter((u) => {
      const name = (u.full_name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      return name.includes(query) || email.includes(query);
    });
  }, [allUsers, search]);

  const handleAddUser = useCallback((selectedUser: UserSearchResult) => {
    const sharedUser: SharedUser = {
      id: selectedUser.user_id,  // Use user_id (UUID from auth.users)
      email: selectedUser.email || '',
      full_name: selectedUser.full_name || selectedUser.email || 'Unknown',
      role: selectedUser.role,
      added_at: new Date().toISOString(),
      added_by: user?.id || '',
    };

    // Check if user is already selected
    if (selectedUsers.some(u => u.id === selectedUser.user_id)) {
      return;
    }

    onUsersChange([...selectedUsers, sharedUser]);
    setSearch(''); // Clear search after adding
  }, [selectedUsers, onUsersChange, user?.id]);

  const handleRemoveUser = useCallback((userId: string) => {
    onUsersChange(selectedUsers.filter(u => u.id !== userId));
  }, [selectedUsers, onUsersChange]);

  const isUserSelected = useCallback((user_id: string) => 
    selectedUsers.some(u => u.id === user_id),
    [selectedUsers]
  );

  const { modalRef, zIndex } = useModalOverlay({ isOpen, onClose, zIndex: 101 });

  const content = (
    <AnimatePresence>
    {isOpen && (
    <motion.div key="jsa-user-selector" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="fixed inset-0 flex items-center justify-center px-5 py-6 sm:px-8" style={{ zIndex }} aria-hidden>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="absolute inset-0 bg-void/80"
        onClick={onClose}
      />

      {/* Modal */}
      <motion.div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="jsa-user-selector-title"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="relative flex max-h-[calc(100dvh-3rem)] w-full max-w-md flex-col rounded-none border border-line-dark bg-surface-1 text-bone shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
        onClick={(e) => e.stopPropagation()}
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-px z-10 text-bone-2">
          <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
          <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
          <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
          <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
        </span>
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line-dark px-5 py-4">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-bone-2" />
            <h3 id="jsa-user-selector-title" className="type-novel text-2xl text-bone">Share <span className="italic">JSA</span></h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-line-dark transition-colors hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
            aria-label="Close"
          >
            <X className="h-5 w-5 text-bone-2" />
          </button>
        </div>

        {/* Search */}
        <div className="shrink-0 border-b border-line-dark p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email (optional)..."
              className="min-h-11 w-full min-w-0 rounded-none border border-line-light bg-paper py-3 pl-10 pr-10 text-sm text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
            />
            {loading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Loader2 className="h-4 w-4 animate-spin text-ink-2 motion-reduce:animate-none" />
              </div>
            )}
          </div>
          <p className="mt-2 font-mono text-[11px] text-bone-2">
            {allUsers.length > 0 
              ? `Showing ${filteredUsers.length} of ${allUsers.length} users`
              : 'Loading users...'}
          </p>
          {error && (
            <p className="mt-2 border-l border-danger pl-3 text-sm text-bone">{error}</p>
          )}
        </div>

        {/* Selected Users */}
        {selectedUsers.length > 0 && (
          <div className="max-h-[25dvh] shrink-0 overflow-y-auto border-b border-line-dark bg-surface-2 px-4 py-3">
            <p className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">
              Shared with ({selectedUsers.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedUsers.map((u) => (
                <div
                  key={u.id}
                  className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-none border border-ember bg-ember/10 pl-3 text-sm"
                >
                  <span className="min-w-0 break-words font-medium text-ember">
                    {u.full_name || u.email}
                  </span>
                  <button
                    onClick={() => handleRemoveUser(u.id)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none border-l border-ember/30 transition-colors hover:bg-surface-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
                    aria-label={`Remove ${u.full_name || u.email}`}
                  >
                    <X className="h-3.5 w-3.5 text-ember" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search Results */}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-paper p-4 text-ink [--canopy-disabled-text:#272625] [--line-dark:rgba(39,38,37,0.3)]">
          {loading && (
            <div className="flex items-center justify-center border border-line-light bg-paper-3 px-3 py-8">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink-2 motion-reduce:animate-none" />
              <p className="text-sm text-ink-2">Loading users...</p>
            </div>
          )}

          {!loading && error && (
            <p className="border border-danger px-3 py-8 text-center text-sm text-ink">{error}</p>
          )}

          {!loading && !error && filteredUsers.length === 0 && (
            <p className="border border-dashed border-line-light px-3 py-8 text-center text-sm text-ink-2">
              {search.trim() ? 'No users match your search' : 'No users available'}
            </p>
          )}

            <AnimatePresence>
              {!loading && !error && filteredUsers.length > 0 && filteredUsers.map((u) => {
                const selected = isUserSelected(u.user_id);
                return (
                  <motion.button
                    key={u.user_id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    onClick={() => !selected && handleAddUser(u)}
                    disabled={selected}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between rounded-none border p-3 text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none",
                      selected
                        ? 'cursor-not-allowed border-ember bg-ember/10 text-ember disabled:!border-ember disabled:!bg-ember/10 disabled:!text-ember'
                        : 'border-line-light bg-paper text-ink hover:border-ink-2 hover:bg-paper-3'
                    )}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-semibold text-inherit">
                        {u.full_name || u.email}
                      </p>
                      {u.full_name && (
                        <p className="truncate text-xs text-ink-2">{u.email}</p>
                      )}
                    </div>
                    {selected && (
                      <CheckCircle2 className="ml-2 h-5 w-5 shrink-0 text-ember" />
                    )}
                  </motion.button>
                );
              })}
            </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-line-dark px-4 py-3">
          <button
            onClick={onClose}
            className="cta-ember cta-shape-leaf min-h-11 w-full border px-4 py-3 font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none"
          >
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
    )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}
