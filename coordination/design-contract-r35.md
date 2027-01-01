# Design contract — round 35 (admin: JobProgress, SafetyRewardsPage, ComplianceAudit, UserActivity)

Spec: docs/design/design-system.md + docs/design/tokens.json.
Ownership: adjobprogress-r35 = AdminJobProgress.tsx; adsafetyrewards-r35 = AdminSafetyRewardsPage.tsx; adcompliance-r35 = AdminComplianceAudit.tsx; adactivity-r35 = AdminUserActivity.tsx.
Invariants: CANOPY/ORBITAL; ember #FF3D00 single solid primary; neutral paper/ink secondary buttons (blueprint illustration/info only); verdant status dots only; square corners + ticks; warm paper tables/documents; dark chrome; selected state = ember border + ember text + ember/10 tint; no pills; mobile 390x844 (44px, no overflow, compact cards/tables); preserve hooks/queries/handlers/ids/aria/testids/routes; reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
