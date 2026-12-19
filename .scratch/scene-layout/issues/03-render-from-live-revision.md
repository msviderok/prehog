# 03: Scenes render from the live Revision

Status: resolved
Area: scene
Blocked by: 02
Spec: `.scratch/scene-layout/spec.md` v1.2 (D4, D10, D12, D14)

## What

0. **v1.2 schema first:**
   - Extend `engine-bridge/layout-types.ts`, its validation and `convex/layoutPublishingFields.ts` with D14 (`repeat:'both'`, `tile`, `flipX`, `brightness`).
   - Update the `-layout.ts` seed data so no look stays in JSX classes: town `tile: 40`; pillars get a `width` override of 1.5× and `repeat:'x'`; drilling hog `flipX`; tour `brightness`; two-axis backgrounds use `repeat:'both'`; centring and full-width classes become numbers.
   - Re-seed DEV with `scripts/seed-layouts.ts --reset-dev`: it refuses to run unless the deployment is DEV, wipes the `layout_*` tables, then seeds. Production is never touched.
1. The `_authed/<scene>` route loaders await `layoutPublishing.live({key: scene})` and `live({key: 'perspective'})` before the Scene draws. There is no bundled fallback. While mounted, the Scene subscribes and applies new Revisions live.
2. On a new Revision, rebuild `sceneGeometry` and re-clamp every Player into the new Floor edges with `move(p, {x:0,y:0})`.
3. A generic `Scene.Layout` renders every `AssetElement` through `Asset` in a fixed order:
   - `backdrop` plane first, in Layout order
   - then `floor` plane, z-ordered by `depth(footY).order` together with the Players
4. Behaviour registry (D12): code can attach motion or child parts to an asset by element id, for example `registerBehaviour('truck', TruckParts)`, which adds the wheels plus the driving and spinning animations. The Layout never stores animations or child parts. Every look field in the Layout maps to an inline CSS variable or filter on `Asset`; no per-asset classes remain for transform or filter.
5. Encounter registry: each Scene registers its Encounters in code by key, for example `registerEncounter('wardrobe', Component)`. A component receives its `EncounterElement` (position plus trigger) and renders its marker, popover or dialog through the existing `InteractiveNode` parts. Collision with the trigger uses `footBox` against `trigger` (replaces `eventMarkerRadius` hitboxes in `InteractiveNode.marker.tsx`).
   - If a Layout names an unregistered key, it is skipped in the game, logged once in dev, and reported to the engine (slice 04).
6. Remove every hard-coded position, group wrapper transform and filter class (`scale-y-130`, `sepia-100`, `hue-rotate-*`, `blur-*`, `opacity-*`, `[--skx:*]`, `[--rz:*]`) from `main/tour/application/pet/-scenery.tsx` and `tour/-tourStages.tsx`. Delete the temporary `-layout.ts` files, `application/-walkthrough/scene-settings.ts`, `FLOOR`, `STOP_POS` and `SCENE.*.playerInitialX/Y`.
   - Scene width/height stay in code, since the engine doesn't edit them.
   - Walkthrough stop positions become `EncounterElement`s.

## Acceptance

- The scenery files contain no numeric `x=`, `y=` or `scale=` props: `! grep -RnE "\b(x|y|scale)=\{[0-9]" src/routes/_authed/*/-scenery.tsx`.
- Publishing a seeded Revision with one asset moved shows the move in an open player tab without a reload.
- Before/after screenshots match slice 01's "after" screenshots exactly, because the seed is a transcription of them.

## Comments

### Implementation

- The five route loaders await the live Layout and Perspective. `Scene.Layout` subscribes while mounted, renders backdrop assets in Layout order, and depth-sorts floor assets and Players by foot Y. `GameState` rebuilds geometry and re-clamps local and remote Players on a live change. The game has no bundled Layout fallback.
- Encounter registries receive the authored element and overlap its trigger rectangle with the Player foot box. Marker art retains its original dimensions. Existing popovers, dialogs, the wardrobe, tour chapters, and walkthrough content remain in code. Tour triggers extend to the fixed Player foot line so the original marker height still works with foot collision. The walkthrough debug overlay and classic marker toggle were retired with `scene-settings.ts`.
- Seed input now lives under `scripts/layout-seed/` and is only used by the DEV seed and tests. The reset verifies the selected personal DEV deployment and its cloud URL, then clears and reseeds the three `layout_*` tables in one transaction. Application uses a 40% town tile and stretched pillar bounds. Tour uses two-axis tiling and authored brightness. Pet uses one scene-sized image because the old repeat utilities applied to the outer div while the image was stretched on its pseudo-element. Main uses authored mirroring and backdrop order.
- The app generates sprite footprints for all route PNGs without modifying images. `sceneGeometry` exposes sprite Obstacle bounds in world units for the editor seam.

### Registered behaviours

