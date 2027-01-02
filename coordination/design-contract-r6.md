# Design contract — round 6 (admin dashboard + shell fixes)

Coordinator-owned shared contract. Every job includes this file in `context`.
Authoritative spec: `docs/design/design-system.md` + `docs/design/tokens.json`.
Round 5 feedback (must be addressed): `docs/design/review/round5-admin-feedback.md`.

Base: branch `design/atts-ui-system` with round 5a/5b integrated (shell + admin
hero restyle done; both graders fail on the items in the feedback file).

## Output ownership (one owner per file)

| file | owner job |
|---|---|
| `src/components/canopy/SectionRail.tsx` | shell-r6 |
| `src/components/canopy/InstrumentBar.tsx` | shell-r6 |
| `src/components/ReturnButton.tsx` | shell-r6 |
| `src/components/CollectPointsButton.tsx` | shell-r6 |
| `src/pages/admin/AdminDashboard.tsx` | admin-r6 |
| `src/components/dashboard/AdminKpiBand.tsx` | admin-r6 |
| `src/components/dashboard/AdminQuickAccess.tsx` | admin-r6 |
| `src/components/dashboard/AdminMonitorAccess.tsx` | admin-r6 |

Do not touch auth files, design primitives, index.css, tailwind.config.js or
files outside your ownership.

## Visual invariants

- Square corners (0px) everywhere except status dots / avatar circles; no
  rounded-full pills, no glass/backdrop-blur, no neon glow shadows.
- **Single signal accent in the admin surface: ember `#FF3D00` for active /
  primary / selected.** Verdant `#3DDC84` only for live/online status dots and
  success; blueprint `#00A1FF` only for illustration/data linework; danger
  `#E5484D` only for errors/alerts. Remove lime (`lime-*`) accents in touched files.
- Minimum type: mono meta >= 11px, helper/body >= 12–13px. Secondary dark text
  >= `rgba(224,222,215,0.72)`; disabled labels/placeholders must remain readable
  (not below 0.45 only when truly disabled — prefer 0.55+).
- Hairline frames + 8px corner ticks; numbered mono section labels.

## Functional invariants

- `SectionRail`: keep props; desktop vertical rail + mobile horizontal strip;
  mobile strip MUST auto-scroll the active tab into view on mount and when
  `active` changes (scrollIntoView inline:center), add an edge fade; keep
  `aria-current`, labels, counts.
- `InstrumentBar`: keep props and every readout (brand link, Central clock,
  LINK/OFFLINE aria-live chip, role chip/initials, optional page title).
- `ReturnButton` / `CollectPointsButton`: keep routing/navigation and reward
  behavior; restyle to square hairline controls and dock them so they never
  overlap page content on desktop or mobile (e.g. bottom dock with safe-area
  padding; admin page should add matching bottom padding if needed).
- `AdminDashboard`: keep all hooks, auth guards, section ids (`SECTION_IDS`),
  aria labels, copy, counts, announcement/inbox/push handlers, and monitor
  access behavior (styling/layout only). Single frame per panel (no nested
  borders).
- `AdminKpiBand` / `AdminQuickAccess` / `AdminMonitorAccess`: keep props,
  handlers, labels and monitor password behavior.

## Gates

`bash scripts/design/check.sh typecheck|lint|unit|build` must all pass.
