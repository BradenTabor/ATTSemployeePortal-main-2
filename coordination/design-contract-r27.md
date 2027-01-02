# Design contract — round 27 (CTA discipline, accent roles, mobile Settings tabs/hero art, desktop Forms hero)

Spec: docs/design/design-system.md + docs/design/tokens.json + docs/design/improvement-ideas-r26.md. Feedback: docs/design/review/round25-feedback.md.
Ownership: chrome-cta-r27 = ReturnButton.tsx, ManualAwardsShell.tsx, CollectPointsButton.tsx, index.css; forms-admin-r27 = Forms.tsx, AdminDashboard.tsx; settings-contact-r27 = Settings.tsx, Contact.tsx, TeamContacts.tsx.

## CTA system (consolidated — enforced this round)
- **Primary = `cta-ember cta-shape-leaf`** (one per view; main action: Sign In, Update personal info, Add Template/Add Location, primary admin action).
- **Secondary/info = `cta-blueprint cta-shape-tab`** (info/sync/external links: View daily forms, Sync Feed, Email contact, Change Photo, dock gift shortcuts).
- **Utility = square or `cta-shape-tab` with ink/paper/outline** (Back, Remove, Cancel).
- **Remove all `cta-shape-pill` usage** from buttons/shortcuts; only avatars/status dots/icon circles may be round. Keep `.cta-shape-leaf` and `.cta-shape-tab` only as shape classes (remove `.cta-shape-pill` from index.css).
- **Accent roles**: ember = primary action / active state; blueprint = information, sync, external + illustration; verdant = live/success status ONLY (never solid CTA fill; recolor green Add buttons to ember leaf). No green buttons.

## Fixes
- Settings mobile tab row: 2x2 grid or scrollable row with >=8px horizontal padding; 'Preferences' must not touch borders.
- Admin/Contact/Team Contacts mobile hero art: show a whole deliberate emblem (e.g. 44-64px full conifer/contour icon in a corner) or remove entirely — never a cropped fragment/squashed strip or lines crossing text.
- Forms desktop hero: enlarge headline to match other page heroes (Syne/`.type-novel`, ~56-64px), align the required-forms card to the grid, close the gap above '10 OF 10 FORMS'; keep mobile fold intact.
- Keep mobile fold gains: admin 2x2 stats above dock, forms first card visible, announcements title/date visible, auth form early; 48px dock; 44px targets; no overflow; first-paint visible.

## Invariants
CANOPY/ORBITAL palette; one paper token; ink ticks; no glow/glass/lime; preserve hooks/ids/aria/handlers/routes; reduced-motion safe; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
