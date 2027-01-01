# Design review history — CANOPY / ORBITAL

Each round is captured with `scripts/design/capture-app.mjs` and graded against
the target reference library by independent vision graders. See
[`../rubric.md`](../rubric.md) for criteria and the pass threshold (every
criterion ≥4 and overall ≥4.0 from **both** graders).

| Round | Scope | Opus 5.6 (design) | GPT Astra 6.3 (functionality) | Notes |
|---|---|---|---|---|
| round1 | Auth/landing: tokens foundation + first split layout | **3.63 — fail** (D5=3, D6=3, D8=3) | blocked — OpenRouter 402 (no credits) | Baseline capture; no states/motion depth |
| round2 | Auth: motion, splash restyle, validation/loading/error states, custom select/date | **3.88 — fail** (D5=3) | blocked — OpenRouter 402 | D6/D8 improved to 4 |
| round3 | Auth: staged entrance, luminous tree, traveling nodes, text masks, friendly errors | **3.88 — fail** (D4=3) | blocked — OpenRouter 402 | D5 improved to 4; masks read as black boxes |
| round4 | Auth: soft artwork mask, composition fixes, illustration depth, distinct focus ring | **4.00 — pass** (all D1–D8 = 4) | blocked — OpenRouter 402 | Auth screen approved by design grader |

## Current grader blockers

- **GPT Astra 6.3 (OpenRouter):** returns HTTP 402 — the OpenRouter account
  (`project-swarm/openrouter.api_key`) has used all credits
  (`total_credits: 1730`, `total_usage: 1730.18`). Top up OpenRouter credits
  and re-run: `node scripts/design/grade.mjs --round docs/design/review/round4 --grader astra`.
- **Authenticated screens** (dashboard, forms, profile, etc.) need a non-production
  Supabase session. Production is refused by the E2E guard; the dedicated E2E
  project `opckcaoinceazlzmtryt` is empty (0 tables) and a full migration replay
  stops at `20241205_job_tracker` (known issue #5). Needs an E2E schema seed,
  a test account, or an approved preview path before app-wide rollout can be
  captured and graded.

## Round 4 Opus strengths & carry-over polish (not blocking)

- Strong fusion of Sumslab paper/hairline/corner-tick language with Endurosat's
  dark HUD and orbit/tree illustration; editorial typography and disciplined
  orange CTA.
- Remaining polish notes from the grader: raise the smallest HUD/footer text to
  ≥13px, route the `UTILITY SPAN / 02` callout line clear of its label, add
  finer tree depth/parallax, swap the white-boxed logo for a reversed mark on
  dark, and anchor the auth card's top edge so it doesn't shift between states.
- Next design phase: apply CANOPY / ORBITAL to the app shell (`InstrumentBar`,
  `DashboardLayout`, `Understory`) and daily screens (Dashboard, Forms hub,
  Safety Briefing, Profile) once authenticated capture is available.
