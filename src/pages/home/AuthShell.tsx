import React from "react";
import { AUTH_INTERFACE } from "./authCopy";

interface AuthShellProps {
  brand: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Opaque surfaces keep this scene independent of the app atmosphere. */
export const AuthShell: React.FC<AuthShellProps> = ({ brand, children, footer }) => (
  <main className="relative isolate min-h-dvh-safe w-full overflow-x-clip bg-[var(--void,#040605)] [font-family:'Bricolage_Grotesque',sans-serif] text-[var(--bone,#E4EAE1)]">
    <div className="grid min-h-dvh-safe grid-cols-1 xl:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
      <section aria-label={AUTH_INTERFACE.fieldOperations} className="relative flex min-w-0 flex-col overflow-hidden px-5 pb-0 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-10 sm:pt-5 xl:px-[clamp(2rem,4vw,5rem)] xl:pb-10 xl:pt-8">
        {brand}
      </section>
      <section aria-label={AUTH_INTERFACE.accessLabel} className="relative flex min-w-0 flex-col justify-center border-t border-[var(--line-light,rgba(39,38,37,.16))] bg-[var(--paper,#EFEEEA)] px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 text-[var(--ink,#272625)] [color-scheme:light] sm:px-10 sm:py-8 xl:py-6 xl:border-l xl:border-t-0 xl:px-[clamp(2rem,3.5vw,4rem)]">
        <div className="mx-auto w-full max-w-[28rem]">
          {children}
          {footer && <footer className="mt-4 border-t border-[var(--line-light,rgba(39,38,37,.16))] pt-3">{footer}</footer>}
        </div>
      </section>
    </div>
  </main>
);
