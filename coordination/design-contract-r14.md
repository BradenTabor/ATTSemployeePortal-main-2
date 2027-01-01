# Design contract — round 14 (desktop dock bar, offline overlay, announcements tree, forms/profile states)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round12-feedback.md.
Ownership: chrome-r14 = ReturnButton.tsx, ManualAwardsShell.tsx, CollectPointsButton.tsx, DashboardLayout.tsx; offline-r14 = OfflineSyncIndicator.tsx, OfflineModeBanner.tsx, OfflineFormIndicator.tsx, AvatarDropdownPortal.tsx; announcements-r14 = Announcements.tsx; forms-profile-r14 = Forms.tsx, Profile.tsx.
Invariants: CANOPY/ORBITAL; square corners (dots/avatar circles only); hairline frames/ticks; ember #FF3D00 single signal; verdant only live/success dots; same amber/ember offline indicator everywhere (no red dot + yellow square mix, no green offline); desktop body/secondary >=14px, mono meta >=11px, dark secondary >= rgba(224,222,215,0.72); preserve hooks/ids/aria/handlers; prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
