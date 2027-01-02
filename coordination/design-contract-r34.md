# Design contract — round 34 (admin subpages: Users, Telemetry, RTO, WorkSites)

Spec: docs/design/design-system.md + docs/design/tokens.json.
Ownership: adminusers-r34 = AdminUsers.tsx; admintelemetry-r34 = AdminTelemetry.tsx; adminrto-r34 = AdminRTO.tsx; adminworksites-r34 = AdminWorkSites.tsx.
Invariants: CANOPY/ORBITAL; ember #FF3D00 single solid primary; neutral paper/ink secondary buttons (blueprint illustration/info only — no blue outlines on buttons); verdant status dots only; square corners + ticks; warm paper documents/tables; dark near-black chrome; CTA shapes leaf primary/tab secondary only (no pill); tabs/selected state = ember border + ember text + ember/10 tint (consistent with AdminSegmentedControl); mobile 390x844 (44px targets, no overflow, compact tables/cards); first content/cards visible first viewport; preserve every hook/query/mutation/handler/id/aria/testid/route/copy intent; reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
