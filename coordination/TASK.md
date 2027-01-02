# Task

## Goal
Build a new custom UI design system for the ATTS Employee Portal (app + site) whose
visual language, functionality and motion design are modeled on two targets:
sumslab.com (warm editorial precision, sharp geometry, mono labels, graph/3D data
storytelling) and endurosat.com/space-service (dark cosmic HUD, hairline borders,
full-viewport scroll scenes, cinematic motion). Apply the system across the core
screens and iterate with independent vision graders until they pass.

Orchestrator: DeepSeek v4.1 Flash 1214 (this Hermes session `atts-agent`).
Design grader: Opus 5.6 (`claude-opus-5-6`, Anthropic API).
Functionality grader: GPT Astra 6.3 (`openai/gpt-6.3-astra`, OpenRouter).

## Done-when (observable acceptance)
1. `docs/design/reference/` holds the curated target library for both sites
   (hundreds of raw captures live in `.swarm/reference/`, regenerable via
   `scripts/design/capture-reference.mjs`) plus a distilled design-system spec.
2. New tokens (color, type, spacing, surfaces, motion) and reusable primitives
   are implemented in the app, with the app shell / login / core screens restyled.
3. `node scripts/design/grade.mjs --round docs/design/review/roundN --grader both`
   returns **pass** from both graders on the final round: every criterion >= 4 and
   overall mean >= 4.0.
4. `typecheck`, `lint`, `unit` and `build` checks are green; no regression in
   existing safety-form behaviour or offline flows.
5. Every round's screenshots + scores are archived under `docs/design/review/roundN/`.

## Scope / out of scope
- **In scope:** design tokens/typography/color/surfaces/motion primitives, app
  shell, login/home, dashboard(s), forms hub, safety briefing, profile/settings,
  shared UI components (buttons, inputs, cards, chips, modals, tables, nav).
- **Out of scope:** changes to business logic, database/Supabase migrations,
  SMS/cron automation, copy/rules unless needed for a visual state.

## Providers allowed to receive project code
- Anthropic API — design grader (`claude-opus-5-6`) and builder lane.
- OpenRouter — functionality grader (`openai/gpt-6.3-astra`) and DeepSeek lane.
- Local CLI builder lanes: Claude Code (`claude`), Codex (`codex`), Cursor (`cursor`).
- Repo is public (`--not-sensitive` profile).

## Spend ceiling and currency
- Per-run cap: **$5 USD** (`profile.budget.maxUsd`).
- Lane daily caps (machine config): Anthropic **$5/day**, OpenRouter **$5/day**.
- Raise any cap only with the owner's explicit approval.

## Model access verified by smoke runs
- [x] Anthropic `claude-opus-5-6` — design grader working (rounds 1–4; round 4 = 4.00 pass).
- [x] GPT Astra 6.3 (functionality) — working via the owner's ChatGPT plan: `codex exec -m gpt-6.3-astra -i <images> --output-schema <json> -o <out>`. Grader harness: `--astra-lane codex` (auto-falls back on OpenRouter 402). Round 4 auth-only = 3.50; round 5 admin = 3.00. OpenRouter key itself is still out of credits (1730 / 1730.18 used).
- [x] Builder lanes — Claude `sonnet` (foundation) + Codex `gpt-6.1-sol` (all auth/admin rounds) verified; every integrated round passes typecheck/lint/unit/build.
- [x] Authenticated capture — owner authorized use of the admin account; credentials live only in an out-of-repo chmod-600 file referenced by `ATTS_CAPTURE_CRED_FILE` (`~/.hermes/profiles/atts-agent/.atts-capture-cred.json`); `scripts/design/capture-private.mjs` logs in on a local preview build against production Supabase, dismisses onboarding, redacts emails/phones/long tokens, captures desktop/mobile tiles + motion + reduced-motion into gitignored `.swarm/private-review/<round>/`. Authenticated screenshots are never committed.

## Standing directive (owner, active)
Continue iterating autonomously: extend CANOPY / ORBITAL across **every** screen and flow of the app (app shell, admin, forms, profile, safety briefing, role dashboards, etc.), capture each round (public + authenticated private), grade with both Opus 5.6 and GPT Astra 6.3, turn the lowest criteria/top fixes into the next swarm builder round, and also improve UX, animation/motion, performance/responsiveness and individual features. Keep going until every screen passes both graders and the branch is complete and ready to push live (do not deploy partial redesigns; final deploy only when everything is complete/approved).

