# Design contract — round 19 (boot splash skeleton, remove fade band, Sync Feed disabled, admin duplicate header, external form notice, profile header)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round17-feedback.md.
Ownership: boot-r19 = index.html; chrome-r19 = DashboardLayout.tsx, ReturnButton.tsx; admin-r19 = AdminDashboard.tsx; offline-r19 = OfflineModeBanner.tsx; forms-profile-r19 = Forms.tsx, Profile.tsx.
Invariants: CANOPY/ORBITAL; boot splash must be a shell-shaped skeleton (top brand bar + hairline + content blocks, NO full-screen centered card); square corners; hairline; ember #FF3D00 single signal; unified dashed muted disabled style on all surfaces; one paper token; ink ticks; selected chips ember border+text+tint; desktop body/secondary >=14px, paper secondary darkened for contrast; preserve hooks/ids/aria/handlers/routes; prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
