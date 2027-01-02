# Design contract — round 32 (Operations/Rewards mobile tabs + hero type, Sections menu height, modal/forms polish, JSA step captures)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: docs/design/review/round28-feedback.md + round30 grader notes.
Ownership: adminops-r32 = AdminOperationsHub.tsx, AdminRewards.tsx; menu-r32 = SectionRail.tsx; polish-r32 = AnnouncementDetailModal.tsx, Forms.tsx.
Invariants: CANOPY/ORBITAL; ember #FF3D00 single solid primary; neutral secondary buttons; blueprint info hooks consistent; verdant status dots only; square corners + ticks; warm paper; CTA shapes leaf primary/tab secondary only (modal Close = tab utility); mobile 390x844 (44px, no overflow, all tabs/links reachable); hero typography consistent (Syne .type-novel + Instrument Serif .type-editorial-alt + Unbounded .type-numeric); preserve hooks/ids/aria/handlers/routes; reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
