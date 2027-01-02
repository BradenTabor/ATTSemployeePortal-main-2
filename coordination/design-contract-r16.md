# Design contract — round 16 (offline sign-in, forms rhythm/mobile cues, admin rail/headline, announcements hero/tree)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round14-feedback.md.
Ownership: auth-r16 = AuthForm.tsx, useAuthForm.ts; forms-profile-r16 = Forms.tsx, Profile.tsx; admin-r16 = AdminDashboard.tsx; announcements-r16 = Announcements.tsx.
Invariants: CANOPY/ORBITAL; one paper token; ink ticks inside paper edges; square corners; hairline frames; ember #FF3D00 single signal; unified selected chips (ember border + ember text + ember/10 tint); verdant live dots only; blueprint linework; no rounded pills/glow/lime; desktop body/secondary >=14px, mono meta >=11px, dark secondary >= rgba(224,222,215,0.72), contrast >= 4.5:1 for small text; preserve hooks/ids/aria/handlers/routes; prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
