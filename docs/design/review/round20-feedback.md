# Round 20 feedback — full state coverage, max-candidate 30

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.13 / 5 — PASS** (D1 5; D2–D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.00 / 5 — FAIL** (F2 5; F1/F4/F5/F6/F7/F8 4; **only F3 = 3**)

## Opus 5.6 polish notes
- Announcements loading transition: old shell skeleton ghosts through the new page skeleton (double-exposed header/card outlines) — remove the old skeleton before page skeleton appears; no crossfade overlap.
- Fixed bottom dock still slices form card titles/'Previous Updates' at 900px fold — shrink further or tighten forms hero so first row of cards is readable at 1440x900.
- Mobile forms filters stack into an uneven 3-row block pushing list to fold — condense to one horizontal chip row or a select.
- Admin hero has a muddy green-to-teal gradient — replace with deep-space near-black treatment used on sign-in.
- Add depth to in-app illustrations (dimensional / point-cloud tree) toward reference ambition.
- Use the empty centre of the desktop forms hero (e.g. today's required-form progress there instead of a separate banner).

## GPT Astra 6.3 — only F3 remains at 3
- F3 note: "Dashboard shortcuts, category filters and daily-form actions are visible, but the fixed bottom navigation obscures portions of the first form cards on both viewports, and no completed submission, opened broadcast or expanded mobile navigation is demonstrated."
- Capture harness now records: expanded mobile Sections menu (`mobile-admin-sections-open.jpg`), opened announcement detail modal (`desktop-announcements-open.jpg`), expanded admin disclosure (`desktop-admin-expanded.jpg`), keyboard-focus on admin.
- F3 also asks for full daily-form workflow (open → validation → submit → confirmation → updated count). App forms split: Forms hub cards link to external Google Forms (Google auth gate), while JSA/DVIR are internal wizard routes (`/forms/jsa`, `/dashboard/forms/dvir`) not yet restyled/captured. Full submit evidence needs a safe non-prod write path.

## Expansion queue
Settings, Safety Briefing (field-role login needed), internal form-fill pages (JSA/DVIR), admin subpages, role dashboards, performance/a11y pass, final both-grader pass, deploy.
