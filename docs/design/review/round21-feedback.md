# Round 21 feedback — full state coverage + expanded states captured

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.13 / 5 — PASS** (D1 5; D2–D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.13 / 5 — FAIL** (F2 5, F8 5; F1/F4/F5/F6/F7 4; **only F3 = 3**)

## Issues found this round
- Expanded/opened screenshots (mobile Sections menu, announcement detail modal, admin disclosure) exist but were cut by grader selection at 30 — priority now ranks open/expanded/modal shots right after canonical screens; next grade uses max-candidate 32.
- Redaction race: profile loading frame briefly showed an email before the settled view masked it — `shot()` now redacts, waits 140 ms, redacts again before capturing.
- Capture now also records announcements modal open → Escape → return-to-feed for desktop and mobile.

## Opus 5.6 polish notes (round 23 jobs)
- Forms desktop header: give title, form count and required-forms card clearer separation; enlarge/brighten faint tree or remove it. Reduce form-card metadata repetition (category subtitle + tag + 'Ext' + 'New tab' + Google Forms note) so more cards fit, especially mobile. Replace native-looking chevron on mobile category select with system icon + proper padding. Remove forward arrow from 'Unavailable' offline cards. Keep mobile tree/signature visual.
- Announcements: grey-green panels are flatter/muddier than near-black admin surfaces — bring closer to admin's near-black family; add a signature visual/motion moment.
- Admin: keep a cropped visible tree in the mobile hero (currently disappears); reduce uneven dead space below stat labels.
- Profile: 'Braden Tabor' title drops the serif pairing — add Fraunces italic accent for consistency; sidebar/form-card metadata text slightly small.
- Dark skeletons/forms tree barely visible — raise contrast.

## GPT Astra 6.3 — only F3 remains at 3
- F3: "no employee-role dashboard, completed form, submission confirmation or opened broadcast demonstrates an end-to-end field-worker task."
- Opened broadcast + mobile Sections menu are now captured and will be graded. Employee-role dashboard and completed form submission need a non-admin test login / safe write path (external Google Forms gate, prod data safety).

## Expansion queue
JSA/DVIR internal wizard restyle + capture, Settings, Safety Briefing, admin subpages, role dashboards, perf/a11y pass, final both-grader pass, deploy.
