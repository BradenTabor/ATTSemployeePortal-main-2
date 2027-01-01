import { useState, useCallback, useEffect, useMemo } from "react";
import { MessageSquare, Send, Shield, AlertTriangle, X, Users, UserPlus, Search } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useSendMassSms } from "../../hooks/admin/useSendMassSms";
import { useAuth } from "../../contexts/AuthContext";
import { createPortal } from "react-dom";
import { supabase } from "../../lib/supabaseClient";
import { Z } from "@/lib/zIndex";

const MAX_MESSAGE_LENGTH = 480;

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const SECONDARY = `anim-lift inline-flex min-h-11 items-center justify-center gap-2 rounded-none border border-line-light bg-paper px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper-2 active:bg-paper-3 disabled:border-dashed disabled:bg-transparent motion-reduce:transition-none ${FOCUS}`;
const PRIMARY = `cta-ember cta-shape-leaf inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-3 text-sm font-semibold disabled:border-dashed disabled:bg-transparent motion-reduce:transition-none ${FOCUS}`;
const FIELD = `min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 ${FOCUS}`;
const PAPER = "relative min-w-0 rounded-none border border-line-light bg-paper text-ink [--line-dark:var(--line-light)] [--canopy-disabled-text:var(--ink-2)]";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px text-current">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

type RecipientMode = "all" | "selected";

interface SelectedUser {
  user_id: string;
  full_name: string | null;
  email: string | null;
}

