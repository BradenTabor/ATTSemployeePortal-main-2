# Design contract — round 9 (motion, artwork, surfaces, forms/profile layout, states)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round7-feedback.md.
Ownership: admin-r9 = AdminDashboard.tsx, AdminKpiBand.tsx; forms-profile-r9 = Forms.tsx, Profile.tsx; shell-r9 = Understory.tsx, UnderstoryGL.tsx, DashboardLayout.tsx, InstrumentBar.tsx, SectionRail.tsx.
Invariants: CANOPY/ORBITAL tokens; square corners (dots/avatar circles only); hairline frames + 8px ticks; ember #FF3D00 single signal accent; verdant live dots only; blueprint linework; danger errors; no glass/glow/lime/pills; meta >=11px, body >=13px, secondary dark text >= rgba(224,222,215,0.72), placeholders >=0.55; preserve all hooks/ids/aria/handlers/routes; respects prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
