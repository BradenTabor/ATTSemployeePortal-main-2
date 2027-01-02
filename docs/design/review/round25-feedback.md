# Round 25 feedback — mobile fold + novelty type/motion/CTA application

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.13 / 5 — FAIL** (only F3 = 3; F2 5, F8 5, rest 4)

Mobile 390×844 audit after round 26: admin's full 2×2 stats now visible above the 48px dock;
forms' first card fully visible; announcements' first card shows clean "Safety Briefing" title +
date meta (no raw/truncated string); sign-in form appears early. Novelty faces (Syne headings,
Instrument Serif italic accents, Unbounded numerals), motion utilities and CTA variants are live.

## Opus 5.6 critique — design-director correction accepted
- **CTA geometry is inconsistent** (leaf-cut + single rounded tab + pill + circular + square). Consolidate to: **primary = ember leaf**, **secondary/info = blueprint tab**, everything else square (48px dock controls can use leaf/tab). Remove pill from dock/shortcuts; keep only avatars circular.
- **Accent roles diluted**: green 'Add Template' / 'Add Location' buttons + solid orange/blue/green fills. Restore discipline: ember = primary action/active only; blueprint = information/sync/external only (and illustration); verdant = live/success status only. Primary Add buttons become ember leaf.
- Mobile Settings tab row: 'Preferences' touches its borders — use a 2×2 grid or scrollable row with >=8px padding.
- Mobile hero art on Admin/Contact/Team is cropped to fragments — show a whole deliberate emblem or remove; never a squashed strip/top-half.
- Desktop Forms hero: headline smaller than other pages; floating elements; gap above '10 OF 10 FORMS' — enlarge headline (Syne), align required-forms card to grid, close gap.
- Dock still slices content at fold; lighten/condense or consider desktop header placement (non-blocking).

## GPT Astra 6.3
- Only F3 = 3: complete field-worker workflow/form submission still unproven (external Google Forms / needs non-admin + safe non-prod write path). F1/F4/F5/F6/F7 = 4, F2/F8 = 5.

## Round 27 (discipline pass)
- cta consolidation + accent discipline + mobile Settings tabs + hero art + desktop Forms hero.