| Scene | Element IDs | Code |
| --- | --- | --- |
| Main | `experience`, `intro`, `building_3`, `pet`, `application`, `building_5`, `building_1`, `personal`, `temp1_with_table`, `temp2` | Encounter-responsive highlighting. `building_1` also carries the drawboard wall. |
| Main | `sign` | Hinged 3D pose, neon title, and animation. The X-axis perspective transform is outside the v1.2 asset fields. |
| Tour | `stage1`–`stage5` | Attached shadows, hover lift, and dialog view transitions. |
| Application | `truck`, `hog_donotcross`, `hog-drill`, `hog_noting` | Truck movement and attached spinning wheels, plus walkthrough carets. The drill keeps its original `saturate(1.1)` effect in the registered behaviour because v1.2 has no saturation field. Its flip and hue are authored. |

### Ticket 04 seam

The `LayoutHost` shape can be implemented as written. The mounted Layout has the scoped registries, the route catalog supplies image metadata, and `data-layout-id` identifies rendered assets and markers. `sceneGeometry.footprint(id)` returns the world-space sprite Obstacle. The game frame has `display: contents`, so the adapter should derive world-space screen coordinates from the scaled Scene rect and its camera translation. Local draft preview should feed the same renderer and geometry; it needs snapshot identity distinct from the live revision numbers. The engine can compare Encounter keys in the draft with the mounted registry to report unregistered Encounters.

### Files

- Shared loader, renderer, registry types, Player painting, geometry, and interactive layers in `src/routes/_authed/-components/`.
- All five Scene routes and their Encounter content. Removed route `-layout.ts` fixtures, `STOP_POS`, and the walkthrough `scene-settings.ts`.
- Layout validation and publishing in `engine-bridge/layout-types.ts`, `convex/layoutPublishingFields.ts`, and `convex/layoutPublishing.ts`. Spawn reads in `convex/model/layouts.ts`, `convex/model/users.ts`, and `convex/gameState.ts`.
- DEV fixtures and reset in `scripts/layout-seed/` and `scripts/seed-layouts.ts`. Asset footprint generation in `assets.plugin.ts`.

### Verification

| Gate | Result |
| --- | --- |
| Convex and root TypeScript, engine check, design-system check | Passed |
| Scenery numeric placement grep, spec forbidden-pattern grep, and `git diff --check` | Passed |
| Focused publishing, replication, and geometry tests | 17 passed across 3 files. |
| `vp test --run` | 133 tests passed. Eight pre-existing Node test files reported no Vitest suite. HEAD had 13 failing files, with zero new failing files in ticket 03. |
| `vp check` | Formatting findings in 322 files, versus 320 at ticket 02 and 300 at HEAD. New and touched files follow repository style under the agreed gate rule. |
| DEV deployment and reseed | Deployed with `pnpm exec convex dev --once`, reset all six keys, and verified idempotent seed. A production selector was refused before the CLI ran. The reset integration test also rejects a mismatched URL. |
| Live publish and rollback | The main pet asset moved from X=40 to X=42 on the same DOM node and navigation. DEV Revision 2 applied the move, and rollback restored the Revision 1 snapshot as Revision 3 in the same tab. |
| Multiplayer | The independent browser profile redirected to Clerk login. The two-identity Convex test verifies vertical-only batches, saved Y, Scene transitions, and the remote paint function's vertical transform and depth from the observed samples. Live painting with a second signed-in user remains unverified. |

### Screenshots

Compared both sizes with ticket 02. The same scenery composition is visible. The captures are PNG frames from the preview recordings scaled to the requested CSS viewport sizes. Animation phase, pixel sampling, minor camera offsets, and the application baseline's retired debug overlays account for visible differences.

| Scene | 1920×1080 | 390×844 |
| --- | --- | --- |
| Main | [before](../shots/02/after/main-1920x1080.png) · [after](../shots/03/after/main-1920x1080.png) | [before](../shots/02/after/main-390x844.png) · [after](../shots/03/after/main-390x844.png) |
| Tour | [before](../shots/02/after/tour-1920x1080.png) · [after](../shots/03/after/tour-1920x1080.png) | [before](../shots/02/after/tour-390x844.png) · [after](../shots/03/after/tour-390x844.png) |
| Application | [before](../shots/02/after/application-1920x1080.png) · [after](../shots/03/after/application-1920x1080.png) | [before](../shots/02/after/application-390x844.png) · [after](../shots/03/after/application-390x844.png) |
| Pet | [before](../shots/02/after/pet-1920x1080.png) · [after](../shots/03/after/pet-1920x1080.png) | [before](../shots/02/after/pet-390x844.png) · [after](../shots/03/after/pet-390x844.png) |
| Personal | [before](../shots/02/after/personal-1920x1080.png) · [after](../shots/03/after/personal-1920x1080.png) | [before](../shots/02/after/personal-390x844.png) · [after](../shots/03/after/personal-390x844.png) |
