# Design contract — round 33 (JSA logic/progress/date correctness, Conditions icons, Operations tabs, AdminJSA mobile stats)

Spec: docs/design/design-system.md + docs/design/tokens.json. Feedback: round-31 grader notes (Opus 4.00 PASS; Astra 3.75 F3/F6/F7=3).
Ownership: jsa-logic-r33 = DailyJSAForm.tsx, JsaWizard.tsx, StepReview.tsx; conditions-r33 = StepConditions.tsx, index.css; adminops-r33 = AdminOperationsHub.tsx; adminjsa-r33 = AdminJSA.tsx, admin-jsa/components.tsx.
Invariants: CANOPY/ORBITAL; ember #FF3D00 primary/active; verdant only validated success dots/checks; neutral secondary; square corners + ticks; preserve hooks/ids/aria/handlers/testids; reduced-motion; gates = bash scripts/design/check.sh typecheck|lint|unit|build.
