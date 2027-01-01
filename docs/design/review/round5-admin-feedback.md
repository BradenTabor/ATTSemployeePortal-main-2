# Round 5 feedback — app shell + admin dashboard (authenticated capture)

Captured privately with the owner's account; screenshots are not committed.
Scores from both independent graders (round 5):

- **Opus 5.6 (design D1–D8): 3.38 / 5 — fail** (D1 4, D2 4, D3 3, D4 3, D5 3, D6 3, D7 3, D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.00 / 5 — fail** (F1 3, F2 3, F3 3, F4 2, F5 2, F6 3, F7 4, F8 4)

## Top fixes (Opus 5.6)
- Stop the floating MAIN pill and gift button covering content on mobile: move them into a docked bottom bar with reserved safe-area padding, and clear the gift button from the card edge on desktop.
- Auto-scroll the mobile section tabs so the active section is always visible and highlighted, and add an edge fade to signal more tabs.
- Reduce competing accents: choose one signal colour for primary actions across sign-in and admin, keep red for alerts only, and remove the lime variant.
- Raise push and incident microcopy to at least 12–13px and lift helper text, counters, placeholders and disabled labels to WCAG AA contrast.
- Rebalance the Broadcast and Inbox layouts: fill or equalise the void under "Create announcement", let a single message span the panel, and end the log on a full row or with a fade and "View all" link.
- Rebuild the push form and Safety Incidents on the shared primitives: clear selected states for category, priority and audience, a visible disabled button container, and one frame instead of three nested borders.

## Top fixes (GPT Astra 6.3)
- Prevent the mobile Main and gift controls from covering cards, messages and form content by reserving space or consolidating them into a dedicated navigation bar.
- Increase contrast and legibility of notification placeholders, character counters, delivery instructions and incident metadata; demonstrate visible keyboard focus and reduced-motion behavior.
- Provide coherent loading, validation, error, offline, retry and success states for authentication, announcements, inbox actions and push notifications.
- Keep the active mobile section tab visible during scrolling and make additional tabs, role cards and inbox filters discoverable without ambiguous clipping.
- Capture mobile sign-in and complete representative field-worker and administrator workflows through confirmation, including notification audience and priority selection.
- Provide candidate motion frames and route-loading evidence to assess responsiveness, layout stability and whether transitions block interaction.
