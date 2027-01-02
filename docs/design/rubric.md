# ATTS UI design & functionality review rubric

Independent graders score every iteration of the ATTS Employee Portal redesign.
The builder must never grade its own pass. Graders receive **only** screenshots
and this rubric — never builder reasoning, implementation notes, or source code.

Targets: [sumslab.com](https://sumslab.com/) and
[endurosat.com/space-service](https://www.endurosat.com/space-service/).
Captured reference library: `docs/design/reference/` (curated) and the complete
local library in `.swarm/reference/` (gitignored, regenerable).

## Graders

| Grader | Model | Role | API lane |
|---|---|---|---|
| Design grader | `claude-opus-5-6` (Opus 5.6) | Overall UI design, design-system fidelity, craft, motion | Anthropic API |
| Functionality grader | `openai/gpt-6.3-astra` (GPT Astra 6.3) | App UI functionality, flows, states, accessibility | OpenRouter |

Both graders score independently and both must pass the round.

## Design rubric — Opus 5.6 (score each 1–5)

| # | Criterion | 1 — Poor | 3 — Acceptable | 5 — Excellent |
|---|-----------|----------|----------------|---------------|
| D1 | **Target language fidelity** | Looks unrelated to the targets | Some shared cues with one target | Clearly inherits the chosen language of both targets (Sumslab's warm editorial precision + Endurosat's dark cosmic HUD) without looking like a pasted clone |
| D2 | **Typography** | Default/system fonts, flat hierarchy | Clear headings and body; limited character | Editorial display scale with tight tracking, mono eyebrow labels, deliberate weight/size rhythm, self-hosted fonts loaded correctly |
| D3 | **Color & surfaces** | Harsh, muddy, or random colors | Coherent palette with acceptable contrast | Disciplined palette (warm paper/ink + deep space + a single signal accent), hairline borders, subtle surface depth; contrast verified |
| D4 | **Layout & spacing** | Cramped or misaligned | Mostly aligned, some arbitrary spacing | Strong grid, generous negative space, deliberate rhythm, nothing clipped or overflowing |
| D5 | **Motion & interaction** | Static or janky | Smooth hovers and one or two transitions | Purposeful, restrained motion: scroll reveals, count-ups, 3D/canvas moments, 150–600 ms curves; honours `prefers-reduced-motion` |
| D6 | **Component craft** | Inconsistent buttons/cards/inputs | Mostly consistent | Reusable primitives (buttons, cards, inputs, chips, tables, modals) with every state designed: hover, focus, active, disabled, loading, empty, error |
| D7 | **Mobile & responsive** | Broken or horizontal scroll | Usable with cramping | First-class 390 px layout: no horizontal scroll, 44 px targets, safe areas, legible type |
| D8 | **Originality / "or better"** | Generic template | Borrows well | Feels custom-built for ATTS and at least matches the targets' ambition — not a literal copy, visibly better on the screens ATTS actually uses |

## Functionality rubric — GPT Astra 6.3 (score each 1–5)

| # | Criterion | 1 — Poor | 3 — Acceptable | 5 — Excellent |
|---|-----------|----------|----------------|---------------|
| F1 | **Load & navigation** | Blank screen, broken routes, console errors | Loads and main routes work | Fast, no console errors, no layout shift, every captured route renders real content |
| F2 | **Auth & entry** | Confusing or broken sign-in | Sign-in works and is clear | Sign-in feels designed into the brand; validation, loading, and error states are clear |
| F3 | **Core task flows** | Primary flows unreachable | Dashboard, forms, and main navigation work | A field worker can reach and complete the primary tasks with obvious next actions |
| F4 | **State coverage** | Only the happy path | Loading and error states mostly present | Loading, empty, error, offline, disabled, and success states all designed and coherent |
| F5 | **Accessibility** | Missing labels, keyboard traps, low contrast | Visible focus, mostly labelled | Focus-visible rings, semantic landmarks, keyboard operable dialogs, labelled controls, reduced-motion safe |
| F6 | **Performance feel** | Jank or long blank frames | Acceptable responsiveness | Smooth interaction, no blocking spinners, animations don't block input |
| F7 | **Data honesty** | Fake numbers/placeholders shown as real | Mostly labelled | No fabricated metrics, no broken placeholders; empty states are honest |
| F8 | **Consistency across screens** | Each page looks different | Mostly cohesive | One design system clearly governs every captured screen and role view |

## Pass threshold

Every criterion **≥ 4** and the overall mean **≥ 4.0**, from **both** graders,
for a round to pass. The orchestrator fixes the lowest-scoring items first and
repeats until both graders pass or **5 rounds** have elapsed (then escalates to
the owner with the score history).

## Capture contract for every round

Artifacts live in `docs/design/review/roundN/` (round folders are committed):

- `candidate/desktop-*.jpg` — 1440×900 captures of each in-scope screen/state
- `candidate/mobile-*.jpg` — 390×844 captures of the same screens
- `candidate/motion/*.jpg` — frames of a 5-second representative motion clip
- `candidate/reduced-motion-desktop-*.jpg` — 1440×900 with `prefers-reduced-motion: reduce`
- `references/*.jpg` — the target contact sheet used for that round (curated copies)
- `opus-scores.json`, `astra-scores.json`, `scores.md` — grader outputs

## Review process

1. **Build** — a swarm worker implements the assigned design-system slice.
2. **Capture** — the orchestrator runs the app (local dev or preview), waits
   for fonts/data, captures each in-scope screen at desktop + mobile + motion
   + reduced-motion, and writes the round folder.
3. **Grade** — `node scripts/design/grade.mjs --round docs/design/review/roundN --grader both`
   calls each grader independently over the screenshots + this rubric.
4. **Iterate** — turn the graders' `top_fixes` into a fix manifest for the swarm,
   rebuild, capture the next round. Fix the lowest-scoring criteria first.
5. **Archive + deliver** — keep every round's screenshots and scores; the final
   pass table goes to the owner with the PR.

## Grading JSON contract

Each grader returns:

```json
{
  "grader": "opus|astra",
  "criteria": [{ "id": "D1", "score": 4, "reason": "..." }],
  "overall": 4.1,
  "verdict": "pass|fail",
  "strengths": ["..."],
  "top_fixes": ["..."]
}
```
