
## Constraints

- MUST mount the editor exactly the way the spike did:
  - `host.attachShadow({mode:"open"})`.
  - Inject one `<style>` with the bundle CSS imported via `?inline`, with every `:root` replaced by `:host`.
  - Copy the `@font-face` rules into one `<style data-prehog-engine-fonts>` in `document.head`, inserted once and removed on unmount.
  - Render into a root `<div class="ed">`.
  - Append an empty `<div class="layer">` as the last child of the shadow root. Pass it as `container` to every Tooltip, Select and other popup.
- MUST stop keyboard events from leaving the editor. Add `keydown` and `keyup` listeners on `host` that call `event.stopPropagation()`.
- MUST gate game keys from a `window` capture listener (`keydown` and `keyup`) while the engine is mounted:
  - If `event.composedPath()` includes `host`, return.
  - If `event.key === "`"`: `preventDefault()`, `stopImmediatePropagation()`, and toggle the mode (on keydown only).
  - In Edit mode, `stopImmediatePropagation()` every other key, then run its editor shortcut via `resolveKey(…, "edit", false)`.
  - In Play mode, let every other key through untouched.
- MUST keep all game input out of the game in Edit mode:
  - Render `.shield`, a fixed element covering exactly the game frame rect. It sits in the shadow root, above the game.
  - On `pointermove`, hit-test `hall.rectOf("floor")`. Inside: set `data-over` and call `hall.highlight("floor")`. Outside: remove `data-over` and call `highlight(null)`.
  - `click` inside the floor rect selects the floor; it is already the only object, so selection is a no-op.
  - The shield is not rendered in Play mode.
- MUST enter Play by:
  1. cancelling any hover preview (re-apply the kept material),
  2. calling `hall.highlight(null)`,
  3. calling `hall.focusGame()`,
  4. setting `layout({…, playing: true})`.

  Clicking anywhere inside the editor (toolbar, rails, strips) while in Play returns to Edit. Opening the engine always starts in Edit.
- MUST apply hover and preview materials through `hall.apply` with no delay, throttle or animation. A preview never writes to storage or the network.
- MUST save kept changes:
  - Write `localStorage["prehog.engine.draft.v1"] = JSON.stringify({material, savedAt})` synchronously on every keep.
  - Remote sync goes through `draft-sync.ts`: arm a single `syncDelay` timer, resetting it on each keep. On fire, call `publishing.save` with `{input, expectedDraft: state.draft?.version ?? 0, bytes}`.
  - Build `input` and `bytes` exactly as `reviewedInput` and `selectedBytes` in today's `engine/src/publishing.tsx`.
  - Nothing is saved during a slider drag or a hover. Saving happens only on keep, slider commit, number-field commit, reset, undo, redo, or a tile pick.
- MUST make Publish one click with no confirm step:
  - If a sync is waiting or running, show "Publishing…" and publish once it finishes.
  - Call `publishing.publish({input, expectedDraft, expectedHead, confirmed: true})` with the values from the freshest `state`.
  - Restore calls `publishing.rollback({revision, expectedHead, confirmed: true})` with no confirm step.
- MUST load the draft on open:
  1. Read `publishing.state()`.
  2. If the local draft exists and its `savedAt` is newer than `state.draft.updatedAt`, apply the local material and start a sync.
  3. Else, if `state.draft` exists, `load` it and apply its material.
  4. Else apply `original`.

  Exit never deletes either draft.
- MUST keep the existing library data flow: `request()` catalog, discover, uploads, import, evidence, register-tile, and the `prehog.library.favorites` and `prehog.library.recent` keys. Recent is capped at 24 through `pushRecent`. Drop `prehog.library.tags` reads and writes.
- MUST implement the inline "License?" fix for an imported material without a confirmed review:
  1. On pick, call `request("evidence", {pack})`.
  2. Write the pack review to `localStorage[reviewKey(packId)]` as `{creator: pack.creator, license, attribution: attributionFor(license, image, creator), evidence: evidence.revision}`.
  3. Then sync.

  Bundled materials never show it.
- MUST persist rail state in `localStorage["prehog.engine.rail.left.v1"]` and `["prehog.engine.rail.right.v1"]`, and the collapsed sections in `["prehog.engine.sections.v1"]`. Every read goes through a parser that falls back to defaults on invalid JSON.
- MUST use ui-sdk parts, wrapped once in `engine/src/components/ui/`, for every control:
  - `Button`, `Tooltip` (via the `Action` wrapper), `Select`, `Input`, `NumberInput`, `SegmentedControl`, `Collapsible`, `Slider`, `ScrollArea`.
  - Rail handles are custom elements with `role="separator"` inside `components/ui/RailHandle.tsx`.

  Do not use `Resizable`; the rails are separate fixed-width columns, not a split layout.