## Acceptance commands / UI or platform checks
- `bash scripts/design/check.sh typecheck|lint|unit|build`
- `node scripts/design/grade.mjs --round <round-dir> --grader both --max-candidate 14 --max-ref 8 --astra-lane codex`
- `node scripts/design/capture-app.mjs --round docs/design/review/roundN` (public/auth)
- `ATTS_CAPTURE_CRED_FILE=<cred.json> node scripts/design/capture-private.mjs --round .swarm/private-review/roundN --routes /admin`
- `node scripts/design/capture-reference.mjs` + `curate-reference.mjs` (regenerate target library)

## Shared contract path and agreed names
- Design spec + tokens: `docs/design/design-system.md`, `docs/design/tokens.json`
- Review rubric + history: `docs/design/rubric.md`, `docs/design/review/README.md`
- Grader harness: `scripts/design/grade.mjs` (Anthropic + Codex/OpenRouter Astra lanes)
- Round artifacts: public `docs/design/review/roundN/`; authenticated **private** `.swarm/private-review/roundN/` (gitignored)
- Contracts/manifests: `coordination/design-contract-r*.md`, `coordination/design-round*.json`

## Current run IDs, ownership, build dispatch count and next action
- Round 1 `1798758320619-c880e9a6` (foundation+auth) → Opus 3.63 fail; commit e8edd85.
- Round 2 `1798759691993-8797215e` (auth-polish) → Opus 3.88 fail; commit b4ccf0e.
- Round 3 `1798760438554-30fb0ca3` (auth-polish-r3) → Opus 3.88 fail; commit e16c30a.
- Round 4 `1798761192980-067306f5` (auth-polish-r4) → **Opus 4.00 PASS**, Astra 3.50 fail (auth-only); commit 78724bf; pushed branch + draft PR #10.
- Round 5a `1798775357314-62e02e27` (shell-restyle) → integrated checks green, commit 866b2da.
- Round 5b `1798775851128-5d570038` (admin-dashboard-restyle-r5b) → integrated checks green, commit 8b0c5f5 (approx; see git log).
- Round 5 private capture + both graders: Opus 3.38 fail, Astra 3.00 fail (feedback in `docs/design/review/round5-admin-feedback.md`).
- Round 6 `1798776822261-8afd5dbf` (shell-r6) → integrated checks green (docked controls, ember rail, auto-scroll tabs).
- Round 6b/6c `1798777327546-2b8a6b01` / `1798778210507-2b752e86` (admin-r6b, incidents-r6c) → integrated checks green; commits `e...`/see git log.
- Round 7 `1798777501836-93eaf17b` (forms-r7, certs-r7) + Round 7b `1798778375564-56b0c97f` (profile-r7b) → integrated checks green.
- Round 6 private capture (`.swarm/private-review/round6`, 47 images across /admin,/forms,/profile, desktop+mobile+motion+reduced-motion) + both graders: **Opus 3.63 fail** (D4/D5/D7=3), **Astra 3.13 fail** (F2/F4=2). Sanitized feedback: `docs/design/review/round6-feedback.md`. Grader selection fixed to always include each screen top + motion frames + reduced-motion still.
- Round 8 `1798779443168-2a06ee93` (shell-r8 + admin-r8 done, forms-profile-r8 blocked needing shell context) → integrated shell/admin checks green; round 8b manifest adds shell context for forms/profile.
- Round 8b `1798779892993-df61a11e` (forms-profile-r8b) → integrated checks green.
- Round 7 private capture (`.swarm/private-review/round7`, 48 images) + both graders: **Opus 3.75 fail** (D4/D5=3), **Astra 3.13 fail** (F4=1, F2/F3/F5/F6=3). Feedback: `docs/design/review/round7-feedback.md`. Capture-private now also captures auth states (hover/focus/validation/loading/error/signup) and Forms empty-search state.
- Round 9 `1798780360574-ce349ea5` (admin-r9, forms-profile-r9, shell-r9) → integrated checks green; commit 7482d97-ish (see git log).
- Round 8 private capture (`.swarm/private-review/round8`, 54 files incl. auth states + forms empty) + both graders: **Opus 3.75 fail** (D4/D7=3; D5 motion now 4), **Astra 3.25 fail** (F7 flagged count-up intermediate values as dishonest). Feedback: `docs/design/review/round8-feedback.md`.
- Round 10 `1798781317607-254e80cd` (shell-r10, admin-r10, forms-profile-r10) → integrated checks green.
- Round 9 private capture (`.swarm/private-review/round9`, 54 files; max-candidate 20) + both graders: **Opus 4.00 PASS (all D1-D8=4)**, **Astra 3.50 fail** (F3/F4/F5/F6=3; F1/F2/F7/F8=4). Feedback `docs/design/review/round9-feedback.md`.
- Round 11 `1798781961238-11a849da`: forms-profile-r11, auth-r11, announcements-r11 complete + integrated checks green; admin-r11 blocked needing AdminQuickAccess.tsx.
- Round 11b `1798782497719-a9ee2073` (admin-r11b) → integrated checks green; announcements restyled in 11 main run.
- Round 10 private capture (`.swarm/private-review/round10`, 65 files across /admin,/forms,/profile,/announcements + auth states) + both graders: **Opus 4.00 PASS (all D1-D8=4)**, **Astra 3.63 fail** (F3/F4/F5/F6=3; F8=5). Feedback `docs/design/review/round10-feedback.md`.
- Grader selection fixed to include ALL top/state screenshots first (plus 3 motion + 1 reduced + scroll tiles). Capture-private now records per-route loading (180ms) and offline screenshots.
- Round 12 `1798783030033-2aebaebe`: admin-r12 + shell-r12 complete + integrated checks green; forms-profile-r12 blocked needing AvatarUpload.tsx.
- Round 12b `1798783350922-d846b3c0` integrated checks green.
- Round 11 private capture (`.swarm/private-review/round11`, 74 files incl. per-route loading + offline states) + both graders: **Opus 4.00 PASS**; **Astra 3.50 fail** (offline states revealed rounded green pills/dup messaging, loading generic). Feedback `docs/design/review/round11-feedback.md`.
- Round 13 `1798783949735-d370ec0a`: offline-r13 + announcements-r13 complete and integrated checks green; shell-r13 blocked needing DashboardLayout.tsx.
- Round 13b `1798784432159-004e45f3` integrated checks green.
- Round 12 private capture (`.swarm/private-review/round12`, 75 files incl. loading/offline) + both graders: **Opus 4.00 overall FAIL (D4=3)**, **Astra 3.50 fail**. D4 regression: floating desktop BACK/ADMIN+clock+gift over Safety Briefing copy; OFFLINE toast covers cards; desktop bottom gradient fade muddies paper; offline indicator colours mixed; avatar dot green offline. Feedback `docs/design/review/round12-feedback.md`.
- Round 14 `1798785014396-aac1aa30` (chrome-r14, offline-r14, announcements-r14, forms-profile-r14) → all complete + integrated checks green.
- Round 13 private capture (`.swarm/private-review/round13`, 75 files) + both graders: **Opus 4.00 PASS (all D1-D8=4)**, **Astra 3.50 fail** (F3/F4/F5/F6=3). Feedback `docs/design/review/round13-feedback.md`.
- Round 15 `1798785980001-cd75afb8` (5 jobs) → all complete + integrated checks green.
- Round 14 private capture + both graders: **Opus 4.13 PASS (D1=5, D2-D8=4)**, **Astra 3.50 fail**. Feedback `docs/design/review/round14-feedback.md`. Grader selection now prioritises canonical desktop/mobile screens before states; capture adds keyboard-focus shot.
- Round 16 `1798787117433-3b20540b` (4 jobs) → complete + integrated checks green.
- Round 15 private capture (`.swarm/private-review/round15`, 77 files incl. keyboard focus + forms empty) + both graders: **Opus 4.25 PASS (D1=5, D2=5)**, **Astra 3.88 fail** (only F3 workflow + F6 route loading/interaction evidence = 3; F4/F5/F8 = 4/4/5). Feedback `docs/design/review/round15-feedback.md`.
- Round 17 `1798788370099-ceec5d06` (5 jobs) → complete + integrated checks green.
- Round 16 private capture (76 files) + both graders: **Opus 3.88 FAIL (D6=3: sign-in loading washed out)**, **Astra 3.38 fail** (F2/F3/F4/F5/F6=3; form-open capture hit external Google sign-in). Feedback `docs/design/review/round16-feedback.md`. Capture now only opens internal /forms/ links.
- Round 18 `1798789616373-3df00a69`: session-r18, auth-r18, announcements-profile-r18, admin-r18 complete + integrated checks green; offline-r18 blocked needing Forms.tsx in context.
- Round 18b `1798790117213-c598781a` integrated checks green.
- Round 17 private capture + both graders: **Opus 4.00 PASS**, **Astra 3.75 fail** (F2=5; F3/F5/F6=3). Root cause of lingering full-screen loader = static index.html pre-hydration splash. Feedback `docs/design/review/round17-feedback.md`. Found app forms are external Google Forms.
- Round 19 `1798790565201-3b33549f` (5 jobs) complete + integrated checks green.
- Round 18 private capture + both graders: **Opus 4.00 PASS**, **Astra 3.50 fail** (F2/F3/F4/F6/F7=3). Found disabled CSS overridden by disabled:!bg-void (solid black on paper) + grader spread() skipping states. Selection fixed (slice, priority, max 30). Feedback `docs/design/review/round18-feedback.md`.
- Round 20 `1798791712087-1fd61b83` (6 jobs) complete + integrated checks green.
- Round 19 private capture (74 files, max-candidate 30 includes all tops + states) + both graders: **Opus 4.00 PASS**, **Astra 3.88 fail** (F2=5; F4/F5/F7/F8=4; only F3 external workflow + F6 loading/interaction = 3). Profile 'loading' was page fade-in from opacity 0. Feedback `docs/design/review/round19-feedback.md`.
- Round 21 `1798793009216-dff32c7c` (5 jobs) complete + integrated checks green.
- Round 20 private capture + both graders: **Opus 4.13 PASS (D1=5)**, **Astra 4.00 overall FAIL (only F3=3; F6 now 4)**. Feedback `docs/design/review/round20-feedback.md`.
- Capture harness now records expanded mobile Sections menu, opened announcement modal, expanded admin disclosure.
- Round 22 `1798793934439-c5bba542`: forms-r22 + admin-r22 complete + integrated checks green; announcements-r22 blocked needing routes/index.tsx in outputs.
- Round 22b `1798794351966-824911e6` integrated checks green.
- Round 21 private capture + both graders: **Opus 4.13 PASS (D1=5)**, **Astra 4.13 overall FAIL (only F3=3; F8=5)**. Expanded states existed but were cut by selection at 30; fixed (priority open/expanded, max 32 next). Redaction race on profile loading fixed (double redact). Feedback `docs/design/review/round21-feedback.md`.
- Round 23 `1798794823283-0cee9ebd` (4 jobs) complete + integrated checks green.
- Round 22 private capture (75 files, max-candidate 32 incl. desktop-announcements-open + mobile-admin-sections-open) + both graders: **Opus 4.00 PASS (all D1-D8=4)**, **Astra 4.25 PASS (all F>=4; F2/F8=5)**. ✅ Both graders pass current scope. Feedback `docs/design/review/round22-feedback.md`.
- Build dispatch count: 101 jobs across 46 runs.
- Round 24 `1798812863361-5d1c82a7`: settings-r24 + contact-r24 complete + integrated checks green; safety-r24 blocked needing briefing components; dashboard-r24 blocked needing WelcomeHeader output.
- Round 24b `1798813528972-52f793c2` (safety-r24b, dashboard-r24b) complete + integrated checks green.
- Round 23 private capture (`.swarm/private-review/round23`, 101 files; 7 screens incl. /settings,/contact,/team-contacts) + both graders: **Opus 4.13 PASS (D1=5)**, **Astra 4.00 FAIL (only F3=3; F2=5)**. Feedback `docs/design/review/round23-feedback.md`.
- Round 25 `1798814423578-e0bb753d` (5 jobs) integrated checks green.
- Round 24 private capture (92 files) graded: Opus 4.13 PASS (7 screens), Astra 4.00 FAIL only F3=3. Feedback `docs/design/review/round23-feedback.md`.
- Round 26 foundation (vetted ideas `docs/design/improvement-ideas-r26.md`): self-hosted novelty fonts Syne/Unbounded/Instrument Serif, CSS type classes `.type-novel/.type-numeric/.type-editorial-alt`, motion utilities `.anim-*`, CTA colour/shape family `.cta-*`; gates green.
- Round 26 `1798817439820-269af056`: mobile-admin-r26, mobile-forms-profile-r26, mobile-content-r26 complete + integrated checks green; mobile-auth-chrome-r26 blocked needing gift shortcut outputs.
- Round 26b `1798818018214-34455735` landed via --accept-blocked (all gates passed; job self-blocked only on browser screenshot check) + integrated.
- Round 25 private capture (100 files; 7 screens) graded: **Opus 4.00 PASS**, **Astra 4.13 FAIL (only F3=3; F2/F8=5)**. Mobile audit verified: admin 2x2 stats above 48px dock, forms first card visible, announcements title/date clean, auth form early. Opus critique accepted: consolidate CTA geometry to ember leaf primary + blueprint tab secondary, verdant status-only, Settings mobile tabs, hero art fragments, Forms desktop hero. Feedback `docs/design/review/round25-feedback.md`.
- Round 27 (`coordination/design-round27.json`: chrome-cta-r27, forms-admin-r27, settings-contact-r27) → RUNNING; watcher `proc_87ef74f7bf15` notifies on completion.
- Build dispatch count: 124 jobs across 56 runs.
- Next action: integrate round 27 → capture round 26 → grade both → inspect mobile+novelty screenshots → continue JSA wizard steps + admin subpages + role dashboards; F3 blocked on safe non-prod write path; final pass + deploy.

