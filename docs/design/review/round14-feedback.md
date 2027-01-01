# Round 14 feedback — after round 15 (paper/tick unification, filters, offline sign-in, chrome)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.13 / 5 — PASS** (D1 **5**, D2–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / 5 — fail** (F3 3, F4 3, F5 3, F6 3; F1/F2/F7/F8 = 4)

## Opus 5.6 polish notes
- Rework the offline sign-in state: merge duplicated offline copy into one sentence, keep 'Forgot your password?' as a muted link (not a heavy dark block), and make the disabled Sign In clearly lighter than an active primary button.
- On mobile forms, remove the visible 'Swipe or scroll… Use Tab to reach each filter' text (keep it for screen readers only); rely on a clear edge fade + partial chip.
- Add an edge fade or cleaner peek to the mobile admin tab rail so the third tab does not cut off hard at '0'.
- Loosen the vertical rhythm on the forms page between the search panel, category chips, required-forms strip and first section header.
- Shorten generated briefing headlines by moving date/time to metadata; normalise the casing of 'Braden tabor' on profile.
- Raise the secondary tree illustrations on announcements/forms/profile to the depth of the sign-in/admin versions, or vary the motif per screen.
- Announcements hero leaves a large dead centre on desktop (fill meaningfully or reduce height); small orange text on the pale 'All broadcasts' chip is low contrast; dark panels sit close to background value.

## GPT Astra 6.3 remaining gaps
- Demonstrate complete mobile + desktop task flows from dashboard entry through form submission, confirmation and updated completion counts (needs a safe non-production path).
- Add and capture empty search results, successful saves, submission progress and recoverable task failures; explain offline availability for forms/dashboard and identify stale metrics.
- Improve mobile dashboard navigation discoverability (partially clipped tab) with a clear overflow affordance; capture keyboard navigation and focused controls.
- Capture route transitions/interactions during loading and sequential reduced-motion frames; keep route-specific loading placeholders.
- Remove redundant offline sign-in instructions and normalize displayed profile names across screens.

## Notes
- Grader selection now prioritises canonical desktop/mobile screen shots before state shots so loading/offline captures cannot crowd out the main screens (earlier round omitted desktop-admin/forms/profile topped shots from the graded set).
- Capture harness now adds a keyboard-focus capture on /admin.
- Next expansion: Settings, Safety Briefing, form-fill pages, admin subpages, role dashboards (non-admin login/E2E schema needed).
