# Round 11 feedback — admin + forms + profile + announcements + offline/loading states (private)

Captured privately with the owner's account; authenticated screenshots are not committed.
This round captured per-route loading + offline states in addition to all screens.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / 5 — fail** (F3 3, F4 3, F5 3, F6 3; F1/F2/F7/F8 = 4)

## Opus 5.6 polish notes (non-blocking)
- Restyle the 'You're offline' pill as a square, hairline-bordered system chip in the ink/orange palette; move it so it no longer crowds 'ATTS / PORTAL' on sign-in.
- Remove duplicated offline messaging (toast, header chip and inline banner together); change the avatar presence dot from green when the app is offline.
- Let the mobile announcement title wrap fully or shorten it by moving date/time to metadata so it no longer truncates at 'December 3...'.
- Shorten the mobile announcements search placeholder so it does not clip at 'author'.
- Reduce the visual weight of the fixed bottom bar on desktop, or add a fade + scroll padding so it does not slice through headings/cards.
- Replace the generic 'Opening your portal...' card on in-app routes with skeletons matching each screen's layout.
- News: announcements hero reads 'The crew brief.' and fits the system.

## GPT Astra 6.3 remaining gaps
- F3: mobile navigation conceals additional destinations; no completed form/profile-update workflow demonstrated.
- F4: offline screens retain apparently enabled network-dependent actions; no recovery/submission success states.
- F5: small secondary text, icon-only navigation, unverified keyboard operation/semantic labels/reduced-motion behavior.
- F6: full-screen loading captures don't evidence loading duration, interaction responsiveness or uninterrupted input.
- Needs: keyboard-navigation/dialog-focus captures, accessible names for icon-only controls, timed loading→content transitions, workflow demos.

## Expansion queue
- Safety Briefing, Settings, form-fill pages (JSA/DVIR/equipment/near-miss/RTO), admin subpages, role dashboards (non-admin login/E2E schema still needed for those roles), plus a11y/keyboard and performance passes, then final full capture + both graders passing before deploy.
