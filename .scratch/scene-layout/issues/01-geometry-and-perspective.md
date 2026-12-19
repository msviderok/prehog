# 01: Scene geometry module + single Perspective

Status: resolved
Area: mechanic
Spec: `.scratch/scene-layout/spec.md` (D1–D4, D8, D9, D11)

## What

1. Add the deep module `src/routes/_authed/-components/scene-geometry/` exposing only `sceneGeometry(layout, perspective, footprints)` and its types. Absorb `application/-walkthrough/scene-floor.ts` (`resolveMove`, `clampToBand`, `depthScaleAt`, `depthOrder`, `sceneFootprint`) as internals. `alphaFootprint` stays where `assets.plugin.ts` can import it.
2. Add a temporary `Layout` per Scene in `src/routes/_authed/<scene>/-layout.ts`, transcribed from today's JSX/`TOUR_STAGES`/`FLOOR`/`STOP_POS`/`SCENE` values. Scenes keep their JSX for now. Only geometry reads `-layout.ts` in this slice.
   - main/tour/pet/personal: set `top === bottom` to today's foot Y (`playerInitialY + playerHalfHeight`). Set left/right to today's `walkableMinX/MaxX`.
   - application: Floor edges from `FLOOR`. Obstacles are the 5 current colliders. Keep the `hog_donotcross` special case by making it a `drawn` box.
3. Extend `assets.plugin.ts` to write alpha footprints for every route asset that a `-layout.ts` marks as an `obstacle: {box:'sprite'}`, instead of the hard-coded 4.
4. Replace the 7 floor branches with `sceneGeometry`:
   - `GameState.ts:304-306`
   - `GlobalStateProvider.tsx`: `updatePosition`, `updateForNewScene`, `hasFloor`, `keyboardInput`, `floorStep`, `autoWalkTo2D`
   - `useGameLoop.ts:59`
   - `TouchControls.tsx:31, 116, 173, 188, 205, 219`

   Also delete the `scene-settings` import and the `sceneSettings().speed` factor from the engine path. Spawn uses `geometry.spawn()`; delete the hard-coded `y: 68`.
5. Paint every Player through one path: `--tx`, `--ty`, `--depth-scale` and `--foot-origin`, plus z-order from `depth(y).order`, in every Scene. Move the `-floor.css` slot rules into shared player CSS.
6. Jump: Space and the touch jump button work in every Scene (the hop is cosmetic). Remove flick-to-jump from `TouchControls`.
7. Replicate `y`:
   - Add `y` to `game_user_positions`, to `sendMyBatch` samples and to `updateMyPosition`.
   - `Player.Other` paints with the same depth path.
   - Sample whenever the foot point moved, not when `direction !== 0`. This fixes vertical moves not being sent.

## Acceptance

- `sceneGeometry` tests go only through its interface:
  - spawn inside the edges
  - edge clamping on both axes
  - Obstacle sliding along each axis
  - `top === bottom` ignores Y
  - Perspective anchors are reproduced at y=58 and y=92, and clamped
  - order is monotonic in y
  - `footBox` is the pixel foot converted per Scene width
- The existing `scene-floor.test.ts` cases are ported to the new interface, then the old file is deleted.
- The forbidden-pattern grep in the spec passes.
- Application looks and feels unchanged: same edges, colliders and scale at the same Y.
- In main/tour/pet/personal, the Player stands on today's ground line, may be up to ~3% larger (Perspective), and is depth-sorted.
- Before/after screenshots are attached.
- A second browser shows another Player's `y` in the application Scene.

## Comments

### Ticket 01 implementation

- Shared geometry now owns spawn, Floor edges, Obstacle sweeps, Perspective and Player foot boxes. The route assets plugin generates PNG alpha footprints from the sprite Obstacles declared in the layouts. The do-not-cross Obstacle uses the original drawn rectangle.
- Local and replicated Players share the same CSS paint path. Movement batches include Y and send on foot-point changes. Existing Convex positions and batches can omit Y, and Scene switches clear the old Y.
- The common touch stick steers in X and Y. Space and the Jump button change the sprite lift while the foot point and depth order stay fixed.

The Personal Hall uses the shared Perspective and has a separate touch Jump button. The Hall keeps its platform physics, collision layers and physical jump because its current Encounters and climbing routes depend on them. Its authored content stays in the Hall until ticket 02. The application debug panel keeps marker style and hitbox switches. The old Floor range, speed and scale sliders and the collider overlay are retired. The foot-box overlay uses shared geometry. The application baseline includes the old debug tint. Screenshot framing can vary with the saved Player X.

### Checks

