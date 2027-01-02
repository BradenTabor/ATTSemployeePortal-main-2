# Round 10 feedback — admin + forms + profile + announcements (authenticated, private)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.63 / 5 — fail** (F3 3, F4 3, F5 3, F6 3; F1/F2/F7 = 4, F8 = 5)

Announcements is now included in capture and matches the system (Astra F8=5).

## Opus 5.6 polish notes (non-blocking)
- Reduce desktop forms hero height so at least the first row of form cards is visible at 1440x900.
- Remove the visible rectangular mask edge where the content column cuts off the ambient grid/glow (x≈1380 and below the forms list) — feather it or extend the background evenly.
- Raise inner-page tree illustrations closer to sign-in quality (glow, depth, brighter strokes on admin, forms, profile).
- Move/further fade the mobile admin tree so it no longer runs behind the 'Welcome back,' headline.
- Align forms filter chips to the page's left grid edge; give 'Today's required forms' bar real status content or shrink it.
- Merge the duplicate 'Change' and 'Change Photo' controls on profile into one action.
- Minor: dark panels barely separate from background; hover capture shows little change; focus ring color differs between black and orange.

## GPT Astra 6.3 remaining gaps
- F3: no completed field-worker submission shown; mobile category strip conceals additional options.
- F4: loading, offline, disabled and success states remain unevidenced (capture harness now adds per-route loading + offline shots).
- F5: small muted text, icon-only footer controls, accessible names, keyboard operation and motion suppression unverified.
- F6: stills can't establish frame pacing, input responsiveness, route transitions.

## Still pending expansion
Safety Briefing, Settings, form-fill pages (JSA/DVIR/etc.), admin subpages, role dashboards (needs non-admin login or E2E schema), full workflow evidence, keyboard/a11y pass, performance pass, final full capture + both graders passing, then deploy.
