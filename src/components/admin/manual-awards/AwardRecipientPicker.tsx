import { useMemo, useState } from 'react';
import { Search, X, Check } from 'lucide-react';
import { useUsersQuery } from '../../../hooks/queries/useUsersQuery';
import { cn } from '../../../lib/utils';

export interface AwardRecipient {
  user_id: string;
  full_name: string | null;
  email: string;
  role: string;
}

interface AwardRecipientPickerProps {
  currentUserId: string;
  selected: AwardRecipient[];
  onChange: (users: AwardRecipient[]) => void;
  disabled?: boolean;
}

export function AwardRecipientPicker({
  currentUserId,
  selected,
  onChange,
  disabled,
}: AwardRecipientPickerProps) {
  const [search, setSearch] = useState('');
  const { data: users = [], isLoading } = useUsersQuery();

  const selectedIds = useMemo(
    () => new Set(selected.map((u) => u.user_id)),
    [selected]
  );

  const eligible = useMemo(
    () =>
      users
        .filter((u) => u.user_id !== currentUserId)
        .map((u) => ({
          user_id: u.user_id,
          full_name: u.full_name,
          email: u.email,
          role: u.role,
        })),
    [users, currentUserId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return eligible.slice(0, 50);
    return eligible
      .filter(
        (u) =>
          (u.full_name ?? '').toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [eligible, search]);

  const toggleRecipient = (user: AwardRecipient) => {
    if (selectedIds.has(user.user_id)) {
      onChange(selected.filter((u) => u.user_id !== user.user_id));
    } else {
      onChange([...selected, user]);
    }
  };

  const removeRecipient = (userId: string) => {
    onChange(selected.filter((u) => u.user_id !== userId));
  };

  const clearAll = () => onChange([]);

  return (
    <div className="min-w-0 space-y-2 [--canopy-disabled-text:#6A6966] [--line-dark:rgba(39,38,37,0.3)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-2">
          Recipients
          {selected.length > 0 && (
            <span className="ml-1.5 text-ink normal-case tracking-normal tabular-nums">
              ({selected.length})
            </span>
          )}
        </label>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={clearAll}
            disabled={disabled}
            className="min-h-11 border border-line-light px-3 py-2 text-xs text-ink hover:bg-paper-2 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
          >
            Clear all
          </button>
        )}
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((user) => (
            <span
              key={user.user_id}
              className="inline-flex max-w-full items-center gap-1 border border-ember bg-ember/10 pl-3 text-xs text-ember"
            >
              <span className="truncate max-w-[140px]">
                {user.full_name || user.email}
              </span>
              <button
                type="button"
                onClick={() => removeRecipient(user.user_id)}
                disabled={disabled}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-ember hover:bg-ember/10 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
                aria-label={`Remove ${user.full_name || user.email}`}
              >
                <X className="w-3 h-3" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-2"
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email…"
          disabled={disabled || isLoading}
          className="min-h-11 w-full min-w-0 border border-line-light bg-paper pl-9 pr-3 py-2.5 text-base text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-ember disabled:border-dashed"
        />
      </div>

      <div
        className="max-h-48 overflow-y-auto overscroll-contain border border-line-light bg-paper divide-y divide-line-light"
        role="listbox"
        aria-label="Select recipients"
        aria-multiselectable="true"
      >
        {isLoading ? (
          <p role="status" className="border-l-2 border-blueprint bg-paper-2 p-4 text-sm text-ink-2">Loading users…</p>
        ) : filtered.length === 0 ? (
          <p className="p-4 text-sm text-ink-2">No users match your search.</p>
        ) : (
          filtered.map((user) => {
            const isSelected = selectedIds.has(user.user_id);
            return (
              <button
                key={user.user_id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => toggleRecipient(user)}
                disabled={disabled}
                className={cn(
                  'w-full flex items-center gap-3 border px-3 py-2.5 text-left transition-colors min-h-[44px] motion-reduce:transition-none disabled:border-dashed',
                  'focus-visible:outline focus-visible:outline-ember focus-visible:-outline-offset-2',
                  isSelected
                    ? 'border-ember bg-ember/10 text-ember hover:bg-ember/10'
                    : 'border-transparent text-ink hover:border-line-light hover:bg-paper-2'
                )}
              >
                <div
                  className={cn(
                    'w-5 h-5 border flex items-center justify-center flex-shrink-0 transition-colors motion-reduce:transition-none',
                    isSelected
                      ? 'border-ember bg-ember/10'
                      : 'border-ink/30 bg-paper'
                  )}
                  aria-hidden
                >
                  {isSelected && <Check className="w-3 h-3 text-ember" />}
                </div>
                <div className="w-7 h-7 border border-line-light bg-paper-2 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-ink">
                    {(user.full_name || user.email).charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-inherit truncate">{user.full_name || 'Unknown'}</p>
                  <p className="text-xs text-ink-2 truncate">{user.email}</p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
