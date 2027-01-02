# Design contract — round 12 (forms/profile/admin polish + atmosphere seam)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round10-feedback.md.
Ownership: forms-profile-r12 = Forms.tsx, Profile.tsx; admin-r12 = AdminDashboard.tsx; shell-r12 = Understory.tsx, UnderstoryGL.tsx, DashboardLayout.tsx.
Invariants: CANOPY/ORBITAL tokens; square corners (dots/avatar circles only); hairline frames + ticks; ember #FF3D00 single signal; verdant live dots only; blueprint linework; danger errors; no glass/glow pills/lime; desktop body/secondary >=14px, meta mono >=11px, dark secondary >= rgba(224,222,215,0.72); preserve hooks/ids/aria/handlers/routes; prefers-reduced-motion; authoritative metrics immediate; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
