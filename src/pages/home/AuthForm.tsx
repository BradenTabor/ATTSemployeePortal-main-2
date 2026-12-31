import React from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Lock, ArrowUpRight, WifiOff } from "lucide-react";
import { AUTH_FORM_COPY, AUTH_INTERFACE, LICENSE_CLASS_OPTIONS, type AuthMode } from "./authCopy";
import type { AuthFormApi } from "./useAuthForm";

interface AuthFormProps {
  auth: AuthFormApi;
  isDeviceOnline: boolean;
  hasSession: boolean;
}

const focusStyles = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ember,#FF3D00)]";
const inputStyles = `block min-h-[52px] w-full min-w-0 rounded-none border border-[var(--line-light,rgba(39,38,37,.16))] bg-transparent px-3 py-3 text-base text-[var(--ink,#272625)] placeholder:text-[var(--ink-2,#6A6966)] transition-colors duration-150 hover:border-[var(--ink-2,#6A6966)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${focusStyles}`;
const labelStyles = "block [font-family:'Martian_Mono',monospace] text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--ink-2,#6A6966)]";

const MODES: AuthMode[] = ["login", "signup"];

export const AuthForm: React.FC<AuthFormProps> = ({ auth, isDeviceOnline, hasSession }) => {
  const reduce = useReducedMotion();
  const { isSignup, loading, error, success } = auth;
  const copy = AUTH_FORM_COPY[auth.mode];

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1], delay: reduce ? 0 : 0.21 }}
      className="relative w-full border border-[var(--line-light,rgba(39,38,37,.16))] text-[var(--ink,#272625)]"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -inset-px">
        <span className="absolute left-0 top-0 h-2 w-2 border-l border-t border-[var(--ink,#272625)]" />
        <span className="absolute right-0 top-0 h-2 w-2 border-r border-t border-[var(--ink,#272625)]" />
        <span className="absolute bottom-0 left-0 h-2 w-2 border-b border-l border-[var(--ink,#272625)]" />
        <span className="absolute bottom-0 right-0 h-2 w-2 border-b border-r border-[var(--ink,#272625)]" />
      </div>
      <div className="flex items-center justify-between border-b border-[var(--line-light,rgba(39,38,37,.16))] px-5 py-4 [font-family:'Martian_Mono',monospace] text-[9px] uppercase tracking-[0.12em] sm:px-6">
        <span>{AUTH_INTERFACE.accessLabel}</span>
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
      <div className="p-5 sm:p-6">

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
                  onClick={() => auth.handleModeSwitch(option)}
                  className={`relative min-h-[48px] flex-1 border-b-2 border-transparent px-3 py-3 [font-family:'Martian_Mono',monospace] text-[10px] font-medium uppercase tracking-[0.12em] transition-colors duration-150 motion-reduce:transition-none ${focusStyles} ${active ? "text-[var(--ink,#272625)]" : "text-[var(--ink-2,#6A6966)] hover:border-[var(--ink-3,#A6A39D)] hover:text-[var(--ink,#272625)]"}`}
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

        <div className="mt-6">
          <h2 className="text-[clamp(1.625rem,2.2vw,2rem)] font-semibold leading-[1.05] tracking-[-0.03em]">{copy.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-2,#6A6966)]">{copy.description}</p>
        </div>

        {!isDeviceOnline && !hasSession && (
          <div role="status" className="mt-5 flex items-start gap-2 border border-[var(--line-light,rgba(39,38,37,.16))] bg-[var(--paper-2,#E6E4DF)] px-3 py-3 text-sm text-[var(--ink,#272625)]">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{AUTH_INTERFACE.offline}</span>
          </div>
        )}

        <form id="auth-fields" role="tabpanel" aria-labelledby={`auth-tab-${auth.mode}`} aria-busy={loading} onSubmit={isSignup ? auth.handleSignUp : auth.handleSignIn} className="mt-6 space-y-5">
          <div className="space-y-2 text-left">
            <label htmlFor="auth-email" className={labelStyles}>
              {AUTH_INTERFACE.email}
            </label>
            <input
              id="auth-email"
              type="email"
              value={auth.email}
              onChange={(e) => auth.setEmail(e.target.value)}
              required
              placeholder={AUTH_INTERFACE.emailPlaceholder}
              autoComplete="email"
              className={inputStyles}
            />
          </div>

          <div className="space-y-2 text-left">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="auth-password" className={labelStyles}>
                {AUTH_INTERFACE.password}
              </label>
              {isSignup && (
                <span className="flex items-center gap-1 text-[10px] text-[var(--ink-2,#6A6966)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {AUTH_INTERFACE.passwordMinimum}
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="auth-password"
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
                className={`absolute right-1 top-1 flex min-h-[44px] min-w-[44px] items-center justify-center [font-family:'Martian_Mono',monospace] text-[9px] uppercase tracking-[0.1em] text-[var(--ink-2,#6A6966)] transition-colors hover:bg-[var(--paper-2,#E6E4DF)] hover:text-[var(--ink,#272625)] ${focusStyles}`}
                aria-label={auth.showPassword ? "Hide password" : "Show password"}
              >
                {auth.showPassword ? AUTH_INTERFACE.hide : AUTH_INTERFACE.show}
              </button>
            </div>
          </div>

          {isSignup && (
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
              className="space-y-5 pt-1 text-left"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="auth-fullname" className={labelStyles}>
                    {AUTH_INTERFACE.fullName}
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    value={auth.fullName}
                    onChange={(e) => auth.setFullName(e.target.value)}
                    required
                    placeholder={AUTH_INTERFACE.fullNamePlaceholder}
                    autoComplete="name"
                    className={inputStyles}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="auth-license" className={labelStyles}>
                    {AUTH_INTERFACE.license}
                  </label>
                  <input
                    id="auth-license"
                    type="text"
                    value={auth.driversLicenseNumber}
                    onChange={(e) => auth.setDriversLicenseNumber(e.target.value)}
                    required
                    placeholder={AUTH_INTERFACE.licensePlaceholder}
                    className={inputStyles}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="auth-phone" className={labelStyles}>
                  {AUTH_INTERFACE.phone}
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={auth.phoneNumber}
                  onChange={(e) => auth.setPhoneNumber(e.target.value)}
                  placeholder={AUTH_INTERFACE.phonePlaceholder}
                  autoComplete="tel"
                  className={inputStyles}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="license-class" className={labelStyles}>
                    {AUTH_INTERFACE.licenseClass}
                  </label>
                  <select
                    id="license-class"
                    value={auth.driversLicenseClass}
                    onChange={(e) => auth.setDriversLicenseClass(e.target.value)}
                    required
                    className={inputStyles}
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
                </div>
                <div className="space-y-2">
                  <label htmlFor="license-expiration" className={labelStyles}>
                    {AUTH_INTERFACE.expiration}
                  </label>
                  <input
                    id="license-expiration"
                    type="date"
                    value={auth.driversLicenseExpiration}
                    onChange={(e) => auth.setDriversLicenseExpiration(e.target.value)}
                    required
                    className={inputStyles}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {error && (
            <div role="alert" className="border-l-2 border-[var(--danger,#E5484D)] bg-[var(--paper-2,#E6E4DF)] px-4 py-3 text-sm text-[var(--ink,#272625)]">
              {error}
            </div>
          )}

          {success && (
            <div role="status" className="border-l-2 border-[var(--verdant,#3DDC84)] bg-[var(--paper-2,#E6E4DF)] px-4 py-3 text-sm text-[var(--ink,#272625)]">
              <p className="font-medium">{success}</p>
              {isSignup && <p className="mt-1 text-xs text-[var(--ink-2,#6A6966)]">{AUTH_INTERFACE.confirmAccount}</p>}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            aria-label={loading ? copy.pending : copy.submit}
            className={`group flex min-h-[56px] w-full items-center justify-between gap-3 rounded-none border border-[var(--ember,#FF3D00)] bg-[var(--ember,#FF3D00)] px-4 py-3 text-base font-semibold text-[var(--void,#040605)] transition-colors duration-150 hover:border-[var(--ink,#272625)] hover:bg-[var(--ink,#272625)] hover:text-[var(--paper,#EFEEEA)] active:bg-[var(--void,#040605)] disabled:cursor-wait disabled:opacity-50 motion-reduce:transition-none ${focusStyles}`}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                {copy.pending}
              </span>
            ) : (
              <>
                {copy.submit}
                <ArrowUpRight className="h-5 w-5 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-1" aria-hidden="true" />
              </>
            )}
          </button>

          {!isSignup && (
            <Link
              to="/reset-password"
              className={`flex min-h-[44px] items-center justify-center text-center text-xs text-[var(--ink-2,#6A6966)] underline decoration-[var(--line-light,rgba(39,38,37,.16))] underline-offset-4 transition-colors hover:text-[var(--ink,#272625)] ${focusStyles}`}
            >
              {AUTH_INTERFACE.forgotPassword}
            </Link>
          )}

          <p className="pt-1 text-center text-xs leading-relaxed text-[var(--ink-2,#6A6966)]">
            {copy.switchHint}
          </p>
        </form>
      </div>
    </motion.div>
  );
};
