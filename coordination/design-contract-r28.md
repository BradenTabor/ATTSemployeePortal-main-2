# Design contract — round 28 (header regression fix verification, forms card, blueprint demotion/hover, dock clearance, mobile menu shortcuts)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round26-feedback.md.
Ownership: forms-r28 = Forms.tsx; chrome-r28 = index.css, ReturnButton.tsx, DashboardLayout.tsx; mobilemenu-r28 = SectionRail.tsx, AdminDashboard.tsx.
Invariants: CANOPY/ORBITAL; ember #FF3D00 ONLY solid primary/active; blueprint outline/tint secondary (never solid competing fill); verdant status dots only; square corners except CTA leaf (primary) / tab (secondary) — no pill; one paper token; ink ticks; hover/active states clearly visible but restrained; preserve hooks/ids/aria/handlers/routes; reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