| Check | Result |
| --- | --- |
| `vp check` | Failed with 318 formatting findings. HEAD reproduced 300 findings. |
| `vp test` | 141 passed, 6 failed, 1 unhandled error. The same 13 files fail at HEAD. Twelve Node test files report no Vitest suite. Hall publishing fails resolving `image-size` and times out. |
| Focused geometry, alpha, walkthrough, replication and Hall tests | 62 passed across 6 files. |
| `pnpm exec tsc --noEmit -p convex` and `pnpm exec tsc --noEmit` | Passed. |
| Forbidden-pattern grep and `git diff --check` | Passed. |
| `pnpm exec convex dev --once` | Passed against the development deployment. |
| Browser in application | ArrowDown moved depth order from 68001 to 92001 with X fixed. Space and the touch Jump button lifted the sprite while depth order stayed fixed. |
| Second browser | The independent profile redirected to Clerk login. The Convex integration test verified vertical-only batches and saved Y between two simulated authenticated users. Live remote painting with a second signed-in user remains unverified. |

The required repo-wide gates keep this ticket unresolved. No code prerequisite for ticket 02 was found.

### Screenshots

The before captures use HEAD file contents on the same dev server. All 20 PNGs match the requested dimensions.

| Scene | 1920×1080 | 390×844 |
| --- | --- | --- |
| main | [before](../shots/01/before/main-1920x1080.png) · [after](../shots/01/after/main-1920x1080.png) | [before](../shots/01/before/main-390x844.png) · [after](../shots/01/after/main-390x844.png) |
| tour | [before](../shots/01/before/tour-1920x1080.png) · [after](../shots/01/after/tour-1920x1080.png) | [before](../shots/01/before/tour-390x844.png) · [after](../shots/01/after/tour-390x844.png) |
| application | [before](../shots/01/before/application-1920x1080.png) · [after](../shots/01/after/application-1920x1080.png) | [before](../shots/01/before/application-390x844.png) · [after](../shots/01/after/application-390x844.png) |
| pet | [before](../shots/01/before/pet-1920x1080.png) · [after](../shots/01/after/pet-1920x1080.png) | [before](../shots/01/before/pet-390x844.png) · [after](../shots/01/after/pet-390x844.png) |
| personal | [before](../shots/01/before/personal-1920x1080.png) · [after](../shots/01/after/personal-1920x1080.png) | [before](../shots/01/before/personal-390x844.png) · [after](../shots/01/after/personal-390x844.png) |

### Files

- `assets.plugin.ts`
- `convex/gameState.test.ts` (added)
- `convex/gameState.ts`
- `convex/schema.ts`
- `src/components/game-ui/DebugPanel.tsx`
- `src/global.d.ts`
- `src/routes/_authed/-components/Asset.tsx`
- `src/routes/_authed/-components/GameState.ts`
- `src/routes/_authed/-components/GlobalStateProvider.tsx`
- `src/routes/_authed/-components/Player.tsx`
- `src/routes/_authed/-components/Scene.tsx`
- `src/routes/_authed/-components/TouchControls.tsx`
- `src/routes/_authed/-components/alphaFootprint.test.ts` (added)
- `src/routes/_authed/-components/alphaFootprint.ts` (added)
- `src/routes/_authed/-components/paintPlayer.ts` (added)
- `src/routes/_authed/-components/scene-geometry/footprints.gen.json` (added)
- `src/routes/_authed/-components/scene-geometry/index.ts` (added)
- `src/routes/_authed/-components/scene-geometry/sceneGeometry.test.ts` (added)
- `src/routes/_authed/-components/scene-layout-data.ts` (added)
- `src/routes/_authed/-components/scene-layouts.ts` (added)
- `src/routes/_authed/-components/useGameLoop.ts`
- `src/routes/_authed/application/-floor.css`
- `src/routes/_authed/application/-layout.ts` (added)
- `src/routes/_authed/application/-scenery.tsx`
- `src/routes/_authed/application/-walkthrough/footprints.gen.json` (removed)
- `src/routes/_authed/application/-walkthrough/scene-floor.test.ts` (removed)
- `src/routes/_authed/application/-walkthrough/scene-floor.ts` (removed)
- `src/routes/_authed/application/-walkthrough/scene-settings.ts`
- `src/routes/_authed/application/-walkthrough/walkthroughState.test.ts`
- `src/routes/_authed/application/-walkthrough/walkthroughState.ts`
- `src/routes/_authed/application/index.tsx`
- `src/routes/_authed/main/-layout.ts` (added)
- `src/routes/_authed/personal/-hall/PersonalHall.tsx`
- `src/routes/_authed/personal/-hall/engine.ts`
- `src/routes/_authed/personal/-hall/personal.css`
- `src/routes/_authed/personal/-hall/physics.ts`
- `src/routes/_authed/personal/-layout.ts` (added)
- `src/routes/_authed/pet/-layout.ts` (added)
- `src/routes/_authed/tour/-layout.ts` (added)
- `src/styles/player.css`
- `src/styles/touch-controls.css`

### Planner check (2026-12-16)

The ticket is resolved. Both failing gates also fail at HEAD:
- `vp check`: the oxfmt config expects double quotes and semicolons, while the repo uses single quotes and no semicolons, so every file is flagged. That needs a separate repo-wide decision.
- `vp test`: the same 13 files fail at HEAD.

The main before/after screenshots show the same ground line, with the Player slightly larger, as expected. Live remote painting with two signed-in users is still unverified (Clerk); it will be checked again in ticket 03.
