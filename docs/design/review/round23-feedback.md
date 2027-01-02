# Round 23 feedback — expanded to 7 screens (Settings, Contact, Team Contacts added)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.13 / 5 — PASS** (D1 5; D2–D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.00 / 5 — FAIL** (only F3 = 3; F2 5, F1/F4/F5/F6/F7/F8 4)

Opus approves all 7 screens; Astra still requires a completed form submission/confirmation
evidence (blocked: Forms hub is external Google Forms; internal JSA/DVIR need safe non-prod write path).

## Opus 5.6 polish notes (round 25)
- Contact/Team Contacts heroes leave large empty right halves pushing contacts to fold — compact hero or fill right with purposeful art/data.
- Mobile admin + announcements tree lines run behind heading/body copy — move, crop or dim further.
- Unify the paper surface to ONE token across Forms, Profile, Contact, Settings, Team (currently cooler vs creamier); replace glowing green initials avatars in Team Contacts with flat system-styled avatars.
- Soften/remove the black gradient above the bottom dock where it crosses paper cards (muddy band, half-cut text) — solid bar + padding.
- Standardize: mono eyebrow on Profile ('01 / My Profile'), one corner-tick rule (2 vs 4 corners), stop 'FIELD / 01' wrapping on mobile.
- Give Forms and Profile a visible loading treatment matching the announcements skeleton; refine skeleton to mirror final layout.

## GPT Astra 6.3 notes
- F3 (3): needs end-to-end form completion (open → enter → submit → confirmation → count update) and request submission recovery; mobile dashboard tree crosses body text; clarify dashboard team count (33) vs directory (31) scope; capture keyboard traversal through sections menu/announcement dialog + sequential reduced-motion frames.

## Round 25
Polish above + shared JSA/DVIR form chrome (JsaWizard, FormViewport, ValidationSummary, DraftRecoveryModal, FormSuccessCelebration, SmartDefaultsPanel) restyled so internal forms can be captured next.
