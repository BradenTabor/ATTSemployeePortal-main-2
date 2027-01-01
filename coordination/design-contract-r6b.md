# Design contract — round 6b (admin dashboard fixes, split jobs)

Continuation of round 6 after the admin job correctly asked for more files.
Authoritative spec: `docs/design/design-system.md` + `docs/design/tokens.json`.
Feedback: `docs/design/review/round5-admin-feedback.md`.

## Output ownership (one owner per file)

| file | owner job |
|---|---|
| `src/pages/admin/AdminDashboard.tsx` | admin-r6b |
| `src/components/dashboard/AdminKpiBand.tsx` | admin-r6b |
| `src/components/dashboard/AdminQuickAccess.tsx` | admin-r6b |
| `src/components/dashboard/AdminMonitorAccess.tsx` | admin-r6b |
| `src/components/admin/AdminManualNotifications.tsx` | admin-r6b |
| `src/components/BrandedNavCard.tsx` | admin-r6b |
| `src/components/dashboard/AvatarDropdownPortal.tsx` | admin-r6b |
| `src/components/admin/SafetyIncidentsList.tsx` | incidents-r6 |
| `src/components/admin/IncidentLoggingModal.tsx` | incidents-r6 |

Do not touch shell files (SectionRail, InstrumentBar, ReturnButton,
CollectPointsButton), auth files, design primitives, index.css or tailwind.

## Visual invariants

- Square corners (0px) everywhere except status dots / avatar circles; no
  rounded-full pills, no glass/backdrop-blur, no glow shadows.
- **Single signal accent in admin: ember `#FF3D00` for active/primary/selected.**
  Verdant `#3DDC84` only for live/success dots; blueprint `#00A1FF` only for
  data/illustration; danger `#E5484D` only for errors/alerts. Remove lime
  (`lime-*`) accents in touched files.
- Minimum type: mono meta >= 11px, helper/body >= 12–13px. Secondary dark text
  >= `rgba(224,222,215,0.72)`; placeholders >= 0.55; disabled labels readable.
- Hairline frames + 8px corner ticks; one frame per panel (no triple nesting).

## Functional invariants

- `AdminDashboard`: keep hooks, auth guards, `SECTION_IDS`, aria labels, copy,
  counts, announcement/inbox/push handlers and monitor behavior; styling/layout only.
- `AdminManualNotifications`: keep all notification state, target/category/
  priority selection values, submit behavior, validation and toast calls; add
  explicit `aria-pressed`/`aria-checked` + selected styling on option groups.
- `AdminKpiBand` / `AdminQuickAccess` / `AdminMonitorAccess`: keep props,
  handlers, labels and monitor password behavior.
- `BrandedNavCard` / `AvatarDropdownPortal`: keep props, route links, dropdown
  actions (profile/settings/sign out), focus handling.
- `SafetyIncidentsList` / `IncidentLoggingModal`: keep data fetching, filters,
  modal open/close/submit/validation and all text/aria.

## Gates

`bash scripts/design/check.sh typecheck|lint|unit|build` must all pass.