function AdminMassSms() {
  const { role } = useAuth();
  const {
    preview,
    previewLoading,
    previewError,
    sendMassSms,
    sendLoading,
    cooldownUntil,
    refetchPreview,
  } = useSendMassSms();

  const [message, setMessage] = useState("");
  const [recipientMode, setRecipientMode] = useState<RecipientMode>("all");
  const [selectedUsers, setSelectedUsers] = useState<SelectedUser[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerUsers, setPickerUsers] = useState<SelectedUser[]>([]);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerLoading, setPickerLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState("");
  const [lastResult, setLastResult] = useState<{
    sent: number;
    failed: number;
    batches?: Array<{ index: number; sent: number; failed: number; error?: string }>;
  } | null>(null);

  const selectedUserIds = useMemo(() => selectedUsers.map((u) => u.user_id), [selectedUsers]);
  const countWithPhone = preview?.countWithPhone ?? 0;
  const totalUsers = preview?.totalUsers ?? 0;
  const fromNumber = preview?.fromNumber ?? null;
  const confirmMatch = String(countWithPhone) === confirmInput.trim();
  const [now, setNow] = useState(() => Date.now());
  const cooldownRemaining =
    cooldownUntil != null ? Math.max(0, Math.ceil((cooldownUntil - now) / 60000)) : 0;
  const isOnCooldown = cooldownRemaining > 0;
  const isSendToAll = recipientMode === "all";
  const sendDisabledByCooldown = isSendToAll && isOnCooldown;

  useEffect(() => {
    if (!isOnCooldown) return;
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [isOnCooldown]);

  useEffect(() => {
    if (recipientMode === "all") {
      refetchPreview();
    } else {
      refetchPreview(selectedUserIds);
    }
  }, [recipientMode, refetchPreview, selectedUserIds]);

  const handleOpenConfirm = useCallback(() => {
    setConfirmInput("");
    setLastResult(null);
    setConfirmOpen(true);
  }, []);

  const handleConfirmSend = useCallback(async () => {
    if (!confirmMatch || !message.trim()) return;
    const result = await sendMassSms(
      message,
      recipientMode === "selected" && selectedUserIds.length ? selectedUserIds : undefined
    );
    if (result) {
      setLastResult({
        sent: result.sent,
        failed: result.failed,
        batches: result.batches,
      });
      setConfirmOpen(false);
      setMessage("");
    }
  }, [confirmMatch, message, sendMassSms, recipientMode, selectedUserIds]);

  const handleCloseConfirm = useCallback(() => {
    if (!sendLoading) setConfirmOpen(false);
  }, [sendLoading]);

  useEffect(() => {
    if (!pickerOpen) return;
    // Defer state updates to avoid synchronous setState in effect (react-hooks/set-state-in-effect)
    queueMicrotask(() => {
      setPickerLoading(true);
      setPickerSearch("");
    });
    let cancelled = false;
    supabase
      .from("user_profiles")
      .select("user_id, full_name, email")
      .order("full_name", { ascending: true, nullsFirst: false })
      .limit(500)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setPickerUsers([]);
          return;
        }
        setPickerUsers((data ?? []) as SelectedUser[]);
      })
      .then(
        () => { if (!cancelled) setPickerLoading(false); },
        () => { if (!cancelled) setPickerLoading(false); }
      );
    return () => { cancelled = true; };
  }, [pickerOpen]);

  const pickerFiltered = useMemo(() => {
    if (!pickerSearch.trim()) return pickerUsers;
    const q = pickerSearch.toLowerCase().trim();
    return pickerUsers.filter(
      (u) =>
        (u.full_name ?? "").toLowerCase().includes(q) ||
        (u.email ?? "").toLowerCase().includes(q)
    );
  }, [pickerUsers, pickerSearch]);

  const addSelectedUser = useCallback((user: SelectedUser) => {
    setSelectedUsers((prev) =>
      prev.some((p) => p.user_id === user.user_id) ? prev : [...prev, user]
    );
  }, []);

  const pickerModal = pickerOpen
    ? createPortal(
      <div style={{ zIndex: Z.modal }}
        className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sms-picker-title"
        onClick={(e) => e.target === e.currentTarget && setPickerOpen(false)}
      >
        <div
          className={`${PAPER} anim-ink-in flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col shadow-xl`}
          onClick={(e) => e.stopPropagation()}
        >
          <FrameTicks />
          <div className="flex items-center justify-between gap-3 border-b border-line-light bg-paper-2 p-4">
            <h2 id="sms-picker-title" className="type-novel text-xl text-ink">
              Select recipients
            </h2>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light text-ink-2 hover:bg-paper-3 ${FOCUS}`}
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <div className="border-b border-line-light p-4">
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
              <input
                type="search"
                aria-label="Search by name or email"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search by name or email…"
                className={`${FIELD} pl-9`}
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {pickerLoading ? (
              <div role="status" className="space-y-2">
                <p className="text-sm text-ink-2">Loading users…</p>
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} aria-hidden="true" className="min-h-14 border border-line-light bg-paper-2 p-3">
                    <div className="h-4 w-2/3 bg-paper-3" />
                  </div>
                ))}
              </div>
            ) : pickerFiltered.length === 0 ? (
              <div className="border border-dashed border-line-light bg-paper-2 p-5 text-sm text-ink-2" role="status">
                No users found. Search by name or email.
              </div>
            ) : (
              <ul className="space-y-2">
                {pickerFiltered.map((u) => {
                  const isSelected = selectedUsers.some((p) => p.user_id === u.user_id);
                  return (
                    <li key={u.user_id}>
                      <button
                        type="button"
                        onClick={() => addSelectedUser(u)}
                        disabled={isSelected}
                        className={`${FOCUS} flex min-h-14 w-full min-w-0 items-center justify-between gap-3 rounded-none border px-3 py-3 text-left text-sm transition-colors motion-reduce:transition-none ${
                          isSelected
                            ? "border-ember bg-ember/10 text-ember cursor-default"
                            : "border-line-light bg-paper text-ink hover:border-ember hover:bg-paper-2"
                        }`}
                      >
                        <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                          {u.full_name || u.email || "No name"}
                          {u.email && u.full_name && (
                            <span className="ml-1 text-ink-2">({u.email})</span>
                          )}
                        </span>
                        {isSelected && <span className="type-instrument shrink-0 border border-ember bg-ember/10 px-2 py-1 text-ember">Added</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="border-t border-line-light bg-paper-2 p-4">
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className={`${SECONDARY} w-full`}
            >
              Done ({selectedUsers.length} selected)
            </button>
          </div>
        </div>
      </div>,
      document.body
    )
    : null;

  if (role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void p-5 text-bone">
        <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-8 text-center">
          <FrameTicks />
          <Shield className="mx-auto mb-4 h-12 w-12 text-danger" aria-hidden="true" />
          <h2 className="type-novel mb-2 text-3xl text-bone">Access Denied</h2>
          <p className="text-bone-2">Admin access required.</p>
        </div>
      </div>
    );
  }

  const confirmModal = confirmOpen &&
    createPortal(
      <div style={{ zIndex: Z.modal }}
        className="fixed inset-0 flex items-center justify-center overflow-y-auto bg-void/80 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mass-sms-confirm-title"
        onClick={(e) => e.target === e.currentTarget && handleCloseConfirm()}
      >
        <div
          className={`${PAPER} anim-ink-in max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto p-4 shadow-xl sm:p-6`}
          onClick={(e) => e.stopPropagation()}
        >
          <FrameTicks />
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-line-light pb-4">
            <h2 id="mass-sms-confirm-title" className="type-novel text-xl text-ink">
              Confirm mass SMS
            </h2>
            <button
              type="button"
              onClick={handleCloseConfirm}
              disabled={sendLoading}
              className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light text-ink-2 hover:bg-paper-3 disabled:border-dashed ${FOCUS}`}
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <p className="mb-3 text-sm leading-relaxed text-ink-2">
            This will send the message to <strong className="type-numeric text-ink">{countWithPhone}</strong> user
            {countWithPhone !== 1 ? "s" : ""}. This cannot be undone.
          </p>
          <p className="mb-2 text-sm text-ink-2">
            Type <strong>{countWithPhone}</strong> below to enable Send.
          </p>
          <input
            type="text"
            inputMode="numeric"
            value={confirmInput}
            onChange={(e) => setConfirmInput(e.target.value)}
            placeholder={String(countWithPhone)}
            className={`${FIELD} mb-4`}
            aria-label="Type recipient count to confirm"
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={handleCloseConfirm}
              disabled={sendLoading}
              className={SECONDARY}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSend}
              disabled={!confirmMatch || sendLoading}
              className={PRIMARY}
            >
              {sendLoading ? "Sending…" : isSendToAll ? "Send to all" : `Send to ${countWithPhone} user${countWithPhone !== 1 ? "s" : ""}`}
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>,
      document.body
    );

  return (
    <DashboardLayout title="Mass SMS" pageHeading>
      <div className="anim-stagger mx-auto w-full min-w-0 max-w-3xl space-y-4 bg-void pb-20 pt-2 sm:space-y-6 sm:pb-8 sm:pt-6">
        <header className="relative border border-line-dark bg-surface-1 px-4 py-5 text-bone sm:px-6 sm:py-6">
          <FrameTicks />
          <p className="type-instrument mb-3 flex items-center gap-2 text-bone-2">
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
            Admin • Broadcast
          </p>
          <h1 className="type-novel max-w-xl text-[clamp(2rem,6vw,3.5rem)]">
            Mass <span className="type-editorial-alt">SMS</span> to All Users
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
            Send one message to every app user with a phone number who has not opted out. Use for
            operational or safety-related announcements only.
          </p>
        </header>

        <div
          className={`${PAPER} p-4 sm:p-6`}
        >
          <FrameTicks />
          {previewLoading && (
            <div className="mb-4 space-y-2" role="status">
              <p className="text-sm text-ink-2">Loading recipient count…</p>
              <div aria-hidden="true" className="h-7 w-24 bg-paper-3" />
              <div aria-hidden="true" className="h-4 w-3/4 bg-paper-2" />
            </div>
          )}
          {previewError && (
            <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 border border-danger bg-paper p-3 text-sm text-danger">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{previewError}</span>
              <button
                type="button"
                onClick={() => (recipientMode === "all" ? refetchPreview() : refetchPreview(selectedUserIds))}
                className={`${SECONDARY} ml-auto`}
              >
                Retry
              </button>
            </div>
          )}
          <div className="mb-4">
            <p className="type-instrument mb-2 text-ink-2">
              Recipients
            </p>
            <div className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setRecipientMode("all")}
                className={`${FOCUS} flex min-h-11 min-w-0 items-center gap-2 rounded-none border px-3 py-3 text-sm font-medium transition-colors motion-reduce:transition-none ${
                  recipientMode === "all"
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-line-light bg-paper text-ink hover:bg-paper-2"
                }`}
              >
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                All users with phone
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecipientMode("selected");
                  setPickerOpen(true);
                }}
                className={`${FOCUS} flex min-h-11 min-w-0 items-center gap-2 rounded-none border px-3 py-3 text-sm font-medium transition-colors motion-reduce:transition-none ${
                  recipientMode === "selected"
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-line-light bg-paper text-ink hover:bg-paper-2"
                }`}
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Select users
              </button>
            </div>
            {recipientMode === "selected" && (
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className={SECONDARY}
                  data-testid="mass-sms-choose-users"
                  aria-haspopup="dialog"
                  aria-expanded={pickerOpen}
                >
                  <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {selectedUsers.length === 0
                    ? "Choose users"
                    : `${selectedUsers.length} selected — change`}
                </button>
                {selectedUsers.length > 0 && (
                  <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
                    {selectedUsers.map((u) => (
                      <span
                        key={u.user_id}
                        className="inline-flex min-w-0 max-w-full items-center justify-between gap-2 border border-ember bg-ember/10 pl-3 text-sm text-ember [overflow-wrap:anywhere]"
                      >
                        {u.full_name || u.email || u.user_id.slice(0, 8)}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedUsers((prev) => prev.filter((p) => p.user_id !== u.user_id))
                          }
                          className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border-l border-ember text-ember hover:bg-ember/10 ${FOCUS}`}
                          aria-label={`Remove ${u.full_name || u.email}`}
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {!previewLoading && !previewError && preview != null && (
            <>
              <p className="mb-2 text-sm leading-relaxed text-ink-2">
                <strong className="type-numeric text-ink">{countWithPhone}</strong> user
                {countWithPhone !== 1 ? "s" : ""} will receive this message
                {isSendToAll && totalUsers > 0 && (
                  <span className="text-ink-2"> (of {totalUsers} total app users)</span>
                )}
                .
              </p>
              {countWithPhone === 0 && isSendToAll && totalUsers > 0 && (
                <p className="mb-3 border-l border-line-light pl-3 text-sm leading-relaxed text-ink-2">
                  No users have a phone number on file. Phone numbers come from sign-up or can be
                  added in User Management. After adding or backfilling phones, refresh this page.
                </p>
              )}
              {countWithPhone === 0 && recipientMode === "selected" && (
                <p className="mb-3 border-l border-line-light pl-3 text-sm leading-relaxed text-ink-2">
                  Select users above, or none of the selected users have a phone on file.
                </p>
              )}
              {fromNumber && (
                <p className="mb-4 break-words text-sm leading-relaxed text-ink-2">
                  Recipients will see messages from: <span className="font-mono text-ink">{fromNumber}</span>
                  . Same number as safety briefing reminders.
                </p>
              )}
            </>
          )}

          <label htmlFor="mass-sms-message" className="type-instrument mb-2 block text-ink-2">
            Message
          </label>
          <textarea
            id="mass-sms-message"
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE_LENGTH))}
            placeholder="Enter your message…"
            rows={4}
            maxLength={MAX_MESSAGE_LENGTH}
            className={`${FIELD} mb-2 min-h-36 resize-y bg-paper-2 sm:px-4`}
            aria-describedby="mass-sms-char-desc"
          />
          <p id="mass-sms-char-desc" className="mb-4 text-xs leading-relaxed text-ink-2">
            {message.length} / {MAX_MESSAGE_LENGTH} chars. 160 chars = 1 SMS (GSM-7). Non-GSM characters
            (emoji, curly quotes) use 70 chars per segment and are stripped before send.
          </p>

          {lastResult && (
            <div className="mb-4 border border-line-light bg-paper-2 p-4 text-sm leading-relaxed text-ink-2">
              <p>
                Last send: <strong className="type-numeric text-ink">{lastResult.sent}</strong> sent,{" "}
                <strong className={lastResult.failed > 0 ? "type-numeric text-danger" : "type-numeric text-ink"}>
                  {lastResult.failed}
                </strong>{" "}
                failed.
                {lastResult.batches?.some((b) => b.error) && (
                  <span className="mt-2 block text-sm text-danger">
                    Check batches for errors; you can retry after cooldown.
                  </span>
                )}
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-col gap-3 border-t border-line-light pt-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleOpenConfirm}
              disabled={
                previewLoading ||
                previewError != null ||
                !message.trim() ||
                countWithPhone === 0 ||
                sendDisabledByCooldown ||
                sendLoading ||
                (recipientMode === "selected" && selectedUsers.length === 0)
              }
              className={PRIMARY}
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              {isSendToAll ? "Send to all" : `Send to ${countWithPhone} user${countWithPhone !== 1 ? "s" : ""}`}
            </button>
            {sendDisabledByCooldown && (
              <span className="text-sm text-ink-2">
                You can send to all again in {cooldownRemaining} min.
              </span>
            )}
          </div>
        </div>
      </div>

      {confirmModal}
      {pickerModal}
    </DashboardLayout>
  );
}

export default AdminMassSms;
