# Round 19 feedback — full state coverage at max-candidate 30

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.88 / 5 — fail** (F2 5; F4/F5/F7/F8 4; F3 3, F6 3)

## Root cause found: profile "loading" near-black
- `Profile.tsx` motion container starts at `opacity: 0, y: 12`; at the 180 ms loading capture the whole page is ~invisible, reading as a black frame. Change entrance to start visible (opacity 1, subtle translate only) so the first paint is legible; keep reduced-motion static.

## Opus 5.6 polish notes
- Mobile forms chip rail: left fade obscures the selected 'All 10' chip at scroll start — show fade only on the side with hidden content (scroll-aware).
- Dark surfaces sit close to page background (admin/announcements); darken secondary grey text on paper ('Safety AI', 'SIGN UP', helper copy).
- Fixed bottom bar still slices cards/'Previous Updates' at the fold — reduce its weight/height and add a small soft fade directly above + more scroll padding.
- Anchor the floating '10 OF 10 FORMS' label to the heading/search row.
- Use the empty space beneath the admin sidebar; bring more sign-in-scale immersion to an inner page.

## GPT Astra 6.3 remaining gaps
- F3: mobile categories run beyond viewport (needs accessible selector or wrap); no completed form submission/profile update (external Google Forms cannot complete in-app).
- F6: nearly invisible profile loading frame + lack of interaction timing evidence; route transitions unverified.
- F5: semantic landmarks/dialog keyboard behavior/actual motion suppression unverified (captures only).
- F7: offline daily-form freshness not explained.

## Expansion queue
Settings, Safety Briefing (field-role login needed), admin subpages, role dashboards, performance/a11y runtime pass, final both-grader pass, deploy.
