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
| round4 | Auth: soft artwork mask, composition fixes, illustration depth, distinct focus ring | **4.00 — pass** (all D1–D8 = 4) | **3.50 — fail** (F3=2; F1/F4/F6=3; auth-only capture) | Design approved; Astra (via Codex/ChatGPT account lane) correctly asked for authenticated flows, success/empty/offline states and mobile registration |
| round5 | App shell + admin dashboard (authenticated) | **3.38 — fail** (D3/D4/D5/D6/D7=3) | **3.00 — fail** | First authenticated private capture |
| round6 | Admin fixes + forms/profile/certs restyle | **3.63 — fail** (D4/D5/D7=3) | **3.13 — fail** (F2/F4=2) | Motion/reduced/mobile capture selection fixed |
| round7 | Shell dock/top bar + admin/form/profile fixes | **3.75 — fail** (D4/D5=3) | **3.13 — fail** (F4=1) | Admin motion + sticky fixes; states capture added |
| round8 | Count-ups/orbit + forms/profile layout + shell strip | **3.75 — fail** (D4/D7=3) | **3.25 — fail** (F7 count-up honesty) | Opus motion = 4 |
| round9 | Sticky offsets, honest counts, mobile hero, forms hero/ticks | **4.00 — PASS** (all D1–D8 = 4) | **3.50 — fail** (F3/F4/F5/F6=3) | Admin + forms + profile + auth states approved by Opus |
| round10 | Polish chips/fade/announcements + admin quick access | **4.00 — PASS** (all D1–D8 = 4) | **3.63 — fail** (F3/F4/F5/F6=3; F8=5) | Announcements added; all top states now graded |
| round11 | Forms/profile/admin polish + loading/offline captures | **4.00 — PASS** (all D1–D8 = 4) | **3.50 — fail** (offline state issues surfaced) | Opus polish queue: offline pill, dup messaging, dock weight, announcement truncation |
| round12 | Offline states + announcements + dock polish | 4.00 overall — FAIL (D4=3) | **3.50 — fail** | Floating desktop dock/toast + bottom fade regressions |
| round13 | Desktop dock bar, offline overlay/colours, announcements, forms/profile states | **4.00 — PASS** (all D1–D8 = 4) | **3.50 — fail** (F3/F4/F5/F6=3) | Paper token/ticks, offline sign-in, mobile chip nav queued |
| round14 | Paper/tick unification, filters, offline sign-in, chrome | **4.13 — PASS** (D1 = 5) | **3.50 — fail** (F3/F4/F5/F6=3) | Offline sign-in polishing + mobile rail/rhythm queued |
| round15 | Offline sign-in polish, forms rhythm, admin rail/headline, announcements hero | **4.25 — PASS** (D1 5, D2 5) | **3.88 — fail** (only F3/F6 = 3) | Near pass; route loading + workflow evidence next |
| round17 | Boot splash skeleton, dock scrim, external-form notice, profile header | **4.00 — PASS** | **3.75 — fail** (F2=5) | Static index.html splash was the loader culprit |
| round19 | Lit skeletons, unified disabled, announcements loading, dock clearance | **4.00 — PASS** | **3.88 — fail** (only F3/F6=3) | Profile loading = opacity-0 fade-in |
| round20 | Visible profile paint, forms chip fades/selector, dock softness, surface lift | **4.13 — PASS** (D1=5) | **4.00 — FAIL** (only F3=3) | F6 now 4; Astra one criterion from pass |
| round22 | Forms/cards, announcements dark panels, admin mobile tree, profile serif, opened-state capture | **4.00 — PASS** (all D1–D8 = 4) | **4.25 — PASS** (all F ≥ 4; F2/F8 = 5) | ✅ BOTH GRADERS PASS current scope |
| round23 | Expanded: Settings, Contact, Team Contacts restyled | **4.13 — PASS** (D1=5) | **4.00 — FAIL** (only F3=3) | 7 screens Opus-approved; F3 needs completed form |
| round25 | Mobile fold + novelty fonts (Syne/Unbounded/Instrument Serif) + motion + CTA variants | **4.00 — PASS** | **4.13 — FAIL** (only F3=3; F2/F8=5) | No regressions; CTA discipline refined in round 27 |
| round27 | Header fix, forms card, blueprint outline, dock, mobile menu resources | **4.00 — PASS** (all D1–D8=4) | **4.00 — FAIL** (F3/F6=3; F2/F8=5) | Menu clipping + skeleton shift queued |
| round28 | Menu/skeleton fixes + layout polish + JSA steps restyle | **4.00 — PASS** (all D1–D8 = 4) | **4.25 — PASS** (all F ≥ 4; F3 now 4) | ✅ BOTH PASS round 2 |