- MUST port `### CSS (verbatim)` into `engine/src/styles/editor.css`, replacing all its current rules.
  - Keep the 4 existing `@import` lines at the top.
  - Keep the rule `.button { height: 28px }`. It is already in the verbatim CSS as part of `.button{…height:28px…}`; also add the standalone line `.button { height: 28px }` so the verifier's regex matches.
  - No other CSS anywhere in `engine/src`, except the host-side file `src/components/game-ui/engine-frame.css` specified in §DOM.
- MUST keep `pnpm --filter @prehog/engine verify:ds` green without editing the verifier or `theme.css`.
- MUST keep all existing tests passing, except tests of deleted code paths. Those are deleted together with the code they test, and only for `engine-bridge/dock.ts` (`dock.test.mjs`).
- MUST NOT add dependencies.
- MUST NOT commit, push, or open a PR.
- MUST NOT edit files outside ## Ownership.
- MUST NOT use an iframe, `postMessage`, or `MessageEvent` anywhere in `engine/src`, `engine-bridge` or `EngineToggle.tsx`.
- MUST NOT animate the game frame, rail open/close, rail snap, viewport width, texture swaps or anything triggered by a key. The only allowed motion is the 5 rules in `### CSS (verbatim)`:
  - `.button` press,
  - colour transitions,
  - the `tip` keyframe,
  - the `pop` keyframe,
  - `.secb` grid-rows and chevron rotation.
- MUST NOT show a ring around the game frame in Edit mode. Play mode only: `outline: 2px solid var(--sidebar-primary); outline-offset: 2px`.
- MUST NOT render toasts or modal dialogs. All status is inline.

### Forbidden patterns

```bash
! rg -n 'postMessage|MessageEvent|<iframe|sidebar\.html|attachSidebar|isHallEvent|publishingBridge' engine/src engine-bridge src/components/game-ui
! rg -n 'transition:\s*all|ease-in[^-]|scale\(0\)' engine/src src/components/game-ui/engine-frame.css
! rg -n 'bottomDock|data-bottom-dock|max-width: 720px|engine-grip|frameTransition|resizeDock|prehog\.library\.tags' engine/src engine-bridge src/components/game-ui
! rg -n '@ui-sdk/solid' engine/src --glob '!engine/src/components/ui/**'
! rg -n '<(button|select|input)\b' engine/src --glob '!engine/src/components/ui/**'
! rg -n 'Resizable' engine/src
! rg -n 'console\.log' engine/src engine-bridge
```

## Gates

```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
pnpm --filter @prehog/engine verify:ds
node --test engine-bridge/*.test.mjs engine/src/*.test.mjs engine/src/logic/*.test.mjs
pnpm exec vitest run --config tests/hall-publishing.vitest.config.ts
vp check
node .scratch/engine-redesign/live.mjs
```

### Manual checklist

Run each step on port 3000 with `?engine` on `/personal`, through the Chrome fixture approach of `.scratch/engine-redesign/spike/run.mjs`. Never use real uploads. Mock `publishing` when no admin client exists.

1. Open the engine at 1440 × 900. The toolbar, left rail (300) and right rail (320) appear instantly with no animation. The game frame fills the gap with a 12px margin.
2. Screenshot at 1280, 1440 and 1920, side by side with the mockup in the Normal scenario. Report the measured toolbar height (36), left and right rail widths, swatch size (≥ 56 and square), `.obj` height (44) and section header height (36). Each must match the mockup within 1px.
3. Hover 5 swatches. The floor changes on every hover, with no flicker and no network request. Move the pointer off the grid and the kept texture returns.
4. Click a swatch. The draft dot shows syncing immediately, then "Draft · not live" about 1.5 s after the last keep. One `save` call per burst.
5. Press ⌘Z and ⇧⌘Z. The floor and the controls follow. Undo is limited to 100 steps.
6. Drag the left handle below 120px and release. The rail snaps closed to a 12px strip. Click the strip: it reopens at the last width. Press `[` and `]`; both rails toggle. Reload: the rail states persist.
7. Press `2` with both rails at 480. The frame shows "768 × 1024 · 59%" and fits without overflow. Clicking a hall marker inside the scaled frame in Play mode hits the right marker.
8. Press backtick. A teal ring appears and the toolbar shows "Playing". `d` moves the hog. Press backtick again: Edit mode, no ring, and `d` does not move the hog. Typing `ddd` in search never moves the hog.
9. In Edit mode, hover over the floor: crosshair plus the outline. Hover elsewhere in the game: default cursor, no outline, and clicks do nothing in the game.
10. Pick an itch texture whose pack has no review. Publish shows "License?". Pick "CC0": the warning disappears, a sync runs, and Publish is enabled.
11. Publish: one click, no dialog. The revision list gains a new top row marked Live. Restore an older row: one click, and a new top row "from N" appears.
12. Exit, then reopen. The kept material is still there, loaded from the draft.
13. Every icon button shows its tooltip: 300 ms for the first, instant when moving to the next one within 400 ms.
14. The console has zero errors and zero warnings from editor code.

