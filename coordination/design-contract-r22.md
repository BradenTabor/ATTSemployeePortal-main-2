# Design contract — round 22 (announcements skeleton overlap, forms mobile filters/hero, admin hero deep-space)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round20-feedback.md.
Ownership: announcements-r22 = Announcements.tsx, SessionOverlay.tsx; forms-r22 = Forms.tsx; admin-r22 = AdminDashboard.tsx.
Invariants: CANOPY/ORBITAL; one clean loading skeleton at a time (no overlapping ghost layers); square corners; hairline; ember #FF3D00 single signal; one paper token; ink ticks; selected chips ember border+text+tint; deep-space near-black hero (no muddy green-teal gradient); desktop body/secondary >=14px contrast >=4.5:1; preserve hooks/ids/aria/handlers/routes; prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
