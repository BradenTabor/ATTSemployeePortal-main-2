# Round 18 feedback — after round 19 (boot skeleton, fade band, Sync Feed, admin header, external form notice, profile header)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / 5 — fail** (F1/F5/F8 = 4; F2/F3/F4/F6/F7 = 3)

## Root causes found
- **Solid-black disabled buttons on paper**: `disabled:!bg-void` / `bg-void` utility classes outrank the global `.canopy-disabled/:disabled` transparent rule on specificity (0,2,0 vs 0,1,1), so the offline 'Sign In' and 'Sync Feed' paint solid black. Remove `bg-void`/`disabled:!bg-void` from those disabled classes and let the unified transparent+dashed+muted rule apply; keep Forgot-password as a muted underlined LINK (not boxed).
- **Grader selection bug**: `spread(tops, cap)` evenly sampled (skipped) tops, dropping desktop-forms, home-error, home-validation and some states. Now uses `tops.slice(...)` with priority order: canonical screens → keyboard → empty → home states → loading → offline, at max-candidate 30.

## Opus 5.6 polish notes
- Unify disabled treatment everywhere (paper + dark): replace solid black offline 'Sign In', 'Forgot your password?' and 'Sync Feed' blocks with muted paper fill + dashed hairline; keep forgot-password styled as a link.
- Announcements loading state shows 'LIVE SYNCED' beside '0 of 0 loaded' — show syncing/loading label + placeholder count until data confirmed.
- Profile desktop header: add gutter between terrain illustration and black photo card; keep 'PROFILE PHOTO' label inside card padding.
- Standardize mono eyebrow size/tracking across screens (announcements larger than admin/profile/forms).
- Use the empty right half of the desktop 'Latest signal' card for metadata/actions or wider measure.
- Add fade or extra scroll padding above the fixed bottom bar so headings/list rows are not sliced mid-glyph.
- Dark panels still close in value to background; admin hero tree gone on mobile (intentional but note).

## GPT Astra 6.3 remaining gaps
- Admin and profile loading captures are near-black / illegible — raise skeleton contrast (boot splash + SessionOverlay) so loading clearly shows structure.
- Announcements loading status bug above; offline dashboard metrics need freshness indicator.
- Reject-credential / failed-submission / retry / successful profile update states; full form workflow (external Google Forms cannot be completed in-app — explain clearly).
- Keyboard traversal through menus/dialogs with focus return; dialog focus evidence; runtime timing/console checks.

## Expansion queue
Settings, Safety Briefing (field-role login needed), admin subpages, role dashboards, performance/a11y pass, final both-grader pass, deploy.