## Tests

```ts
// engine/src/logic/rails.test.mjs
test("clampRail keeps left within 240..480 and right within 280..480", () => {}); // left 100→240, 900→480; right 100→280
test("dragRail reports snapping below half the minimum", () => {}); // left raw 119 → snapping true, width 240; raw 120 → false
test("releaseRail closes on snap and keeps last width", () => {}); // left {open,width:350,last:350}, raw 50 → {open:false,width:350,last:350}
test("releaseRail opens at clamped width and remembers it", () => {}); // left raw 600 → {open:true,width:480,last:480}
test("toggleRail reopens at last width", () => {}); // {open:false,width:350,last:350} → {open:true,width:350,last:350}
test("readRail falls back to defaults on invalid json", () => {}); // "nope" → resetRail(side)

// engine/src/logic/history.test.mjs
test("record clears future and caps past at 100", () => {}); // 105 records → past.length 100, oldest 5 dropped
test("undo then redo round-trips the value", () => {}); // record(a) current b: undo → a; redo → b
test("undo on empty history returns null", () => {});

// engine/src/logic/keymap.test.mjs
test("backtick toggles mode in both modes", () => {}); // edit → toggle-mode; play → toggle-mode
test("play mode ignores every other shortcut", () => {}); // "[" in play → null
test("typing disables single-key shortcuts but not meta combos", () => {}); // "/" typing → null; meta+z typing → undo
test("meta+shift+z is redo and meta+enter is publish", () => {});
test("1 2 3 map to fit tablet phone and [ ] toggle rails", () => {});
test("f favorites, c starts compare without repeat, escape cancels", () => {}); // c repeat:true → null

// engine/src/logic/frame.test.mjs
test("fit fills the available space at scale 1", () => {}); // {796,840} → {796,840,1}
test("tablet scales down to fit both dimensions", () => {}); // available {456,840} → width 768 height 1024 scale 456/768
test("phone never scales up", () => {}); // available {1400,900} → scale min(1, 900/844)
test("frameLabel shows percent only when scaled", () => {}); // "768 × 1024 · 59%", "796 × 840"

// engine/src/logic/library-filter.test.mjs
test("filterAssets matches label and pack title case-insensitively", () => {});
test("favorites and recent views keep their own order", () => {}); // recent order = recent array order
test("pack filter narrows results", () => {});
test("pushRecent dedupes and caps at 24", () => {});
test("toggleFavorite adds then removes", () => {});
test("matchPacks requires every word and returns [] for blank text", () => {});

// engine/src/logic/draft-sync.test.mjs
test("keep moves to waiting and records the kept material", () => {});
test("syncDone returns to idle when nothing changed meanwhile", () => {});
test("syncDone stays waiting when a newer keep arrived during sync", () => {});
test("syncFailed keeps the message and draftStatus is error", () => {});
test("draftStatus is live when kept equals live and nothing is pending", () => {});
test("draftStatus is differs when synced kept differs from live", () => {});

// engine/src/logic/attribution.test.mjs
test("CC0 attribution is None", () => {});
test("CC BY attribution names image creator and license", () => {}); // ("CC BY 4.0","Brick_01-128x128.png","Screaming Brain Studios") → "\"Brick_01-128x128\" by Screaming Brain Studios, CC BY 4.0"
test("every pickable license has a licenseLink", () => {}); // licenseLink from engine-bridge/publishing.ts is defined for each
```

Write these tests first, with real assertions, using `node:test` and `node:assert/strict`, importing the `.ts` modules the way `engine/src/credits.test.mjs` does. Never rename, drop or weaken them.

`.scratch/engine-redesign/live.mjs` automates manual checklist steps 1, 3, 4, 6, 7, 8, 9, 11 and 14 against port 3000. It builds on `.scratch/engine-redesign/spike/run.mjs` and the `installHall` fixture from `.scratch/engine-library/live.mjs`, and uses a mocked `publishing` object (in-memory draft and revisions). It exits non-zero on any failed assertion or console error.

## Stop Conditions

- Stop and ask if any gate cannot pass without editing a file outside ## Ownership.
- Stop and ask if an interface in ## Interfaces cannot be implemented as written.
- Stop and ask on any visual, copy or design question (UI) or any behaviour this spec does not define.
- Stop and report on a provider capacity, quota or rate-limit error.
- Settle mechanical, non-behavioural gaps (naming of private helpers, file-internal order) yourself and list each under **Assumptions** in your report.
- Stop and report if the game camera or hall pointer mapping (`GameState.ts` reading `[data-game-frame]`) misbehaves under the scaled preview (checklist step 7). Do not edit `GameState.ts`.
- Stop and report if a ui-sdk popup does not position correctly inside the shadow root `container`.
- Stop and report if `verify:ds` fails for a reason the verbatim CSS cannot fix.
