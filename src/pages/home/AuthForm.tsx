import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, Lock, ArrowUpRight, ChevronDown, CalendarDays } from "lucide-react";
import { authErrorMessage, AUTH_FORM_COPY, AUTH_INTERFACE, AUTH_VALIDATION, LICENSE_CLASS_OPTIONS, type AuthMode } from "./authCopy";
import type { AuthFormApi } from "./useAuthForm";

interface AuthFormProps {
  auth: AuthFormApi;
  isDeviceOnline: boolean;
  hasSession: boolean;
}

const focusStyles = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember";
const inputStyles = `block h-12 min-h-[48px] w-full min-w-0 appearance-none rounded-none border border-[color-mix(in_srgb,var(--ink)_28%,transparent)] bg-transparent px-3 py-2 text-base text-[var(--ink,#272625)] placeholder:text-[var(--ink-2,#6A6966)] transition-colors duration-150 enabled:hover:border-[color-mix(in_srgb,var(--ink)_45%,transparent)] aria-[invalid=true]:border-[var(--danger,#E5484D)] aria-[invalid=true]:bg-[color-mix(in_srgb,var(--danger)_4%,var(--paper))] motion-reduce:transition-none ${focusStyles}`;
const labelStyles = "block [font-family:'Martian_Mono',monospace] text-[13px] font-medium uppercase tracking-[0.12em] text-[var(--ink-2,#6A6966)] sm:text-sm";
// Only offline actions use disabled styling; pending authentication stays solid.
const offlineActionStyles = "cursor-not-allowed border border-dashed bg-transparent text-[var(--ink-2,#3A3835)] [--canopy-disabled-text:var(--ink-2,#3A3835)] disabled:!border-[rgba(39,38,37,0.35)]";
// Keep disabled links unboxed despite the global aria-disabled border rule.
const offlineLinkStyles = "pointer-events-none cursor-not-allowed text-[var(--ink-2,#3A3835)] [--canopy-disabled-text:var(--ink-2,#3A3835)] [&[aria-disabled=true]]:!border-0";

const MODES: AuthMode[] = ["login", "signup"];

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm leading-relaxed text-ink" aria-live="polite"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" /><span>{message}</span></p> : null;
}

