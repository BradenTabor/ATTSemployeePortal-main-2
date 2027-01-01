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
- [x] Anthropic `claude-opus-5-6` — verified live in rounds 1-2 (design grader returns structured scores).
- [ ] OpenRouter `openai/gpt-6.3-astra` — BLOCKED: OpenRouter returns 402 insufficient credits (account total_credits 1730 / total_usage 1730.18, balance exhausted). Needs owner top-up before functionality grading can run.
- [x] Builder lane smoke job — Claude `sonnet` (design-foundation) and Codex `gpt-6.1-sol` (auth-experience, auth-polish) completed and passed checks.

## Acceptance commands / UI or platform checks
- `bash scripts/design/check.sh typecheck`
- `bash scripts/design/check.sh lint`
- `bash scripts/design/check.sh unit`
- `bash scripts/design/check.sh build`
- `node scripts/design/grade.mjs --round <round-dir> --grader both`
- `node scripts/design/capture-reference.mjs` (regenerate target library)

## Shared contract path and agreed names
- Design spec + tokens: `docs/design/design-system.md` and `docs/design/tokens.json`
- Review rubric: `docs/design/rubric.md`
- Grader harness: `scripts/design/grade.mjs`
- Round artifacts: `docs/design/review/roundN/`

## Jobs
- Reference capture (this phase): `scripts/design/capture-reference.mjs` -> both sites.
- Design system spec + tokens: orchestrator + builder job.
- Build rounds: project-swarm manifests (one owner per file; outputs integrated
  by the orchestrator; UI check + vision grading after each round).

## Current run IDs, ownership, build dispatch count and next action
- Run `1798758320619-c880e9a6` (round 1): design-foundation (Claude sonnet) + auth-experience (Codex) — integrated, checks green, commit e8edd85.
- Round 1 capture + Opus 5.6 grade: 3.63/5 fail (D5=3, D6=3, D8=3; rest 4). Astra blocked (402 credits).
- Run `1798759691993-8797215e` (round 2): auth-polish (Codex) — integrated, checks green, commit b4ccf0e.
- Round 2 capture + Opus 5.6 grade: 3.88/5 fail (only D5=3; D1-D4/D6-D8=4).
- Run `1798760438554-30fb0ca3` (round 3): auth-polish-r3 (Codex) — integrated, checks green, commit e16c30a; Opus 3.88 fail (D4=3).
- Run `1798761192980-067306f5` (round 4): auth-polish-r4 (Codex) — integrated, checks green, commit 78724bf; **Opus 4.00 PASS (all D1-D8 = 4)**; Astra still blocked (402 credits).
- Build dispatch count: 5 jobs across 4 runs.
- Next action: owner to add OpenRouter credits for GPT Astra 6.3 and decide authenticated-capture path (E2E schema seed / test account / preview route); then re-run both graders on round 4 and start app-wide rollout (app shell, dashboard, forms, profile).

## Actual checks, mutations, cost, remaining unknowns
- Repo baseline before design work: typecheck/lint/unit(976 pass)/build green.
- Reference capture complete: 263 sumslab + 370 endurosat raw images in `.swarm/reference/`; 98 curated in `docs/design/reference/curated/`.
- All integrated build rounds: typecheck/lint/unit(976 pass, 43 skipped)/build green; bundle size check passed.
- Swarm spend so far: $0.28 (Claude lane); Codex lane $0 reported.
- Auth CLI is logged into Supabase as `bradenalltts@gmail.com` (ATTS project).
- Blocker 1: OpenRouter credits exhausted -> GPT Astra 6.3 functionality grader cannot run.
- Blocker 2: authenticated screens need an E2E Supabase database; project `opckcaoinceazlzmtryt` is empty (0 tables) and migration replay fails at 20241205_job_tracker (known issue #5). Options: seed E2E schema, provide a test account, or build a design-preview route.
- Unknowns: screen-by-screen scope for app-wide rollout (dashboard/forms/etc.); spend ceiling for multi-round grading (lane daily caps $5/day).
