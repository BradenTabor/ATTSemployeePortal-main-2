# Design contract — round 26 (mobile fold perfection + novelty type/motion/CTA application)

Spec: docs/design/design-system.md + docs/design/tokens.json + docs/design/improvement-ideas-r26.md. Feedback: docs/design/review/round23-feedback.md.
Ownership: mobile-admin-r26 = AdminDashboard.tsx, AdminKpiBand.tsx, SectionRail.tsx; mobile-forms-profile-r26 = Forms.tsx, Profile.tsx; mobile-content-r26 = Announcements.tsx, Settings.tsx, Contact.tsx, TeamContacts.tsx; mobile-auth-chrome-r26 = home/AuthForm.tsx, home/AuthBrandPanel.tsx, home/AuthShell.tsx, ReturnButton.tsx, DashboardLayout.tsx.

## New foundation classes available in src/index.css (already committed)
- Type: `.type-novel` (Syne, display headings), `.type-editorial-alt` (Instrument Serif italic, ONE accent word), `.type-numeric` (Unbounded, big stat numerals). Keep `.type-display`/`.type-editorial` where appropriate; never apply novelty to body copy/small labels.
- Motion: `.anim-ink-in` (heading/card rise, starts opacity .84), `.anim-stagger` (container), `.anim-float-slow`, `.anim-orbit-slow`, `.anim-orbit-rev`, `.anim-lift` (hover), `.anim-glint` (CTA hover sweep), `.anim-underline-draw` (links/tabs), `.anim-tick-draw`. All disabled by prefers-reduced-motion.
- CTA colours: `.cta-ember` (primary), `.cta-blueprint` (info/sync/external), `.cta-verdant` (confirm/add/success), `.cta-paper` (utility), `.cta-ink` (utility inverse). Shapes: `.cta-shape-tab`, `.cta-shape-leaf`, `.cta-shape-pill` (border-radius only — focus ring stays visible).
- CTA rules: ONE ember primary per view; colour meaning consistent; keep min 44px targets; text contrast must stay >=4.5:1; never use ember solid for selected chips/toggles (those keep ember border + tint).

## Mobile fold rules (390x844) — mandatory, verified by screenshots
- Header 56px + slim bottom dock (target 48px + safe area; mobile-auth-chrome job owns dock height) must leave content readable; compact each mobile hero so the FIRST meaningful content is fully visible above the dock at scroll 0, ideally with zero scrolling needed to start the primary task.
- Keep a deliberate cropped motif (tree/contour/orbit) but small (<=110px tall) and NEVER crossing text; fade/dim lines in text zones.
- Maintain 44px touch targets, no horizontal overflow, text >=13px (inputs 16px iOS), square corners except CTA shape variants.

## Invariants
CANOPY/ORBITAL palette; one paper token; ink ticks inside paper; ember single signal except deliberate CTA variants; no glow/glass/lime; main content visible on first paint (no opacity-0 mounts); preserve all hooks/ids/aria/handlers/routes; reduced-motion safe; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
