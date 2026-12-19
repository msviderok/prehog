---
id: scene-layout
version: v1.2
domain: mechanic
owner-design: anthropic/claude-opus-5-5
implementer: codex/gpt-6.2-sol
substantial: true
title: Single Perspective, Scene geometry and engine-edited Layouts
status: locked
platform: web
approved-at: 2026-12-16
---
# Scene layout

Vocabulary: `GLOSSARY.md` (Scene, Perspective, Floor, Floor edges, Layout, Obstacle, Revision, Draft, Encounter). Decision record: `docs/adr/0001-scene-layouts-live-in-convex.md`. Source review: architecture review candidate #1 "Scene geometry module", grilled 2026-12-16.

## Goal

Every Scene uses the application Scene's Perspective and lets the Player walk in X and Y inside rectangular Floor edges, with Obstacles blocking the Player's feet. Where everything sits (the Layout) is data. It is versioned in Convex and edited in the engine. One deep module, `sceneGeometry`, answers every spatial question, so engine code never branches on which Scene it is in.

## Decisions (all approved by the user)

| # | Decision |
|---|---|
| D1 | There is one shared **Perspective** for all Scenes. The scale is linear in absolute scene Y (all Scenes are 1080px tall): `far {y:58, scale:0.85}` and `near {y:92, scale:1}` by default, extrapolated, then clamped to `[0.5, 1.5]`. It can be edited in the engine and is published like a Layout. |
| D2 | Every Scene has rectangular **Floor edges** `{left,right,top,bottom}` in world units. In main, `top === bottom` for now, so there is no Y movement there. Polygons are out of scope. |
| D3 | An **Obstacle** is any asset with `obstacle` set. Its box is either `sprite` (generated from the asset's alpha footprint by the existing `alphaFootprint` + `sceneFootprint` pipeline, extended to every route asset) or `drawn` (a rect authored by hand). |
| D4 | The Perspective scale applies automatically only to Players. Assets keep their authored `scale`. Every asset on the `floor` plane, and every Player, is z-ordered by foot Y through `depth(y).order`. |
| D5 | Layouts and the Perspective are stored in Convex as Draft → Revision → live, with rollback. The hall publishing code is generalized for this, and its floor material, credit and upload parts are deleted. |
| D6 | The engine is the single place to tune Layouts. It ships to prod for admins only. The asset library (local disk plus Python) stays dev-only. The debug panel's application-only `SceneControls` moves into the engine. |
| D7 | Personal is cleared. It becomes an empty Floor plus a "Go back" Encounter. Its catalogue is kept in `.scratch/personal/ENCOUNTERS.md`. |
| D8 | Space and the touch jump button jump in every Scene. The hop is cosmetic and never changes the foot point or collisions. Flick-to-jump on the touch stick is removed, because the stick now steers in X and Y in every Scene. |
| D9 | Other Players receive `y` as well as `x`. No other part of replication changes here (that is a separate candidate). |
| D10 | An Encounter fires when the Player's foot box overlaps its `trigger` rect. The default rect is today's marker radius. |
| D11 | Image files are never edited. Positions, scale and z-order may change where the single Perspective requires it. This is a one-time exception to the rule that scene art must stay identical. |
| D12 | (v1.1) The Layout holds position and look: x, y, scale, stretchY, rotate, skew, plane, repeat, opacity, blur, hue, sepia. Groups are flattened, so each group's transform/filter is folded into every element in it. Motion and attached parts (truck wheels, animations) stay in code as a **behaviour** keyed by the element id. There are no editable groups. |
| D14 | (v1.2) More look fields: `repeat` gains `'both'`; `tile` (tile width as % of the element width, absent = the image's own size); `flipX` (mirror); `brightness` (0–2, default 1). Stretched tiles (pillars) use the existing `width`/`height` overrides. Centring/full-width utility classes are transcribed to numeric x/y/width/height. |
| D13 | (v1.1) Engine UI = mockup variant A "Rails" (`.scratch/scene-layout/mockup.html`), approved 2026-12-16. Its spec is `.scratch/scene-layout/engine/SPEC.md`. |

## Interfaces (keep the shapes; names may be refined inside the module)

```ts
// World units: x is a percentage of Scene width, y a percentage of Scene height (0–100). The point is the Player's foot.
type Point = { x: number; y: number }
type Rect = { x1: number; y1: number; x2: number; y2: number }

type Perspective = { far: { y: number; scale: number }; near: { y: number; scale: number } }
type FloorEdges = { left: number; right: number; top: number; bottom: number }

type AssetElement = {
  kind: 'asset'; id: string; routeId: string; asset: string
  x: number; y: number; scale: number
  skew?: number; rotate?: number; repeat?: 'none' | 'x' | 'y' | 'both'; width?: number; height?: number
  tile?: number; flipX?: boolean; brightness?: number   // v1.2
  stretchY?: number                    // v1.1: vertical scale multiplier, default 1 (e.g. scaffold row 1.3)
  opacity?: number; blur?: number; hue?: number; sepia?: number   // v1.1 look (px, deg, 0–1)
  plane: 'backdrop' | 'floor'          // backdrop: behind everything, never depth-sorted
  obstacle?: { box: 'sprite' } | { box: 'drawn'; rect: Rect }
}
type EncounterElement = {
  kind: 'encounter'; id: string; encounter: string  // key into the Encounter registry (code)
  x: number; y: number; trigger: Rect               // trigger in world units
}
type Layout = { scene: CurrentScene; floor: FloorEdges; spawn: Point; elements: (AssetElement | EncounterElement)[] }

type SceneGeometry = {
  spawn(): Point
  move(from: Point, delta: Point): Point    // Floor edges + Obstacles (axis-separated sweep, as in today's resolveMove)
  depth(y: number): { scale: number; order: number }
  footBox(p: Point): Rect
}
function sceneGeometry(layout: Layout, perspective: Perspective, footprints: SpriteFootprints): SceneGeometry
```

- The Player's foot size is a pixel constant, `PLAYER_FOOT_PX = { halfW: 38.4, halfH: 16.2 }` (today's application values × 1920/1080). `sceneGeometry` converts it per Scene. Never use world units for the foot.
- When `top === bottom`, `move` ignores Y. This needs no special case: clamping handles it.

## Slices (one ticket each, in order; each slice ships on its own)

1. `issues/01-geometry-and-perspective.md`: the `sceneGeometry` module, every Scene on the single Perspective, Layouts temporarily in repo TS files, `y` sent to other Players, jump everywhere.
2. `issues/02-layout-publishing.md`: generalize hall publishing to Layouts and the Perspective, delete the hall, clear personal, seed Revision 1.
3. `issues/03-render-from-live-revision.md`: Scenes render from the live Revision, Encounters come from a registry, positions are removed from JSX.
4. `issues/04-engine-layout-editing.md`: the engine edits everything and ships to prod for admins. It needs a mockup approved first (UI).

## Global constraints

- MUST read `convex/_generated/ai/guidelines.md` before touching `convex/`.
- MUST keep normal development in `/Users/msv/codeforfun/prehog`, with the single dev server on port 3000. Never start a dev server in a worktree.
- MUST NOT branch on the Scene name, or on whether a Scene "has a floor", outside `sceneGeometry` and the Layout data. Forbidden-pattern grep:
  ```bash
  ! grep -RnE "scene === 'application'|static\.floor|hasFloor\(|currentFloor\(" src --include=*.ts --include=*.tsx
  ```
- MUST NOT edit image files under any `-assets/` folder.
- MUST NOT commit, deploy to production, or write to production Convex data. Use dev Convex only.
- Gates for every slice: `vp check`, `vp test`, `pnpm exec tsc --noEmit -p convex`. Every slice that changes visuals also needs before/after screenshots of main, tour, application, pet and personal at 1920×1080 and 390×844, attached to the ticket's `## Comments`.

## Changelog

- **v1.1 (2026-12-16):** Added D12 (the Layout holds look fields, groups are flattened, behaviours stay in code) and D13 (engine variant A approved). Extended `AssetElement`. Ticket 01 is unaffected; tickets 02–04 use v1.1.
- **v1.2 (2026-12-16):** Added D14, closing the look gaps found while seeding in ticket 02: two-axis tiling, tile size, mirror, brightness. Ticket 03 extends the types, validators and seed; ticket 04 adds the controls.
