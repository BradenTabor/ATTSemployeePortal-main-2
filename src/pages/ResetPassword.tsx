import { useState, FormEvent, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, ArrowLeft, CheckCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { logger } from "../lib/logger";
import { AuthShell } from "./home/AuthShell";
import { AuthBrandPanel } from "./home/AuthBrandPanel";

function FrameTicks() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-px !m-0 text-current opacity-60">
      <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-current" />
      <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-current" />
      <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-current" />
      <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-current" />
    </span>
  );
}

type ResetMode = "request" | "update";

const inputStyles =
  "min-h-11 w-full rounded-none border border-line-light bg-paper px-4 py-3.5 text-base text-ink placeholder:text-ink-2 transition-colors duration-150 focus:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember motion-reduce:transition-none";
const labelStyles = "type-instrument text-ink-2";
const submitStyles =
  "cta-ember cta-shape-leaf flex min-h-11 w-full items-center justify-center gap-2 border px-6 py-3.5 text-base font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember disabled:cursor-not-allowed disabled:border-dashed disabled:border-line-light disabled:bg-paper-2 disabled:text-ink-2";

function Spinner({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-2">
      <svg className="h-4 w-4 motion-safe:animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      {label}
    </span>
  );
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<ResetMode>("request");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  // Check if user arrived via password reset link (has access token in URL)
  useEffect(() => {
    const checkResetToken = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (session && window.location.hash.includes("type=recovery")) {
        logger.info("Password reset token detected, switching to update mode");
        setMode("update");
      } else if (window.location.hash.includes("type=recovery")) {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, recoverySession) => {
          if (event === "PASSWORD_RECOVERY" && recoverySession) {
            logger.info("PASSWORD_RECOVERY event received");
            setMode("update");
          }
        });

        return () => subscription.unsubscribe();
      }
    };

    checkResetToken();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        logger.info("PASSWORD_RECOVERY event triggered");
        setMode("update");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleResetRequest = async (e: FormEvent) => {
    e.preventDefault();
    logger.info("Requesting password reset for:", email);
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const redirectUrl = `${window.location.origin}/reset-password`;
      logger.info("Password reset will redirect to:", redirectUrl);

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectUrl,
      });

      if (error) {
        logger.error("Password reset request error:", error.message);
        setError(error.message);
      } else {
        logger.info("Password reset email sent successfully");
        setSuccess("Check your email for a password reset link.");
        setEmailSent(true);
      }
    } catch (err) {
      logger.error("Unexpected password reset error:", err);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    try {
      logger.info("Updating password...");

      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        logger.error("Password update error:", error.message);
        setError(error.message);
      } else {
        logger.info("Password updated successfully");
        setSuccess("Password updated successfully! Redirecting to login...");

        setTimeout(async () => {
          await supabase.auth.signOut();
          navigate("/", { replace: true });
        }, 2000);
      }
    } catch (err) {
      logger.error("Unexpected password update error:", err);
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const hero =
    mode === "update"
      ? { title: "Set a new password", subtitle: "Choose a new password to secure your account." }
      : emailSent
        ? { title: "Check your email", subtitle: "We've sent a secure reset link to your inbox." }
        : { title: "Reset password", subtitle: "Enter your email and we'll send you a secure reset link." };

  return (
    <AuthShell
      brand={<AuthBrandPanel title={hero.title} subtitle={hero.subtitle} />}
      footer={
        <p className="text-center text-[11px] text-bone-2">Secure portal powered by Supabase</p>
      }
    >
      <div
        className="relative w-full max-w-[1320px] border border-line-light bg-paper p-5 text-ink sm:p-8"
      >
        <FrameTicks />
        {mode === "request" ? (
          emailSent ? (
            <div className="py-2 text-left">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-none border border-line-light bg-paper-2">
                <CheckCircle className="h-8 w-8 text-ink-2" aria-hidden="true" />
              </div>
              <h3 className="type-novel text-2xl text-ink">Check your email</h3>
              <p className="mt-2 text-sm text-ink-2">
                We've sent a password reset link to
                <br />
                <span className="break-all font-medium text-ink">{email}</span>
              </p>
              <p className="mb-6 mt-4 text-xs text-ink-2">
                Didn't receive the email? Check your spam folder or try again.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEmailSent(false);
                  setEmail("");
                  setSuccess(null);
                }}
                className="min-h-11 border border-line-light px-4 text-sm text-ink transition-colors hover:border-ember focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
              >
                Try a different email
              </button>
            </div>
          ) : (
            <form onSubmit={handleResetRequest} className="space-y-4 text-left">
              <div className="space-y-2">
                <label htmlFor="reset-email" className={labelStyles}>
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@atts.com"
                  autoComplete="email"
                  className={inputStyles}
                  autoFocus
                />
              </div>

              {error && (
                <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} aria-label={loading ? "Sending reset link" : "Send password reset link"} className={submitStyles}>
                {loading ? (
                  <Spinner label="Sending..." />
                ) : (
                  <>
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Send Reset Link
                  </>
                )}
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePasswordUpdate} className="space-y-4 text-left">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="new-password" className={labelStyles}>
                  New Password
                </label>
                <span className="flex items-center gap-1 text-[10px] text-ink-2">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Min. 6 characters
                </span>
              </div>
              <div className="relative">
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter new password"
                  minLength={6}
                  className={`${inputStyles} pr-16`}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center text-[11px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="confirm-password" className={labelStyles}>
                Confirm Password
              </label>
              <input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                placeholder="Confirm new password"
                minLength={6}
                className={inputStyles}
              />
            </div>

            {error && (
              <div role="alert" className="rounded-none border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-none border border-line-light bg-paper px-4 py-3 text-sm text-ink-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-ink" aria-hidden="true" />
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-verdant-500" />
                  {success}
                </div>
              </div>
            )}

            <button type="submit" disabled={loading || !!success} className={submitStyles}>
              {loading ? (
                <Spinner label="Updating..." />
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Update Password
                </>
              )}
            </button>
          </form>
        )}

        {/* Back to login */}
        <button
          type="button"
          onClick={() => navigate("/")}
          className="mt-4 flex w-full items-center justify-center gap-2 py-3 text-sm text-ink-2 transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ember"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Sign In
        </button>
      </div>
    </AuthShell>
  );
}
