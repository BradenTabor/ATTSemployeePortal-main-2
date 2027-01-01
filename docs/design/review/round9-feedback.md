# Round 9 feedback — admin + forms + profile + auth states (authenticated, private)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / 5 — fail** (F3 3, F4 3, F5 3, F6 3; F1/F2/F7/F8 = 4)

Opus now approves the current scope (auth + shell + admin + forms + profile).
Astra confirms F2 (auth) and F7 (honest data) at 4; remaining gaps are state/workflow/
accessibility evidence and a few polish notes.

## Top fixes (Opus 5.6 — non-blocking polish)
- Unify the selected chip style (forms filters use outline, inbox filters use solid fill) — choose one treatment everywhere.
- Add the edge fade used on the admin section nav to forms/inbox filter rows; let broadcast titles wrap to two lines so the date is readable.
- Use empty space in wide panels: restructure the single Mechanic Work Order card; add suggested forms / a line illustration to the 'No forms found' state.
- Carry more of the sign-in hero's depth into interior screens (stronger surface separation; replace the generic orbit on Profile with a tree/field-specific motif).
- Clean sign-in hero annotations so the leader line no longer crosses the 'UTILITY SPAN / 02' label and the large orbit arcs do not run behind body copy/feature list.
- Raise desktop secondary text (card descriptions, sidebar items, helper copy) to at least 14px and reduce the number of mono caps labels per card.

## Top fixes (GPT Astra 6.3)
- Demonstrate an end-to-end mobile field-worker flow from dashboard through form selection, completion, submission and confirmation (needs a safe non-production path so we do not write fake data into production).
- Provide coherent loading, disabled, offline, retry and success states for authentication, forms and profile updates.
- Improve mobile navigation discoverability with explicit overflow cues or an accessible section menu; prevent important broadcast titles from becoming indistinguishable through truncation.
- Increase secondary-text legibility, clarify icon-only actions, demonstrate keyboard focus progression, accessible dialogs and reduced-motion behavior.
- Capture interaction and loading sequences that establish responsive input, stable layout and uninterrupted task access during animation.

## Expansion queue
- Round 11 starts restyling Announcements (+ modal/pagination/expandable/avatar).
- Still pending after that: Safety Briefing, Settings, individual form-fill pages (JSA/DVIR/etc.), admin subpages, role dashboards (non-admin login/E2E schema needed), offline/loading/success state demonstrations, keyboard/a11y pass, performance pass, final full capture + both-grader approval, then deploy.
