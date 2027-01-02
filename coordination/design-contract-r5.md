# Design contract — round 5 (app shell + admin dashboard)

Coordinator-owned shared contract. Every job includes this file in `context`.
Authoritative spec: `docs/design/design-system.md` + `docs/design/tokens.json`.

Base: branch `design/atts-ui-system`, round-4 commit `78724bf` (auth screen
passed Opus 5.6 at 4.00/5).

## Output ownership (one owner per file)

| file | owner job |
|---|---|
| `src/components/canopy/InstrumentBar.tsx` | shell-restyle |
| `src/components/canopy/SectionRail.tsx` | shell-restyle |
| `src/components/canopy/Understory.tsx` | shell-restyle |
| `src/components/canopy/UnderstoryGL.tsx` | shell-restyle |
| `src/layouts/DashboardLayout.tsx` | shell-restyle |
| `src/pages/admin/AdminDashboard.tsx` | admin-dashboard-restyle |
| `src/components/dashboard/AdminKpiBand.tsx` | admin-dashboard-restyle |
| `src/components/dashboard/AdminQuickAccess.tsx` | admin-dashboard-restyle |

Do not touch auth files (`src/pages/Home.tsx`, `src/pages/home/**`), the design
primitives in `src/components/design/*`, `src/index.css`, `tailwind.config.js`,
or any file outside your ownership.

## Visual direction (CANOPY / ORBITAL)

- **Surfaces**: void `#040605` / `#0B100D` / `#121A15` with 1px hairline borders
  `rgba(224,222,215,.14)`; **square corners (0px)** on every new element — no
  `rounded-full` pills (status dots/avatar circles only), no `rounded-leaf`,
  no glassmorphism / backdrop-blur, no neon glow shadows.
- **Accents**: verdant `#3DDC84` for primary actions/live status, ember
  `#FF3D00` for attention, blueprint `#00A1FF` for data/technical linework.
  One accent per moment. Paper `#EFEEEA` panels may be used for reading blocks.
- **Type**: Bricolage Grotesque display (tight tracking, leading 0.95), Fraunces
  italic for one accent word, Martian Mono uppercase 11px+ meta/eyebrows with
  tabular numbers. No text below 11px in the shell; body >= 13px.
- **Frames**: 1px hairline border + 8px corner ticks (L-shapes) around hero/panels;
  numbered mono eyebrows `01 / SECTION`; hairline rules between rows.
- **Motion**: 150–600ms eased transitions, stagger reveals, restrained line-draws;
  honour `prefers-reduced-motion`.
- Keep all text readable: dark-surface secondary text >= rgba(224,222,215,0.66).

## Functional invariants (must not change)

- `InstrumentBar`: keeps `title`, `hideTitle`, `className` props; keeps brand link
  to `getRoleDashboard(role)`, Central clock readout, online/offline status
  (aria-live), role chip with initials, optional page title.
- `SectionRail`: keeps `sections` ({id,label,count}), `active`, `onJump`,
  `className`; desktop vertical rail + mobile horizontal scroll strip; buttons
  keep `aria-current` and accessible labels.
- `DashboardLayout`: keeps `title`, `children`, `hideHeader`, `pageHeading`,
  scroll container attributes (`data-scroll-container`) and notes.
- `Understory`: keeps `intensity`, `fixed`, `className` props, CSS fallback and
  lazy WebGL2 path; must stay subtle/performant and respect reduced motion.
- `AdminDashboard`: keeps all data hooks, auth checks, handlers, section ids
  (`SECTION_IDS`), aria labels, buttons/text ("+N more", "Show less", etc.),
  and the existing monitor password copy/open/refresh behavior (styling only).
- `AdminKpiBand` / `AdminQuickAccess`: keep props and click/copy handlers.

## Gates

`bash scripts/design/check.sh typecheck|lint|unit|build` must all pass.
