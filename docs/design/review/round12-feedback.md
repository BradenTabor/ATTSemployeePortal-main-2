# Round 12 feedback — full authenticated set with loading/offline states (private)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 overall / fail** (D2 5, D1/D3/D5/D6/D7/D8 = 4, **D4 = 3**)
- **GPT Astra 6.3 (functionality F1–F8): 3.50 / fail** (F3/F4/F5/F6 = 3; F1/F2/F7/F8 = 4)

## Opus 5.6 — why D4 dropped to 3
- On desktop the floating BACK/ADMIN buttons, clock and gift buttons sit on the 'Safety Briefing' headline and body copy; dock them in a solid bar as on mobile, or move them into the header/page gutter.
- The floating OFFLINE toast covers the Receipts card text ('Finance & Procurement') and crowds sign-in footer; the header chip and inline notices already communicate offline — remove/relocate it.
- Remove or restrict the desktop bottom gradient fade: it turns paper form cards muddy grey and dims announcement text.
- Unify offline colours (red dot + yellow square currently) and stop the green avatar presence dot from showing while offline.
- Bring more warm paper surfaces into admin, announcements and profile so Sumslab influence carries past sign-in/forms.
- Raise contrast of the announcements hero tree line art (or give it the glow treatment of forms/profile).

## Astra 6.3 remaining gaps
- Offline profile actions still appear enabled; offline badge obscures form content; no task-success states.
- Mobile category controls partially clipped; no completed submission/profile-edit flow shown.
- Faint secondary text, icon-only navigation, keyboard operation/semantics/reduced-motion unverified.
- Identical full-screen loading panels across routes hide real latency/smoothness/input responsiveness.

## Expansion queue
Safety Briefing, Settings, form-fill pages (JSA/DVIR/equipment/near-miss/RTO), admin subpages, role dashboards (non-admin login/E2E schema still needed), then a11y/keyboard and performance passes; final full capture requiring both graders pass everything before deploy.
