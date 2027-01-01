import React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { BrandMark } from "@/components/canopy/BrandMark";
import { AUTH_INTERFACE, AUTH_VALUE_PROP, AUTH_TRUST_SIGNALS } from "./authCopy";

interface AuthBrandPanelProps {
  title: string;
  subtitle: string;
  showTrust?: boolean;
  entered?: boolean;
}

const revealEase = [0.2, 0.7, 0.2, 1] as const;
const mono = "[font-family:'Martian_Mono',monospace] text-[11px] font-medium uppercase tracking-[0.12em] xl:text-xs";
const treeOutline = "M350 222 286 312h30l-72 94h43l-68 88h104v90h54v-90h104l-68-88h43l-72-94h30Z";

/** CSS-only ambient layers keep React out of the animation loop. */
function OrbitalField({ entered }: { entered: boolean }) {
  return (
    <div aria-hidden="true" data-entered={entered} className="auth-orbital-field pointer-events-none absolute inset-0 overflow-hidden">
      <style>{`
        .auth-orbital-field[data-entered="false"] * { animation-play-state: paused !important; }
        /* Clear the full feature column plus its gutter, then softly reveal the artwork. */
        .auth-orbital-field { --auth-copy-clearance: max(60%, calc(clamp(2rem, 4vw, 5rem) + 26rem)); -webkit-mask-image: linear-gradient(90deg, transparent var(--auth-copy-clearance), var(--void) 96%); mask-image: linear-gradient(90deg, transparent var(--auth-copy-clearance), var(--void) 96%); }
        .auth-diagram { position: absolute; right: clamp(2rem, 4vw, 5rem); top: 0; width: min(calc(100% - 4rem), 580px); height: 100%; overflow: visible; }
        .auth-orbits { -webkit-mask-image: linear-gradient(90deg, transparent 34%, var(--void) 88%); mask-image: linear-gradient(90deg, transparent 34%, var(--void) 88%); }
        .auth-orbit-turn { transform-origin: 460px 400px; animation: auth-orbit-turn 24s linear infinite; }
        .auth-orbit-reverse { transform-origin: 460px 400px; animation: auth-orbit-turn 30s linear infinite reverse; }
        .auth-orbit-node { offset-path: path('M460 136 A204 264 0 1 1 460 664 A204 264 0 1 1 460 136'); offset-distance: 12%; animation: auth-orbit-node 18s linear infinite; }
        .auth-orbit-node-secondary { offset-distance: 62%; animation-name: auth-orbit-node-secondary; animation-direction: reverse; animation-duration: 24s; }
        .auth-node-pulse { transform-box: fill-box; transform-origin: center; animation: auth-node-pulse 1.8s ease-in-out infinite alternate; }
        .auth-orbit-glow { background: radial-gradient(ellipse at 83% 42%, color-mix(in srgb, var(--blueprint) 20%, transparent), transparent 58%); }
        .auth-tree-draw { stroke-dasharray: 1; stroke-dashoffset: 0; animation: auth-tree-draw 900ms 120ms var(--ease-cinematic) both; }
        .auth-tree-detail { animation-delay: 240ms; }
        .auth-hud { animation: auth-hud-enter 450ms var(--ease-reveal) both; }
        .auth-hud-one { animation-delay: 620ms; }
        .auth-hud-two { animation-delay: 740ms; }
        .auth-hud-three { animation-delay: 860ms; }
        .auth-point-cloud { animation: auth-field-enter 650ms 380ms both; }
        .auth-tree-depth-far { animation: auth-depth-far 14s ease-in-out infinite alternate; }
        .auth-tree-depth-near { animation: auth-depth-near 18s ease-in-out infinite alternate; }
        .auth-scan { animation: auth-scan 3.6s 650ms linear infinite; }
        @keyframes auth-field-enter { from { opacity: 0; } to { opacity: 1; } }
        @keyframes auth-tree-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        @keyframes auth-hud-enter { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes auth-orbit-turn { to { transform: rotate(360deg); } }
        @keyframes auth-orbit-node { to { offset-distance: 112%; } }
        @keyframes auth-orbit-node-secondary { to { offset-distance: 162%; } }
        @keyframes auth-node-pulse { to { opacity: .5; transform: scale(1.65); } }
        @keyframes auth-depth-far { to { transform: translate(-3px, 2px); } }
        @keyframes auth-depth-near { to { transform: translate(2px, -3px); } }
        @keyframes auth-scan { 0% { transform: translateY(180px); opacity: 0; } 12% { opacity: .85; } 76% { opacity: .65; } 92%, 100% { transform: translateY(620px); opacity: 0; } }
        @media (max-width: 1279px) {
          .auth-diagram { right: -40px; width: 350px; }
        }
        @media (max-width: 639px) {
          .auth-orbital-field { opacity: .32; -webkit-mask-image: linear-gradient(90deg, transparent 68%, var(--void) 94%); mask-image: linear-gradient(90deg, transparent 68%, var(--void) 94%); }
          .auth-diagram { right: -92px; top: -24px; width: 300px; height: 344px; -webkit-mask-image: linear-gradient(180deg, transparent, var(--void) 25%, var(--void) 50%, transparent 72%); mask-image: linear-gradient(180deg, transparent, var(--void) 25%, var(--void) 50%, transparent 72%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .auth-orbital-field *, .auth-orbital-field[data-entered="false"] * { animation: none !important; }
          .auth-tree-draw { stroke-dashoffset: 0; }
          .auth-scan { display: none; }
        }
      `}</style>
      <div className="auth-orbit-glow absolute inset-0" />
      <svg className="absolute inset-0 h-full w-full text-[var(--bone)] opacity-40" preserveAspectRatio="xMidYMid slice" viewBox="0 0 800 1000" fill="currentColor">
        {Array.from({ length: 52 }, (_, i) => (
          <circle key={i} cx={(i * 137 + 37) % 800} cy={(i * 211 + 71) % 1000} r={i % 7 === 0 ? 1.25 : 0.65} opacity={i % 3 === 0 ? 0.8 : 0.35} />
        ))}
      </svg>
      <svg className="auth-diagram text-[var(--blueprint)]" viewBox="0 0 700 800" fill="none">
        <defs>
          <filter id="auth-blueprint-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="glow" />
            <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="auth-core-light">
            <stop stopColor="var(--blueprint)" stopOpacity=".22" />
            <stop offset="1" stopColor="var(--blueprint)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="auth-canopy-depth" x1="225" y1="270" x2="470" y2="510" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--blueprint)" stopOpacity="0" />
            <stop offset=".65" stopColor="var(--blueprint)" stopOpacity=".12" />
            <stop offset="1" stopColor="var(--blueprint)" stopOpacity=".3" />
          </linearGradient>
          <pattern id="auth-canopy-points" width="13" height="14" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="4" r=".8" fill="currentColor" opacity=".65" />
            <circle cx="9" cy="11" r=".55" fill="currentColor" opacity=".3" />
          </pattern>
          <clipPath id="auth-scan-clip"><path d={treeOutline} transform="translate(110)" /></clipPath>
        </defs>
        <ellipse className="auth-point-cloud" cx="460" cy="405" rx="170" ry="240" fill="url(#auth-core-light)" />
        <g className="auth-orbits" stroke="currentColor">
          <g className="auth-orbit-turn">
            <ellipse cx="460" cy="400" rx="204" ry="264" strokeWidth="1.3" opacity=".85" />
            <ellipse cx="460" cy="400" rx="125" ry="264" strokeWidth=".65" opacity=".45" />
            <path d="M198 400h524M460 136v528" strokeDasharray="3 9" opacity=".3" />
            <path d="M452 136h16m-8-8v16M452 664h16m-8-8v16" opacity=".8" />
          </g>
          <g className="auth-orbit-reverse" opacity=".5">
            <ellipse cx="460" cy="400" rx="245" ry="270" strokeWidth=".7" strokeDasharray="2 10" />
            <ellipse cx="460" cy="400" rx="260" ry="165" strokeWidth=".65" />
          </g>
          <g className="auth-point-cloud" strokeDasharray=".1 11" strokeLinecap="round" strokeWidth="1.8" opacity=".6">
            {[270, 310, 350, 390, 430, 470, 510].map((cy, i) => <ellipse key={cy} cx="460" cy={cy} rx={65 + Math.sin((i / 6) * Math.PI) * 100} ry={24 + i * 3} />)}
          </g>
        </g>
        {/* Canopy, trunk, terrain contours and utility span form an ATTS field survey. */}
        <g transform="translate(110)" stroke="currentColor" strokeLinejoin="round">
          <g className="auth-point-cloud">
            <g className="auth-tree-depth-far" opacity=".22">
              <path className="auth-tree-draw" pathLength="1" d={treeOutline} transform="translate(-12 -7)" strokeWidth=".7" />
            </g>
            <g className="auth-tree-depth-near" opacity=".4">
              <path className="auth-tree-draw" pathLength="1" d={treeOutline} transform="translate(10 6)" strokeWidth=".8" />
              <path d="m350 222 10 6m-74 84 10 6m-52 94 10 6m-35 88 10 6m148 84 10 6m94-96 10 6" strokeWidth=".6" />
            </g>
            <path d={treeOutline} fill="url(#auth-canopy-depth)" stroke="none" />
            <g className="auth-tree-depth-near">
              <path d={treeOutline} fill="url(#auth-canopy-points)" stroke="none" />
              <path d="M320 294q30 20 60 0m-80 57q50 27 100 0m-114 29q64 34 128 0m-145 57q81 37 162 0m-177 29q96 42 192 0m-112 33 10 77m14-77-10 77" strokeWidth=".7" opacity=".55" />
            </g>
          </g>
          <path className="auth-tree-draw" pathLength="1" d={treeOutline} strokeWidth="2" filter="url(#auth-blueprint-glow)" />
          <path className="auth-tree-draw auth-tree-detail" pathLength="1" d="m350 257-47 67h31l-65 85h43l-49 65h81v95m6-266v166m0-83 41-48m-41 99-52-54m52 35 54-37" strokeWidth="1" opacity=".8" />
          <path className="auth-tree-draw auth-tree-detail" pathLength="1" d="M120 580q170-42 340 0t180 0M120 594q170-42 340 0t180 0M120 608q170-42 340 0t180 0M130 406v190m-17-172h34m-30 12h26m270-30v158m-17-140h34m-30 12h26M130 424q140 50 283 0" strokeWidth=".7" opacity=".4" />
        </g>
        <g clipPath="url(#auth-scan-clip)">
          <g className="auth-scan">
            <rect x="315" y="-24" width="290" height="24" fill="url(#auth-core-light)" />
            <path d="M315 0h290" stroke="var(--bone)" strokeWidth="1.5" filter="url(#auth-blueprint-glow)" />
          </g>
        </g>
        <g filter="url(#auth-blueprint-glow)" fill="var(--bone)">
          <g className="auth-orbit-node"><circle className="auth-node-pulse" r="4" /><circle r="1.5" /></g>
          <g className="auth-orbit-node auth-orbit-node-secondary"><circle className="auth-node-pulse" r="3" /><circle r="1" /></g>
          <circle className="auth-node-pulse" cx="460" cy="405" r="3" />
        </g>
        <g stroke="currentColor" strokeWidth=".8" className="hidden xl:block">
          <path className="auth-hud auth-hud-one" d="M460 222v-54h210v-10" />
          <path className="auth-hud auth-hud-two" d="m591 494 41 40h68v164h-20" />
          <path className="auth-hud auth-hud-three" d="M487 584h183v45" />
        </g>
        <g fill="var(--bone-2)" className="hidden font-mono text-[14px] tracking-[0.08em] xl:block">
          <text className="auth-hud auth-hud-one" x="680" y="143" textAnchor="end">{AUTH_INTERFACE.fieldGrid}</text>
          <text className="auth-hud auth-hud-two" x="680" y="720" textAnchor="end">{AUTH_INTERFACE.canopyLayer}</text>
          <text className="auth-hud auth-hud-three" x="680" y="650" textAnchor="end">{AUTH_INTERFACE.utilitySpan}</text>
        </g>
      </svg>
    </div>
  );
}

