# CANOPY / ORBITAL — ATTS design system (v1)

A custom design system for the ATTS Employee Portal, built by fusing the two
target languages:

- **Sumslab** — warm paper surfaces (#EFEEEA/#E6E4DF), ink #272625, a single
  ember signal #FF3D00, hairline borders, **square corners (radius 0)**, tiny
  mono uppercase labels, huge tightly-tracked editorial display type, 3D
  isometric/graph data storytelling and scroll-pinned scenes.
- **Endurosat / Space Service** — near-black cosmic surfaces, electric-blue
  #00A1FF technical accents, white uppercase display type, hairline blueprint
  line art, HUD frames/progress rails, full-viewport pinned scroll scenes and
  cinematic 450–800 ms eased motion.

ATTS keeps its own identity: the brand green **verdant** is the primary action
colour, **ember** is the attention/urgency signal, and **blueprint blue** is
reserved for data/diagram accents. The default app shell is dark and
field-ready; **paper** panels carry forms, tables and reading content.

Read the machine-readable tokens at [`tokens.json`](tokens.json). Screens and
rounds are graded against [`rubric.md`](rubric.md).

## 1. Colour

| Token | Hex / value | Use |
|---|---|---|
| `--paper` | `#EFEEEA` | Light editorial surfaces, form/document panels |
| `--paper-2` | `#E6E4DF` | Page background of light sections |
| `--paper-3` | `#DDDAD3` | Inset / hover paper |
| `--ink` | `#272625` | Text on paper, light-section borders |
| `--ink-2` | `#6A6966` | Secondary text on paper |
| `--ink-3` | `#A6A39D` | Tertiary text / captions on paper |
| `--line-light` | `rgba(39,38,37,0.16)` | Hairline on paper |
| `--void` | `#040605` | App background, deepest layer |
| `--surface-1` | `#0B100D` | Default dark panel |
| `--surface-2` | `#121A15` | Raised dark panel |
| `--surface-3` | `#1E2A23` | Hover / inset dark panel |
| `--bone` | `#E4EAE1` | Primary text on dark |
| `--bone-2` | `rgba(224,222,215,0.82)` | Secondary text on dark |
| `--bone-3` | `rgba(224,222,215,0.55)` | Tertiary text on dark |
| `--line-dark` | `rgba(224,222,215,0.14)` | Hairline on dark |
| `--verdant` | `#3DDC84` | Primary action, success, live focus |
| `--verdant-bright` | `#5EE898` | Hover/glow on verdant |
| `--ember` | `#FF3D00` | Attention, urgency, key CTA block, selection |
| `--blueprint` | `#00A1FF` | Technical/data-viz accent, diagram strokes |
| `--amber` | `#FCB900` | Warning (sparingly) |
| `--danger` | `#E5484D` | Errors / destructive |

Rules: one accent per viewport moment (verdant = action, ember = attention,
blueprint = data). Never place ember text on verdant. Light and dark blocks
alternate full-bleed (paper → dark → ember), never gradients between them.

## 2. Typography

Self-hosted faces already in `public/fonts` — no new webfonts:

| Role | Family | Usage |
|---|---|---|
| Display | **Bricolage Grotesque** 600–800, tracking −0.03em, leading 0.95 | Hero, section titles, big numbers |
| Editorial accent | **Fraunces** italic 400 | One emphasised word per title, pull quotes |
| Body | Bricolage Grotesque 400/500 | Paragraphs, controls, labels |
| Mono / data | **Martian Mono** 500, 10–12px, uppercase, tracking 0.12em, tabular | Eyebrows, HUD labels, counts, metrics, code |

Scale (clamp):

| Token | Size / line | Use |
|---|---|---|
| `display-2xl` | `clamp(3.25rem, 8vw, 7.5rem)` / 0.9 | Landing/login hero |
| `display-xl` | `clamp(2.5rem, 5vw, 4rem)` / 0.95 | Section titles |
| `display-l` | `2.5rem` / 1.0 | Page titles |
| `h2` | `2rem` / 1.05 | Module titles |
| `h3` | `1.5rem` / 1.15 | Card titles |
| `h4` | `1.1875rem` / 1.25 | Subheads |
| `body-lg` | `1.1875rem` / 1.55 | Lead paragraphs |
| `body` | `1rem` / 1.5 | Default |
| `small` | `0.875rem` / 1.45 | Helper text |
| `eyebrow` | `0.6875rem` mono, tracking 0.12em | Numbered labels `01 / SECTION` |

Rules: display type is tight and left-aligned; no all-caps display headlines
except short HUD labels; max line length 68ch; never more than one italic
accent word per title; tabular numerals for all metrics.

## 3. Spacing, grid & layout

- Base unit 4px: `4, 8, 12, 16, 24, 32, 48, 64, 96, 128`.
- Container max width **1320px**; page gutters 20px mobile, 48px desktop.
- 12-column grid desktop, 4-column mobile; 24–32px gaps.
- Section vertical rhythm: 64–96px mobile, 128px desktop.
- Hairline frame motif (`HudFrame`): 1px `--line-*` border + 8px corner ticks.
- Full-bleed colour blocks: paper → void → ember (CTA only).
- Mobile: bottom nav ≥44px targets, safe-area padding, no horizontal scroll.

## 4. Surfaces, radius, borders, shadows

- **Radius: 0px default** (inputs, buttons, cards, modals); `2px` max for
  chips/tags; `999px` only for status dots and avatars.
- Borders: 1px hairline (`--line-dark` / `--line-light`), never heavy.
- No glassmorphism/backdrop-blur on new surfaces; flat tone steps + hairlines.
- Allowed depth: one soft dark shadow for modals, low-opacity verdant/blue
  radial glow behind hero/3D scenes.
- Texture: subtle paper grain (2–4% opacity) on paper sections only.

## 5. Motion

| Token | Value | Use |
|---|---|---|
| `dur-micro` | `150ms` | Hover, focus, press |
| `dur-base` | `250ms` | Buttons, tabs, toggles |
| `dur-reveal` | `450ms` | Cards, lists, modal enter |
| `dur-scene` | `900ms` | Scroll scenes, hero assembly |
| `ease-swift` | `cubic-bezier(0.51, 0.01, 0.2, 1)` | Default state change |
| `ease-reveal` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Enter/reveal |
| `ease-cinematic` | `cubic-bezier(0.76, 0, 0.24, 1)` | Scene draw/width reveal |
| `ease-exit` | `cubic-bezier(0.16, 1, 0.3, 1)` | Exit/settle |

Signature motions (every one optional, reduced-motion safe):
- **Scroll scenes** on Home/login: 2–4 pinned viewport stages with a thin
  progress rail and numbered HUD label (`01 / FIELD OPERATIONS`).
- **Stagger reveals**: children rise 16px + fade, stagger 70ms.
- **Count-up metrics** with tabular mono numerals (once in view).
- **Line draw / frame draw**: blueprint strokes scaleX/scaleY over 450–800ms.
- **Ambient canvas**: slow starfield/canopy particles ≤30 fps, paused off-screen.
- **Micro**: arrow slides 4px on hover; button sweep; hairline brightens.

`prefers-reduced-motion: reduce` → no transforms, no loops, no parallax;
opacity-only ≤150ms. Never hide content behind animation.

## 6. Components (must ship with all states)

| Component | Notes |
|---|---|
| `Button` | `primary` (verdant bg, void text), `ember`, `outline` (hairline), `ghost`, `quiet`; sizes sm/md/lg; icon+label; loading spinner; disabled; focus-visible 2px ring |
| `Eyebrow` / `HudLabel` | Mono uppercase numbered label (`01 / SECTION`) |
| `HudFrame` / `Panel` | Hairline frame, corner ticks, optional header strip with mono meta |
| `StatBlock` | Large tabular number + mono caption + delta |
| `Field` / `Input` / `Select` / `Textarea` | 1px hairline, 0 radius, clear label, error + helper text, 44px min height |
| `Tabs` / `Chips` | Underline tabs; bordered chips with active = ember/verdant line |
| `DataTable` | Hairline rows, mono headers, hover/selected row state, empty/loading |
| `Modal` | Portal to body, hairline frame, backdrop `rgba(4,6,5,.72)`, Escape close, focus trap, aria-modal |
| `NavHeader` | Hairline top bar: logo left, links center, primary action right; mono meta |
| `BottomNav` | Mobile 44px targets, active verdant indicator |
| `Toast` | Bottom-right desktop / top mobile, hairline, mono meta |
| `Skeleton` | Flat tone block, no shimmer loop under reduced-motion |

## 7. Target fidelity & originality

Borrow the **system** (paper/ink/ember typography and data-ledger panels from
Sumslab; deep-space HUD, blueprint frames, pinned scenes from Endurosat), not
their copy or content. Every ATTS screen should feel hand-built for a tree
service field crew: fast to scan outdoors, legible in sunlight and dark, 44px
touch targets, honest data.

## 8. Do / Don't

**Do** — left-align editorial type; keep corners square; use one accent per
moment; use mono for meta and tabular numbers; alternate paper and void
blocks; give every interactive element hover/focus/active/disabled/loading;
test at 390×844.

**Don't** — add pill buttons (except status dots), rounded-3xl cards,
glassmorphism blur, generic purple/blue gradients, mega shadows, fake metrics,
infinite spinners, motion that blocks input, or more than two font families in
one region (display+body count as one family + mono).