## Grader lanes

- **Opus 5.6 (design):** Anthropic API (`claude-opus-5-6`) — working.
- **GPT Astra 6.3 (functionality):** OpenRouter key is out of credits (HTTP 402,
  `total_credits: 1730`, `total_usage: 1730.18`). The grader harness now falls back
  to the owner's ChatGPT plan via `codex exec -m gpt-6.3-astra` with image input and
  strict output schema (`--astra-lane codex|auto` in `scripts/design/grade.mjs`).
- **Authenticated capture:** `scripts/design/capture-private.mjs` signs in with the
  owner-provided account on a local preview build against production Supabase,
  dismisses onboarding overlays, redacts emails/phones/long token strings and writes
  **gitignored** screenshots to `.swarm/private-review/<round>/`. Authenticated
  screenshots are never committed to the public repo; review scores are summarized
  here only. Credentials come from `ATTS_CAPTURE_CRED_FILE` (outside the repo).
- The dedicated E2E Supabase project `opckcaoinceazlzmtryt` is still empty (0 tables)
  and a full migration replay stops at `20241205_job_tracker` (known issue #5).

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

| round40 | Core 11 screens + JSA steps + timestamped sequence + contact sheet | **4.00 — PASS** | **4.00 — FAIL** (only F6=3) | F3 fixed (collapsible review errors + mobile step name); F6 evidence-limited |
| round45 | Core 11 after admin shell alignment + role dashboards + cert modals | **4.00 — PASS** | **4.00 — FAIL** (only F6=3) | Shared 1320 shell, PPE reconciliation, cert hub/sections, role dashboards done |
| round46 | Final admin B (safety tabs, requests, manual awards, grade tests, qualifications, catalog, SMS, email) | **3.88 — FAIL** (D4=3) | **3.75 — FAIL** (F3/F5/F6=3) | Duplicate Manual Awards header + dark slabs + italic mismatch fixed directly afterward (`9084910`) |

| round47 | Core 11 + restyled JSA/DVIR history + completed JSA submission confirmation & record retrieval (test record deleted from prod after grading) | **4.00 — PASS** (all D1-D8=4) | **4.00 — FAIL** (only F5=3, F6=3; F2/F8=5, F3/F4/F7=4) | Test JSA submitted through real UI; JSA History restyle + completed-record 100%/Submitted banner fixed F3/F7/F8; F5/F6 now evidence-ceiling (continuous recording + keyboard walkthrough) |

| round55 | Full app set (226 captures: core, admin, mechanic, employee, forms, history, submission evidence, motion + auth states) after rounds 50-52c + improvements | **4.13 — PASS** (D1=5; D2-D8=4) | **4.13 — FAIL** (only F6=3; F2/F8=5; F3/F4/F5/F7=4) | All legacy screens restyled; fixed zero-activity fleet-health claim, completed-JSA step ticks, icon-only aria labels, mobile heading wrap/placeholders/DVIR tabs, unified italic serif |

| round 65 | Full app + dense 60-150ms CDP motion burst, draft-restored dialog fade, synchronized JSA stepper, fresh completed-JSA 100% evidence | **4.00 — PASS** | **4.25 — PASS** (F6=4, F7=4, F8=5) | Final verification after step-scroll fix and transition-frame improvement |

- MOBILE INCIDENT (post-deploy rollback): iPhone Safari composited the fixed Understory WebGL canvas as opaque #00A1FF because it used `premultipliedAlpha:false` with non-premultiplied color → bright blue gutters behind the shell. Production rolled back to the Dec 31 build; fix output premultiplied alpha and disable UnderstoryGL on phones/coarse pointers (CSS fallback), with tests/unit/components/Understory.test.tsx. Desktop captures never caught this because headless browsers skipped GL on mobile emulation.
