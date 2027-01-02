# Design contract — round 7 (Forms hub + Profile + Certifications)

Coordinator-owned shared contract. Every job includes this file in `context`.
Authoritative spec: `docs/design/design-system.md` + `docs/design/tokens.json`.
Also read `docs/design/review/round5-admin-feedback.md` for grader expectations
(states, contrast, square language, single ember signal, mobile).

## Output ownership (one owner per file)

| file | owner job |
|---|---|
| `src/pages/forms/Forms.tsx` | forms-r7 |
| `src/components/AdaptiveCardWrapper.tsx` | forms-r7 |
| `src/components/forms/JsaTypePicker.tsx` | forms-r7 |
| `src/pages/Profile.tsx` | profile-r7 |
| `src/components/profile/AvatarUpload.tsx` | profile-r7 |
| `src/components/profile/MyCertificationsSection.tsx` | certs-r7 |

Do not touch admin/shell/auth files, design primitives, index.css or tailwind.

## Visual invariants

- CANOPY / ORBITAL: dark void + surface-1/2 panels with 1px hairline borders
  `rgba(224,222,215,.14)`, 8px corner ticks, **square corners 0px** (only status
  dots/avatar circles are round), no `rounded-xl/2xl/leaf`, no glass blur, no
  neon/glow shadows. Warm paper `#EFEEEA` panels allowed for reading/doc blocks.
- **Single signal accent on dark: ember `#FF3D00` for active / primary / selected.**
  Verdant `#3DDC84` only for live/success dots or completion; blueprint `#00A1FF`
  only for technical/data linework; danger `#E5484D` only for errors. Remove
  emerald/white-alpha legacy palette classes inside owned files.
- Type: Bricolage display with tight tracking + Fraunces italic accent word;
  Martian Mono uppercase meta >= 11px (tracked); body/helper >= 12–13px; secondary
  dark text >= `rgba(224,222,215,0.72)`; placeholders >= 0.55; tabular numbers.
- Motion: restrained 150–600ms eased transitions, stagger reveals, count-ups;
  `prefers-reduced-motion` static; no janky layout shifts.

## Functional / UX invariants

- Forms: keep `formsCatalog`, all routes/external links, search + category filter
  behavior, `#forms-search` id/label, JSA type picker modal, compliance status
  query, DashboardLayout, all aria labels/text. Add clear states where missing:
  selected category styling, empty-search state with reset, clear-search button,
  loading/error handling for compliance status, 44px targets, keyboard-friendly.
- Profile: keep all hooks/data/submit handlers (avatar upload, profile edit,
  notification prefs, cert queries, sign-out nav), sections, aria labels.
- `AvatarUpload`: keep upload/remove/preview handlers and accessibility.
- `MyCertificationsSection`: keep cert data/hooks/status logic and links.
- Performance: avoid heavy blur/box-shadow, lazy/efficient lists, respect
  reduced motion; keep bundle check green.

## Gates

`bash scripts/design/check.sh typecheck|lint|unit|build` must all pass.
