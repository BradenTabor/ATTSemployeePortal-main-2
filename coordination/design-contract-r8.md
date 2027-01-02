# Design contract — round 8 (dock/top-band, forms sticky bar, admin void, toggles)

Authoritative spec: docs/design/design-system.md + docs/design/tokens.json.
Feedback: docs/design/review/round6-feedback.md.

## Ownership
| file | job |
|---|---|
| src/components/ReturnButton.tsx | shell-r8 |
| src/components/manual-awards/ManualAwardsShell.tsx | shell-r8 |
| src/components/CollectPointsButton.tsx | shell-r8 |
| src/components/canopy/InstrumentBar.tsx | shell-r8 |
| src/layouts/DashboardLayout.tsx | shell-r8 |
| src/pages/forms/Forms.tsx | forms-profile-r8 |
| src/pages/Profile.tsx | forms-profile-r8 |
| src/pages/admin/AdminDashboard.tsx | admin-r8 |

## Invariants
- CANOPY / ORBITAL: square corners (status dots/avatar circles only), 1px hairlines,
  8px corner ticks, dark void/surface panels, ember #FF3D00 single signal accent
  for active/primary/selected; verdant only live/success dots; blueprint only
  data/linework; danger red only errors. No glass blur, no glow, no lime, no
  rounded-full pills.
- Type: mono meta >= 11px, body/helper >= 13px; secondary dark text >=
  rgba(224,222,215,0.72); placeholders >= 0.55.
- Keep all hooks, handlers, selectors, aria labels, ids, copy and routes.
- Gates: bash scripts/design/check.sh typecheck|lint|unit|build.
