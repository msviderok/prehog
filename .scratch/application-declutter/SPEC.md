# SPEC v6 — Application scene declutter (2D walk, collisions, pip markers, stop merge)

Status: LOCKED (decisions confirmed by user 2026-12-13). Implementer: do **not** make design decisions. If anything here is ambiguous, impossible, or conflicts with the code, STOP and ask (see §11). Answers arrive as SPEC v2, v3…

Scope: `/application` scene only (`src/routes/_authed/application/**`) plus the minimum engine/shared changes listed below. All other scenes (`main`, `tour`, `pet`, …) must behave **exactly** as today.

Required reading before coding:
- `DESIGN.md` (locked surfaces, tokens, z-layers, motion, layer boundary)
- `convex/_generated/ai/guidelines.md` (for the Convex change)
- Skills: `$frontend-design`, `$emil-design-eng`, `$modern-web-guidance`, `$mobile-native`, `$gestures` (touch stick), `$animate` (marker transitions)

---

## 1. Decisions (locked)

| # | Decision |
|---|---|
| D1 | Player walks freely in X **and Y** inside a *floor band* on `/application`. Enabled by an opt-in per-scene flag; default off for every other scene. |
| D2 | Depth sorting: anything whose foot-Y is lower on screen (closer to viewer) renders in front. Player scale lerps 0.85× (top of band) → 1.0× (bottom of band). |
| D3 | Input on Y-enabled scenes: W/↑ = up, S/↓ = down, **Space = jump** (W/↑ no longer jump there). Touch: stick vertical axis = Y movement; a dedicated tap **Jump** button; "flick up to jump" hint hidden. |
| D4 | Collisions: hand-authored axis-aligned **foot rectangles** for props whose feet are on the floor band. Scaffold/background props never collide. Player is a foot rectangle too. Resolve by axis-separated sliding (no tunnelling, no pathfinding). |
| D5 | Walkthrough stops use `STOP_POS: {x, y}` approach points; auto-walk = straight line toward the point with the same sliding collision resolve. Approach points are authored so each is reachable in a straight line from anywhere in the band (verify with the debug overlay). |
| D6 | New marker style: small **pip** at each interaction point; only the **nearest** in-range stop expands into a compact chip (label + `E` keycap). Visited stops show a dimmed pip with a check. Old ring/pill markers remain available behind a Debug-only toggle; **new is default**. |
| D7 | Hover popover teasers (`InteractiveNode.Popover` "What You'll Be Doing" etc.) removed from `/application`. |
| D8 | "Go back" door uses the same pip system with an exit-arrow glyph, at left edge of the floor band. |
| D9 | Stops `who` + `do` merge into a single stop `role`, hosted by the **scaffold drill hog**. The large foreground drill hog (`data-bottom-hogs` → `hog_drill.png` scale 0.55) is **deleted**. Tour has 4 stops. |
| D10 | `role` narration = `who` lines followed by `do` lines (concatenated, same order, unchanged text). `role` dialog shows `content-section-2` then `content-section-3` stacked. |
| D11 | Convex: add `'role'` to `walkthroughStopId`; keep `'who'` and `'do'` as accepted legacy literals. Reads normalize `who|do → role` (dedupe). New writes only ever write `role`. No data migration. |
| D12 | New **"Scene"** tab in `DebugPanel` with the controls in §7. |
| D13 | No other prop removal/trim in this change. |

---

## 2. Coordinate contract

- Use the **same coordinate system as `Asset` `x`/`y` and `InteractiveNode.Marker.Root` `x`/`y`** (scene-relative units; current marker row is `MARKER_Y = 72`). First task: confirm the axis origin/direction of `y` in that system and write it as a one-line comment at the top of the new `scene-floor.ts` (§4). If `Asset.y` and `Marker.y` use *different* conventions, STOP and ask.
- **v2 resolution:** both systems are y-down in scene units, but `Asset` (`src/styles/asset.component.css`) anchors at the sprite **top edge** while `Marker.Root` (`InteractiveNode.marker.tsx`) anchors at the hitbox **center**. All floor math (`FLOOR`, colliders, `STOP_POS`, `PIP_POS`, `player.y`) uses **marker space**: y-down, a point is a point (no box anchor). For assets, derive foot Y = `asset.y + renderedHeight` (rendered height converted to scene units with the same scale math the Asset uses). Put that conversion in one helper (`assetFootY`) in `scene-floor.ts` with a unit test. Do not change `Asset` or `Marker.Root` anchoring. This is not a stop condition anymore.
- "Foot point" of an entity = bottom-center of its sprite in that coordinate system.
- `player.x` keeps its existing meaning. Add `player.y` (foot Y) in the same units as marker `y`.

