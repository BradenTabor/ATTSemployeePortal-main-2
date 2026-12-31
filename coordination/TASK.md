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
- [ ] Anthropic `claude-opus-5-6` — pending first smoke call.
- [ ] OpenRouter `openai/gpt-6.3-astra` — pending first smoke call.
- [ ] Builder lane smoke job — pending.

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
- No swarm runs dispatched yet (phase: reference capture + harness setup).
- Build dispatch count: 0.

## Actual checks, mutations, cost, remaining unknowns
- Repo baseline before design work: typecheck/lint/unit(976 pass)/build green.
- Reference capture in progress (see `.swarm/reference/`).
- Unknowns: screen-by-screen scope for the first build round; spend ceiling for
  multi-round Opus/Astra grading (current $5/day lane caps may throttle).
