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
const mono = "[font-family:'Martian_Mono',monospace] text-[10px] font-medium uppercase tracking-[0.12em]";

/** Static stars avoid an ambient render loop and stay quiet off screen. */
function OrbitalField({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg className="absolute inset-0 h-full w-full text-[var(--bone,#E4EAE1)] opacity-40" width="800" height="1000" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 1000" fill="currentColor">
        {Array.from({ length: 52 }, (_, i) => (
          <circle key={i} cx={(i * 137 + 37) % 800} cy={(i * 211 + 71) % 1000} r={i % 7 === 0 ? 1.25 : 0.65} opacity={i % 3 === 0 ? 0.8 : 0.35} />
        ))}
      </svg>
      <svg className="absolute -right-[45%] top-[4%] h-[75%] w-[125%] min-w-[480px] text-[var(--blueprint,#00A1FF)] opacity-[0.24] xl:-right-[48%] xl:top-[8%]" viewBox="0 0 700 800" fill="none">
        <g transform="rotate(-28 350 400)" stroke="currentColor" strokeWidth="0.7">
          <motion.ellipse cx="350" cy="400" rx="180" ry="330" initial={reducedMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: revealEase }} />
          <ellipse cx="350" cy="400" rx="250" ry="330" />
          <ellipse cx="350" cy="400" rx="320" ry="330" strokeDasharray="2 10" />
          <path d="M0 400h700M350 20v760" strokeDasharray="3 9" />
          <path d="M342 70h16m-8-8v16M342 730h16m-8-8v16M22 400h16m-8-8v16M662 400h16m-8-8v16" />
          <circle cx="350" cy="70" r="4" fill="currentColor" />
          <circle cx="350" cy="730" r="4" fill="currentColor" />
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
      <OrbitalField reducedMotion={reduce} />
      <motion.div initial={reduce ? false : "hidden"} animate="visible" variants={{ visible: { transition: { staggerChildren: 0.07 } } }} className="relative z-10 flex flex-1 flex-col">
        <motion.header variants={item} className="flex items-center justify-between gap-4 border-b border-[var(--line-dark,rgba(224,222,215,.14))] pb-5 xl:pb-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={44} className="[&>span]:!rounded-none [&>span]:!bg-[var(--paper,#EFEEEA)] [&>span]:!bg-none [&>span]:!shadow-none [&>span>span]:hidden" />
            <div className="min-w-0">
              <p className="text-base font-semibold uppercase leading-tight tracking-[-0.03em]">{AUTH_INTERFACE.brand}</p>
              <p className={`${mono} mt-1 text-[8px] leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))] sm:text-[9px]`}>{AUTH_INTERFACE.brandDetail}</p>
            </div>
          </div>
          <span className={`${mono} hidden text-[var(--bone-3,rgba(224,222,215,.55))] sm:block`}>{AUTH_INTERFACE.portalCode}</span>
        </motion.header>

        <div className="py-8 sm:py-12 xl:my-auto xl:py-14">
          <motion.p variants={item} className={`${mono} mb-5 flex items-center gap-3 text-[var(--bone-2,rgba(224,222,215,.82))] xl:mb-8`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--blueprint,#00A1FF)]" />
            {AUTH_INTERFACE.fieldOperations}
          </motion.p>
          <motion.h1 variants={item} className="max-w-[8ch] text-[clamp(3.25rem,8vw,7.5rem)] font-semibold leading-[0.9] tracking-[-0.055em]">
            {words.join(" ")}{" "}
            <em className="block [font-family:'Fraunces',Georgia,serif] font-normal tracking-[-0.055em]">{accent}</em>
          </motion.h1>
          <motion.p variants={item} className="mt-5 max-w-[34ch] text-pretty text-base leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))] xl:mt-7 xl:text-lg">{subtitle}</motion.p>

          {showTrust && (
            <motion.ul variants={item} className="mt-8 hidden max-w-[30rem] border-b border-[var(--line-dark,rgba(224,222,215,.14))] sm:block xl:mt-10">
              {AUTH_TRUST_SIGNALS.map(({ icon: Icon, label }, i) => (
                <li key={label} className="flex items-center gap-4 border-t border-[var(--line-dark,rgba(224,222,215,.14))] py-3.5 text-sm text-[var(--bone-2,rgba(224,222,215,.82))]">
                  <span className={`${mono} text-[var(--bone-3,rgba(224,222,215,.55))]`}>{String(i + 1).padStart(2, "0")}</span>
                  <Icon className="h-4 w-4 shrink-0 text-[var(--blueprint,#00A1FF)]" strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                </li>
              ))}
            </motion.ul>
          )}
        </div>

        <motion.footer variants={item} className="hidden border-t border-[var(--line-dark,rgba(224,222,215,.14))] pt-5 xl:block">
          <div className={`${mono} flex items-center justify-between gap-4 text-[var(--bone-3,rgba(224,222,215,.55))]`}>
            <span><span className="mr-2 text-[var(--bone,#E4EAE1)]">{String(AUTH_TRUST_SIGNALS.length).padStart(2, "0")}</span>{AUTH_INTERFACE.safeguards}</span>
            <span>{AUTH_INTERFACE.accessType}</span>
          </div>
          <p className="mt-4 max-w-sm text-xs leading-relaxed text-[var(--bone-3,rgba(224,222,215,.55))]">{AUTH_VALUE_PROP}</p>
        </motion.footer>
        {showTrust && <p className="sr-only sm:hidden">{AUTH_VALUE_PROP} {AUTH_TRUST_SIGNALS.map(({ label }) => label).join(". ")}</p>}
      </motion.div>
    </>
  );
};
