# Round 15 feedback — canonical screen selection restored + keyboard/form/open capture prep

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.25 / 5 — PASS** (D1 5, D2 5, D3–D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.88 / 5 — fail** (F3 3, F6 3; F1/F2/F4/F5/F7 = 4, F8 = 5)

## Opus 5.6 polish notes
- Stop the fixed bottom dock from visually slicing content: add a fade or scrim above it, reduce its height on desktop, confirm sufficient scroll padding at end of each page.
- Unify focus and disabled treatments: one square-cornered focus ring (paper + dark variants), one disabled style instead of solid black (sign-in), grey (Sync Feed) and dashed (profile).
- Raise inner-page illustrations on announcements/profile/forms to the depth, glow and motion of the sign-in tree.
- Tighten announcements header/toolbar on desktop: put search, filters and sync on one row and use the empty hero centre.
- Flatten the profile page: remove the card-within-card paper header (full-width band or top section of the parent panel).
- Mobile admin: give the tree a deliberate visible crop (like mobile sign-in) or remove it — currently a faint smudge; tabs still cut off at '03 NA'.
- Loader has a green progress bar outside the accent logic; small orange-on-maroon active labels are weak contrast.

## GPT Astra 6.3 remaining gaps
- F3: no capture demonstrates opening, completing and submitting a required form or resolving a request on desktop/mobile (and no completed submission → updated completion count). Needs a safe non-prod write path to demonstrate honestly.
- F6: route loading shows identical full-screen panels; navigation not retained during loading; need timed transitions/interaction evidence.
- (New) capture now opens the first internal form from /forms and screenshots it without submitting; route-loading skeleton work planned.

## Notes
- Canonical screen shots restored to grader selection (desktop-admin/forms/profile/home/announcements + mobile) ahead of state shots; keyboard-focus capture added.
- Expansion queue still open: Settings, Safety Briefing (admin role redirects — needs field-role login), form-fill pages, admin subpages, role dashboards, performance/a11y pass.
