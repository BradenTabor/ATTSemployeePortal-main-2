# Round 17 feedback — after round 18 (shell loader, legible sign-in loading, announcements/profile, mobile admin, offline)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.75 / 5 — fail** (F2 **5**, F4 4, F7 4, F8 4, F1 4; F3 3, F5 3, F6 3)

## Root causes found this round
- Loading captures still show the full-screen "Opening your portal…" because the **static `index.html` pre-hydration boot splash** paints until React mounts (~230 KB bundle) — not React SessionOverlay. Fix index.html boot splash to a shell-shaped skeleton (header bar + route-agnostic content blocks, no centered full-screen card).
- Form-open capture hit a Google sign-in gate because Google Forms URLs contain `/forms/`; capture filter fixed to same-origin app paths only and verifies URL stays on app origin. Note: app form cards link out to Google Forms (`form.url` external), so in-app form-fill feedback must be an explicit external notice, not an internal page.

## Opus 5.6 polish notes
- Remove dark fade band slicing across Incidents/Requests cards on mobile admin (misplaced bottom-bar gradient) — keep a solid bar + padding instead.
- Offline disabled 'Sync Feed' still solid black / more prominent than enabled; match dashed muted disabled token used on profile.
- Merge duplicate mobile admin headers: '01 / At a glance' section bar + '01 / AT A GLANCE' eyebrow directly beneath.
- Standardise mono eyebrow size/tracking across admin, announcements, forms, profile.
- Profile header: reduce competition between 'My Profile' and 'Braden Tabor'; fill or shorten the empty lower half of the photo panel.
- Increase surface separation between dark panels and page bg on admin; darken small grey secondary text on paper surfaces.

## GPT Astra 6.3 remaining gaps
- F3: external form requirements must be explicit before launch; cannot demonstrate authenticated Google Form submission in-app (external Google auth) — add clear 'opens in Google Forms / may require Google sign-in' labels + offline availability guidance beside controls.
- F5: icon-only mobile controls need visible explanations/accessible names; keyboard traversal/dialog focus/reduced-motion sequence evidence.
- F6: loading evidence must show shell-preserving skeleton (boot splash fix) with timed transitions.

## Expansion note
- Forms are external Google Form links (no internal form-fill pages to restyle).
- Still pending: Settings, Safety Briefing (field-role login needed), admin subpages, role dashboards, performance/a11y pass.
