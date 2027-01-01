import { useMemo, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import {
  useCertificationTypes,
  useCertificationCompletionStats,
  useUserCertificationMatrix,
  useAllCertificationGrants,
  useGrantCertificationAccess,
  useRevokeCertificationAccess,
  useSetCertificationAllowAllUsers,
  useUpdateCertificationReminderDays,
  type UserCertificationMatrixRow,
} from "../../../hooks/useCertifications";
import { useUsersQuery } from "../../../hooks/queries/useUsersQuery";
import {
  Award,
  AlertTriangle,
  Lock,
  Unlock,
  UserPlus,
  X,
  Bell,
  Download,
} from "lucide-react";
import type { CertificationType } from "../../../types/certifications";
import { getDeviceCapabilities } from "../../../lib/mobilePerf";
import { toast } from "../../../lib/toast";
import { downloadCertificatePDF } from "../../certifications/certificatePDFDownload";
import { supabase } from "../../../lib/supabaseClient";
import { ExternalCertTypesManager } from "./ExternalCertTypesManager";
import { Z } from "@/lib/zIndex";

const panelClass = "relative min-w-0 border border-line-dark bg-surface-1 text-bone";
const documentClass = "min-w-0 border border-line-light bg-paper text-ink [--canopy-disabled-text:var(--ink-2)] [--line-dark:var(--line-light)]";
const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 border border-line-light bg-transparent px-3 py-2 text-sm font-medium text-ink hover:bg-ink/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:border-dashed disabled:cursor-not-allowed motion-safe:transition-colors";

function CornerTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-bone-2">
      <span className="absolute -left-px -top-px h-2 w-2 border-l border-t border-current" />
      <span className="absolute -right-px -top-px h-2 w-2 border-r border-t border-current" />
      <span className="absolute -bottom-px -left-px h-2 w-2 border-b border-l border-current" />
      <span className="absolute -bottom-px -right-px h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

function LoadingDocument() {
  return (
    <div role="status" className={`${documentClass} space-y-3 p-4`}>
      <p className="font-mono text-[11px] uppercase tracking-[0.12em]">Loading…</p>
      <div aria-hidden="true" className="h-3 w-2/3 bg-ink/15" />
      <div aria-hidden="true" className="h-3 w-1/2 bg-ink/10" />
    </div>
  );
}

function SectionHeader({
  title,
  prefersReducedMotion,
}: {
  title: string;
  prefersReducedMotion: boolean;
}) {
  return (
    <div className="mb-4 flex items-center gap-3 border-b border-line-dark pb-3">
      <motion.div
        className="flex h-8 w-8 shrink-0 items-center justify-center border border-line-dark text-bone-2"
        aria-hidden
        initial={prefersReducedMotion ? false : { opacity: 0.8 }}
        animate={{ opacity: 1 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
      >
        <Award className="h-4 w-4" />
      </motion.div>
      <h2
        className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone"
      >
        {title}
      </h2>
    </div>
  );
}

function ManageAccessModal({
  cert,
  grantsForCert,
  allUsers,
  userSearch,
  onUserSearchChange,
  onGrant,
  onRevoke,
  onClose,
  grantPending,
  revokePending,
  allowAllUsers,
  onSetAllowAllUsers,
  setAllowAllPending,
}: {
  cert: CertificationType;
  grantsForCert: { user_id: string; granted_at: string }[];
  allUsers: { user_id: string; full_name: string | null; email: string }[];
  userSearch: string;
  onUserSearchChange: (v: string) => void;
  onGrant: (userId: string) => void;
  onRevoke: (userId: string) => void;
  onClose: () => void;
  grantPending: boolean;
  revokePending: boolean;
  allowAllUsers: boolean;
  onSetAllowAllUsers: (allow: boolean) => void;
  setAllowAllPending: boolean;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  const grantedIds = useMemo(
    () => new Set(grantsForCert.map((g) => g.user_id)),
    [grantsForCert]
  );
  const usersToShow = useMemo(() => {
    const search = userSearch.trim().toLowerCase();
    return allUsers.filter((u) => {
      const match =
        !search ||
        (u.email?.toLowerCase().includes(search) ||
          (u.full_name ?? "").toLowerCase().includes(search));
      return match && !grantedIds.has(u.user_id);
    });
  }, [allUsers, userSearch, grantedIds]);

  const handleRevoke = useCallback((userId: string) => onRevoke(userId), [onRevoke]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    const previousFocus = document.activeElement;
    modalRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    const modal = modalRef.current;
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !modal) return;
      const controls = Array.from(modal.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [tabindex="0"]'
      ));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", f, true);
    return () => window.removeEventListener("keydown", f, true);
  }, [onClose]);

  return (
    <div style={{ zIndex: Z.modal }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-void/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-access-title"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={modalRef}
        className={`${panelClass} w-full max-w-md max-h-[90dvh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <CornerTicks />
        <div className="flex items-center justify-between gap-2 border-b border-line-dark px-4 py-3 sm:px-6">
          <h3
            id="manage-access-title"
            className="min-w-0 break-words text-base font-semibold text-bone"
          >
            Manage access: {cert.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center border border-line-dark text-bone-2 hover:bg-surface-2 hover:text-bone focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            aria-label="Close"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
          <p className="text-sm text-bone-2">
            By default only admins have access. Grant access to all users, or
            add individual users below.
          </p>

          <div className={`p-3 ${documentClass}`}>
            <h4 className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink">
              Access for all users
            </h4>
            {allowAllUsers ? (
              <p className="text-sm text-ink-2 mb-2">
                All authenticated users can access this certification.
              </p>
            ) : (
              <p className="text-sm text-ink-2 mb-2">
                Only admins and individually granted users can access.
              </p>
            )}
            <button
              type="button"
              disabled={setAllowAllPending}
              onClick={() => onSetAllowAllUsers(!allowAllUsers)}
              className={`${buttonClass} w-full break-words text-left`}
            >
              {allowAllUsers
                ? "Revoke access from all users (except admins)"
                : "Grant access to all users"}
            </button>
          </div>

          <div>
            <h4 className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone">
              Individual grantees
            </h4>
            {grantsForCert.length === 0 ? (
              <p className="text-sm text-bone-2">
                No individual grants. Use &quot;Grant access to all users&quot;
                or add users below.
              </p>
            ) : (
              <ul className="space-y-2">
                {grantsForCert.map((g) => {
                  const user = allUsers.find((u) => u.user_id === g.user_id);
                  const name =
                    user?.full_name ?? user?.email ?? g.user_id.slice(0, 8);
                  return (
                    <li
                      key={g.user_id}
                      className={`flex min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-sm ${documentClass}`}
                    >
                      <div className="min-w-0 break-words [overflow-wrap:anywhere]">
                        <p className="font-medium text-ink">{name}</p>
                        {user?.email && (
                          <p className="text-xs text-ink-2">
                            {user.email}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevoke(g.user_id)}
                        disabled={revokePending}
                        className={`${buttonClass} shrink-0`}
                      >
                        Revoke
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <h4 className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-bone">
              Grant access
            </h4>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => onUserSearchChange(e.target.value)}
              placeholder="Search by name or email..."
              aria-label="Search users to grant access"
              className="mb-2 min-h-11 w-full min-w-0 appearance-none rounded-none border border-line-light bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
            />
            <ul className={`max-h-48 overflow-y-auto space-y-1 p-2 ${documentClass}`}>
              {usersToShow.slice(0, 20).map((u) => (
                <li key={u.user_id}>
                  <button
                    type="button"
                    onClick={() => onGrant(u.user_id)}
                    disabled={grantPending}
                    className={`${buttonClass} w-full justify-between text-left`}
                  >
                    <span className="truncate">
                      {u.full_name ?? u.email ?? u.user_id.slice(0, 8)}
                    </span>
                    <UserPlus
                      className="h-4 w-4 shrink-0 text-ink-2"
                      aria-hidden
                    />
                  </button>
                </li>
              ))}
              {usersToShow.length === 0 && (
                <li className="px-3 py-2 text-sm text-ink-2">
                  {userSearch.trim()
                    ? "No matching users"
                    : "All users already granted or no users."}
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface CertificationsManagementSectionProps {
  manageCert: CertificationType | null;
  userSearch: string;
  onManageCertChange: (cert: CertificationType | null) => void;
  onUserSearchChange: (value: string) => void;
  /** When provided, use this instead of calling useUserCertificationMatrix (e.g. from CertificationsHub). */
  expiringSoon?: UserCertificationMatrixRow[] | null;
  matrixLoading?: boolean;
}

export function CertificationsManagementSection({
  manageCert,
  userSearch,
  onManageCertChange,
  onUserSearchChange,
  expiringSoon: expiringSoonProp,
  matrixLoading: matrixLoadingProp,
}: CertificationsManagementSectionProps) {
  const { data: types, isLoading: typesLoading, error: typesError } = useCertificationTypes();
  const { data: stats, isLoading: statsLoading, error: statsError } =
    useCertificationCompletionStats();
  const matrixQuery = useUserCertificationMatrix(
    { compliance_status: "expiring_soon" },
    { enabled: expiringSoonProp === undefined }
  );
  const expiring =
    expiringSoonProp !== undefined ? (expiringSoonProp ?? []) : matrixQuery.data ?? [];
  const matrixLoading =
    expiringSoonProp !== undefined ? (matrixLoadingProp ?? false) : matrixQuery.isLoading;
  const { data: allGrants } = useAllCertificationGrants();
  const { data: allUsers } = useUsersQuery();
  const grantAccess = useGrantCertificationAccess();
  const revokeAccess = useRevokeCertificationAccess();
  const setAllowAllUsers = useSetCertificationAllowAllUsers();
  const updateReminderDays = useUpdateCertificationReminderDays();

  const prefersReducedMotion = useMemo(
    () => getDeviceCapabilities().prefersReducedMotion,
    []
  );

  const grantsByCert = useMemo(() => {
    const map = new Map<
      string,
      { user_id: string; granted_at: string }[]
    >();
    for (const g of allGrants ?? []) {
      const list = map.get(g.certification_type_id) ?? [];
      list.push({ user_id: g.user_id, granted_at: g.granted_at });
      map.set(g.certification_type_id, list);
    }
    return map;
  }, [allGrants]);

  const handleGrant = useCallback(
    (userId: string) => {
      if (!manageCert) return;
      grantAccess.mutate(
        { userId, certificationTypeId: manageCert.id },
        {
          onSuccess: () => toast.success("Access granted"),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to grant access"),
        }
      );
    },
    [manageCert, grantAccess]
  );

  const handleRevoke = useCallback(
    (userId: string) => {
      if (!manageCert) return;
      revokeAccess.mutate(
        { userId, certificationTypeId: manageCert.id },
        {
          onSuccess: () => toast.success("Access revoked"),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to revoke access"),
        }
      );
    },
    [manageCert, revokeAccess]
  );

  const handleSetAllowAllUsers = useCallback(
    (allow: boolean) => {
      if (!manageCert) return;
      setAllowAllUsers.mutate(
        { certificationTypeId: manageCert.id, allowAllUsers: allow },
        {
          onSuccess: () =>
            toast.success(
              allow
                ? "Access granted to all users"
                : "Access revoked from all users (except admins)"
            ),
          onError: (err: Error) =>
            toast.error(err?.message ?? "Failed to update access"),
        }
      );
    },
    [manageCert, setAllowAllUsers]
  );

  const usersForModal = useMemo(
    () =>
      (allUsers ?? []).map((u) => ({
        user_id: u.user_id,
        full_name: u.full_name,
        email: u.email,
      })),
    [allUsers]
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 sm:space-y-8">
      <p className="text-sm text-bone-2">
        Track certifications, run practical evaluations, and manage who can
        access tests and study guides.
      </p>

      {statsError && (
        <p role="alert" className="border border-danger/50 bg-void p-4 text-sm text-danger">
          {statsError.message}
        </p>
      )}
      {expiringSoonProp === undefined && matrixQuery.error && (
        <p role="alert" className="border border-danger/50 bg-void p-4 text-sm text-danger">
          {matrixQuery.error.message}
        </p>
      )}

      {statsLoading ? <LoadingDocument /> : stats?.length ? (
        <section className={`${panelClass} p-4 sm:p-6`}>
          <CornerTicks />
          <SectionHeader
            title="Completion stats"
            prefersReducedMotion={prefersReducedMotion}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            {stats.map((s) => (
              <div
                key={s.certification_type_id}
                className={`p-3 ${documentClass}`}
              >
                <p className="font-medium text-ink">{s.certification_name}</p>
                <p className="mt-1 text-xs text-ink-2">
                  {s.passed_users} passed / {s.total_attempts} attempts
                  {s.avg_passing_score != null &&
                    ` · avg ${s.avg_passing_score}%`}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {matrixLoading ? <LoadingDocument /> : (expiring?.length ?? 0) > 0 ? (
        <section className={`${panelClass} p-4 sm:p-6`}>
          <CornerTicks />
          <div className="mb-2 flex items-center gap-2 sm:mb-3">
            <AlertTriangle className="h-5 w-5 text-ember" aria-hidden />
            <h2 className="text-base font-semibold text-ember sm:text-lg">
              Expiring within 30 days
            </h2>
          </div>
          <ul className="space-y-2">
            {expiring!.slice(0, 15).map((r, i) => (
              <li
                key={`${r.user_id}-${r.certification_type_id}-${i}`}
                className={`flex min-h-[44px] flex-col justify-center gap-1 px-3 py-2 text-sm ${documentClass}`}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-ink">
                    {r.full_name ?? "Unknown"} · {r.certification_name}
                  </span>
                  {r.expires_at && (
                    <span className="shrink-0 font-mono text-[11px] text-ink-2">
                      {new Date(r.expires_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {r.reviewed_by != null && r.reviewed_by_name != null && r.reviewed_at && (
                  <p className="text-xs text-ink-2">
                    Graded by {r.reviewed_by_name} on{" "}
                    {new Date(r.reviewed_at).toLocaleDateString()}
                  </p>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const { data: rec, error } = await supabase
                        .from("certification_records")
                        .select("verification_code, certified_at")
                        .eq("user_id", r.user_id)
                        .eq("certification_type_id", r.certification_type_id)
                        .maybeSingle();
                      if (error) throw error;
                      if (!rec?.verification_code) {
                        toast.error("Certificate not found or no verification code.");
                        return;
                      }
                      await downloadCertificatePDF({
                        fullName: r.full_name ?? "Unknown",
                        certificationName: r.certification_name,
                        certifiedAt: rec.certified_at ?? null,
                        expiresAt: r.expires_at ?? new Date().toISOString(),
                        verificationCode: rec.verification_code,
                        verificationUrl: `${window.location.origin}/verify/${rec.verification_code}`,
                      });
                      toast.success("Certificate download started.");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Download failed.");
                    }
                  }}
                  className={`${buttonClass} mt-1 self-start`}
                >
                  <Download className="h-3 w-3" aria-hidden />
                  Download Certificate
                </button>
              </li>
            ))}
          </ul>
          {(expiring?.length ?? 0) > 15 && (
            <p className="mt-2 text-xs text-bone-2">
              +{(expiring?.length ?? 0) - 15} more
            </p>
          )}
        </section>
      ) : null}

      <section className={`${panelClass} p-4 sm:p-6`}>
        <CornerTicks />
        <SectionHeader
          title="Certifications"
          prefersReducedMotion={prefersReducedMotion}
        />
        <p className="mb-3 text-sm text-bone-2">
          Manage who can access each certification test and study guide.
        </p>
        {typesLoading ? (
          <LoadingDocument />
        ) : typesError ? (
          <p role="alert" className="border border-danger/50 bg-void p-4 text-sm text-danger">
            {typesError.message}
          </p>
        ) : types?.length ? (
          <div className="space-y-2 sm:space-y-3">
            {types.map((cert) => {
              const allowAll = cert.allow_all_users === true;
              const grantCount = grantsByCert.get(cert.id)?.length ?? 0;
              const reminderDays = cert.reminder_days ?? [];
              const toggleReminder = (day: number) => {
                const next = reminderDays.includes(day)
                  ? reminderDays.filter((d) => d !== day)
                  : [...reminderDays, day].sort((a, b) => a - b);
                updateReminderDays.mutate(
                  { certificationTypeId: cert.id, reminderDays: next },
                  {
                    onSuccess: () =>
                      toast.success(
                        next.length
                          ? `Reminder schedule updated`
                          : `Reminders disabled for ${cert.name}`
                      ),
                    onError: (err: Error) =>
                      toast.error(err?.message ?? "Failed to update reminder schedule"),
                  }
                );
              };
              return (
                <div
                  key={cert.id}
                  className={`${documentClass} flex min-h-11 flex-col gap-4 p-4`}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-line-light">
                        <Award className="h-5 w-5 text-ember" aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-ink">{cert.name}</p>
                          {allowAll ? (
                            <span
                              className="inline-flex items-center gap-1 border border-line-light px-2 py-1 font-mono text-[11px] text-ink"
                              title="All users can access"
                            >
                              <Unlock className="h-3 w-3" aria-hidden />
                              All users
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 border border-line-light px-2 py-1 font-mono text-[11px] text-ink"
                              title="Only admins and granted users"
                            >
                              <Lock className="h-3 w-3" aria-hidden />
                              Restricted
                              {grantCount > 0 ? ` (${grantCount})` : ""}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink-2">
                          {cert.question_count ?? "—"} questions ·{" "}
                          {cert.passing_score}% pass
                        </p>
                      </div>
                    </div>
                    <div className={`flex flex-wrap items-center gap-3 px-3 py-2 ${documentClass}`}>
                      <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
                        <Bell className="h-3.5 w-3.5 text-ink-2" aria-hidden />
                        Reminder schedule
                      </span>
                      {[30, 14, 7].map((day) => (
                        <label
                          key={day}
                          className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink has-[:checked]:text-ember"
                        >
                          <input
                            type="checkbox"
                            checked={reminderDays.includes(day)}
                            onChange={() => toggleReminder(day)}
                            disabled={updateReminderDays.isPending}
                            className="h-5 w-5 appearance-none rounded-none border border-ink-2 bg-transparent checked:border-ember checked:bg-ember/10 checked:before:block checked:before:text-center checked:before:text-sm checked:before:leading-[18px] checked:before:text-ember checked:before:content-['✓'] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember disabled:border-dashed"
                            aria-label={`${day} days before expiry`}
                          />
                          <span>{day}d</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onManageCertChange(cert);
                      onUserSearchChange("");
                    }}
                    className={`${buttonClass} w-full sm:w-auto sm:self-end`}
                  >
                    Manage access
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`${documentClass} p-6 text-center text-ink-2`}>
            No certifications configured.
          </div>
        )}
      </section>

      <section className="mt-8">
        <ExternalCertTypesManager />
      </section>

      {manageCert &&
        createPortal(
          <ManageAccessModal
            cert={manageCert}
            grantsForCert={grantsByCert.get(manageCert.id) ?? []}
            allUsers={usersForModal}
            userSearch={userSearch}
            onUserSearchChange={onUserSearchChange}
            onGrant={handleGrant}
            onRevoke={handleRevoke}
            onClose={() => onManageCertChange(null)}
            grantPending={grantAccess.isPending}
            revokePending={revokeAccess.isPending}
            allowAllUsers={
              types?.find((t) => t.id === manageCert.id)?.allow_all_users === true
            }
            onSetAllowAllUsers={handleSetAllowAllUsers}
            setAllowAllPending={setAllowAllUsers.isPending}
          />,
          document.body
        )}
    </div>
  );
}