function validExpiration(value: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value) || value.startsWith("0000")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const AuthForm: React.FC<AuthFormProps> = ({ auth, isDeviceOnline }) => {
  const reduce = useReducedMotion();
  const { isSignup, loading, error, success } = auth;
  const copy = AUTH_FORM_COPY[auth.mode];
  const titleWords = copy.title.split(" ");
  const titleAccent = titleWords.pop();
  const isOfflineIdle = !isDeviceOnline && !loading;
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(auth.email.trim())) errors["auth-email"] = AUTH_VALIDATION.email;
  if (auth.password.length < 6) errors["auth-password"] = AUTH_VALIDATION.password;
  if (isSignup) {
    if (!auth.fullName.trim()) errors["auth-fullname"] = AUTH_VALIDATION.fullName;
    if (!auth.driversLicenseNumber.trim()) errors["auth-license"] = AUTH_VALIDATION.license;
    if (!auth.driversLicenseClass) errors["license-class"] = AUTH_VALIDATION.licenseClass;
    if (!validExpiration(auth.driversLicenseExpiration)) errors["license-expiration"] = AUTH_VALIDATION.expiration;
  }
  const messageFor = (id: string) => (submitted || touched[id]) ? errors[id] : undefined;
  const fieldState = (id: string) => ({
    "aria-busy": loading,
    onBlur: () => setTouched((previous) => ({ ...previous, [id]: true })),
    "aria-invalid": !!messageFor(id),
    "aria-describedby": messageFor(id) ? `${id}-error` : undefined,
  });
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading || !isDeviceOnline || !navigator.onLine) return;
    if (Object.keys(errors).length) {
      setSubmitted(true);
      event.currentTarget.querySelector<HTMLElement>(`#${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    setTouched({});
    setSubmitted(false);
    void (isSignup ? auth.handleSignUp(event) : auth.handleSignIn(event));
  };

  return (
    <motion.div
      initial={reduce ? false : { y: 16 }}
      animate={{ y: 0 }}
      transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1], delay: reduce ? 0 : 0.35 }}
      className="relative w-full border border-[var(--line-light,rgba(39,38,37,.16))] text-[var(--ink,#272625)] [--ink-2:#3A3835]"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-px">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-[var(--ink,#272625)]" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-[var(--ink,#272625)]" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-[var(--ink,#272625)]" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-[var(--ink,#272625)]" />
      </div>
      <div className="flex items-center justify-between border-b border-[var(--line-light,rgba(39,38,37,.16))] px-4 py-2 [font-family:'Martian_Mono',monospace] text-[13px] uppercase tracking-[0.12em] sm:px-6 sm:py-3 sm:text-sm">
        <span>{AUTH_INTERFACE.accessLabel}</span>
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
      <div className="p-4 sm:px-6 sm:py-5">

        {/* Mode switch — an instrument toggle */}
        <div className="border-b border-[var(--line-light,rgba(39,38,37,.16))]">
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="relative flex"
            onKeyDown={(event) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
              const current = tabs.findIndex((tab) => tab === document.activeElement);
              const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
              tabs[next]?.focus();
              tabs[next]?.click();
            }}
          >
            {MODES.map((option) => {
              const active = auth.mode === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  id={`auth-tab-${option}`}
                  aria-controls="auth-fields"
                  aria-busy={loading}
                  onClick={() => {
                    if (loading) return;
                    setTouched({});
                    setSubmitted(false);
                    auth.handleModeSwitch(option);
                  }}
                  className={`anim-underline-draw relative min-h-[44px] flex-1 border-b-2 border-transparent px-2 py-2 [font-family:'Martian_Mono',monospace] text-[13px] font-medium uppercase tracking-[0.08em] transition-colors duration-150 motion-reduce:transition-none sm:text-sm ${focusStyles} ${active ? "text-[var(--ink,#272625)]" : "text-[var(--ink-2,#6A6966)] enabled:hover:border-[var(--ink-3,#A6A39D)] enabled:hover:text-[var(--ink,#272625)]"}`}
                >
                  {active && (
                    <motion.span
                      aria-hidden="true"
                      initial={reduce ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left bg-[var(--ember,#FF3D00)]"
                    />
                  )}
                  {AUTH_FORM_COPY[option].tab}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 sm:mt-6">
          <h2 className="type-novel anim-ink-in text-[clamp(1.75rem,7.5vw,2rem)] leading-[1.05]">{titleWords.join(" ")}{" "}<em className="type-editorial-alt">{titleAccent}</em></h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-2,#6A6966)]">{copy.description}</p>
        </div>

        {!isDeviceOnline && (
          <p id="auth-offline-notice" role="status" className="mt-5 flex items-start gap-2 border border-[var(--line-light,rgba(39,38,37,.16))] bg-transparent px-3 py-3 text-sm leading-relaxed text-[var(--ink,#272625)]">
            <span className="mt-1.5 h-2 w-2 shrink-0 bg-[var(--ember,#FF3D00)]" aria-hidden="true" />
            <span>You’re offline — reconnect to sign in, create an account, or reset your password.</span>
          </p>
        )}

        <form id="auth-fields" role="tabpanel" aria-labelledby={`auth-tab-${auth.mode}`} aria-busy={loading} noValidate onSubmit={handleSubmit} className="mt-4 space-y-3">
          {submitted && Object.keys(errors).length > 0 && <p role="alert" className="flex items-start gap-2 border-l-2 border-[var(--danger)] bg-[var(--paper-2)] px-3 py-2 text-sm text-[var(--ink)]"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" aria-hidden="true" /><span>{AUTH_VALIDATION.summary}</span></p>}
          <div className="space-y-1.5 text-left">
            <label htmlFor="auth-email" className={labelStyles}>
              {AUTH_INTERFACE.email}
            </label>
            <input
              id="auth-email"
              {...fieldState("auth-email")}
              readOnly={loading}
              type="email"
              value={auth.email}
              onChange={(e) => auth.setEmail(e.target.value)}
              required
              placeholder={AUTH_INTERFACE.emailPlaceholder}
              autoComplete="email"
              className={inputStyles}
            />
            <FieldError id="auth-email" message={messageFor("auth-email")} />
          </div>

          <div className="space-y-1.5 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="auth-password" className={labelStyles}>
                {AUTH_INTERFACE.password}
              </label>
              {isSignup && (
                <span className="flex items-center gap-1 text-sm text-[var(--ink-2,#6A6966)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {AUTH_INTERFACE.passwordMinimum}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
                {...fieldState("auth-password")}
                readOnly={loading}
                type={auth.showPassword ? "text" : "password"}
                value={auth.password}
                onChange={(e) => auth.setPassword(e.target.value)}
                required
                placeholder={copy.passwordPlaceholder}
                minLength={6}
                autoComplete={isSignup ? "new-password" : "current-password"}
                className={`${inputStyles} pr-16`}
              />
              <button
                type="button"
                onClick={() => auth.setShowPassword((prev) => !prev)}
                className={`absolute right-0.5 top-0.5 flex min-h-[44px] min-w-[56px] items-center justify-center rounded-none border border-transparent text-sm font-medium text-[var(--ink-2,#6A6966)] transition-colors enabled:hover:bg-[var(--paper-2,#E6E4DF)] enabled:hover:text-[var(--ink,#272625)] motion-reduce:transition-none ${focusStyles}`}
                aria-label={auth.showPassword ? "Hide password" : "Show password"}
              >
                {auth.showPassword ? AUTH_INTERFACE.hide : AUTH_INTERFACE.show}
              </button>
            </div>
            <FieldError id="auth-password" message={messageFor("auth-password")} />
          </div>

          {isSignup && (
            <motion.div
              initial={reduce ? false : { y: 16 }}
              animate={{ y: 0 }}
              transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
              className="space-y-3 text-left"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="auth-fullname" className={labelStyles}>
                    {AUTH_INTERFACE.fullName}
                  </label>
                  <input
                    id="auth-fullname"
                    {...fieldState("auth-fullname")}
                    readOnly={loading}
                    type="text"
                    value={auth.fullName}
                    onChange={(e) => auth.setFullName(e.target.value)}
                    required
                    placeholder={AUTH_INTERFACE.fullNamePlaceholder}
                    autoComplete="name"
                    className={inputStyles}
                  />
                  <FieldError id="auth-fullname" message={messageFor("auth-fullname")} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="auth-license" className={labelStyles}>
                    {AUTH_INTERFACE.license}
                  </label>
                  <input
                    id="auth-license"
                    {...fieldState("auth-license")}
                    readOnly={loading}
                    type="text"
                    value={auth.driversLicenseNumber}
                    onChange={(e) => auth.setDriversLicenseNumber(e.target.value)}
                    required
                    placeholder={AUTH_INTERFACE.licensePlaceholder}
                    className={inputStyles}
                  />
                  <FieldError id="auth-license" message={messageFor("auth-license")} />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-phone" className={labelStyles}>
                  {AUTH_INTERFACE.phone}
                </label>
                <input
                  id="auth-phone"
                  readOnly={loading}
                  aria-busy={loading}
                  type="tel"
                  value={auth.phoneNumber}
                  onChange={(e) => auth.setPhoneNumber(e.target.value)}
                  placeholder={AUTH_INTERFACE.phonePlaceholder}
                  autoComplete="tel"
                  className={inputStyles}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="license-class" className={labelStyles}>
                    {AUTH_INTERFACE.licenseClass}
                  </label>
                  <div className="relative">
                    <select
                      id="license-class"
                      {...fieldState("license-class")}
                      aria-readonly={loading}
                      value={auth.driversLicenseClass}
                      onChange={(e) => {
                        if (!loading) auth.setDriversLicenseClass(e.target.value);
                      }}
                      onPointerDown={(event) => {
                        if (loading) event.preventDefault();
                      }}
                      onKeyDown={(event) => {
                        if (loading && event.key !== "Tab") event.preventDefault();
                      }}
                      required
                      className={`${inputStyles} pr-10`}
                    >
                      <option value="" disabled>
                        {AUTH_INTERFACE.select}
                      </option>
                      {LICENSE_CLASS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-4 h-4 w-4 text-[var(--ink-2)]" />
                  </div>
                  <FieldError id="license-class" message={messageFor("license-class")} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="license-expiration" className={labelStyles}>
                    {AUTH_INTERFACE.expiration}
                  </label>
                  <div className="relative">
                    <input
                      id="license-expiration"
                      {...fieldState("license-expiration")}
                      readOnly={loading}
                      type="text"
                      inputMode="numeric"
                      placeholder={AUTH_VALIDATION.datePlaceholder}
                      pattern="[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])"
                      maxLength={10}
                      value={auth.driversLicenseExpiration}
                      onChange={(e) => {
                        // Numeric keyboards can enter the ISO date without a hyphen key.
                        const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                        auth.setDriversLicenseExpiration(digits.replace(/^(\d{4})(\d)/, "$1-$2").replace(/^(\d{4}-\d{2})(\d)/, "$1-$2"));
                      }}
                      required
                      className={`${inputStyles} pr-10`}
                    />
                    <CalendarDays aria-hidden="true" className="pointer-events-none absolute right-3 top-4 h-4 w-4 text-[var(--ink-2)]" />
                  </div>
                  <FieldError id="license-expiration" message={messageFor("license-expiration")} />
                </div>
              </div>
            </motion.div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2.5 border-l-2 border-[var(--danger,#E5484D)] bg-[var(--paper-2,#E6E4DF)] px-4 py-3 text-sm text-[var(--ink,#272625)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger,#E5484D)]" aria-hidden="true" />
              <div>
                <p className="font-semibold">{AUTH_VALIDATION.failure}</p>
                <p className="mt-1 leading-relaxed">{authErrorMessage(error)}</p>
              </div>
            </div>
          )}

          {success && (
            <div role="status" className="border-l-2 border-[var(--verdant,#3DDC84)] bg-[var(--paper-2,#E6E4DF)] px-4 py-3 text-sm text-[var(--ink,#272625)]">
              <p className="font-medium">{success}</p>
              {isSignup && <p className="mt-1 text-sm text-[var(--ink-2,#6A6966)]">{AUTH_INTERFACE.confirmAccount}</p>}
            </div>
          )}

          <button
            type="submit"
            disabled={isOfflineIdle}
            aria-busy={loading}
            aria-label={loading ? copy.pending : copy.submit}
            aria-describedby={!isDeviceOnline ? "auth-offline-notice" : undefined}
            className={`group flex min-h-[48px] w-full items-center gap-3 border px-4 py-3 text-base font-semibold transition-colors duration-150 motion-reduce:transition-none ${focusStyles} ${loading ? "cta-ember cta-shape-leaf cursor-wait justify-center" : isOfflineIdle ? `rounded-none justify-center ${offlineActionStyles}` : "cta-ember cta-shape-leaf anim-glint justify-between active:brightness-95"}`}
          >
            {loading ? (
              <span role="status" aria-live="polite" className="flex items-center gap-2">
                <svg className="h-5 w-5 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                {copy.pending}
              </span>
            ) : (
              <>
                {copy.submit}
                <ArrowUpRight className={`h-5 w-5 motion-safe:transition-transform motion-safe:duration-150 ${isDeviceOnline ? "motion-safe:group-hover:translate-x-1" : ""}`} aria-hidden="true" />
              </>
            )}
          </button>

          {!isSignup && (
            <Link
              to="/reset-password"
              aria-disabled={!isDeviceOnline || undefined}
              aria-describedby={!isDeviceOnline ? "auth-offline-notice" : undefined}
              tabIndex={!isDeviceOnline ? -1 : undefined}
              onClick={(event) => {
                if (!isDeviceOnline || !navigator.onLine) event.preventDefault();
              }}
              className={`anim-underline-draw flex min-h-[44px] items-center justify-center rounded-none text-center text-sm underline decoration-[var(--line-light,rgba(39,38,37,.16))] underline-offset-4 transition-colors motion-reduce:transition-none ${focusStyles} ${!isDeviceOnline ? offlineLinkStyles : "text-[var(--ink-2,#3A3835)] hover:text-ink"}`}
            >
              {AUTH_INTERFACE.forgotPassword}
            </Link>
          )}

          <p className="pt-1 text-center text-sm leading-relaxed text-[var(--ink-2,#6A6966)]">
            {copy.switchHint}
          </p>
        </form>
      </div>
    </motion.div>
  );
};
