# Round 13 feedback — after round 14 (dock bar, offline overlay/colours, announcements, forms/profile states)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / 5 — fail** (F3 3, F4 3, F5 3, F6 3; F1/F2/F7/F8 = 4)

## Opus 5.6 polish notes (non-blocking)
- Unify the paper token: Announcements uses a yellower cream than the neutral paper on Forms, Profile and sign-in.
- Fix corner ticks on paper cards (they read as white notches against the dark page) — use ink-coloured ticks inside the edge like the sign-in panel.
- Tighten the Announcements filter panel: remove extra top padding, merge the sync control into the chip row, keep Sync Feed right-aligned when offline.
- Give the offline sign-in button a clear disabled treatment instead of full-strength orange while the notice says sign-in needs a connection.
- Mobile chip navigation: align admin tabs to the 20px page gutter and drop the Forms arrow buttons (or stop them covering the third chip).
- Remove visible rectangular tonal seams in the page background around admin/profile content columns.
- Refine raw headline formatting: 'Safety Briefing - Thursday, December 31, 2026 (4:00 AM)' and lowercase user name 'Braden tabor'.
- Two different papers appear; mono micro-labels overused; selected chips differ between Forms and Announcements (unify selected chip treatment).
- Opus confirms motion evidence (tree line draw, orbit rings, satellites, skeleton→value, reduced-motion complete) and D6 state coverage (focus, validation, error, offline, disabled, loading).

## GPT Astra 6.3 remaining gaps
- Demonstrate complete primary workflows (open a required form → submit → confirmation → daily completion count updates; profile update).
- Mobile category navigation: fully discoverable, no partially concealed labels; verify persistent bottom nav leaves all actions reachable.
- Add explicit empty, success and retry states; disable network-dependent actions while offline with clear recovery instructions.
- Capture keyboard navigation (menus/dialogs/task controls), accessible names for icon-only buttons, reduced-motion across multiple frames.
- Prefer route-specific loading placeholders that retain navigation; show continuous motion/interaction evidence.
- Show last-synced timestamps/offline availability guidance with cached dashboard metrics and external forms.
- Note: completed form submission evidence requires a safe non-production path (E2E project is empty; avoid writing fake data into production).

## Expansion queue
Safety Briefing, Settings, form-fill pages (JSA/DVIR/etc.), admin subpages, role dashboards (needs non-admin login/E2E schema), a11y/keyboard pass, performance pass, final full capture + both-grader approval, then deploy.
