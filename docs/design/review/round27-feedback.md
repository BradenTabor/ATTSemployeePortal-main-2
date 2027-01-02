# Round 27 feedback — after round 28 (header fix, forms card, blueprint outline, dock, mobile menu resources)

Captured privately with the owner's account; authenticated screenshots are not committed.

- **Opus 5.6 (design D1–D8): 4.00 / 5 — PASS** (all D1–D8 = 4)
- **GPT Astra 6.3 (functionality F1–F8): 4.00 / 5 — FAIL** (F3 3, F6 3; F2/F8 5; rest 4)

Header regression fixed. Blueprint CTA is now outline/tint (ember remains only solid primary).
New issues:
- Mobile Sections menu cuts off 'Field resources' at its lower edge (Opus D7 / Astra F1/F3) — needs taller panel/scroll with fade + bottom clearance and dim backdrop.
- Announcement skeleton changes height when populated (Astra F6=3) — match skeleton dimensions to loaded layout.
- Dock still slices content on Contact/Settings/Team/Profile; container widths shift between Profile/Settings and 1320 pages; Forms header tightly stacked; modal Close button shape; only one corner bracket on Previous Updates / My Certifications; blue outline role inconsistent (Forms but not Announcements in Field Resources); excessive mono slash labels.
- F3 = 3 remains: no completed field-worker workflow/form submission (external Google Forms; safe non-prod write path needed).

## Round 29
1) `menu-skeleton-r29`: SectionRail.tsx + Announcements.tsx — fix Sections menu clipping/scroll/fade/backdrop; skeleton geometry matches loaded cards (no height jump).
2) `layout-polish-r29`: DashboardLayout/Profile/Settings/Forms + modal/expandable — container widths, Forms header spacing, corner brackets, modal close shape, blue-role consistency.
3) `jsa-steps-a-r29` + `jsa-steps-b-r29`: restyle all six JSA wizard steps (StepJobInfo, StepConditions, StepSafetyPpe, StepSpans, StepReview, StepSiteHazards) to CANOPY/ORBITAL so the internal form workflow can be captured after.
Next: DailyJSAForm/DVIRForm pages, admin subpages, role dashboards.
