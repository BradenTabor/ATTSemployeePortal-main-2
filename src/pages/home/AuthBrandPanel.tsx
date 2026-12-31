import React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { BrandMark } from "@/components/canopy/BrandMark";
import { AUTH_INTERFACE, AUTH_VALUE_PROP, AUTH_TRUST_SIGNALS } from "./authCopy";

interface AuthBrandPanelProps {
  title: string;
  subtitle: string;
  showTrust?: boolean;
}

const revealEase = [0.2, 0.7, 0.2, 1] as const;
const mono = "[font-family:'Martian_Mono',monospace] text-[10px] xl:text-[11px] font-medium uppercase tracking-[0.12em]";

/** CSS-only ambient layers keep React out of the animation loop. */
function OrbitalField() {
  return (
    <div aria-hidden="true" className="auth-orbital-field pointer-events-none absolute inset-0 overflow-hidden">
      <style>{`
        .auth-orbital-field { animation: auth-field-enter 450ms 350ms both; }
        .auth-stars { animation: auth-star-drift 48s steps(1440, end) infinite alternate; }
        .auth-orbit-turn { transform-origin: 350px 400px; animation: auth-orbit-turn 72s steps(2160, end) infinite; }
        .auth-orbit-node { offset-path: path('M350 70 A250 330 0 1 1 350 730 A250 330 0 1 1 350 70'); offset-distance: 12%; animation: auth-orbit-node 48s steps(1440, end) infinite; }
        .auth-orbit-glow { opacity: .65; background: radial-gradient(ellipse at 76% 36%, color-mix(in srgb, var(--blueprint) 18%, transparent), transparent 65%), radial-gradient(ellipse at 90% 65%, color-mix(in srgb, var(--verdant) 8%, transparent), transparent 60%); animation: auth-glow-breathe 8s steps(240, end) infinite alternate; }
        @keyframes auth-field-enter { from { opacity: 0; } to { opacity: 1; } }
        @keyframes auth-star-drift { to { transform: translate3d(-12px, 18px, 0); } }
        @keyframes auth-orbit-turn { to { transform: rotate(360deg); } }
        @keyframes auth-orbit-node { to { offset-distance: 112%; } }
        @keyframes auth-glow-breathe { to { opacity: 1; transform: scale(1.04); } }
        @media (prefers-reduced-motion: reduce) {
          .auth-orbital-field, .auth-stars, .auth-orbit-turn, .auth-orbit-node, .auth-orbit-glow { animation: none; }
        }
      `}</style>
      <div className="auth-orbit-glow absolute inset-0" />
      <svg className="auth-stars absolute -inset-[3%] h-[106%] w-[106%] text-[var(--bone)] opacity-40" width="800" height="1000" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 1000" fill="currentColor">
        {Array.from({ length: 52 }, (_, i) => (
          <circle key={i} cx={(i * 137 + 37) % 800} cy={(i * 211 + 71) % 1000} r={i % 7 === 0 ? 1.25 : 0.65} opacity={i % 3 === 0 ? 0.8 : 0.35} />
        ))}
      </svg>
      <svg className="absolute -right-[36%] top-0 h-full w-[120%] min-w-[480px] text-[var(--blueprint)] xl:-right-[35%]" viewBox="0 0 700 800" fill="none">
        <g opacity="0.46" stroke="currentColor" strokeWidth="0.8">
          <g className="auth-orbit-turn">
            <ellipse cx="350" cy="400" rx="180" ry="330" />
            <ellipse cx="350" cy="400" rx="250" ry="330" />
            <ellipse cx="350" cy="400" rx="320" ry="330" strokeDasharray="2 10" />
            <path d="M20 400h660M350 70v660" strokeDasharray="3 9" />
            <path d="M342 70h16m-8-8v16M342 730h16m-8-8v16M22 400h16m-8-8v16M662 400h16m-8-8v16" />
            <circle className="auth-orbit-node" r="4" fill="var(--bone)" stroke="none" />
          </g>
          {/* Canopy, trunk, terrain contours and utility span form an ATTS field survey. */}
          <path d="M350 222 286 312h30l-72 94h43l-68 88h104v90h54v-90h104l-68-88h43l-72-94h30Z" />
          <path d="m350 257-47 67h31l-65 85h43l-49 65h81v95m6-266v166m0-83 41-48m-41 99-52-54m52 35 54-37" opacity="0.65" />
          <path d="M120 580q170-42 340 0t180 0M120 594q170-42 340 0t180 0M120 608q170-42 340 0t180 0M130 406v190m-17-172h34m-30 12h26m270-30v158m-17-140h34m-30 12h26M130 424q140 50 283 0" opacity="0.65" />
          <path d="M350 222v-48h-95M413 424h100v-36M377 584h93v45" />
        </g>
        <g fill="var(--bone-2)" className="hidden font-mono text-[11px] tracking-[0.12em] xl:block">
          <text x="247" y="161">{AUTH_INTERFACE.fieldGrid}</text>
          <text x="500" y="376" textAnchor="end">{AUTH_INTERFACE.canopyLayer}</text>
          <text x="500" y="650" textAnchor="end">{AUTH_INTERFACE.altitude}</text>
        </g>
      </svg>
    </div>
  );
}

