---
id: scene-layout-08
version: v1
domain: ui
owner-design: opus (planner)
implementer: PERSONAL Sol (codex_36360d5c-abfb-423c-9229-8df1acabba18, gpt-6.2-sol, low)
substantial: false
---

# 08 SPEC: Feedback round 4

Source ticket: `.scratch/scene-layout/issues/08-feedback-round-4.md`.
Visual reference (user screenshot): `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-87e5efc3-d456-4269-ae6c-9fe93fb26ebb.png`.
Repo: `/Users/msv/codeforfun/prehog`, branch `main`, large uncommitted working tree. It belongs to this effort, so keep all of it.

## Constraints (hard)

- Do NOT commit, push, deploy, or write production Convex data.
- Do NOT start, stop or restart the dev server. The user's server runs on port 3000 in this checkout. Use it, and if it returns HTTP 500, report that and continue with the gates.
- Do NOT create git worktrees. Do NOT edit images under `-assets/`. Scene art must look identical to HEAD `b169f18`, apart from the highlight fix below.
- The engine (`engine/`) is Solid 2, in a shadow root. The game (`src/`) is Solid 1. Do not mix their imports. `engine/verify-design-system.mjs` rules apply: no raw colours, and `box-shadow`/`border-radius`/`font-family` values only through `var(...)`.
- Formatting: root uses single quotes and no semicolons. `engine/**` uses double quotes, semicolons and printWidth 100. Run the formatter on the files you touch only.
- Scope is exactly items 1–4 below. Do not touch anything else.

## Item 1: itch.io switch in the Assets tab (verify only)

The overnight fix makes `engine/src/layout-editor.ts` create the library when `backend.dev` is true, and `engine/src/library.tsx` defers the catalog and discover calls until after render.

- Verify: open `http://localhost:3000/?engine=1` (DEV) and go to the Assets tab. The "Scene art / itch.io" switch must be visible, and itch.io must list packs without typing a search.
- Code change only if it fails. In that case, log the swallowed error and fix the creation path, keeping eager creation gated on `backend.dev`.

## Item 2: two-shade highlight on marker enter

**Symptom:** when the player enters a marker, the asset's yellow outline first shows a darker yellow, then snaps to the bright yellow. At HEAD `b169f18` it went straight to bright.

**Required result:** the outline and glow fade in once, straight to the final bright colour, the same as HEAD. Applies to every marker asset in the MAIN scene (`/main`, `src/routes/_authed/main/-scenery.tsx` `behaviours`). See Clarifications v2.

**Facts:**
- `src/routes/_authed/-components/Scene.tsx:170-207`: `active()` drives `highlight` and the depth. Depth is `zFor({ index, active })`: -100000+index when idle, -50000+index when active (`scene-geometry/index.ts:27`).
- `src/routes/_authed/-components/interactive-layer/Popover.layer.tsx:262`: the black backdrop sits at `translate: 0 0 -75000px` and fades to opacity .3 (collided) or .5 (engaged).
- So an asset is below the dim until `active()` flips its depth to -50000. If the highlight (`data-highlight`) starts before the depth change, or the depth change lands a frame late, the outline is first seen through the dim (darker), then above it (bright).
- `src/styles/asset.component.css`: HEAD used `z-index: 1 !important` on highlight. This tree moved z-index under `:where(:not([data-layout-element]))` and added `filter: var(--asset-filter) var(--asset-extra-filter)` on `.asset`. A filter on `.asset` creates a stacking or flattening context and is a second suspect.

**Procedure:**
1. Reproduce at `http://localhost:3000` (engine closed) by walking into a marker. Record it or step through frames to confirm the two shades.
2. Find which of these causes it. Test one at a time and note the result in the ticket:
   1. The highlight starts before the active depth applies.
   2. The `.asset` `filter` declaration.
   3. The backdrop opacity transition running while the asset is still below it.
3. Fix the root cause with the smallest change. The preferred fix: make the depth and highlight change in the same frame, or keep a highlighted asset above the backdrop. Do not change the colours, durations or easing of the outline.

