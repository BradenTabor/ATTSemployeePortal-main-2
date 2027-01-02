# Design contract — round 10 (sticky offsets, mobile hero, forms hero, paper ticks, honest counts)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round8-feedback.md.
Ownership: shell-r10 = InstrumentBar.tsx, DashboardLayout.tsx, SectionRail.tsx; admin-r10 = AdminDashboard.tsx, AdminKpiBand.tsx; forms-profile-r10 = Forms.tsx, Profile.tsx.
Invariants: CANOPY/ORBITAL tokens; square corners (dots/avatar circles only); hairline frames + 8px ticks (ink ticks on paper, bone ticks on dark); ember #FF3D00 single signal; verdant live dots only; blueprint linework; danger errors; no glass/glow/lime/pills; meta >=11px, body >=13px, secondary dark >= rgba(224,222,215,0.72); preserve hooks/ids/aria/handlers/routes; prefers-reduced-motion; NO animated intermediate numbers for real metrics (show authoritative values immediately); gates = bash scripts/design/check.sh typecheck|lint|unit|build.
