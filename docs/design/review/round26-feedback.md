# Round 26 feedback — after round 27 (CTA discipline, mobile Settings/hero art, Forms desktop hero)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 3.75 / 5 — FAIL** (D4 3, D7 3; others 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.00 / 5 — FAIL** (only F3 = 3; F2 = 5)

## Regressions found (fixed immediately after capture)
- Mobile authenticated header broke after making the ATTS wordmark visible on mobile: 'ADMIN' overflowed to the edge, tagline wrapped, wordmark jammed at top. Fixed in InstrumentBar: 20px mobile gutter, compact ATTS wordmark with tagline hidden on mobile, shrink-proof role chip + truncate, auth tagline hidden below sm.
- Dual solid accents: orange + solid blueprint buttons competed as dual primary. Demote blueprint CTA to outline/tint (blueprint border + blueprint/10 hover), keeping ember as the only solid primary; strengthen hover/active states.

## Opus 5.6 polish notes (round 28)
- Forms desktop 'Today's required forms' card has a large dead area — fill with the required-form list/progress or reduce its height.
- Fixed dock slices content on contact/settings/team contacts — keep compact + sufficient scroll padding; no muddy band.
- Reserve orange for primary/active; blue = illustration/links/secondary outline (cta-blueprint demoted).
- Make hover/active states clearly visible (sign-in hover was nearly identical to rest).
- Square 'Close message' vs asymmetric CTAs minor; unify corner ticks; monospace overuse.

## GPT Astra 6.3
- F3 = 3: mobile admin Sections menu omits desktop Field Resources shortcuts (Forms, Announcements, etc.); still no completed field-worker form submission (external Google Forms / safe non-prod write path blocker). F1/F4/F5/F6/F7 = 4, F2/F8 = 5.

## Next
Fix header/forms card/dock/blueprint outline/mobile menu shortcuts, re-capture & grade; then resume expansion to JSA/DVIR wizard steps + admin subpages + role dashboards.
