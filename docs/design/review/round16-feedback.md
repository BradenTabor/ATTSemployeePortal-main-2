# Round 16 feedback — after round 17 (route loading, focus/disabled, dock, mobile menu, announcements, profile)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 3.88 / 5 — fail** (D1–D5 4, **D6 3**, D7 4, D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.38 / 5 — fail** (F1 4, F2 3, F3 3, F4 3, F5 3, F6 3, F7 4, F8 4)

## Regressions found (root causes)
- **Sign-in loading state washed out**: D6=3 / Astra F2=3 — while loading, tabs/fields/'Signing in…' button nearly vanish. Likely global disabled CSS / `canopy-disabled` applied during loading, ghosting borders/values/button. Loading must keep field borders, entered values and tabs legible, and show 'Signing in…' on a solid ink or ember button with a visible spinner.
- **Loader still full-screen "Opening your portal…"** on admin/announcements/forms: the 180ms loading capture shows the initial session-restore overlay (`SessionOverlay`), not a route-shaped skeleton. Replace with shell-shaped skeleton preserving header/nav.
- **Form-open capture opened a Google sign-in page** (external form link) — hurts F3/F8. Capture now restricted to internal `/forms/` links only; do not follow external Google Forms.

## Opus 5.6 remaining fixes
- Unified disabled token for paper + dark surfaces; apply to offline 'Sync Feed' so it keeps a visible border/readable label like the dashed profile buttons (not ghosted).
- Route-specific loading skeletons that preserve header/layout (see above).
- Remove duplicate Safety Briefing title on announcements (header panel + card show same title in one viewport) — make header a compact summary or use a different item.
- Tighten desktop profile header: fill or reduce the empty centre and enlarge the illustration.
- Reduce sticky chrome on mobile admin; add fade/scroll padding above bottom bar so cards aren't cut abruptly; second stat row currently hidden behind bar.

## GPT Astra 6.3 remaining fixes
- Restore readable contrast for signing-in message, spinner, disabled fields/tabs.
- Offline availability guidance for forms/dashboard actions; distinguish cached content vs actions needing connectivity; freshness timestamp for offline dashboard metrics.
- Capture empty results, successful saves/submissions, recovery after reconnect; keyboard traversal, accessible names, dialog focus handling, reduced-motion sequence.
- Verify route loading duration/input responsiveness with timed interaction captures; retain usable navigation during loading.
- Note: full required-form submission evidence still needs a safe non-prod write path; external Google Forms require separate Google auth and are not in-app completion.

## Expansion queue (still open)
Settings, Safety Briefing (admin redirects; needs field-role login), form-fill pages (internal ones), admin subpages, role dashboards, performance/a11y pass, final both-grader pass, then deploy.