export const AuthBrandPanel: React.FC<AuthBrandPanelProps> = ({ title, subtitle, showTrust = true }) => {
  const reduce = !!useReducedMotion();
  const words = title.split(" ");
  const accent = words.pop();
  const item: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.45, ease: revealEase } },
  };

  return (
    <>
      <OrbitalField />
      <motion.div initial={reduce ? false : "hidden"} animate="visible" variants={{ visible: { transition: { staggerChildren: 0.07, delayChildren: reduce ? 0 : 0.35 } } }} className="relative z-10 flex flex-1 flex-col">
        <motion.header variants={item} className="flex items-center justify-between gap-4 border-b border-[var(--line-dark,rgba(224,222,215,.14))] pb-3 xl:pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={44} className="[&>span]:!rounded-none [&>span]:!bg-[var(--paper,#EFEEEA)] [&>span]:!bg-none [&>span]:!shadow-none [&>span>span]:hidden" />
            <div className="min-w-0">
              <p className="text-base font-semibold uppercase leading-tight tracking-[-0.03em]">{AUTH_INTERFACE.brand}</p>
              <p className={`${mono} mt-1 leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))]`}>{AUTH_INTERFACE.brandDetail}</p>
            </div>
          </div>
          <span className={`${mono} hidden text-[var(--bone-2,rgba(224,222,215,.82))] sm:block`}>{AUTH_INTERFACE.portalCode}</span>
        </motion.header>

        <div className="py-5 sm:py-10 xl:my-auto xl:py-10">
          <motion.p variants={item} className={`${mono} mb-3 flex items-center gap-3 text-[var(--bone-2,rgba(224,222,215,.82))] xl:mb-8`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--blueprint,#00A1FF)]" />
            {AUTH_INTERFACE.fieldOperations}
          </motion.p>
          <motion.h1 variants={item} className="max-w-[8ch] text-[clamp(3.25rem,8vw,7.5rem)] font-semibold leading-[0.9] tracking-[-0.055em]">
            {words.join(" ")}{" "}
            <em className="block [font-family:'Fraunces',Georgia,serif] font-normal tracking-[-0.055em]">{accent}</em>
          </motion.h1>
          <motion.p variants={item} className="mt-3 max-w-[34ch] text-pretty text-base leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))] xl:mt-7 xl:text-lg">{subtitle}</motion.p>

          {showTrust && (
            <motion.ul variants={item} className="mt-8 hidden max-w-[30rem] border-b border-[var(--line-dark,rgba(224,222,215,.14))] sm:block xl:mt-10">
              {AUTH_TRUST_SIGNALS.map(({ icon: Icon, label }, i) => (
                <li key={label} className="flex items-center gap-4 border-t border-[var(--line-dark,rgba(224,222,215,.14))] py-3.5 text-sm text-[var(--bone-2,rgba(224,222,215,.82))]">
                  <span className={`${mono} text-[var(--bone-2,rgba(224,222,215,.82))]`}>{String(i + 1).padStart(2, "0")}</span>
                  <Icon className="h-4 w-4 shrink-0 text-[var(--blueprint,#00A1FF)]" strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </motion.ul>
          )}
        </div>

        <motion.footer variants={item} className="hidden border-t border-[var(--line-dark,rgba(224,222,215,.14))] pt-5 xl:block">
          <div className={`${mono} flex items-center justify-between gap-4 text-[var(--bone-2,rgba(224,222,215,.82))]`}>
            <span><span className="mr-2 text-[var(--bone,#E4EAE1)]">{String(AUTH_TRUST_SIGNALS.length).padStart(2, "0")}</span>{AUTH_INTERFACE.safeguards}</span>
            <span>{AUTH_INTERFACE.accessType}</span>
          </div>
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))]">{AUTH_VALUE_PROP}</p>
        </motion.footer>
        {showTrust && <p className="sr-only sm:hidden">{AUTH_VALUE_PROP} {AUTH_TRUST_SIGNALS.map(({ label }) => label).join(". ")}</p>}
      </motion.div>
    </>
  );
};
