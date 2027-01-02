# Round 8 feedback — admin + forms + profile (after round 9 fixes, authenticated, private)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 3.75 / 5 — fail** (D4 3, D7 3; D1/D2/D3/D5/D6/D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.25 / 5 — fail** (F1 3, F3 3, F4 3, F5 3, F6 3, F7 3; F2 4, F8 4)

## Top fixes (Opus 5.6)
- Fix the mobile admin sticky section nav: offset it by the full header height so chips sit entirely below the header with readable labels while scrolling.
- Make the sticky header opaque and flush to the top of the viewport on desktop and mobile so stat cards / paper panels no longer show above it.
- Increase the desktop side rail's sticky top offset so the 'Command Canopy' label and '01 At a glance' row clear the header rule when scrolled.
- Recompose the forms hero so the tree illustration is not cut by the search field and '10 of 10 forms' label, raise its contrast, and widen/rebalance the headline to avoid the orphaned 'need'.
- Shorten the mobile admin hero (shrink illustration or place it behind the heading) so stat values are visible in the first 844 px.
- Correct corner ticks on paper cards (currently read as notched corners): use ink-coloured ticks like the sign-in panel, and apply the same treatment to profile link rows.

## Top fixes (GPT Astra 6.3)
- Correct mobile sticky-header offsets so section navigation remains fully visible/usable while scrolling.
- Reduce mobile dashboard introduction/illustration height so actionable metrics appear in the first viewport.
- Demonstrate a complete employee workflow on both devices, from finding a required form through submission and confirmation.
- Add and capture empty search results, offline and retry states, authentication failures, disabled controls and successful saves.
- Improve secondary-text contrast and provide accessible names for icon-only controls; verify keyboard navigation, focus order, dialog behavior and reduced motion.
- Display authoritative operational counts immediately or clearly distinguish animated intermediate values from actual data (the count-up made team count briefly read 20 before 33 — fix).

## Notes
- Opus now scores motion evidence at 4 (count-up, line-drawn tree, staggered cards, drifting orbits, reduced-motion still).
- Remaining rubric gaps are mostly sticky-layer offsets, mobile hero height, forms hero composition, corner-tick color, honest data display, and more interaction/state coverage (empty/retry/offline/success), plus expanded screen coverage (Safety Briefing, announcements, form-fill pages, settings, admin subpages, role dashboards).
