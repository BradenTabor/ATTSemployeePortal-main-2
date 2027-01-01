# Round 7 feedback — admin + forms + profile (after round 8 fixes, authenticated, private)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 3.75 / 5 — fail** (D1 4, D2 4, D3 4, D4 3, D5 3, D6 4, D7 4, D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.13 / 5 — fail** (F1 4, F2 3, F3 3, F4 1, F5 3, F6 3, F7 4, F8 4)

## Top fixes (Opus 5.6)
- Make motion visible and provable: add stat count-ups, staggered section reveals and a slow orbit or line-draw on the admin tree, then capture frames from the start of load and during scroll so changes can be seen.
- Fix the admin hero artwork so the tree trunk and base are not cut off by the stat cards: scale/raise the illustration or reserve clear space above the card row.
- Rework the sticky forms filter bar with a fully opaque background, correct top offset and scroll padding so cards never appear sliced above/below it.
- Resolve sparse form rows: let one- and two-card categories span wider columns or use a horizontal card layout instead of leaving two-thirds of a row empty.
- Remove duplication/uneven spacing: show '10 OF 10 FORMS' once, balance the search panel's top padding, keep a single change-photo control on Profile.
- Increase separation between page and card surfaces; bring more of the sign-in blue glow into admin/forms/profile heroes; remove black content slabs visible in reduced-motion admin capture.

## Top fixes (GPT Astra 6.3)
- Implement and capture loading, empty, error, offline, disabled and success states for authentication, forms and dashboard data.
- Demonstrate a complete field-worker workflow from dashboard through form selection, validation, submission and confirmation on mobile and desktop (requires a non-prod/safe environment so we do not write fake data to production).
- Capture authentication validation, pending submission, invalid credentials, password recovery and successful entry states.
- Provide visible keyboard-focus treatments and captures, dialog focus handling, accessible names for icon-only controls.
- Reduce mobile forms introductory height so the first actionable form appears sooner; make additional dashboard navigation tabs more discoverable.
- Capture representative interactions/transitions (filtering, route changes) alongside reduced-motion equivalents.

## Still queued
- Safety Briefing, announcements, actual form-fill pages, settings, admin subpages, role dashboards (non-admin views need a safe test login or E2E schema), plus performance/a11y passes and final full capture + both-grader approval before deploy.
