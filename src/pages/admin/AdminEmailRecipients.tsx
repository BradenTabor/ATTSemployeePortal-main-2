import { useEffect, useState, useCallback, memo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Mail, Plus, Trash2, Upload, Send, Shield, History, CheckCircle, XCircle } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabaseClient";
import { useAuth } from "../../contexts/AuthContext";
import { toast } from "../../lib/toast";
import { logger } from "../../lib/logger";

const MONTHLY_SUMMARY_LIST_KEY = "monthly_compliance_summary" as const;

const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const BUTTON = `inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-3 py-2 text-sm font-semibold transition-colors duration-150 motion-reduce:transition-none disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-light disabled:bg-transparent disabled:text-ink-2 ${FOCUS}`;
const PRIMARY = `${BUTTON} cta-ember cta-shape-leaf`;
const SECONDARY = `${BUTTON} rounded-none border-line-light bg-paper text-ink hover:border-ink hover:bg-paper-2 active:bg-paper-3`;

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

type ListKey =
  | "compliance_summary"
  | "safety_forecast"
  | "weekly_safety_audit"
  | "weekly_attendance_summary"
  | "certification_expiry_digest"
  | "safety_rewards_winners"
  | typeof MONTHLY_SUMMARY_LIST_KEY;

const LISTS: { key: ListKey; label: string; description: string }[] = [
  {
    key: "compliance_summary",
    label: "Compliance Summary",
    description: "Daily 9 AM safety form compliance report recipients",
  },
  {
    key: "safety_forecast",
    label: "Safety Forecast",
    description: "Daily 6:30 AM safety forecast email recipients",
  },
  {
    key: "weekly_safety_audit",
    label: "Weekly Safety Audit",
    description: "Weekly safety audit report email recipients",
  },
  {
    key: "weekly_attendance_summary",
    label: "Weekly Attendance Summary",
    description: "Monday 7 AM weekly attendance summary (previous week Mon–Fri)",
  },
  {
    key: "certification_expiry_digest",
    label: "Certification Expiry Digest",
    description: "Daily digest of certifications expiring in 30/14/7 days (admins and safety officers)",
  },
  {
    key: "safety_rewards_winners",
    label: "Safety Rewards Drawing Winners",
    description: "Recipients notified when the monthly safety rewards drawing is run (winners and prizes)",
  },
  {
    key: MONTHLY_SUMMARY_LIST_KEY,
    label: "Monthly Compliance Summary",
    description: "Executive report on the 1st of each month (8 AM CST): SMS cost, compliance rate, crew rankings, repeat offenders, incidents, data quality",
  },
];