## Item 3: pin "Live" to the bottom of the right panel

- `engine/src/layout-inspector.tsx:657` renders `<Live editor={e} />` as the last child of `<div class="rscroll lo-inspector">`. `.rscroll` (`engine/src/styles/editor.css:608`) is `flex:1; min-height:0; overflow:auto`.
- **Required result:** the Live section (`#lo-live`, which holds status, Publish and history) stays at the bottom edge of the right panel at all times. The other sections scroll above it.
  - If the content is short, Live still sits at the bottom, with empty space above.
  - If Live is collapsed, only its header is pinned.
  - When Live's own history is long, it scrolls inside Live, capped at about 45% of the panel height. The rest of the panel stays usable.
- Implement it with CSS: a sticky bottom section, or split the scroll area from a fixed footer. Use existing tokens for the background and a top divider, so content scrolling underneath doesn't show through.

## Item 4: block game keyboard input while editing

- **State:** `html[data-engine]` is set while the engine is open. `html[data-engine-playing]` is set in Play mode (`engine/src/host.ts:46-47`). Edit mode = `data-engine` set and `data-engine-playing` not set.
- **Game listeners:** all use `@tanstack/solid-hotkeys`:
  - `GlobalStateProvider.tsx:460`: `createHeldKeys`, used for movement (WASD and arrows, Shift).
  - `GlobalStateProvider.tsx:740`: Space jumps.
  - `InteractiveNode.popover.tsx`, `KeycapButton.tsx` (E on keyup), `WalkthroughHud.tsx`.
- **Engine listeners:** `engine/src/main.tsx:198-205`: a `keydown` listener on the engine host, plus a window capture-phase listener for events outside the host.
- **Required result:** in Edit mode, no game hotkey or held key reacts to any key. This includes keys pressed while focus is inside the engine panels.
  - Esc, every engine shortcut and typing in engine inputs keep working.
  - Play mode is unchanged: the game gets keys.
  - No movement key stays "held" after switching Play to Edit while holding it, or Edit to Play.
- **Implementation:** one guard in the game layer, in `src/components/game-ui/EngineToggle.tsx`, active only while the engine is open. It stops `keydown`/`keyup` propagation to the game's listeners in Edit mode and leaves the engine's own listeners intact. Do not use `stopImmediatePropagation` on window, or you'll break the engine's window listener. Remove the guard on `detach()`.

## Gates

All must pass. Report the output of each.

```bash
cd /Users/msv/codeforfun/prehog
vp fmt --check $(git diff --name-only HEAD -- 'src/**' 'engine/**' | grep -E '\.(ts|tsx|css)$')
pnpm exec tsc --noEmit -p tsconfig.json
(cd engine && pnpm run check && pnpm run build && pnpm run verify:ds)
node --test engine/src/logic/*.test.mjs
vp test   # baseline: exactly 8 files fail (url, credits, library-geometry, attribution, frame, keymap, library-filter, rails); no new failures
vp build
```

Manual checks at `http://localhost:3000` (report each as pass/fail; screenshots under `.scratch/scene-layout/shots/08/`):
1. Engine, Assets tab: the itch.io switch is visible and packs are listed with no search.
2. Engine closed, walk into a marker: the outline goes straight to bright, with no darker phase.
3. Engine, right panel: Live is pinned at the bottom with short and long content, and when collapsed.
4. Engine Edit mode: WASD, arrows, Space and E do nothing in the game. Esc and engine shortcuts work. Play mode: movement works.

## Clarifications

- v1 (2026-12-17): initial spec from ticket 08. Crop and Tiles pickers in the itch rail are out of scope.
- v2 (2026-12-17): the item 2 repro is the MAIN scene (`/main`), not Application. Do not add marker-to-asset bindings to Application.

## Report

- For each item: what changed (file:line), how it was verified, and the root cause for item 2.
- Then append a Comments entry to `.scratch/scene-layout/issues/08-feedback-round-4.md`. Do not commit.
