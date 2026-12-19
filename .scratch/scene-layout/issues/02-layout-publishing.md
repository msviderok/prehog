# 02: Layout publishing in Convex, clear personal

Status: resolved
Area: scene
Blocked by: 01
Spec: `.scratch/scene-layout/spec.md` v1.1 (D5, D7, D12), ADR 0001

## What

1. Generalize `convex/hallPublishing.ts` into `convex/layoutPublishing.ts`. Keep:
   - `admin()`
   - the optimistic `expectDraft` / `expectHead` checks
   - `advance`
   - `rollback`
   - paginated `history`

   Every function takes `key: CurrentScene | 'perspective'`. Tables (replacing the 4 `hall_*` tables):
   - `layout_drafts {owner, key, version, updatedAt, snapshot}`, index `by_owner_key`
   - `layout_revisions {key, revision, date, restoredFrom?, snapshot}`, index `by_key_revision`
   - `layout_live {key, revision, snapshot}`, index `by_key`

   `snapshot` is a `v.union` of the `Layout` and `Perspective` validators. Validation lives in a pure module in `engine-bridge/` and is shared with the engine. Convex keeps only the validators, plus a compile-time `Infer<>` type-equality assertion against the bridge types.
2. Queries and mutations:
   - `live({key})` (public, small)
   - `state({key})` (admin)
   - `history({key, before?})` (admin; rows include a short summary such as element count)
   - `saveDraft({key, snapshot, expectedDraft})`
   - `publish({key, expectedDraft, expectedHead, confirmed: true})`
   - `rollback({key, revision, expectedHead, confirmed: true})`

   The editor no longer keeps a revision→material cache. The server is the only source of what is live.
3. Delete:
   - `convex/hallUpload.ts`, `convex/hallPublishingFields.ts`, `convex/hallPublishing.ts`, the `hall_*` tables, and the `uploadthing` dependency (if nothing else uses it)
   - `engine-bridge/{floor,live-floor,bundled-floor,session,tiles}.ts`, plus their tests and the floor-material parts of `index.ts`, `publishing.ts` and `hall.ts`
   - the engine's floor and publishing panels (`engine/src/floor.tsx`, `publishing.tsx`, the floor parts of `draft-sync.ts`)
   - `src/routes/_authed/personal/-hall/` and `tests/hall-publishing.vitest.config.ts`

   Clear `hall_*` documents in **dev** before removing the tables. Prod never received any.
4. Clear personal: `personal/index.tsx` renders the shared `Scene.Root`, a background, `Scene.Players`, and one "Go back" Encounter to main, like `pet/-scenery.tsx`. Remove the unused personal `-assets` only if nothing else imports them. They are catalogued in `.scratch/personal/ENCOUNTERS.md` and can be recovered from git.
5. Seed: an internal mutation `seedLayouts` plus a script `scripts/seed-layouts.ts` (run with `vpx`) that publishes Revision 1 of every Scene from the slice-01 `-layout.ts` files, extended to the full v1.1 `AssetElement`. Every asset gets its look fields: fold group transforms (e.g. `scale-y-130` gives `stretchY: 1.3`) and filters (blur, hue, sepia, opacity) into each element per D12, and include pure-backdrop assets (pillars, town, scaffold row). It also publishes Revision 1 of the Perspective from the D1 defaults. It is idempotent: it skips any key that already has a live Revision.

## Acceptance

- convex-test covers:
  - admin-only on every function
  - draft isolation per key
  - a stale draft or head is rejected
  - publish is atomic (live plus revision)
  - rollback creates a new revision
  - history pagination per key
  - an invalid Layout is rejected (an element outside the Floor edges is still allowed; an unknown `kind` is rejected)
- Running the seed twice publishes exactly one Revision per key.
- `grep -Rn "hall_\|hallPublishing\|UPLOADTHING" convex src engine engine-bridge` returns nothing.

## Comments

### Implementation

