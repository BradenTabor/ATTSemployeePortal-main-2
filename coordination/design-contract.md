# Design contract — round 1 (CANOPY / ORBITAL foundations + auth)

Coordinator-owned shared contract. Every job in the round includes this file in
`context`; no job may write it. Base: branch `design/atts-ui-system`, commit
`design(round1 base)` at dispatch time.

Authoritative spec: `docs/design/design-system.md` + `docs/design/tokens.json`.

## Output ownership (one owner per file)

| file | owner job |
|---|---|
| `src/index.css` | design-foundation |
| `tailwind.config.js` | design-foundation |
| `src/components/design/index.ts` | design-foundation |
| `src/components/design/Eyebrow.tsx` | design-foundation |
| `src/components/design/HudFrame.tsx` | design-foundation |
| `src/components/design/SignalButton.tsx` | design-foundation |
| `src/components/design/StatBlock.tsx` | design-foundation |
| `src/components/design/Reveal.tsx` | design-foundation |
| `src/pages/Home.tsx` | auth-experience |
| `src/pages/home/**` (AuthShell, AuthBrandPanel, AuthForm, authCopy, useAuthForm, new files) | auth-experience |

## Cross-job contract

### CSS custom properties (declared in `src/index.css` by design-foundation)

Names are fixed; both jobs use them verbatim:

```
--paper:#EFEEEA; --paper-2:#E6E4DF; --paper-3:#DDDAD3;
--ink:#272625; --ink-2:#6A6966; --ink-3:#A6A39D; --line-light:rgba(39,38,37,.16);
--void:#040605; --surface-1:#0B100D; --surface-2:#121A15; --surface-3:#1E2A23;
--bone:#E4EAE1; --bone-2:rgba(224,222,215,.82); --bone-3:rgba(224,222,215,.55); --line-dark:rgba(224,222,215,.14);
--verdant:#3DDC84; --verdant-bright:#5EE898; --verdant-deep:#12482A;
--ember:#FF3D00; --blueprint:#00A1FF; --amber:#FCB900; --danger:#E5484D;
--font-display:'Bricolage Grotesque',...; --font-editorial:'Fraunces',...; --font-body:'Bricolage Grotesque',...; --font-mono:'Martian Mono',...;
--dur-micro:150ms; --dur-base:250ms; --dur-reveal:450ms; --dur-scene:900ms;
--ease-swift:cubic-bezier(.51,.01,.2,1); --ease-reveal:cubic-bezier(.2,.7,.2,1); --ease-cinematic:cubic-bezier(.76,0,.24,1); --ease-exit:cubic-bezier(.16,1,.3,1);
--radius-none:0px; --radius-xs:2px; --radius-pill:999px;
```

Existing CANOPY tokens (`--ink-*`, `--verdant-*`) must remain (other pages use
them); ADD the new names, do not delete or rename existing ones.

### Tailwind theme additions (by design-foundation)

Add under `theme.extend`: colors `paper`, `paper-2`, `paper-3`, `ink-2`, `ink-3`,
`line-light`, `void`, `surface-1/2/3`, `bone`, `bone-2`, `bone-3`, `line-dark`,
`ember`, `blueprint`, `amber`, `danger`; fontFamily `display`, `editorial`,
`body`, `mono` (existing names must keep working); keyframes/animations
`reveal-rise`, `frame-draw`, `signal-pulse`, `scan-line` with reduced-motion
fallback handled in CSS (`@media (prefers-reduced-motion: reduce)`).

### Component APIs (design-foundation -> future rounds)

Exports from `src/components/design/index.ts` (named exports):

```ts
// Eyebrow.tsx
export function Eyebrow(props: { children: React.ReactNode; index?: string; tone?: 'verdant'|'ember'|'blueprint'|'muted'|'ink'; className?: string }): JSX.Element;
// HudFrame.tsx
export function HudFrame(props: { children: React.ReactNode; header?: React.ReactNode; ticks?: boolean; as?: 'div'|'section'|'article'; className?: string }): JSX.Element;
// SignalButton.tsx  (renders <button> unless href given -> <a>)
export function SignalButton(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary'|'ember'|'outline'|'ghost'|'quiet'; size?: 'sm'|'md'|'lg'; href?: string; loading?: boolean }): JSX.Element;
// StatBlock.tsx
export function StatBlock(props: { value: string; label: string; delta?: string; className?: string }): JSX.Element;
// Reveal.tsx
export function Reveal(props: { children: React.ReactNode; delay?: number; y?: number; className?: string }): JSX.Element;
```

All primitives: square corners (radius 0), hairline borders, focus-visible ring
2px `--verdant` (or `--ember` on paper surfaces), keyboard accessible, no
inline hard-coded colors outside the tokens above, no `rounded-xl/2xl/3xl`.

### Auth-experience boundary (must not break)

- Keep auth logic in `useAuthForm.ts` intact; do not change Supabase calls.
- Keep `#auth-email`, `#auth-password`, `button[type="submit"]`, the mode toggle
  (`aria-label="Authentication mode"`), show/hide password button
  (`aria-label` "Show password"/"Hide password"), forgot-password flow, and the
  online/offline notice.
- Keep all copy coming from `authCopy.ts` (`AUTH_HERO`, `AUTH_TRUST_SIGNALS`,
  `AUTH_VALUE_PROP`); you may restyle but not delete trust-signal content.
- Must compile and pass `bash scripts/design/check.sh typecheck|lint|unit|build`.

## Decision-fixed constants

| constant | source | exact value |
|---|---|---|
| palette | `docs/design/tokens.json` | as listed above |
| auth selectors | `tests/e2e/helpers/auth.ts` | `#auth-email`, `#auth-password`, `button[type="submit"]` |