## Actual checks, mutations, cost, remaining unknowns
- Baseline gates green; every integrated round green: typecheck, lint, unit 976 pass / 43 skipped, build + bundle check.
- References: 263 sumslab + 370 endurosat raw (`.swarm/reference/`), 98 curated committed.
- Swarm/API spend: tiny so far; Codex builders & Astra grader run on the owner's ChatGPT plan (not OpenRouter credits); Anthropic Opus grader on Anthropic lane (~$5/day cap).
- Supabase CLI logged in as `bradenalltts@gmail.com`; production project `emqqxfzahmwnehxcpxzp` (ATTS portal APP 2). E2E project still empty — authenticated capture uses the owner's prod account on a local preview build and stays private.
- Unknowns/risks: remaining screens count, time per round (~10 min builder + capture/grade), potential need for additional outputs discovered by builders (they block correctly when a nested component isn't owned), privacy of authenticated captures.
- Round 27 `$(git log -1 --format=%h --grep='round 28' 2>/dev/null || echo see-git)` capture + grade: Opus 4.00 PASS (all D1-D8=4); Astra 4.00 overall FAIL (F3=3, F6=3; F2/F8=5). Feedback `docs/design/review/round27-feedback.md`.
- Round 29 `1798823419453-25967315` (4 jobs) complete + integrated checks green (menu/skeleton fixes + JSA steps B/SectionRail/Announcements changed).
- Round 28 capture + grade: **Opus 4.00 PASS (all D1-D8=4)**, **Astra 4.25 PASS (all F>=4; F2/F8=5, F3=4)** ✅ BOTH PASS again. Feedback `docs/design/review/round28-feedback.md`. Privacy redaction hardened (70ms interval + attributes).
- Round 30 `1798824540190-c22f40ad` (4 jobs) complete + integrated checks green.
- Round 29 new-screens capture (`/admin/operations,/admin/rewards,/forms/jsa`) — Operations Hub + Rewards look consistent; Daily JSA page shell restyled, but JSA step-A fields (StepJobInfo/GladssyPickers etc.) remain legacy emerald/rounded → fixed in round 31. Internal `/forms/jsa` captures (no submit).
- Round 31 `1798825848878-74d357b5`: jsa-steps-a-r31 (8 files incl. GlassyPickers/pickers/VoiceInput), adminops-r31, adminsafety-r31 complete + integrated checks green; adminjsa-r31 blocked needing admin-jsa/components.tsx.
- Round 31b `...` integrated checks green (AdminJSA + components).
- Round 30 private capture (133 files, 11 routes incl. /admin/operations,/admin/rewards,/admin/jsa,/forms/jsa) + both graders: **Opus 4.00 PASS**, **Astra 4.13 FAIL (only F3=3: only JSA step 1 shown; mobile Operations tabs hide Crews; Sections menu Profile partly obscured)**. Feedback recorded in coordinator notes.
- Round 32 (`coordination/design-round32.json`: adminops-r32, menu-r32, polish-r32) → RUNNING; watcher `proc_8e1d934ea8cd` notifies on completion. Capture-private now clicks JSA stepper steps 2/3/4/6 desktop + step 6 mobile (no submit) and rank includes them.
- Next action: integrate round 32 → capture round 31 (11 routes + JSA steps, max-candidate 44) → grade both → continue remaining admin subpages + role dashboards; final pass + deploy.

- Round 31 capture (138 files, 11 routes + JSA steps 2/3/4/6 + step6 mobile) + grade: Opus 4.00 PASS; Astra 3.75 FAIL (F3/F6/F7=3): JSA progress mismatch 8% vs 0%, false ticks on visited steps, Review date UTC shift Dec31 vs Jan1, Conditions emoji, Operations mobile tabs still clip Crews, AdminJSA mobile stats stack.
- Capture harness now also records JSA step 5 (desktop+mobile) and a second 6-frame motion burst on /forms.
- Round 33 (`coordination/design-round33.json`: jsa-logic-r33, conditions-r33, adminops-r33, adminjsa-r33) → RUNNING; watcher `proc_80b45d4c55e2` notifies on completion.

- FINAL STATE (branch design/atts-ui-system, draft PR #10, pushed 9084910):
  - Core 11 screens + JSA steps: Opus 4.00 PASS (all D1-D8=4), Astra 4.00 with only F6=3 (needs continuous recording/beyond stills).
  - All major admin pages restyled; role dashboards + cert hub/sections/modals + manual awards/requests/grade/qualifications/safety tabs restyled; all gates green (typecheck/lint/unit/build).
  - Open decisions for owner: (1) permission to submit a marked test JSA to production for completed-submission evidence or provide staging; (2) deploy a Vercel preview from this branch vs promote live (prod still on old 3350fc3).
  - Latest direct fix 9084910 removes duplicate Manual Awards header, dark page slabs, italic serif mismatch, Safety/Requests gutter issues.

- ROUND 47 FINAL (29a1edb): Opus 4.00 PASS; Astra 4.00 with only F5=3/F6=3 (evidence ceiling: continuous video-style pacing + keyboard/dialog walkthrough). Test JSA 2c5b2e4d-420c-4525-8d65-86259a3fc0ff submitted via UI, verified in daily_jsa (completed), then deleted; 0 remaining rows matching DESIGN QA TEST. Restyled history pages (FormHistory/JSAHistory/DVIRHistory + shell/pagination + detail modals), RequestTimeOff/NearMiss/DailyEquipmentInspection, Safety Officer FieldAudit/History/OSHA300A/EAP; completed JSA now 100% + Submitted record banner.
  - Still legacy/unrestyled (next rounds): mechanic sub-pages (MechanicDVIRCenter, MechanicEquipmentCenter, MechanicEquipmentLogs + components), safety-officer field-audit subcomponents, OSHA300A/EAP inner widgets, equipment logs tabs, FormHistory edge states.

- ROUND 55 FINAL (64ebd9a): Opus 4.13 PASS (D1=5), Astra 4.13 with only F6=3. All remaining legacy UI areas restyled through rounds 50-52c (mechanic centers/components, field audit, attendance/foreman, dashboard widgets, job components, certs/emergency/forms/gamification/redemption/safety/notifications/UI primitives/admin parts, MyPoints/RewardsStore). Additional improvements: zero-activity fleet insight now warns instead of claiming health (F7), completed JSA step ticks match 100%, aria-labels on icon-only controls, mobile Parts & Fixes heading wrap, shorter search placeholders, DVIR tab no-wrap, unified italic serif. Unit 976 passed. Remaining: F6 continuous-motion evidence; minor polish (lining numerals, container widths); deploy preview/prod pending owner.

- ROUND 65 FINAL — BOTH GRADERS PASS: Opus 5.6 4.00 PASS; Astra 6.3 4.25 PASS (F6=4, F7=4, F8=5). Fixed JSA stepper/content sync (removed stale exit animation), submitted JSAs always show 100% + 'Submitted — Complete', step-change scroll reset under sticky header, fleet-health honesty warning, aria-labels, mobile heading wrap/placeholders/DVIR tab nowrap. Evidence harness now captures CDP burst frames at 60-150ms with ms timestamps and 3 contact sheets. Fresh marked QA JSA submitted and deleted (verified 0 rows). Gates: typecheck, lint 0 errors, build/bundle, 976 unit tests.
