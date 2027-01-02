# Design contract — round 13 (offline system, announcements mobile text, bottom bar weight)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round11-feedback.md.
Ownership: offline-r13 = OfflineSyncIndicator.tsx, OfflineModeBanner.tsx, OfflineFormIndicator.tsx; announcements-r13 = Announcements.tsx; shell-r13 = ReturnButton.tsx, ManualAwardsShell.tsx, CollectPointsButton.tsx.
Invariants: CANOPY/ORBITAL; square corners (dots/avatar circles only); hairline frames/ticks; ember #FF3D00 single signal; verdant only for live/success dots; blueprint linework; danger/amber for alerts; NO rounded emerald pills/toasts; desktop secondary/body >=14px, mono meta >=11px, dark secondary >= rgba(224,222,215,0.72); preserve hooks/ids/aria/handlers; prefers-reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