## 3. Engine changes (opt-in, zero behaviour change elsewhere)

Files: `src/routes/_authed/-components/GameState.ts`, `GlobalStateProvider.tsx`, `TouchControls.tsx`, `src/global.d.ts` (types only as needed).

1. Per-scene config `floor?: SceneFloorConfig` (absent = today's behaviour). Only `application` sets it.
2. `player.y`, `player.updatePosition(x, y?, …)` — `y` ignored when scene has no `floor`. Hitbox gains `y1/y2` only when floor is enabled.
3. Movement per tick (floor scenes): velocity from input vector, normalized so diagonal speed == horizontal speed. Then `resolveMove()` (§4). Player speed multiplier from debug config (default 1.0 = existing horizontal speed).
4. Depth: set the player's and every collidable prop's z-order from foot-Y via a CSS custom property (e.g. `--depth`) driving `z-index` *within* the existing `--z-scene` layer. Do not touch `--z-marker`+ layers. Player scale via CSS var (`--depth-scale`) on the player element, composited with existing transforms (do not clobber `translate`/`--tz` set by `applyPlayerPose`; jump/fall animations must still look identical).
5. Jump: Space keeps triggering the existing jump everywhere (v6: Space is already the only jump key today). On floor scenes W/↑ and S/↓ are new movement bindings. Jump keeps the player's current `y` as ground.
6. `player.autoWalkTo(x)` → add `player.autoWalkTo2D({x, y})` for floor scenes (straight-line + `resolveMove`, stops when within 0.5 units or when progress < 0.05 units over 250 ms = blocked → resolve as "canceled" exactly like today's cancel semantics). Keep `autoWalkTo(x)` untouched for other scenes.
7. Camera follow stays horizontal-only (no vertical camera).
8. Touch (`TouchControls.tsx`): on floor scenes the stick's vertical component drives Y; render a **Jump** tap button using the existing `Keycap`/`KeycapButton` style (bottom-right, ≥ 44×44 px hit area, `touch-action: none`), hide the "flick up to jump" hint. Non-floor scenes unchanged.

## 4. Pure logic — `src/routes/_authed/application/-walkthrough/scene-floor.ts` (+ `scene-floor.test.ts`)

No DOM, no Solid. Export exactly:

```ts
export type Rect = { x1: number; y1: number; x2: number; y2: number } // x1<x2, y1<y2
export type SceneFloorConfig = {
  top: number; bottom: number           // band limits on y
  minX: number; maxX: number            // reuse walkableMinX/MaxX
  playerFoot: { halfW: number; halfH: number }
  depthScale: { top: number; bottom: number } // 0.85 / 1.0
  colliders: Collider[]
}
export type Collider = { id: string; rect: Rect }
export function clampToBand(p: {x:number;y:number}, cfg: SceneFloorConfig): {x:number;y:number}
export function resolveMove(from: {x:number;y:number}, delta: {x:number;y:number}, cfg: SceneFloorConfig): {x:number;y:number}
// axis-separated: apply dx, push out of any overlapping collider on x; then dy, push out on y; then clampToBand.
export function depthScaleAt(y: number, cfg: SceneFloorConfig): number   // linear, clamped
export function depthOrder(footY: number, cfg: SceneFloorConfig): number // integer 0..1000, larger = in front
export function nearestStop<T extends {id:string;x:number;y:number}>(p:{x:number;y:number}, stops: T[], radius: number): T | null
// euclidean; ties → lower x; returns null if none within radius
```

Tests (Vitest, `vp test`) — all must exist and pass:
1. `resolveMove` slides along a wall (moving diagonally into a vertical collider keeps the y component).
2. `resolveMove` never ends inside any collider for 1000 random deltas (seeded).
3. No tunnelling: delta larger than collider width still stops at the collider edge.
4. `clampToBand` clamps both axes.
5. `depthScaleAt(top)=0.85`, `(bottom)=1.0`, midpoint = 0.925, out-of-band clamped.
6. `depthOrder` monotonic in y.
7. `nearestStop`: in-range nearest wins; out of range → null; tie → lower x.
8. Each `STOP_POS` (§6) is inside the band and not inside any collider. Reachability (v4): sample a grid of start points across the band (step 2 units), skip points inside colliders. From every free start point, walking straight toward each STOP_POS in steps of 0.25 through `resolveMove` (max 2000 steps) reaches within 0.5 units. Axis-separated sliding lets the y component carry the player around a wide collider. If any start fails, fix the collider/STOP_POS numbers. Do not add routing.
9. Stop-id normalization (§8) `normalizeVisited(['who','do','values'])` → `['role','values']`.

## 5. Markers (`/application` only)

Implement as a new marker variant inside the existing interactive layer (`src/routes/_authed/-components/interactive-layer/InteractiveNode.marker.tsx` / `Markers.layer.tsx`) selected per node via a prop, e.g. `<InteractiveNode.Marker.Pip …/>`. Keep `Marker.Pill` code path intact for the toggle and for other scenes.

**DOM/class contract**
```
<div data-marker-pip data-state="idle|near|visited" data-kind="stop|exit" data-surface="scenery">
  <span data-pip aria-hidden="true"></span>            // 12×12 visual, rotated-45° square (diamond)
  <span data-chip>                                     // only rendered/visible when data-state="near"
    <span data-chip-label>{label}</span>
    <Keycap>E</Keycap>                                  // existing keycap component, small size
  </span>
  <button data-hit class="sr-only-focusable" aria-label={label}>…</button> // ≥44×44 hit area, same onInteract
</div>
```
- Anchor: pip sits at the stop's **interaction point** (§6 `PIP_POS`), not at `STOP_POS`. Chip appears **above** the pip, centered, `--z-marker`.
- Pip styling: fill `--ph-mustard-yellow`, `2px` ink border (`--foreground` of scenery surface / ink-black token used by scenery placards), `--shadow-2xs`. Visited: fill `--notebook-bg`, opacity 0.6, a `✓` glyph (Grandstander, 9px) centered, border unchanged. Exit kind: pip replaced by a 14px ink "←" glyph on cream circle, same border/shadow.
- Chip styling: scenery placard — `--notebook-bg` ground, `3px` ink border, `--shadow-md`, `--radius-sm`, label in `--font-display` 14px, padding 4px 8px, gap 6px. No mustard ribbon (too heavy at this size).
- Idle pip has a subtle bob: `translateY` 0 → -2px, 1.6s `--ease-in-out` infinite alternate; disabled under `prefers-reduced-motion`.
- Chip enter: opacity 0→1 + `translateY(4px)`→0 + `scale(.96)`→1, `--duration-normal` `--ease-out`; exit `--duration-fast`. Transition explicit properties only (never `transition-all`). Interruptible (CSS transitions, not keyframes).
- Only ONE chip visible at a time: the `nearestStop` result with radius = debug `proximityRadius` (default **8** units). `E` interacts with that node only. The existing `preferNearest` logic must yield the same node — reuse/replace it, don't run two competing selectors.
- No ground rings, no glow, no `InteractiveNode.Popover` on `/application` when the new style is active.

**Toggle**: debug config `markerStyle: 'pip' | 'classic'` (default `'pip'`). `'classic'` renders today's exact markers + popovers (positions from current code, `who`/`do` merged into a single `role` pill at x=34). Persist the toggle like other DebugPanel settings.

## 6. Scenery & stop data

`-scenery.tsx`:
- Delete `<div data-bottom-hogs>`'s `hog_drill.png` asset (keep `hog_noting.png` as is). **v3:** the floor pit is baked into that sprite, so it disappears with it. That is intended. Do not add a separate pit asset, and add no pit collider.
- Delete the `hog-role` and `hog-do` nodes; add one `hog-role` node (`id="hog-role"`) attached to the scaffold drill hog, `onInteract={() => openStop('role')}`, dialog = §5 merged dialog.
- Move `<SpeakCaret for="who" />` → remove; scaffold drill hog's caret becomes `for="role"`.
- Add `data-depth-collider` wrappers (or equivalent) so each collidable prop gets `--depth` from its foot-Y.

`walkthroughState.ts`: replace `STOP_X` with:
```ts
export const STOP_POS: Record<StopId | 'door', { x: number; y: number }>  // where the player stands
export const PIP_POS:  Record<StopId | 'door', { x: number; y: number }>  // where the pip draws
export const FLOOR: SceneFloorConfig // band + colliders
```
Initial values (implementer tunes ONLY these numbers using the debug overlay so that: pip sits at the hog's feet/tool, approach point is directly in front of the hog, test 8 passes; report final numbers in the handoff):
- band `top: 58`, `bottom: 92`; `depthScale {top:.85,bottom:1}`; `playerFoot {halfW:2, halfH:1.5}`.
- `door` x 6 (v4: must be ≥ walkableMinX; STOP_POS door = {x: 6, y: 74} or the nearest free point below the barrier collider; PIP_POS door at the same x, just in front of STOP_POS); `values` x 22; `role` x 33; `requirements` x 58; `nice` x 78. STOP_POS y = 74 for all as a starting point.
- Colliders: one foot rect per floor prop present in the scene after §6 deletions — at minimum the do-not-cross barrier, the noting hog, scaffold-tower legs that reach the floor. Name each `id` after its asset.
- **v5 — truck:** the forklift truck (foot Y ≈ 47.36, above the band, animated horizontally) is background scenery. Keep its animation, give it **no collider**, and keep the `requirements` stop and pip at its x. General rule (D4): a prop whose foot Y is outside the band, or that moves, never collides. Apply this yourself without stopping.
- **v4 — no pockets rule:** if a collidable prop sits on the band edge so that the strip between its foot rect and the band edge would be a dead-end pocket (e.g. the do-not-cross barrier spanning x≈0.44–22.27 on the left), extend that collider to the band edge (here: `y1 = band top`). Fences block; nobody walks behind them. No waypoint routing, no door exemption.

`DOCK_TOP`: replace `'who'` with `'role'`.

## 7. Debug panel — new "Scene" tab

In `src/components/game-ui/DebugPanel.tsx`, follow the existing tab/slider/persist/"copy JSON" patterns exactly (`DebugSlider`, storage, `DEFAULTS_ENDPOINT` behaviour). Visible only when current scene has a `floor`.

| Control | Type | Range | Default |
|---|---|---|---|
| Marker style | segmented `pip` / `classic` | — | `pip` |
| Show colliders | toggle | — | off |
| Show stop/pip points | toggle | — | off |
| Floor top | slider | 30–90, step .5 | 58 |
| Floor bottom | slider | 50–100, step .5 | 92 |
| Speed × | slider | 0.5–2, step .05 | 1 |
| Depth scale top | slider | 0.6–1, step .01 | .85 |
| Depth scale bottom | slider | 0.8–1.2, step .01 | 1 |
| Proximity radius | slider | 2–20, step .5 | 8 |
| Copy scene JSON | button | — | copies `{floor, stopPos, pipPos, colliders, markerStyle, speed, proximityRadius}` |

Overlays (when toggled): colliders = 1px dashed red outlines with id label (mono 10px); band = translucent band edges; STOP_POS = small blue cross; PIP_POS = small yellow cross; player foot rect = green outline. Overlays are `pointer-events: none`, dev-only (`import.meta.env.DEV`), never shipped in prod builds.

## 8. Walkthrough & Convex

- `types.ts`: `StopId = 'values' | 'role' | 'requirements' | 'nice'`. Add `LegacyStopId = 'who' | 'do'`.
- `script.json`: replace the `who` and `do` stop entries with one `role` entry: `marker: "Meet the role"`, `lines = [...who.lines, ...do.lines]`, keep any other fields from `who` (teaser text: use `who`'s). Do not edit line text.
- `store.ts`: `walkTo` takes `{x,y}` and uses `autoWalkTo2D`; `openStop(id)` uses `STOP_POS[id]`. Cancel semantics unchanged.
- Add `normalizeVisited(ids: (StopId|LegacyStopId)[]): StopId[]` in `walkthroughState.ts` (map who|do→role, dedupe, preserve first-seen order). Use it everywhere visited is read client-side.
- `convex/fields.ts`: add `v.literal('role')` to `walkthroughStopId`; keep `'who'`, `'do'`. `getMyVisited` returns normalized ids (same function logic server-side; do it in `convex/applicationWalkthrough.ts`, typed return stays the validator). `markVisited`: if `stopId` is `who|do`, store `role`. Run `npx convex codegen` (or project equivalent) if types need regenerating.
- Scorecard / chips / `isComplete` / "x of N" automatically use 4 stops — verify the copy reads "of 4".

## 9. Copy deck (exact strings)

| Place | String |
|---|---|
| role marker/chip label | `Meet the role` |
| role dialog title | `Who We're Looking For & What You'll Do` |
| door chip label | `Go back` |
| other chips | existing `stopsById.*.marker` values unchanged (`Read values`, `Check requirements`, `Bonus points`) |
| Jump button aria-label / text | `Jump` |
| Debug tab name | `Scene` |

## 10. Verification

Commands (all must pass): `vp check`, `vp test`, `pnpm verify:ds`.

Forbidden-pattern greps (each must return nothing in changed files):
- `rg -n "transition-all" src/routes/_authed/application src/routes/_authed/-components/interactive-layer`
- `rg -n "STOP_X" src` (fully replaced)
- `rg -n "'who'|'do'" src --glob '!**/*.test.ts'` except inside `normalizeVisited` / legacy type
- `rg -n "hog_drill.png" src/routes/_authed/application/-scenery.tsx` → exactly 1 hit (scaffold hog)
- `rg -n "InteractiveNode.Popover" src/routes/_authed/application/-scenery.tsx` → hits only inside the `classic` branch

Manual checklist (run `vp dev`, open `/application`, report each ✅/❌ with a screenshot path):
1. Walk all 8 directions; diagonal speed equals horizontal speed.
2. Cannot enter any collider; slides along them; cannot leave the band.
3. Player passes behind the noting hog/barrier when above their foot line, in front when below.
4. Player visibly smaller at top of band, normal at bottom; jump/fall animation unchanged.
5. Only one chip visible; it swaps as you move between stops; `E` opens that stop.
6. Visited pips dim with ✓ after closing a stop; reload keeps them (Convex).
7. Existing user with legacy `who`/`do` visited shows `role` visited (seed one via dashboard or test).
8. Guided tour: each chip target walks to its STOP_POS and opens; tour completes with 4 stops; scorecard works.
9. Debug → Scene: every control live-updates; overlays draw; Copy JSON works; `classic` toggle restores old markers + popovers.
10. Touch (devtools mobile emulation): stick moves in 2D, Jump button jumps, no flick hint; `/main` and `/tour` touch unchanged.
11. `/main`, `/tour`: keyboard behaviour identical to before (Space jumps; W/↑ unbound as today), no Y movement, markers unchanged.
12. `prefers-reduced-motion`: no pip bob, chip appears without transform.
13. 375px wide viewport: chip never clips offscreen horizontally (flip/shift inside the scene bounds).

## 10b. Spec-vs-code mismatches (v6)

If the spec describes **current** behaviour of other scenes wrongly (e.g. which key jumps), keep the current behaviour unchanged, fix the checklist line in your report, and continue. Do not stop for this.

## 11. Stop conditions (STOP and report instead of improvising)

- ~~`Asset.y` and `Marker.y` use different coordinate conventions.~~ Resolved in v2 (§2).
- Adding Y requires changing behaviour of any non-floor scene.
- Depth sorting needs a z-index outside `--z-scene` or breaks portaled overlays.
- `applyPlayerPose` / jump animation can't coexist with depth scale without visual change.
- Convex validator change would reject existing documents.
- Any visual choice not covered by §5/§7/§9.
- More than ~25 files would change.

## 12. Handoff report (required)

List: files changed, final `FLOOR`/`STOP_POS`/`PIP_POS` numbers, test output summary, grep results, manual checklist ✅/❌ with screenshot paths, open questions. Do not commit or push.

---

# SPEC v7 delta: user feedback after first playtest (2026-12-13)

These rules override anything earlier in this file that conflicts with them.

## v7.1 Collisions come from sprite pixels (replaces hand-typed collider rects)
- **Problem:** the player can walk through `hog_noting`, because hand-typed rects don't match the sprite.
- **Rule:** each collidable floor asset gets its collider computed from its image's alpha channel.
  - Take the opaque pixels (alpha > 32) in the **bottom 20% of the sprite's opaque height**, and use their tight bounding box.
  - Convert that box to scene units with the same scale/positioning math the `Asset` uses. Use `assetFootY` for the bottom edge.
- **Where:** compute once per image, either at build time (a Vite plugin / script that writes a JSON of per-asset alpha bounds) or at runtime from a decoded image. Either is fine; prefer build time if the repo already has an asset plugin (`assets.plugin.ts`).
- **Keep these rules:** the "no pockets" rule (barrier extends to band top), and the rule that moving or off-band props (truck) never collide.
- **Remove:** hand-typed collider numbers, except the barrier's pocket extension.
- **Pure logic:**
  - `alphaFootprint(alphaRows, w, h, sliceRatio=0.2, threshold=32) → {x1,y1,x2,y2}` in image px, with unit tests: a transparent border is trimmed, and a slice ratio is applied.
  - A px→scene conversion, also unit tested.
- **Verify:** the player cannot overlap the base of `hog_noting`, the barrier, or the scaffold feet from any direction. Screenshots required.

## v7.2 Markers behave exactly like before; only the look changes
- **Revert the proximity/`nearestStop`-to-pip triggering** and the separate `PIP_POS` trigger logic. Triggering uses the **original marker system** unchanged in spirit:
  - `InteractiveNode.Marker.Root` hitbox, `collided` state, `preferNearest`, and `E` to interact.
  - The only change is that the hitbox overlap test now also checks Y on floor scenes: player foot rect vs. marker hitbox, both axes.
- **Marker hitbox placement:** on the floor band, directly in front of the owning hog. Use the old marker x values (door 10, values 22, role 34, requirements 58, nice 78), and pick y inside the band in front of each owner.
  - Elevated owners (scaffold role hog, truck) get their hitbox on the floor right under them, at the band's upper area.
  - Every hitbox must be reachable (keep the reachability test, now targeting hitbox centers).
  - `STOP_POS` (guided auto-walk target) = the marker hitbox center.
- **Look (D6 styling kept):**
  - The idle visual is the small pip, drawn **just above the owning hog's head**, with a gentle bob that is disabled under reduced motion.
  - When the marker is `collided`/selected, the chip (label + `E`) shows at that same above-head spot.
  - Visited state = dimmed pip with ✓, still above the head.
  - Pips render in the marker layer above the scene, and never sit on the player's body.
- **Door ("Go back"):** a regular marker as before.
  - Hitbox on the floor at x 10, in front of/below the barrier, inside the band.
  - It has no owner sprite, so its ← pip/chip draws just above the hitbox (where the old pill was), not over the player's head. If the player stands on it, offset the chip upward so it clears the player's head.
- **Debug → Scene overlay:** also draw each marker hitbox (outlined, with its id) and each computed alpha collider. Remove the now-unused proximity-radius slider, and any `PIP_POS` overlay that no longer applies.
- **`classic` toggle:** still restores the old ring/pill visuals over the same marker hitboxes.

## v7.3 Acceptance (manual, screenshots)
1. Walking into the noting hog's base from left, right, above and below is blocked. You can stand in front of its upper body (depth-sorted in front).
2. The truck/requirements chip appears whenever your feet are on its floor hitbox under the truck.
3. No pip or chip ever renders on top of the player's torso while you stand on a hitbox; it's above the hog (or above the player for the door).
4. The door chip shows at its hitbox, as before.
5. All §10 gates rerun. `vp check`: run the formatter (`vp fmt` or the project equivalent) **only on files changed by this feature**, and report the result.

---

# SPEC v8: restore the original scene (user: "the scene looks completely different, markers still not fixed")

**Hard rule: the scene must look identical to `git show HEAD:src/routes/_authed/application/-scenery.tsx`,** except for exactly these agreed changes:
1. Delete the large foreground drill hog (`data-bottom-hogs` → `hog_drill.png` scale 0.55).
2. Merge the `who`/`do` stops into one `role` stop (one marker, `SpeakCaret for="role"` on the scaffold drill hog).
3. Marker visuals become small pips/chips (behaviour = the original marker system, v7.2).
4. 2D walking, collisions and depth sorting must not move, rescale, re-parent or restyle any asset. Depth may only be applied in ways that don't change any asset's rendered position or size.

**Revert:**
- Every asset's `x`/`y`/`scale`/`class`/wrapper must match HEAD. The `hog_noting` move/rescale (0.27 @ 80,50) is reverted to `scale 0.55, x 74, y 25`.
- The `floorAssets` indirection is removed. Wrapper `data-*` divs and the `transform-3d` class on `data-interactive` are restored.
- Refactors such as `<For>` loops and blank-line removals are reverted. The diff to `-scenery.tsx` must be minimal.
- If the barrier/wheelbarrow footprint then blocks reachability, **shrink the walkable band or adjust marker hitbox positions**. Never move or rescale art.

**Verify:** capture a screenshot of HEAD (e.g. `git stash`-free: `git worktree add` a temp checkout at HEAD, or render HEAD's file) and of the current scene at the same viewport and camera position. They must match except for the 4 agreed changes. Provide both screenshots.
