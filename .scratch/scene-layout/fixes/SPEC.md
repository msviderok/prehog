---
id: scene-layout-render-parity
version: v2
domain: debugging
owner-design: claudeAgent/claude-opus-5-5
implementer: codex/gpt-6.2-sol
substantial: true
title: Scene stacking, marker ring, popover anchoring and engine Assets tab fixes
status: locked
platform: web
approved-at: 2026-12-16
---

# Ticket 05: render parity fixes

> Fix exactly the bugs below. Make no design decisions. Where this spec and anything else disagree, this spec wins.
> The reference for "correct" is the game at `HEAD` (commit b169f18): `git show HEAD:<path>`. Do not start a dev server in a worktree. Read HEAD files with `git show` and compare them against the before screenshots in `.scratch/scene-layout/shots/01/before/`.

## Scope

### Goal

The user reported the bugs below on the live dev server after tickets 01–04. Screenshots:

- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-c5cad22a-e1e9-4e11-9ee7-cd3fa3f65647.png`
- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-7cd13510-ec09-4261-86d5-1148c8368edc.png`
- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-8853c073-6a5e-47cc-aa16-6002e1e402f4.png`
- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-0fbea461-fa36-4255-94e8-92997e4d5a68.png`
- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-96c0fac0-0a21-4b2a-9a6e-fee848fdd848.png`
- `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-a78d2bbd-dbf2-49e1-b636-5c7e44201ea7.png`

Fix them all:

| # | Where | Symptom (user's words) | Known or likely cause |
|---|---|---|---|
| B1 | main, every 3D event marker | "the player should be right inside the marker". The ring now paints entirely in front of the player. | At HEAD, `Players()` rendered `<MarkersLayer />` and the player wrapper as direct children of the `Elements` container, which has `transform-3d` (preserve-3d). The flattened player plane sat at z=0, and the ring's side polygons (`translateZ(±apothem)` in `marker.component.css`) intersected it, so the back half was behind and the front half in front. Ticket 03 broke this in three ways: it added `<div data-scene-markers>` around `MarkersLayer`, it put players and markers inside `<div data-layout-floor class="... z-1 isolate">` (isolation flattens 3D), and it depth-sorts with `z-index`, which a preserve-3d context ignores. |
| B2 | main, Experience shop | "next asset covers the active one". The highlight glow of the active building is painted under the next building in Layout order. | `src/styles/asset.component.css:98-102` raises highlighted assets with `z-index: 1 !important` only when `:not([data-layout-plane])`. Every Layout asset has `data-layout-plane`, so the raise never applies. |
| B3 | main, Personal Projects hog | "active asset should cut-through the backdrop (as it was working before)". | Same cause as B2. |
| B4 | main, every popover | "this should stay on the asset, instead it moves with the player and then shifts back with transition". | Not yet root-caused. Candidates: ticket 03 made `anchorX`/`anchorY` reactive in `InteractiveNode.popover.tsx` with a `createEffect`; `Popover.layer.tsx:72-78` uses the scene rect and `scene.tx`, so the camera offset may be applied twice or late; the `layoutEditor.ts` frame math may change `scene.ref`. Compare with HEAD and find the real cause. |
| B5 | main, popover arrow | "the popover arrow is wrong again". The arrow doesn't point at the anchor. | Same code path as B4. Ticket #27 (`f49f0df fix marker popover jump`) fixed a similar bug; read that commit and keep its invariant. |
| B6 | application | "z-index of multiple elements is all over the place, its broken". | The same container split as B1: the backdrop sits in one isolated z-0 layer and the floor plane in a separate isolated z-1 layer, and the floor plane is ordered by `z-index`. Every pairwise overlap must match HEAD. |
| B7 | engine, Assets tab | "i dont see the assets". Every tile in the Assets grid is an empty dark square with only a label. | Not yet root-caused. The image URL is probably not reaching the shadow-root tile: a CSS variable or relative URL, or a class collision with the game's `.asset` class. |
| B8 | engine, toolbar | The frame size reads `1180.93359375 × 664`. | The value is unrounded. Show integers, e.g. `1181 × 664`. |

### In scope

- B1–B8.
- A single stacking model for Scenes: § Constraints → Stacking model.
- Seed corrections (`plane` and the order of `elements`) where HEAD parity needs them, plus a DEV-only reseed.

### Out of scope

- The itch.io library and uploads (ticket 06).
- Any change to scene art, element positions or sizes, or the engine UI layout.
- Production Convex.

## Ownership

| Agent | May edit | Read only |
|---|---|---|
| implementer | `src/routes/_authed/-components/**`, `src/styles/**`, `src/routes/_authed/*/-scenery.tsx`, `scripts/layout-seed/**`, `scripts/seed-layouts.ts`, `engine/src/**`, `engine-bridge/layout.ts`, `.scratch/scene-layout/issues/05-render-parity.md`, `.scratch/scene-layout/shots/05/**` | `convex/**`, `engine-bridge/layout-types.ts`, every `-assets/` image |

- Every path not listed under **May edit** MUST NOT be created, modified, renamed or deleted.
- Write code in the existing style of each package. `vp fmt` now reads `fmt.config.ts` (game: single quotes, no semicolons; `engine/**`: double quotes, semicolons). Run `vp fmt <files you touched>`. Do not format files you didn't touch.

## Interfaces

No public interface changes. `Layout`, `AssetElement` and `validateSnapshot` stay as they are.

## Constraints

### Stacking model (replaces ticket 03's two isolated plane layers)

1. Every Layout asset, every Player (me and others), every 3D event marker and every Pip is a descendant of the existing `Elements` container (`transform-3d`). Each ancestor between the container and those leaves must keep `transform-style: preserve-3d`. Such an ancestor MUST NOT have `isolation`, `opacity < 1`, `filter`, `overflow` other than visible, `clip-path`, `mask` or `mix-blend-mode`. A wrapper you need gets the Tailwind class `transform-3d`.
2. The `Elements` container has no `perspective`, so its projection is orthographic: `translateZ` sets the paint order but not the size. Order the leaves by `translateZ`, never by `z-index`. Define these in one place, the `scene-geometry` module, as `zFor(...)`, with unit tests:
   - **Floor plane assets, Players, 3D markers and Pips:** `z = footY × worldUnitY` (scene px), where footY is the world y of the feet. Assets use `assetFootY`. A marker uses its `y`. The marker ring then intersects the player as it did at HEAD (B1).
   - **Backdrop assets:** `z = -100000 + index`, where `index` is the position in Layout `elements` order. Everything on the backdrop stays behind the floor, and later backdrop elements paint over earlier ones, as before.
   - **An active (highlighted) backdrop asset:** `z = -50000 + index`. It cuts through every other backdrop asset, but stays behind the floor plane and players (B2, B3).
   - **An active floor plane asset:** keeps its foot-Y z.
3. Remove the `:not([data-layout-plane])` exclusion in `asset.component.css`. The raise now comes from rule 2, so delete the `z-index: 1 !important` raise for Layout assets. Keep it for non-Layout assets if any remain.
4. Popovers, dialogs and the editor overlays paint above everything. Keep them outside the preserve-3d subtree, or give them `z > 1e6`.
5. Where the old floor layer drew `bg-background` (`data-layout-backdrop`), keep the background colour on a plain element behind everything.
6. `scene.backgroundRef`, `data-layout-id`, `data-layout-element` and `data-layout-plane` keep working, and so do engine hit testing (`elementAt`) and overlays.

### Parity

- For each of `main`, `application`, `tour`, `pet` and `personal`, write a table in the ticket's Comments with three columns: the HEAD paint order of every overlapping pair, which you can derive from HEAD JSX order, CSS z-index and the slot layers; the new order; and a match or mismatch flag. Fix every mismatch, by changing the seed `plane` or the order of `elements` in `scripts/layout-seed/*`, then reseed DEV (`vpx scripts/seed-layouts.ts` with its DEV guard; never production).
- B4/B5: a popover's box and arrow stay fixed relative to their anchor while the player walks and the camera scrolls, and the exit transition does not slide. The behaviour matches HEAD and the invariant from `f49f0df`.
- MUST NOT change any scene art file, element position or element size. Seed changes are limited to `plane` and the order of `elements`.
- MUST NOT add dependencies.
- MUST NOT commit, push or deploy.

### Forbidden patterns

```bash
! rg -n "data-scene-markers" src
! rg -n "isolate" src/routes/_authed/-components/Scene.tsx
! rg -n "not\(\[data-layout-plane\]\)" src/styles
! rg -n "'z-index': local.depthOrder" src/routes/_authed/-components/Asset.tsx
```

## Gates

```bash
vp check
vp test
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
node --test engine/src/logic/*.test.mjs
npx tsc --noEmit -p .
```

`vp check` may still report formatting on files you did not touch. Report the count. A touched file that fails formatting is a gate failure. `vp test` MUST show no new failing test files compared with the 8 that already fail.

### Manual checklist

Use the dev server already on port 3000 in the main checkout. Save each screenshot to `.scratch/scene-layout/shots/05/`.

1. **main, standing on the intro marker (B1):** the ring's back arc is behind the player's legs and the front arc is in front. File: `main-marker.png`.
2. **main, at the Experience shop (B2):** the glow is fully visible over the purple neighbour building. File: `main-experience.png`.
3. **main, at Personal Projects (B3):** the hog and its glow paint over the PostHog shop. File: `main-personal.png`.
4. **main, walking from Wardrobe to the right (B4):** the popover stays on its asset; its exit fade doesn't slide. Record the before and after `getBoundingClientRect()` of the popover across 30 frames and paste the numbers in your report.
5. **main, at Personal Projects (B5):** the arrow tip is within 2 px of the anchor's x. File: `main-arrow.png`.
6. **application (B6):** pause animations (`document.getAnimations().forEach(a => a.pause())`), then take screenshots at 1920×1080 next to `shots/01/before/application-1920x1080.png` with the truck at the same phase. The paint order matches for every overlap. Walk the player behind and in front of the barrier, scaffolds, Noting hog and wheelbarrow. File: `application.png`.
7. **`/main?engine` → Assets (B7, B8):** every tile shows its image, and the frame size shows integers. File: `engine-assets.png`.
8. **tour, pet, personal:** no regressions compared with `shots/03/after`.

## Tests

```js
// src/routes/_authed/-components/scene-geometry/zFor.test.ts
test('floor plane, player and marker share z = footY * worldUnitY', () => {})
test('backdrop z keeps Layout order and stays below every floor z', () => {})
test('active backdrop z is above every inactive backdrop and below every floor z', () => {})
```

## Stop Conditions

- Stop and ask if HEAD parity needs an element position or size changed, or art changed.
- Stop and ask if preserve-3d ordering can't reproduce a HEAD overlap. Report the pair and the z values.
- Stop and ask if a gate can't pass without editing a file outside ## Ownership.
- Stop and report on a provider capacity, quota or rate-limit error.
- Settle mechanical gaps (helper names, file layout) yourself, and list them under **Assumptions** in your report.

## Clarifications

### v1 — 2026-12-16 — Initial spec

- This is the first version.

### v2 — 2026-12-16 — Parity baseline for personal

Supersedes: § Constraints → Parity (the baseline for `personal` only)

- The baseline for `personal` is ticket 03 (`shots/03/after/personal-*.png`), because the user cleared that Scene on purpose. For `main`, `application`, `tour` and `pet`, HEAD stays the baseline. Write the `personal` parity table against the ticket 03 Layout: the Go back Encounter, spawn and players only.
