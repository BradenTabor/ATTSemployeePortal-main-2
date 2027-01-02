import { memo, useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Users, Check, ChevronDown, X, Search } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { CrewMember } from '../../types/jobs';

interface JobCrewSelectorProps {
  crewMembers: CrewMember[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  loading?: boolean;
  disabled?: boolean;
  error?: string | null;
}

function JobCrewSelectorComponent({
  crewMembers,
  selectedIds,
  onChange,
  loading = false,
  disabled = false,
  error,
}: JobCrewSelectorProps) {
  const reduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedIndex, setFocusedIndex] = useState(-1);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setFocusedIndex(-1);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
      // Schedule state update asynchronously to avoid synchronous setState in effect
      queueMicrotask(() => setFocusedIndex(-1));
    }
  }, [isOpen]);

  // Reset focused index when search changes
  useEffect(() => {
    // Schedule state update asynchronously to avoid synchronous setState in effect
    queueMicrotask(() => setFocusedIndex(-1));
  }, [searchQuery]);

  const filteredMembers = crewMembers.filter(member => {
    const searchLower = searchQuery.toLowerCase();
    return (
      member.email.toLowerCase().includes(searchLower) ||
      (member.full_name?.toLowerCase().includes(searchLower) ?? false)
    );
  });

  // Use user_id for matching since that's what we store in crew assignments
  const selectedMembers = crewMembers.filter(m => selectedIds.includes(m.user_id));

  // Use user_id (auth.users.id) for all selection operations
  const toggleMember = useCallback((userIdValue: string) => {
    if (selectedIds.includes(userIdValue)) {
      onChange(selectedIds.filter(id => id !== userIdValue));
    } else {
      onChange([...selectedIds, userIdValue]);
    }
  }, [selectedIds, onChange]);

  const removeMember = useCallback((userIdValue: string) => {
    onChange(selectedIds.filter(id => id !== userIdValue));
  }, [selectedIds, onChange]);

  // Scroll focused option into view
  useEffect(() => {
    if (focusedIndex >= 0 && optionRefs.current[focusedIndex]) {
      optionRefs.current[focusedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    }
  }, [focusedIndex, reduceMotion]);

  // Keyboard navigation handler
  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (!isOpen) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setFocusedIndex(prev => 
          prev < filteredMembers.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        event.preventDefault();
        setFocusedIndex(prev => (prev > 0 ? prev - 1 : 0));
        break;
      case 'Enter':
        event.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < filteredMembers.length) {
          toggleMember(filteredMembers[focusedIndex].user_id);
        }
        break;
      case 'Escape':
        event.preventDefault();
        setIsOpen(false);
        setFocusedIndex(-1);
        break;
      case 'Tab':
        setIsOpen(false);
        setFocusedIndex(-1);
        break;
    }
  }, [isOpen, focusedIndex, filteredMembers, toggleMember]);

  return (
    <div className="relative min-w-0 space-y-2 bg-paper text-ink" ref={containerRef} onKeyDown={handleKeyDown}>
      <label className="text-[11px] uppercase text-ink-2 flex items-center gap-2 font-mono font-medium tracking-[0.14em]">
        <Users className="w-4 h-4 text-ink-2" />
        Assign Crew Members
      </label>

      {/* Selected members chips */}
      {selectedMembers.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          <AnimatePresence mode="popLayout">
            {selectedMembers.map(member => {
              const displayName = member.full_name || member.email;
              const avatarInitial = (member.full_name?.[0] || member.email[0]).toUpperCase();
              return (
                <motion.span
                  key={member.user_id}
                  initial={false}
                  animate={{ opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.15 }}
                  exit={{ opacity: 0 }}
                  layout={!reduceMotion}
                  className="inline-flex max-w-full items-center gap-1.5 pl-3 rounded-none bg-ember/10 border border-ember text-ember text-xs"
                >
                  <span className="w-5 h-5 shrink-0 border border-line-light bg-paper flex items-center justify-center text-ink text-[11px] font-bold">
                    {avatarInitial}
                  </span>
                  <span className="max-w-[150px] truncate">
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeMember(member.user_id)}
                    className="ml-1 flex min-h-11 min-w-11 items-center justify-center text-ember hover:bg-ember/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none"
                    disabled={disabled}
                    aria-label={`Remove ${displayName}`}
                  >
                    <X className="w-3.5 h-3.5" />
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
        aria-expanded={isOpen ? "true" : "false"}
        aria-haspopup="listbox"
        className={cn(
          'relative min-h-11 w-full min-w-0 flex items-center justify-between pl-3 pr-9 py-3 rounded-none border text-left transition-colors motion-reduce:transition-none',
          'bg-paper border-line-light text-ink',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-ember',
          disabled && 'border-dashed text-ink-2 cursor-not-allowed',
          isOpen && 'border-ember bg-ember/10 text-ember'
        )}
      >
        <span className={selectedIds.length === 0 ? 'text-ink-2' : 'text-ink'}>
          {loading
            ? 'Loading team members...'
            : selectedIds.length === 0
            ? 'Select crew members...'
            : `${selectedIds.length} member${selectedIds.length !== 1 ? 's' : ''} selected`}
        </span>
        <ChevronDown className={cn(
          'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2',
          isOpen && 'rotate-180'
        )} />
      </button>

      {error && (
        <p className="text-xs text-danger" role="alert">{error}</p>
      )}

      {/* Dropdown menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.15 }}
            className="absolute z-50 mt-1 w-full max-h-64 overflow-hidden rounded-none border border-line-light bg-paper text-ink"
            role="listbox"
            aria-multiselectable="true"
          >
            <FrameTicks />
            {/* Search input */}
            <div className="sticky top-0 p-2 bg-paper border-b border-line-light">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="min-h-11 w-full min-w-0 pl-9 pr-3 py-2 rounded-none bg-paper border border-line-light text-ink text-base placeholder:text-ink-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember"
                  aria-label="Search crew members"
                />
              </div>
            </div>

            {/* Options list */}
            <div ref={listRef} className="max-h-48 overflow-y-auto py-1" role="presentation">
              {filteredMembers.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-ink-2">
                  {searchQuery ? 'No members match your search' : 'No team members available'}
                </div>
              ) : (
                filteredMembers.map((member, index) => {
                  const isSelected = selectedIds.includes(member.user_id);
                  const isFocused = index === focusedIndex;
                  const displayName = member.full_name || member.email;
                  const avatarInitial = (member.full_name?.[0] || member.email[0]).toUpperCase();
                  return (
                    <button
                      key={member.user_id}
                      ref={el => { optionRefs.current[index] = el; }}
                      type="button"
                      role="option"
                      aria-selected={isSelected ? "true" : "false"}
                      onClick={() => toggleMember(member.user_id)}
                      onMouseEnter={() => setFocusedIndex(index)}
                      className={cn(
                        'min-h-11 w-full min-w-0 flex items-center gap-3 border px-4 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember motion-reduce:transition-none',
                        isSelected
                          ? 'border-ember bg-ember/10 text-ember'
                          : 'border-transparent text-ink hover:bg-paper-2',
                        isFocused && !isSelected && 'bg-paper-2',
                        isFocused && 'ring-1 ring-inset ring-ember'
                      )}
                    >
                      <div className={cn(
                        'w-8 h-8 shrink-0 rounded-none flex items-center justify-center text-xs font-bold',
                        isSelected
                          ? 'bg-ember/10 border border-ember text-ember'
                          : 'bg-paper-2 text-ink-2'
                      )}>
                        {avatarInitial}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {displayName}
                        </p>
                        <p className="text-xs text-ink-2 truncate">
                          {member.email} • <span className="capitalize">{member.role}</span>
                        </p>
                      </div>
                      <div className={cn(
                        'w-5 h-5 rounded-none border flex items-center justify-center transition-colors',
                        isSelected
                          ? 'bg-ember/10 border-ember text-ember'
                          : 'border-line-light'
                      )}>
                        {isSelected && <Check className="w-3 h-3 text-ink" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Keyboard hint */}
            <div className="font-mono sticky bottom-0 px-3 py-2 bg-paper border-t border-line-light text-[11px] text-ink-2 flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>Enter Select</span>
              <span>Esc Close</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r" />
    </span>
  );
}

export const JobCrewSelector = memo(JobCrewSelectorComponent);