export const AuthBrandPanel: React.FC<AuthBrandPanelProps> = ({ title, subtitle, showTrust = true, entered = true }) => {
  const reduce = !!useReducedMotion();
  const words = title.split(" ");
  const accent = words.pop();
  const item: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 26 },
    visible: (delay: number = 0) => ({ opacity: 1, y: 0, transition: { delay: reduce ? 0 : delay, duration: reduce ? 0 : 0.45, ease: revealEase } }),
  };

  return (
    <>
      <OrbitalField entered={entered} />
      <motion.div initial={reduce ? false : "hidden"} animate={entered || reduce ? "visible" : "hidden"} className="relative z-10 flex flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-[var(--line-dark,rgba(224,222,215,.14))] pb-3 xl:pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark size={44} className="[&>span]:!rounded-none [&>span]:!bg-[var(--paper,#EFEEEA)] [&>span]:!bg-none [&>span]:!shadow-none [&>span>span]:hidden" />
            <div className="min-w-0">
              <p className="text-base font-semibold uppercase leading-tight tracking-[-0.03em]">{AUTH_INTERFACE.brand}</p>
              <p className={`${mono} mt-1 leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))]`}>{AUTH_INTERFACE.brandDetail}</p>
            </div>
          </div>
          <span className={`${mono} hidden text-[var(--bone-2,rgba(224,222,215,.82))] sm:block`}>{AUTH_INTERFACE.portalCode}</span>
        </header>

        <div className="py-4 sm:py-6 xl:my-auto xl:py-10">
          <motion.p variants={item} custom={0} className={`${mono} mb-2 flex items-center gap-3 text-[var(--bone-2,rgba(224,222,215,.82))] xl:mb-8`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--blueprint,#00A1FF)]" />
            {AUTH_INTERFACE.fieldOperations}
          </motion.p>
          <h1 className="max-w-[8ch] text-[clamp(2.75rem,7vw,3.25rem)] font-semibold leading-[0.9] tracking-[-0.055em] xl:text-[clamp(3.25rem,8vw,7.5rem)]">
            <motion.span variants={item} custom={0.12} className="block">{words.join(" ")}</motion.span>{" "}
            <motion.em variants={item} custom={0.3} className="block [font-family:'Fraunces',Georgia,serif] font-normal tracking-[-0.055em]">{accent}</motion.em>
          </h1>
          <motion.p variants={item} custom={0.48} className="mt-3 max-w-[34ch] text-pretty text-sm leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))] xl:mt-7 xl:text-lg">{subtitle}</motion.p>

          {showTrust && (
            <ul className="mt-8 hidden max-w-[26rem] border-b border-[var(--line-dark,rgba(224,222,215,.14))] sm:block xl:mt-10">
              {AUTH_TRUST_SIGNALS.map(({ icon: Icon, label }, i) => (
                <motion.li variants={item} custom={0.85 + i * 0.12} key={label} className="flex items-center gap-4 border-t border-[var(--line-dark,rgba(224,222,215,.14))] py-3.5 text-sm text-[var(--bone-2,rgba(224,222,215,.82))]">
                  <span className={`${mono} text-[var(--bone-2,rgba(224,222,215,.82))]`}>{String(i + 1).padStart(2, "0")}</span>
                  <Icon className="h-4 w-4 shrink-0 text-[var(--blueprint,#00A1FF)]" strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                </motion.li>
              ))}
            </ul>
          )}
        </div>

        <motion.footer variants={item} custom={1.05} className="hidden border-t border-[var(--line-dark,rgba(224,222,215,.14))] pt-5 xl:block">
          <div className={`${mono} flex items-center justify-between gap-4 text-[var(--bone-2,rgba(224,222,215,.82))]`}>
            <span><span className="mr-2 text-[var(--bone,#E4EAE1)]">{String(AUTH_TRUST_SIGNALS.length).padStart(2, "0")}</span>{AUTH_INTERFACE.safeguards}</span>
            <span>{AUTH_INTERFACE.accessType}</span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--bone-2,rgba(224,222,215,.82))]">{AUTH_VALUE_PROP}</p>
        </motion.footer>
        {showTrust && <p className="sr-only sm:hidden">{AUTH_VALUE_PROP} {AUTH_TRUST_SIGNALS.map(({ label }) => label).join(". ")}</p>}
      </motion.div>
    </>
  );
};