function listKeyToLabel(key: string): string {
  return LISTS.find((l) => l.key === key)?.label ?? key.replace(/_/g, " ");
}

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
function isValidEmail(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return EMAIL_REGEX.test(lower);
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function AdminEmailRecipients() {
  const reduce = useReducedMotion();
  const { role, user } = useAuth();
  const [appUserId, setAppUserId] = useState<string | null>(null);
  const [listKey, setListKey] = useState<ListKey>("compliance_summary");
  const [recipients, setRecipients] = useState<{ email: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [addPending, setAddPending] = useState(false);
  const [removePending, setRemovePending] = useState<string | null>(null);
  const [bulkPending, setBulkPending] = useState(false);
  const [testPending, setTestPending] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [logRows, setLogRows] = useState<{ list_key: string; recipients: string[]; sent_at: string; success: boolean; error_message: string | null }[]>([]);
  const [logLoading, setLogLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("app_users")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && !error && data?.id) setAppUserId(data.id);
    })();
    return () => { cancelled = true; };
  }, [user?.id]);

  const fetchRecipients = useCallback(async () => {
    setLoading(true);
    try {
      if (listKey === MONTHLY_SUMMARY_LIST_KEY) {
        const { data, error } = await supabase
          .from("monthly_summary_recipients")
          .select("email, created_at")
          .eq("active", true)
          .order("created_at", { ascending: false });
        if (error) throw error;
        setRecipients((data ?? []) as { email: string; created_at: string }[]);
      } else {
        const { data, error } = await supabase
          .from("email_recipient_lists")
          .select("email, created_at")
          .eq("list_key", listKey)
          .order("created_at", { ascending: false });
        if (error) throw error;
        setRecipients((data ?? []) as { email: string; created_at: string }[]);
      }
    } catch (e) {
      logger.error("[AdminEmailRecipients] Fetch error:", e);
      toast.error((e as Error)?.message ?? "Failed to load recipients");
      setRecipients([]);
    } finally {
      setLoading(false);
    }
  }, [listKey]);

  const fetchLog = useCallback(async () => {
    setLogLoading(true);
    try {
      const { data, error } = await supabase
        .from("email_send_log")
        .select("list_key, recipients, sent_at, success, error_message")
        .order("sent_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setLogRows((data ?? []) as { list_key: string; recipients: string[]; sent_at: string; success: boolean; error_message: string | null }[]);
    } catch (e) {
      logger.error("[AdminEmailRecipients] Log fetch error:", e);
      toast.error((e as Error)?.message ?? "Failed to load send log");
      setLogRows([]);
    } finally {
      setLogLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecipients();
  }, [fetchRecipients]);

  useEffect(() => {
    if (logOpen) fetchLog();
  }, [logOpen, fetchLog]);

  const handleAdd = async () => {
    const email = normalizeEmail(newEmail);
    if (!email) {
      toast.error("Enter an email address");
      return;
    }
    if (!isValidEmail(email)) {
      toast.error("Invalid email format");
      return;
    }
    setAddPending(true);
    try {
      if (listKey === MONTHLY_SUMMARY_LIST_KEY) {
        const { error } = await supabase.from("monthly_summary_recipients").insert({
          email,
          name: null,
        });
        if (error) {
          if (error.message?.includes("duplicate") || error.code === "23505") {
            toast.error("Email already in list");
          } else {
            toast.error(error.message ?? "Failed to add");
          }
          return;
        }
      } else {
        const { error } = await supabase.from("email_recipient_lists").insert({
          list_key: listKey,
          email,
          ...(appUserId ? { created_by_user_id: appUserId } : {}),
        });
        if (error) {
          if (error.message?.includes("duplicate") || error.code === "23505") {
            toast.error("Email already in list");
          } else if (error.message?.includes("valid_email") || error.message?.includes("email_lowercase")) {
            toast.error("Invalid email format");
          } else {
            toast.error(error.message ?? "Failed to add");
          }
          return;
        }
      }
      toast.success("Email added");
      setNewEmail("");
      await fetchRecipients();
    } catch (e) {
      toast.error((e as Error)?.message ?? "Failed to add");
    } finally {
      setAddPending(false);
    }
  };

  const handleRemove = async (email: string) => {
    if (recipients.length <= 1) {
      toast.error("Cannot remove the last recipient");
      return;
    }
    setRemovePending(email);
    try {
      if (listKey === MONTHLY_SUMMARY_LIST_KEY) {
        const { error } = await supabase
          .from("monthly_summary_recipients")
          .update({ active: false })
          .eq("email", email);
        if (error) {
          toast.error(error.message ?? "Failed to remove");
          return;
        }
      } else {
        const { error } = await supabase
          .from("email_recipient_lists")
          .delete()
          .eq("list_key", listKey)
          .eq("email", email);
        if (error) {
          if (error.message?.includes("Cannot delete last recipient")) {
            toast.error("Cannot remove the last recipient");
          } else {
            toast.error(error.message ?? "Failed to remove");
          }
          return;
        }
      }
      toast.success("Email removed");
      await fetchRecipients();
    } catch (e) {
      toast.error((e as Error)?.message ?? "Failed to remove");
    } finally {
      setRemovePending(null);
    }
  };

  const handleBulk = async () => {
    const raw = bulkText.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    const toAdd = raw.map(normalizeEmail).filter((e) => isValidEmail(e));
    const invalid = raw.filter((r) => !isValidEmail(normalizeEmail(r)));
    if (invalid.length) {
      toast.error(`Invalid: ${invalid.slice(0, 3).join(", ")}${invalid.length > 3 ? "…" : ""}`);
      return;
    }
    if (!toAdd.length) {
      toast.error("Enter valid emails (one per line or comma‑separated)");
      return;
    }
    setBulkPending(true);
    try {
      if (listKey === MONTHLY_SUMMARY_LIST_KEY) {
        const existing = new Set(recipients.map((r) => r.email));
        const newEmails = toAdd.filter((e) => !existing.has(e));
        if (newEmails.length === 0) {
          toast.info("All emails already in list");
          setBulkPending(false);
          return;
        }
        const { error } = await supabase.from("monthly_summary_recipients").insert(
          newEmails.map((email) => ({ email, name: null }))
        );
        if (error) {
          toast.error(error.message ?? "Bulk add failed");
          return;
        }
      } else {
        const rows = toAdd.map((email) => ({
          list_key: listKey,
          email,
          ...(appUserId ? { created_by_user_id: appUserId } : {}),
        }));
        const { error } = await supabase
          .from("email_recipient_lists")
          .upsert(rows, {
            onConflict: "list_key,email",
            ignoreDuplicates: true,
          });
        if (error) {
          toast.error(error.message ?? "Bulk add failed");
          return;
        }
      }
      toast.success("Bulk import complete");
      setBulkText("");
      setBulkOpen(false);
      await fetchRecipients();
    } catch (e) {
      toast.error((e as Error)?.message ?? "Bulk add failed");
    } finally {
      setBulkPending(false);
    }
  };

  const handleTest = async () => {
    setTestPending(true);
    try {
      const { data, error } = await supabase.functions.invoke<{ success?: boolean; error?: string; count?: number }>("send-test-email", {
        body: { listKey },
      });
      if (error) throw error;
      if (data?.error) {
        toast.error(data.error);
        return;
      }
      toast.success(`Test email sent to ${data?.count ?? recipients.length} recipient(s)`);
    } catch (e) {
      let message = (e as Error)?.message ?? "Failed to send test email";
      if (e instanceof FunctionsHttpError && e.context && typeof (e.context as Response).json === "function") {
        try {
          const body = (await (e.context as Response).json()) as { error?: string; details?: string };
          if (body?.error) message = body.error;
          else if (body?.details) message = body.details;
        } catch {
          /* use default message */
        }
      }
      toast.error(message);
    } finally {
      setTestPending(false);
    }
  };

  if (role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-void p-5 text-bone">
        <div className="relative w-full max-w-md border border-line-dark bg-surface-1 p-6">
          <Shield className="mb-4 h-10 w-10 text-danger" aria-hidden />
          <h2 className="type-novel mb-2 text-3xl">Access Denied</h2>
          <p className="text-bone-2">Admin access required.</p>
          <FrameTicks />
        </div>
      </div>
    );
  }

  const current = LISTS.find((l) => l.key === listKey)!;
  const tabPanelId = "email-recipients-tabpanel";
  const tabId = (key: ListKey) => `email-recipients-tab-${key}`;

  return (
    <DashboardLayout title="Email Recipients" pageHeading>
      <div className="anim-stagger mx-auto w-full min-w-0 max-w-[1320px] space-y-4 bg-void pb-[calc(var(--canopy-dock-clearance)+2rem)] text-bone sm:space-y-6">
        <motion.header
          initial={reduce ? false : { opacity: 1, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.3 }}
          className="relative border border-line-dark bg-surface-1 px-4 py-5 sm:p-6"
        >
          <div className="relative">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 text-bone-2">
                <Mail className="h-4 w-4 shrink-0" aria-hidden />
                <span className="type-instrument">Admin • Email lists</span>
              </span>
            </div>
            <h1 className="type-novel text-[clamp(2rem,6vw,3.5rem)] text-bone">
              Email <span className="type-editorial-alt">Recipients</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-bone-2">
              Manage compliance and safety forecast email lists. Add or remove addresses, bulk import, and send test emails.
            </p>
          </div>
          <FrameTicks />
        </motion.header>

        <motion.div
          initial={reduce ? false : { opacity: 1, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.3, delay: reduce ? 0 : 0.05 }}
          className="relative min-w-0 border border-line-dark bg-surface-1 p-3 sm:p-6"
        >
          <h2 className="type-instrument mb-2 text-bone">Automated email lists</h2>
          <p className="mb-4 text-sm text-bone-2">
            Choose a list below, then add addresses or use <strong>Send Test</strong> to verify delivery.
          </p>

          {/* Tabs: accessible tablist */}
          <div
            role="tablist"
            aria-label="Email list type"
            className="mb-4 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
          >
            {LISTS.map((l) => (
              <button
                key={l.key}
                id={tabId(l.key)}
                role="tab"
                aria-selected={listKey === l.key}
                aria-controls={tabPanelId}
                tabIndex={listKey === l.key ? 0 : -1}
                onClick={() => setListKey(l.key)}
                className={`min-h-11 min-w-0 rounded-none border px-3 py-2 text-left text-xs font-semibold leading-relaxed transition-colors duration-150 motion-reduce:transition-none ${FOCUS} ${
                  listKey === l.key
                    ? "border-ember bg-ember/10 text-ember"
                    : "border-line-dark bg-surface-2 text-bone-2 hover:border-bone-3 hover:bg-surface-3 hover:text-bone"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div
            id={tabPanelId}
            role="tabpanel"
            aria-labelledby={tabId(listKey)}
            className="min-w-0 outline-none"
          >
            <div className="mb-3">
              <p className="border-t border-line-dark pt-3 text-sm leading-relaxed text-bone-2">{current.description}</p>
            </div>

          <div className="relative border border-line-light bg-paper p-3 text-ink sm:p-5">
          <label htmlFor="email-recipient-address" className="type-instrument mb-2 block text-ink-2">Email address</label>
          <div className="mb-4 flex min-w-0 flex-col gap-3 xl:flex-row">
            <div className="flex min-w-0 flex-1 gap-2">
              <input
                id="email-recipient-address"
                type="email"
                placeholder="admin@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                className={`min-h-11 min-w-0 flex-1 appearance-none rounded-none border border-line-light bg-paper px-3 py-2 text-base text-ink placeholder:text-ink-2 hover:border-ink-2 ${FOCUS}`}
              />
              <button
                onClick={handleAdd}
                disabled={addPending}
                className={bulkOpen ? SECONDARY : PRIMARY}
                aria-label="Add email"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                <span>Add</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 xl:flex">
              <button
                onClick={() => setBulkOpen(!bulkOpen)}
                className={bulkOpen ? `${BUTTON} rounded-none border-ember bg-ember/10 text-ember hover:bg-ember/10` : SECONDARY}
                aria-label="Bulk import emails"
                aria-expanded={bulkOpen}
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden />
                <span>Bulk import</span>
              </button>
              <button
                onClick={handleTest}
                disabled={testPending || recipients.length === 0}
                className={SECONDARY}
                aria-label={testPending ? "Sending test email…" : "Send test email"}
              >
                <Send className="h-4 w-4 shrink-0" aria-hidden />
                <span>{testPending ? "Sending…" : "Send test"}</span>
              </button>
            </div>
          </div>

          {bulkOpen && (
            <motion.div
              initial={false}
              className="anim-stagger mb-4 min-w-0 border border-line-light bg-paper-2 p-3 sm:p-4"
            >
              <label htmlFor="email-recipient-bulk" className="type-instrument mb-2 block leading-relaxed text-ink-2">
                Paste emails (one per line or comma‑separated)
              </label>
              <textarea
                id="email-recipient-bulk"
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                rows={3}
                placeholder="a@example.com, b@example.com"
                className={`min-h-28 w-full min-w-0 resize-y appearance-none rounded-none border border-line-light bg-paper px-3 py-3 text-base text-ink placeholder:text-ink-2 hover:border-ink-2 ${FOCUS}`}
              />
              <div className="flex gap-2 mt-2 flex-wrap">
                <button
                  onClick={handleBulk}
                  disabled={bulkPending}
                  className={PRIMARY}
                >
                  {bulkPending ? "Importing…" : "Import"}
                </button>
                <button
                  onClick={() => { setBulkOpen(false); setBulkText(""); }}
                  className={SECONDARY}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}

          <div className="min-w-0 border-t border-line-light pt-4">
            <h3 className="type-instrument mb-3 text-ink-2">
              Current recipients (<span className="type-numeric text-sm text-ink">{recipients.length}</span>)
            </h3>
            {loading ? (
              <div role="status" className="space-y-2">
                <p className="sr-only">Loading…</p>
                {[0, 1, 2].map((row) => (
                  <div key={row} aria-hidden className="flex min-h-16 items-center gap-3 border border-line-light bg-paper px-3 motion-safe:animate-pulse">
                    <div className="h-4 w-4 shrink-0 bg-ink/15" />
                    <div className="h-4 w-2/3 bg-ink/10" />
                    <div className="ml-auto h-11 w-11 shrink-0 border border-line-light bg-paper-2" />
                  </div>
                ))}
              </div>
            ) : recipients.length === 0 ? (
              <div className="flex flex-col items-start border border-dashed border-line-light px-4 py-6">
                <Mail className="mb-3 h-8 w-8 shrink-0 text-ink-2" aria-hidden />
                <p className="text-base font-semibold text-ink">No recipients yet</p>
                <p className="mt-1 max-w-sm text-sm text-ink-2">Add an address above or use Bulk import to add multiple at once.</p>
              </div>
            ) : (
              <ul className="anim-stagger space-y-2" role="list">
                {recipients.map((r) => (
                  <li
                    key={r.email}
                    className="anim-lift flex min-h-16 min-w-0 items-center gap-2 border border-line-light bg-paper px-3 py-2 hover:bg-paper-2 sm:px-4"
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink">
                      <Mail className="h-4 w-4 shrink-0 text-ink-2" aria-hidden />
                      <span className="min-w-0 break-all" title={r.email}>{r.email}</span>
                    </span>
                    <button
                      onClick={() => handleRemove(r.email)}
                      disabled={removePending === r.email || recipients.length <= 1}
                      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-none border border-line-light bg-transparent p-2 text-ink-2 transition-colors hover:border-danger hover:bg-danger/10 hover:text-danger disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-light disabled:bg-transparent disabled:text-ink-2 motion-reduce:transition-none ${FOCUS}`}
                      aria-label={`Remove ${r.email}`}
                    >
                      {removePending === r.email ? (
                        <span className="text-xs">…</span>
                      ) : (
                        <Trash2 className="h-4 w-4" aria-hidden />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <FrameTicks />
          </div>

          {/* Email send log: compact on small screens */}
          <div className="mt-4 min-w-0 border-t border-line-dark pt-4 sm:mt-6">
            <button
              onClick={() => setLogOpen(!logOpen)}
              className={`flex min-h-11 w-full items-center gap-2 rounded-none border px-3 py-2 text-left text-sm font-semibold transition-colors motion-reduce:transition-none ${FOCUS} ${logOpen ? "border-ember bg-ember/10 text-ember" : "border-line-dark bg-surface-2 text-bone-2 hover:border-bone-3 hover:text-bone"}`}
              aria-expanded={logOpen}
            >
              <History className="h-4 w-4 shrink-0" aria-hidden />
              Email send log
              <span className="ml-auto font-mono font-normal">{logOpen ? "−" : "+"}</span>
            </button>
            {logOpen && (
              <motion.div
                initial={false}
                className="anim-stagger mt-3 min-w-0"
              >
                {logLoading ? (
                  <div role="status" className="border border-line-light bg-paper p-3">
                    <p className="sr-only">Loading…</p>
                    {[0, 1, 2].map((row) => (
                      <div key={row} aria-hidden className="grid min-h-40 grid-cols-2 items-center gap-3 border-b border-line-light py-3 last:border-0 motion-safe:animate-pulse md:min-h-16 md:grid-cols-5">
                        {[0, 1, 2, 3, 4].map((cell) => <div key={cell} className="h-4 bg-ink/10" />)}
                      </div>
                    ))}
                  </div>
                ) : logRows.length === 0 ? (
                  <p className="border border-dashed border-line-dark bg-surface-2 p-4 text-sm text-bone-2">No send log entries yet.</p>
                ) : (
                  <div className="relative min-w-0 border border-line-light bg-paper text-ink">
                    <table role="table" className="block w-full text-sm md:table md:table-fixed">
                      <thead role="rowgroup" className="sr-only border-b border-line-light bg-paper-2 md:not-sr-only md:table-header-group">
                        <tr role="row">
                          <th role="columnheader" className="type-instrument px-3 py-3 text-left text-ink-2 md:w-[26%]">List</th>
                          <th role="columnheader" className="type-instrument px-3 py-3 text-left text-ink-2 md:w-[8%]">#</th>
                          <th role="columnheader" className="type-instrument px-3 py-3 text-left text-ink-2 md:w-[26%]">Sent</th>
                          <th role="columnheader" className="type-instrument px-3 py-3 text-left text-ink-2 md:w-[16%]">Status</th>
                          <th role="columnheader" className="type-instrument px-3 py-3 text-left text-ink-2" title="Error">Error</th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup" className="block divide-y divide-line-light md:table-row-group">
                        {logRows.map((row, i) => (
                          <tr role="row" key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-3 bg-paper p-4 hover:bg-paper-2 md:table-row md:p-0">
                            <td role="cell" className="col-span-2 block min-w-0 break-words font-semibold md:table-cell md:px-3 md:py-4 md:align-top">
                              <span aria-hidden className="type-instrument mb-1 block text-ink-2 md:hidden">List</span>
                              {listKeyToLabel(row.list_key)}
                            </td>
                            <td role="cell" className="block min-w-0 font-mono tabular-nums text-ink-2 md:table-cell md:px-3 md:py-4 md:align-top">
                              <span aria-hidden className="type-instrument mb-1 block md:hidden">#</span>
                              {Array.isArray(row.recipients) ? row.recipients.length : 0}
                            </td>
                            <td role="cell" className="block min-w-0 break-words text-ink-2 md:table-cell md:px-3 md:py-4 md:align-top">
                              <span aria-hidden className="type-instrument mb-1 block md:hidden">Sent</span>
                              {new Date(row.sent_at).toLocaleString()}
                            </td>
                            <td role="cell" className="block min-w-0 md:table-cell md:px-3 md:py-4 md:align-top">
                              <span aria-hidden className="type-instrument mb-1 block text-ink-2 md:hidden">Status</span>
                              {row.success ? (
                                <span className="type-instrument inline-flex items-center gap-2 rounded-none border border-line-light px-2 py-1 text-ink">
                                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
                                  <CheckCircle className="h-4 w-4 shrink-0" aria-hidden /> OK
                                </span>
                              ) : (
                                <span className="type-instrument inline-flex items-center gap-1 rounded-none border border-danger/40 px-2 py-1 text-danger">
                                  <XCircle className="h-4 w-4 shrink-0" aria-hidden /> Failed
                                </span>
                              )}
                            </td>
                            <td role="cell" className="block min-w-0 break-words text-ink-2 [overflow-wrap:anywhere] md:table-cell md:px-3 md:py-4 md:align-top" title={row.error_message ?? ""}>
                              <span aria-hidden className="type-instrument mb-1 block md:hidden">Error</span>
                              {row.error_message ?? "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <FrameTicks />
                  </div>
                )}
              </motion.div>
            )}
          </div>
          </div>
          <FrameTicks />
        </motion.div>
      </div>
    </DashboardLayout>
  );
}

export default memo(AdminEmailRecipients);
