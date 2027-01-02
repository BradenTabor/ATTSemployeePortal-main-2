# Round 28 feedback — BOTH GRADERS PASS again ✅ (JSA steps restyled, menu/skeleton fixes)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.25 / 5 — PASS** (F2 5, F8 5; F1/F3/F4/F5/F6/F7 = 4)

Round 29 fixed the mobile Sections menu clipping + announcement skeleton height shift (F6 back to 4),
and F3 rose to 4 with the richer mobile menu/resources + opened announcement. JSA wizard steps are now
restyled in CANOPY / ORBITAL.

## Privacy fix applied
- Astra noted inconsistent masking of the profile email during loading vs settled. `capture-private.mjs` redaction now runs an in-page 70ms MutationObserver-style interval + masks attributes (`title/aria-label/placeholder/alt`) in addition to text/inputs, so async-loaded PII can never appear in a screenshot frame.

## Opus 5.6 polish notes (next)
- Mobile announcements hero tree overlaps divider/clips at card edge; mobile sign-in tree cropped at top — reposition/recompose.
- Blue outline still competes with orange on Forms/Sync Feed/View daily forms/email/gift — demote these to neutral paper/ink secondary buttons, keeping blueprint for illustration/informational cues only.
- Modal 'Close message' square button vs asymmetric CTA shape; Forms vs Announcements sibling link styling; phone vs email rows mismatch.
- Announcements feature card: duplicated timestamp + dead space in body/Published columns.
- Standardize page container widths/hero padding across forms/settings/profile/contacts; add breathing room above Forms header.
- Dock still hard-cuts content; soften or compact desktop dock.

## Next — expansion round 30
- DailyJSAForm page + TreeFellingJSAForm page, DVIRForm + DVIR components/SectionA, AdminOperationsHub + AdminRewards.
- Remaining after: other admin subpages, role dashboards (needs field-role login), final full-app capture + deploy.
