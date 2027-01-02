/**
 * CrewMemberSelector Component
 * 
 * Multi-select dropdown for selecting users to add to a crew.
 * Reuses patterns from JobCrewSelector but simplified for crew management.
 */

import { memo, useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Users, Check, ChevronDown, X, Search } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { CrewMember as CrewMemberType } from '../../types/jobs';

interface CrewMemberSelectorProps {
  availableUsers: CrewMemberType[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

function CrewMemberSelectorComponent({
  availableUsers,
  selectedIds,
  onChange,
  loading = false,
  disabled = false,
  label = 'Select Members',
}: CrewMemberSelectorProps) {
  const reduce = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  const filteredUsers = availableUsers.filter(user => {
    const searchLower = searchQuery.toLowerCase();
    return (
      user.email.toLowerCase().includes(searchLower) ||
      (user.full_name?.toLowerCase().includes(searchLower) ?? false)
    );
  });

  const selectedUsers = availableUsers.filter(u => selectedIds.includes(u.user_id));

  const toggleUser = useCallback((userId: string) => {
    if (selectedIds.includes(userId)) {
      onChange(selectedIds.filter(id => id !== userId));
    } else {
      onChange([...selectedIds, userId]);
    }
  }, [selectedIds, onChange]);

  const removeUser = useCallback((userId: string) => {
    onChange(selectedIds.filter(id => id !== userId));
  }, [selectedIds, onChange]);

  return (
    <div className="space-y-2 relative" ref={containerRef}>
      <label className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone-2">
        <Users aria-hidden="true" className="h-4 w-4 text-bone-2" />
        {label}
      </label>

      {/* Selected members chips */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          <AnimatePresence mode="popLayout">
            {selectedUsers.map(user => {
              const displayName = user.full_name || user.email;
              const avatarInitial = (user.full_name?.[0] || user.email[0]).toUpperCase();
              return (
                <motion.span
                  key={user.user_id}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.1 }}
                  layout={!reduce}
                  className="inline-flex min-h-11 max-w-full items-center gap-2 border border-ember bg-ember/10 pl-3 text-xs text-ember"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-ember/40 font-mono text-[11px] text-ember">
                    {avatarInitial}
                  </span>
                  <span className="max-w-[120px] truncate">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeUser(user.user_id)}
                    className="flex min-h-11 min-w-11 shrink-0 items-center justify-center border-l border-ember/30 text-ember transition-colors hover:bg-ember/10 disabled:border-dashed motion-reduce:transition-none"
                    disabled={disabled}
                    aria-label={`Remove ${displayName}`}
                  >
                    <X aria-hidden="true" className="w-3.5 h-3.5" />
                  </button>
                </motion.span>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Dropdown trigger */}
      <button
        type="button"
        onClick={() => !disabled && !loading && setIsOpen(!isOpen)}
        disabled={disabled || loading}
        aria-expanded={isOpen}
        className={cn(
          'relative flex min-h-11 w-full min-w-0 items-center justify-between rounded-none border px-3 py-3 pr-9 text-left text-sm transition-colors motion-reduce:transition-none',
          'border-line-light bg-paper text-ink [color-scheme:light]',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember',
          disabled && 'cursor-not-allowed border-dashed',
          isOpen && 'border-ember'
        )}
      >
        <span className={cn("min-w-0 break-words", selectedIds.length === 0 ? 'text-ink-2' : 'text-ink')}>
          {loading
            ? 'Loading users...'
            : selectedIds.length === 0
            ? 'Click to select members...'
            : `${selectedIds.length} member${selectedIds.length !== 1 ? 's' : ''} selected`}
        </span>
        <ChevronDown aria-hidden="true" className={cn(
          'absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2 transition-transform motion-reduce:transition-none',
          isOpen && 'rotate-180'
        )} />
      </button>

      {/* Dropdown menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="crew-members-options"
            initial={reduce ? false : { opacity: 1, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="relative z-50 mt-1 w-full min-w-0 overflow-hidden rounded-none border border-line-light bg-paper text-ink [color-scheme:light]"
          >
            {/* Search input */}
            <div className="sticky top-0 border-b border-line-light bg-paper-2 p-2">
              <div className="relative">
                <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="min-h-11 w-full rounded-none border border-line-light bg-paper pl-9 pr-3 py-3 text-base text-ink placeholder:text-ink-2 focus-visible:outline-ember sm:text-sm"
                />
              </div>
            </div>

            {/* Options list */}
            <div className="max-h-60 overflow-y-auto overscroll-contain py-1">
              {filteredUsers.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-ink-2">
                  {searchQuery ? 'No users match your search' : 'No users available'}
                </div>
              ) : (
                filteredUsers.map((user) => {
                  const isSelected = selectedIds.includes(user.user_id);
                  const displayName = user.full_name || user.email;
                  const avatarInitial = (user.full_name?.[0] || user.email[0]).toUpperCase();
                  return (
                    <button
                      key={user.user_id}
                      type="button"
                      onClick={() => toggleUser(user.user_id)}
                      className={cn(
                        'flex min-h-11 w-full min-w-0 items-center gap-3 border px-3 py-3 text-left transition-colors motion-reduce:transition-none',
                        isSelected
                          ? 'border-ember bg-ember/10 text-ember'
                          : 'border-transparent border-b-line-light text-ink hover:bg-paper-3'
                      )}
                    >
                      <div className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center border font-mono text-[11px]',
                        isSelected
                          ? 'border-ember/40 bg-transparent text-ember'
                          : 'border-line-light bg-paper-2 text-ink-2'
                      )}>
                        {avatarInitial}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {displayName}
                        </p>
                        <p className="truncate text-xs text-ink-2">
                          {user.email} • <span className="capitalize">{user.role}</span>
                        </p>
                      </div>
                      <div className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-none border transition-colors motion-reduce:transition-none',
                        isSelected
                          ? 'border-ember bg-ember/10'
                          : 'border-line-light'
                      )}>
                        {isSelected && <Check aria-hidden="true" className="h-3 w-3 text-ember" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const CrewMemberSelector = memo(CrewMemberSelectorComponent);
