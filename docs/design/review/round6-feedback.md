# Round 6 feedback — admin + forms + profile (authenticated, private capture)

Captured privately with the owner's account; authenticated screenshots are not
committed. Both graders scored the captured round-6 set:

- **Opus 5.6 (design D1–D8): 3.63 / 5 — fail** (D1 4, D2 4, D3 4, D4 3, D5 3, D6 4, D7 3, D8 4)
- **GPT Astra 6.3 (functionality F1–F8): 3.13 / 5 — fail** (F1 4, F2 2, F3 3, F4 2, F5 3, F6 3, F7 4, F8 4)

Round-6 capture now includes desktop + mobile tiles for `/`, `/admin`, `/forms`,
`/profile`, admin motion frames, and a reduced-motion still. Grader selection was
fixed to always include each screen's top view, motion frames and the reduced-motion
still.

## Top fixes (Opus 5.6)
- Stop the floating BACK/MAIN/ADMIN dock and gift button from covering content: on mobile, move them into a solid full-width bottom bar with safe-area padding or hide them on scroll down, and add matching bottom padding to the page; on desktop, place them outside the content column.
- Remove the dead top band: content is clipped at a hard edge ~82px down on every scrolled view. Either put a real compact sticky header there or let content scroll to the viewport top, and pin the sticky filter and section bars flush so no card slivers show above them.
- Fix the ~550px void in the desktop "Create announcement" panel by embedding the composer inline, adding a latest-broadcast preview, or letting the panel size to its content instead of stretching to match the Broadcast log.
- Supply motion evidence for the next round: frames of the hero tree, count-ups, scroll reveals and card hovers, plus reduced-motion captures, and add any of these that are not yet built.
- Redesign the ON controls in Notifications as recognisable switches with distinct on/off states, so solid orange stays reserved for the single primary action.
- Bring the gift button into the system with a square bracketed hairline style and a palette colour instead of a round mint outline.
- Bring cosmic language to forms/profile (currently plain black with barely visible grid); signature motifs like admin.

## Top fixes (GPT Astra 6.3)
- Capture branded sign-in, invalid credentials, loading, recovery and successful authenticated entry on desktop and mobile.
- Implement and capture loading, offline, error, retry, disabled and successful submission states for primary workflows.
- Prevent sticky navigation and floating Back/Main/gift controls from covering form filters, card content, profile names and actionable controls, especially at 390px.
- Demonstrate complete field-worker workflows from dashboard through form selection, validation, submission and confirmation, including a non-admin role.
- Provide keyboard-focus and dialog captures, verify accessible names for icon-only controls, and demonstrate reduced-motion behavior.
- Supply representative motion frames and interaction evidence for loading, scrolling and navigation responsiveness.

## Carry-over (still open after round 6)
- Non-admin / field-worker role views still need capture and grading.
- Safety Briefing, role dashboards, announcements, forms themselves, admin subpages
  and the remaining app routes have not yet been restyled.