- `engine-bridge/layout-types.ts` owns the pure types and snapshot validation. `convex/layoutPublishingFields.ts` asserts exact type equality with the Convex validators.
- `convex/layoutPublishing.ts` exposes public live snapshots and admin draft, history, publish and rollback operations. Revisions and live snapshots advance in one transaction. `convex/layoutPublishing.test.ts` covers seven acceptance cases.
- `scripts/seed-layouts.ts` loads the five `-layout.ts` files and the default Perspective. It uses the local Vite+ runner, `pnpm exec vpx ./scripts/seed-layouts.ts`. The installed global `vpx` treats the script path as a package.
- Personal now uses the shared Scene with a background and a single Go back Encounter. The old Hall assets, publishing panels, floor bridge and UploadThing dependency were removed. Local library browsing, crop tools and license evidence remain in the engine. The library now selects assets for inspection.
- The DEV cleanup removed one legacy draft and three upload records before the schema change. All four legacy tables are empty and absent from the schema. The Convex dashboard requires sign-in to remove the empty table entries. [Convex Data dashboard documentation](https://docs.convex.dev/dashboard/deployments/data#delete-a-table)

### Seed transcription notes for ticket 03

- Seed counts are 12 assets and 11 Encounters for main, 11 and 6 for tour, 30 and 5 for application, 1 and 1 for pet, and 0 and 1 for personal. Encounter element IDs use an `encounter-` prefix while retaining the Encounter registry keys.
- Application uses the JSX coordinates for all eight upper scaffolds and eight vertical pillars. The seed folds in scaffold stretch and opacity, town blur and hue, and pillar sepia. The player spawn is stored at the clamped position ticket 01 already used.
- Truck wheels, tour stage shadows and the main sign's animated transforms belong to behaviours keyed by the corresponding element IDs. The v1.1 shape also has no fields for tour brightness, two-axis tiling or custom tile sizing. Two-axis backgrounds record `repeat: 'x'`. Ticket 03 needs behaviour or background styling for the existing two-axis repeat, town tile sizing, pillar pseudo-element sizing, tour brightness and sprite flips. These visual details still render through the current JSX.

### Verification

| Gate | Result |
| --- | --- |
| Convex and root `tsc --noEmit` | Passed |
| Engine check and build | Passed |
| Publishing acceptance suite | 7 passed |
| Engine credits and keyboard suites via Node | 7 passed |
| DEV seed, two runs | First created all six keys. Second skipped all six. DEV contained exactly six Revision 1 rows. |
| Ticket grep, geometry forbidden-pattern grep and `git diff --check` | Passed |
| `vp test --run` | HEAD 13 failing files. After 8 failing files, all present in the baseline. 132 tests passed. |
| `vp check` | HEAD 300 formatting findings. Ticket 02 start 319. After implementation 320, including 31 paths absent from the HEAD failure list and 11 paths absent from the ticket start failure list. The current source style was used on touched files. |
| Personal route | The Go back marker activated at the Player's position and E returned to main. |

The formatting gate keeps this ticket unresolved. The live API and seeded records are available for ticket 03 on DEV.

### Screenshots

The before links use ticket 01's after captures. The Personal after captures place the Player beside the Go back marker. Both viewport sizes were verified.

| Scene | 1920×1080 | 390×844 |
| --- | --- | --- |
| main | [before](../shots/01/after/main-1920x1080.png) · [after](../shots/02/after/main-1920x1080.png) | [before](../shots/01/after/main-390x844.png) · [after](../shots/02/after/main-390x844.png) |
| tour | [before](../shots/01/after/tour-1920x1080.png) · [after](../shots/02/after/tour-1920x1080.png) | [before](../shots/01/after/tour-390x844.png) · [after](../shots/02/after/tour-390x844.png) |
| application | [before](../shots/01/after/application-1920x1080.png) · [after](../shots/02/after/application-1920x1080.png) | [before](../shots/01/after/application-390x844.png) · [after](../shots/02/after/application-390x844.png) |
| pet | [before](../shots/01/after/pet-1920x1080.png) · [after](../shots/02/after/pet-1920x1080.png) | [before](../shots/01/after/pet-390x844.png) · [after](../shots/02/after/pet-390x844.png) |
| personal | [before](../shots/01/after/personal-1920x1080.png) · [after](../shots/02/after/personal-1920x1080.png) | [before](../shots/01/after/personal-390x844.png) · [after](../shots/02/after/personal-390x844.png) |

### Planner check (2026-12-16)

The ticket is resolved. The new `vp check` findings are new or touched files written in the repo's style, which the oxfmt config rejects; this is the same repo-wide issue noted on ticket 01. `vp test` has no new failures. The four empty legacy `hall_*` tables on DEV are harmless, and they can be deleted from the dashboard whenever convenient.

The look gaps the seed found (two-axis tiling, tile size, flip, brightness) are now spec v1.2 D14 and are handled in ticket 03, step 0.
