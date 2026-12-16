---
id: engine-redesign
version: v5
domain: ui
owner-design: claudeAgent/claude-opus-5-5
implementer: opencode/lmstudio/qwen3-coder-30b-a3b-instruct
substantial: true
title: Prehog Engine redesign, spec 1 of 3 (shell, rails, editing, publishing UX)
status: locked
platform: web
mockup: .scratch/engine-redesign/mockup.html
approved-at: 2026-12-16
---

# Prehog Engine redesign · spec 1 of 3 · shell

> The design is finished. You make zero design decisions. Implement exactly what this spec says.
> If this spec and anything else disagree, this spec wins. If something is covered by neither, stop and ask (see ## Stop Conditions).

## Scope

### Goal

Replace the iframe sidebar editor with a desktop-only editor that is mounted directly into the game page inside a shadow root. The new layout has a 36px toolbar, a resizable texture library rail on the left, a resizable inspector rail on the right, and the game frame in the centre. Hovering a texture applies it to the game instantly. Every kept change autosaves. Publish is one click. Restore replaces rollback-with-confirm. Edit and Play modes decide whether input goes to the editor or to the game. Spec 2 (automatic credits) and spec 3 (cleanup and docs) follow later. Do not start either one.

### In scope

- Mount without an iframe. `EngineToggle` creates a host element with a shadow root, imports the editor module, and calls `mount(host, engineHost)`.
- A direct `HallApi` replaces every postMessage channel between the editor and the hall: `floor.*`, `prehog.hall`, `publishing.*`, `engine.*`.
- Toolbar, left rail, right rail, rail resize and snap, Edit/Play modes, game frame fit and scale, tooltips, keyboard map.
- Autosave (local instantly, Convex after 1.5 s idle), one-click Publish, Restore, the inline "License?" fix (manual license pick in spec 1).
- An inline tile picker for sprite sheets. It replaces the `AssetDetail` Tiles tab.
- Delete the bottom dock, the dock grip, the open/close animations, `sidebar.html` serving and the iframe.
- Pure logic modules with `node --test` tests.
- A new Chrome fixture `.scratch/engine-redesign/live.mjs`.

### Out of scope

- Automatic license detection, removing local review storage, live credits in `hall_live` (spec 2).
- Edits to `docs/engine-v1.md` or `engine/DESIGN.md`, and deleting unused files left behind (spec 3). Leave dead files untouched unless this spec says to delete them.
- Any change under `convex/**`, `engine/server/**` or `scripts/itch/**`.
- Any change to scene art, `-scenery.tsx`, hall physics or game key handling in `src/routes/_authed/personal/-hall/engine.ts`.
- Mobile or narrow layouts. The editor is desktop only, with a minimum viewport of 1280 × 720.
- New shortcuts, animations, colours, fonts or radii that this spec does not list.

### Read first

1. This spec.
2. The mockup, which is the visual source of truth. Build and open it with `node .scratch/engine-redesign/build-mockup.mjs && open .scratch/engine-redesign/mockup.html`. Try the Normal, Sprite sheet, Unknown license and itch search scenarios at all 3 widths, and the backtick key.
3. The spike that proved the mount: `.scratch/engine-redesign/spike/main.tsx` (shadow root, CSS inline, popup `container`, key isolation) and `.scratch/engine-redesign/spike/run.mjs` (fixture).
4. `engine/DESIGN.md` and `engine/verify-design-system.mjs`. Every rule there still applies: no raw `<button|<select|<input` outside `engine/src/components/ui/`, `@ui-sdk/solid` imported only inside `components/ui/`, no literal colours, shadows, radii or font families.
5. Existing code you will replace or adapt:
   - `engine/src/main.tsx`, `floor.tsx`, `library.tsx`, `publishing.tsx`, `asset-detail.tsx`, `credits.ts`, `library-data.ts`, `virtual-library.tsx`, `library-geometry.ts`
   - `engine-bridge/index.ts`, `session.ts`, `floor.ts`, `live-floor.ts`, `tiles.ts`, `publishing.ts`
   - `src/components/game-ui/EngineToggle.tsx`, `engine-frame.css`
   - `src/routes/_authed/personal/-hall/publishing.ts`, `PersonalHall.tsx`
   - `engine.plugin.ts`, `engine/build.mjs`
6. `convex/_generated/ai/guidelines.md`. Read it only; you do not edit Convex.

Do NOT load design-ideation skills (`frontend-design`, `emil-design-eng`, `animate`, …). They invite redesign.

## Ownership

| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `engine/build.mjs`, `engine/index.html`, `engine.plugin.ts`, `engine-bridge/**`, `src/components/game-ui/EngineToggle.tsx`, `src/components/game-ui/engine-frame.css`, `src/routes/_authed/personal/-hall/publishing.ts`, `src/routes/_authed/personal/-hall/PersonalHall.tsx`, `.scratch/engine-redesign/live.mjs` | `convex/**`, `engine/server/**`, `scripts/itch/**`, `src/routes/_authed/personal/-hall/engine.ts`, `src/routes/_authed/personal/-hall/personal.css`, `src/state/**`, `.scratch/engine-redesign/mockup.template.html`, `.scratch/engine-redesign/spike/**`, `engine/verify-design-system.mjs`, `engine/src/styles/theme.css` |

- Every path not listed under **May edit**: MUST NOT be created, modified, renamed or deleted.
- New files are allowed only inside **May edit** globs.

## Interfaces

```ts
// engine-bridge/hall.ts  (NEW: replaces the postMessage hall protocol)
import type { Material, Texture } from "./index";
import type { PublishingOperations, PublishingMethod } from "./publishing";

export type EditableObject = { readonly id: "floor"; readonly label: string };

export type HallPublishing = {
  [M in PublishingMethod]: (args: PublishingOperations[M]["args"]) => Promise<PublishingOperations[M]["result"]>;
};

export type HallApi = {
  readonly textures: readonly Texture[];
  readonly objects: readonly EditableObject[];
  /** Viewport-space rect of an editable object, or null when it is not on screen. */
  rectOf(id: EditableObject["id"]): DOMRect | null;
  /** Shows (id) or clears (null) the editable outline in the game. */
  highlight(id: EditableObject["id"] | null): void;
  /** Decodes, then swaps in a local override. Resolves false when the image failed (the previous image stays). */
  apply(material: Material): Promise<boolean>;
  /** Drops the local override so the live floor shows again. */
  clear(): void;
  /** Moves keyboard focus into the game viewport. */
  focusGame(): void;
  /** Present only in DEV with an authenticated admin client; null otherwise. */
  readonly publishing: HallPublishing | null;
};

/** Called by the hall when it mounts; returns cleanup. Replaces registerHall/attachSidebar. */
export declare function provideHall(api: HallApi): () => void;
/** Current hall, or null on scenes without one. */
export declare function currentHall(): HallApi | null;
/** Subscribes to hall changes; called immediately with the current value. Returns unsubscribe. */
export declare function onHall(listener: (hall: HallApi | null) => void): () => void;
```

```ts
// engine/src/host.ts  (NEW: contract between the game page and the editor bundle)
export type FrameLayout = {
  /** Gap reserved around the game frame, in CSS px of the viewport. */
  readonly insets: { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number };
  /** null = Fit (frame fills the gap). Otherwise the logical device size and the scale that fits it. */
  readonly preview: { readonly width: number; readonly height: number; readonly scale: number } | null;
  readonly playing: boolean;
};

export type EngineHost = {
  scenePath(): string;
  onScene(listener: (path: string) => void): () => void;
  /** Applies the layout to [data-game-frame] via CSS custom properties on <html>. */
  layout(next: FrameLayout): void;
  /** Leaves engine mode. Never discards the draft. */
  exit(): void;
};

/** The editor bundle's only export. Returns unmount. */
export declare function mount(host: HTMLElement, engine: EngineHost, options: { readonly playground: boolean }): () => void;
```

```ts
// engine/src/logic/rails.ts
export type Side = "left" | "right";
export type RailState = { readonly open: boolean; readonly width: number; readonly last: number };
export const railLimits: { readonly left: { min: 240; max: 480; initial: 300 }; readonly right: { min: 280; max: 480; initial: 320 } };
export declare function clampRail(side: Side, width: number): number;
/** Live drag: width clamped to limits; snapping = raw < min / 2. */
export declare function dragRail(side: Side, raw: number): { width: number; snapping: boolean };
/** Pointer release. Snapping closes and keeps `last`; otherwise open at the clamped width, which becomes `last`. */
export declare function releaseRail(side: Side, state: RailState, raw: number): RailState;
export declare function toggleRail(side: Side, state: RailState): RailState;
export declare function resetRail(side: Side): RailState;
/** Parses localStorage JSON; falls back to resetRail on anything invalid. */
export declare function readRail(side: Side, stored: string | null): RailState;
```

```ts
// engine/src/logic/history.ts
export type History<T> = { readonly past: readonly T[]; readonly future: readonly T[] };
export const historyLimit: 100;
export declare function emptyHistory<T>(): History<T>;
/** Records `before`, drops the oldest past entry beyond the limit, clears future. */
export declare function record<T>(history: History<T>, before: T): History<T>;
export declare function undo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null;
export declare function redo<T>(history: History<T>, current: T): { history: History<T>; value: T } | null;
```

```ts
// engine/src/logic/keymap.ts
export type Mode = "edit" | "play";
export type KeyAction =
  | "toggle-mode" | "search" | "undo" | "redo" | "publish"
  | "view-fit" | "view-tablet" | "view-phone"
  | "toggle-left" | "toggle-right" | "favorite"
  | "compare-start" | "cancel";
export type KeyInput = { key: string; code: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; repeat: boolean };
/** typing = focus is in a text field inside the editor. Returns null when the key is not an editor shortcut. */
export declare function resolveKey(input: KeyInput, mode: Mode, typing: boolean): KeyAction | null;
```

```ts
// engine/src/logic/frame.ts
export type View = "fit" | "tablet" | "phone";
export const devices: { readonly tablet: { width: 768; height: 1024 }; readonly phone: { width: 390; height: 844 } };
/** available = space left for the frame after rails, toolbar and the 12px gap on each side. */
export declare function fitFrame(view: View, available: { width: number; height: number }):
  { width: number; height: number; scale: number };
export declare function frameLabel(frame: { width: number; height: number; scale: number }): string; // "768 × 1024 · 59%" or "796 × 840"
```

```ts
// engine/src/logic/library-filter.ts
import type { Asset } from "../library-data";
export type Show = "all" | "favorites" | "recent";
export type LibraryQuery = { readonly text: string; readonly show: Show; readonly pack: string | "all" };
export const recentLimit: 24;
export declare function filterAssets(assets: readonly Asset[], query: LibraryQuery, favorites: readonly string[], recent: readonly string[]): Asset[];
export declare function pushRecent(recent: readonly string[], name: string): string[];
export declare function toggleFavorite(favorites: readonly string[], name: string): string[];
/** itch.io packs whose title or creator contains every whitespace-separated word of text (case-insensitive). Empty text → []. */
export declare function matchPacks<P extends { title: string; creator?: string }>(packs: readonly P[], text: string): P[];
```

```ts
// engine/src/logic/draft-sync.ts
import type { Material } from "../../../engine-bridge";
export type SyncPhase = "idle" | "waiting" | "syncing" | "error";
export type SyncState = { readonly phase: SyncPhase; readonly kept: Material; readonly synced: Material | null; readonly error: string };
export const syncDelay: 1500;
export declare function initialSync(kept: Material, synced: Material | null): SyncState;
/** A kept change: phase → waiting (the caller arms a syncDelay timer). */
export declare function keep(state: SyncState, material: Material): SyncState;
export declare function startSync(state: SyncState): SyncState;               // waiting → syncing
export declare function syncDone(state: SyncState, sent: Material): SyncState; // synced = sent; idle, or waiting again if kept changed meanwhile
export declare function syncFailed(state: SyncState, message: string): SyncState; // error, message kept
export type DraftStatus = "syncing" | "differs" | "live" | "error";
export declare function draftStatus(state: SyncState, live: Material | null): DraftStatus;
export declare function sameMaterial(a: Material, b: Material): boolean;
```

```ts
// engine/src/logic/attribution.ts
export const pickableLicenses: readonly ["CC0", "CC BY 3.0", "CC BY 4.0", "CC BY-SA 3.0", "CC BY-SA 4.0"];
/** CC0 → "None". Others → `"{image}" by {creator}, {license}` (image without extension). */
export declare function attributionFor(license: (typeof pickableLicenses)[number], image: string, creator: string): string;
```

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

## UI Addendum

### Grill Summary

1. Complete redesign, made for simplicity. Keep only the capabilities the owner personally uses.
2. As few tabs as possible: zero tabs. Everything is on one screen.
3. Desktop only. The mobile viewport preview stays (Fit, Tablet 768×1024, Phone 390×844), scaled to fit.
4. Optimised for iteration speed. Hover previews apply instantly and kept changes autosave. Later, every other scene element becomes editable (asset audit after spec 3).
5. Layout: a texture library rail on the left, the game in the centre, an inspector rail on the right, and a 36px toolbar.
6. Library: search (`/`), All/Favorites/Recent, a pack Select, a square swatch grid with a ★ corner toggle, and itch.io packs inline under local results when searching.
7. Inspector: an object bar (Floor Select plus Undo/Redo/Reset/Favorite icon buttons), an Appearance section, and a Live section pinned to the bottom.
8. Sliders are label-scrub + track + number field. Double-clicking the track resets it.
9. Credits are tracked automatically whenever an asset is used. Spec 1 shows a credits line and a "+1 on publish" badge only. Automatic tracking is spec 2.
10. Quick actions are small icon buttons at the end of a section header or bar. Separate sections exist only where the content has no other home.
11. Every action has a quick tooltip: 300 ms for the first, instant within 400 ms after another closes. Shortcuts are shown as kbd.
12. Hover = preview, click = keep, `C` held = compare with the kept texture, `Esc` = cancel the preview.
13. Rails resize, snap closed below half their minimum to a 12px strip, toggle with `[` and `]`, and reset on double-click. Controls are shadcn/ui-sdk components.
14. Undo/redo up to 100 steps (⌘Z / ⇧⌘Z).
15. Publish sits in the toolbar and takes one click with no confirm. ⌘↵ publishes. Restore takes one click per revision row.
16. Draft status sits in the toolbar: Syncing draft… / Draft · not live / Live · rev N.
17. Motion follows emil-design-eng and animate: no motion on keyboard actions, frame, rails or swaps. Only press feedback, colour transitions, tooltip and menu enter, and section collapse.
18. Rails snap open and closed separately.
19. (Q31) Live credits are backend-only for now (spec 2).
20. (Q32, Q35) No iframe. The editor mounts in a shadow root on the game page (spike passed).
21. (Q33, Q37, Q38) Explicit Edit and Play modes. Backtick or the toolbar Play button toggles them. Clicking the editor while playing returns to Edit. Play shows a 2px teal ring around the game frame. Edit shows no ring.
22. (Q34) Three specs: 1 shell (this one), 2 credits backend, 3 cleanup and docs.
23. (Q39, Q40) Rail widths, open state and section collapse persist in localStorage. The engine always opens in Edit.

### Approval

Approved-at: 2026-12-16

> I like option B + publich in toolbar from option C

> ah, no, no ring for EDIT, only for game

### Mockup

Path: `.scratch/engine-redesign/mockup.html`
Chosen variant: B (rails) with Publish in the toolbar from C. This is the only layout in the final mockup.
Rejected variants (MUST NOT be implemented): A (single right sidebar), B with Publish inside the Live section header, C (bottom drawer).
Build and open: `node .scratch/engine-redesign/build-mockup.mjs && open .scratch/engine-redesign/mockup.html`

- Styling mode: `plain-css`.
  - **plain-css**: port `### CSS (verbatim)` verbatim. There is no class prefix: classes live inside the shadow root. The only allowed change is none.
- Use only existing tokens. Allowed exception: `--ease-out` (declared on `:host`).
- The mockup is the visual source of truth. Where the mockup and this spec differ, the spec wins:
  - The license Select options are `pickableLicenses`. The mockup's "CC-BY 4.0" and "Custom" options are mock data.
  - Mockup `.btn` = `.button`.
  - The mockup's `.game`, `.fit`, `.frame` and `.floor` are the real game page, positioned by `engine-frame.css`.
- Do NOT load design-ideation skills (`frontend-design`, `emil-design-eng`, `animate`, …). They invite redesign.

### CSS (verbatim)

Port into `engine/src/styles/editor.css` (below the existing `@import` lines):

```css
:host{--ease-out:cubic-bezier(0.23,1,0.32,1);all:initial;display:block;font:500 .75rem/1.5 var(--font-sans);color:var(--foreground)}
/* ================= TARGET STYLES (spec source) ================= */
.ed{display:grid;grid-template-rows:36px minmax(0,1fr);width:100%;height:100%;background:transparent;pointer-events:none;color:var(--foreground);font:500 .75rem/1.5 var(--font-sans);user-select:none}
.ed svg{width:14px;height:14px;flex:none}
.ed :focus-visible{outline:2px solid var(--sidebar-primary);outline-offset:-2px}

/* toolbar */
.tb{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:12px;padding:0 6px 0 12px;background:var(--card);border-bottom:1px solid var(--border)}
.tb-path{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted-foreground)}
.tb-path b{color:var(--foreground);font-weight:500}
.tb-view{display:flex;align-items:center;gap:8px}
.tb-dims{color:var(--muted-foreground);font-variant-numeric:tabular-nums;min-width:72px;white-space:nowrap}
.tb-end{display:flex;align-items:center;justify-content:flex-end;gap:6px}
.draft{display:flex;align-items:center;gap:6px;color:var(--muted-foreground);white-space:nowrap;padding:0 4px;height:28px}
.dot{width:8px;height:8px;background:var(--muted-foreground)}
.draft[data-state=differs] .dot{background:var(--sidebar-primary)}
.draft[data-state=syncing] .dot{background:transparent;outline:2px solid var(--chart-1);outline-offset:-2px}
.draft[data-state=error] .dot{background:var(--destructive)}
.sep{width:1px;height:16px;background:var(--border)}

/* buttons (ui-sdk Button, Mira) */
.button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:28px;min-width:28px;padding:0 10px;border:1px solid var(--border);border-radius:var(--radius);background:var(--secondary);color:var(--foreground);font:inherit;white-space:nowrap;cursor:pointer;transition:background-color 120ms ease,border-color 120ms ease,color 120ms ease,transform 100ms var(--ease-out)}
.button[data-variant=primary]{background:var(--primary);border-color:transparent;color:var(--primary-foreground)}
.button[data-variant=warn]{background:transparent;border-color:color-mix(in oklch,var(--destructive),transparent 50%);color:var(--destructive)}
.button[data-variant=ghost]{background:transparent;border-color:transparent}
.button[data-size=icon]{width:28px;padding:0}
.button[data-size=icon-sm]{width:24px;height:24px;min-width:24px;padding:0}
.button:disabled{opacity:.4;cursor:default}
@media (hover:hover) and (pointer:fine){
  .button:enabled:hover{background:color-mix(in oklch,var(--secondary),white 8%)}
  .button[data-variant=ghost]:enabled:hover{background:var(--muted)}
  .button[data-variant=primary]:enabled:hover{background:color-mix(in oklch,var(--primary),white 10%)}
  .button[data-variant=warn]:enabled:hover{background:color-mix(in oklch,var(--destructive),transparent 85%)}
}
.button:enabled:active{transform:scale(.97)}

/* segmented control (ui-sdk SegmentedControl) */
.seg{display:flex;gap:2px;padding:2px;background:var(--background);border:1px solid var(--border)}
.seg .button{height:24px;background:transparent;border-color:transparent;padding:0 8px;color:var(--muted-foreground)}
.seg .button[aria-pressed=true]{background:var(--secondary);color:var(--foreground);border-color:var(--border)}
@media (hover:hover) and (pointer:fine){.seg .button[aria-pressed=false]:enabled:hover{background:transparent;color:var(--foreground)}}
.seg.fill{flex:1}.seg.fill .button{flex:1}

/* select (ui-sdk Select) */
.select{display:inline-flex;align-items:center;justify-content:space-between;gap:6px;height:28px;padding:0 6px 0 8px;min-width:0;border:1px solid var(--input);background:var(--background);color:var(--foreground);font:inherit;cursor:pointer;transition:border-color 120ms ease}
.select span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.select svg{color:var(--muted-foreground)}
@media (hover:hover) and (pointer:fine){.select:hover{border-color:color-mix(in oklch,var(--foreground),transparent 70%)}}
.menu{position:fixed;z-index:40;min-width:160px;padding:4px;background:color-mix(in oklch,var(--popover),transparent 8%);backdrop-filter:blur(12px);border:1px solid var(--border);transform-origin:top left;animation:pop 150ms var(--ease-out)}
.menu button{display:flex;align-items:center;gap:8px;width:100%;height:28px;padding:0 8px;border:0;background:transparent;color:var(--foreground);font:inherit;text-align:left;cursor:pointer}
.menu button[aria-selected=true]::after{content:"";margin-left:auto;width:6px;height:6px;background:var(--sidebar-primary)}
.menu button:hover,.menu button:focus-visible{background:var(--accent);outline:0}
@keyframes pop{from{opacity:0;transform:scale(.97)}}

/* inputs (ui-sdk Input / NumberInput) */
.input{display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;border:1px solid var(--input);background:var(--background);color:var(--muted-foreground)}
.input:focus-within{border-color:var(--sidebar-primary)}
.input input:focus-visible,.num:focus-visible{outline:0}
.input input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:var(--foreground);font:inherit}
.input input::placeholder{color:var(--muted-foreground)}
kbd{display:inline-grid;place-items:center;min-width:16px;height:16px;padding:0 3px;border:1px solid var(--border);background:var(--card);color:var(--muted-foreground);font:500 10px/1 var(--font-sans)}
.num{width:52px;height:24px;padding:0 6px;border:1px solid var(--input);background:var(--background);color:var(--foreground);font:inherit;text-align:right;font-variant-numeric:tabular-nums}
.num:focus{outline:0;border-color:var(--sidebar-primary)}

/* body + rails */
.body{display:flex;min-height:0;min-width:0}
.rail{display:flex;flex-direction:column;flex:none;min-height:0;background:var(--card)}
.rail.left{width:var(--lw);border-right:1px solid var(--border)}
.rail.right{width:var(--rw);border-left:1px solid var(--border)}
.rail[data-snapping]{opacity:.45}
.handle{position:relative;flex:none;width:0;z-index:5}
.handle::before{content:"";position:absolute;inset:0 -4px;cursor:col-resize}
.handle::after{content:"";position:absolute;top:0;bottom:0;left:-1px;width:2px;background:transparent;transition:background-color 120ms ease}
.handle:hover::after,.handle[data-active]::after{background:var(--sidebar-primary)}
.strip{flex:none;width:12px;display:grid;place-items:center;padding:0;border:0;background:var(--card);color:var(--muted-foreground);cursor:pointer;transition:background-color 120ms ease,color 120ms ease}
.strip.left{border-right:1px solid var(--border)}.strip.right{border-left:1px solid var(--border)}
.strip:hover{background:var(--muted);color:var(--foreground)}
.strip svg{width:12px;height:12px}

/* left rail */
.lhead{display:grid;gap:8px;padding:10px 10px 8px;border-bottom:1px solid var(--border)}
.lrow{display:flex;gap:6px;min-width:0}
.lrow .select{flex:1}
.lscroll{flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-gutter:stable;padding:8px 6px 8px 10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(56px,1fr));gap:4px}
.sw{position:relative;aspect-ratio:1;padding:2px;border:1px solid transparent;background:var(--background);cursor:pointer}
.sw img{display:block;width:100%;height:100%;object-fit:cover;image-rendering:pixelated;pointer-events:none}
.sw[aria-pressed=true]{background:var(--sidebar-primary);border-color:var(--sidebar-primary)}
.sw[data-preview]{border-color:var(--foreground)}
.sw:focus-visible{outline:2px solid var(--foreground);outline-offset:1px}
@media (hover:hover) and (pointer:fine){.sw:hover{border-color:color-mix(in oklch,var(--foreground),transparent 40%)}}
.fav{position:absolute;top:2px;right:2px;display:grid;place-items:center;width:18px;height:18px;padding:0;border:0;background:color-mix(in oklch,var(--background),transparent 40%);color:var(--foreground);opacity:0;cursor:pointer;transition:opacity 120ms ease}
.fav svg{width:11px;height:11px}
.fav[aria-pressed=true]{opacity:1;color:var(--chart-1)}
.fav[aria-pressed=true] svg{fill:currentColor}
@media (hover:hover) and (pointer:fine){.sw:hover .fav{opacity:1}}
.empty{padding:16px 0;color:var(--muted-foreground);font-weight:400}
.itch{margin-top:12px;border-top:1px solid var(--border)}
.pack{display:grid;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;gap:8px;padding:6px 0}
.pack img{width:40px;height:40px;object-fit:cover;image-rendering:pixelated}
.pack b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pack small{display:block;color:var(--muted-foreground);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lfoot{display:flex;justify-content:space-between;gap:8px;padding:6px 10px;border-top:1px solid var(--border);color:var(--muted-foreground);font-variant-numeric:tabular-nums;white-space:nowrap}
.lfoot span:first-child{overflow:hidden;text-overflow:ellipsis}

/* sections (ui-sdk Collapsible) */
.sec{border-bottom:1px solid var(--border)}
.sech{display:flex;align-items:center;gap:4px;height:36px;padding:0 6px 0 4px}
.sect{display:flex;align-items:center;gap:4px;flex:1;height:28px;padding:0 4px;border:0;background:transparent;color:var(--foreground);font:600 .75rem var(--font-heading);cursor:pointer;text-align:left}
.sect svg{color:var(--muted-foreground);transition:transform 150ms var(--ease-out)}
.sec[data-open=false] .sect svg{transform:rotate(-90deg)}
.secb{display:grid;grid-template-rows:1fr;transition:grid-template-rows 150ms var(--ease-out)}
.sec[data-open=false] .secb{grid-template-rows:0fr}
.secb > div{overflow:hidden;min-height:0}
.secin{display:grid;gap:10px;padding:0 10px 12px}

/* right rail */
.rscroll{flex:1;min-height:0;overflow:auto;scrollbar-width:thin}
.obj{display:flex;align-items:center;gap:2px;height:44px;padding:0 6px 0 10px;border-bottom:1px solid var(--border)}
.obj .select{flex:1;margin-right:4px;font-weight:600}
.tex{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:8px;align-items:center}
.tex img{width:40px;height:40px;object-fit:cover;image-rendering:pixelated;border:1px solid var(--border)}
.tex b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tex small{display:block;color:var(--muted-foreground);font-size:11px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tex-actions{display:flex}
.badge{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;background:var(--muted);color:var(--muted-foreground);font-size:11px;white-space:nowrap}
.badge[data-tone=accent]{background:color-mix(in oklch,var(--primary),transparent 55%);color:var(--chart-1)}
.badge[data-tone=warn]{background:color-mix(in oklch,var(--destructive),transparent 82%);color:var(--destructive)}
.sheet{position:relative;justify-self:start;width:min(100%,192px);aspect-ratio:1;background:var(--background);border:1px solid var(--border);cursor:crosshair}
.sheet img{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
.sheet .cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr)}
.sheet .cells button{border:0;padding:0;background:transparent;outline:1px solid color-mix(in oklch,var(--foreground),transparent 80%);outline-offset:-1px;cursor:crosshair}
.sheet .cells button:hover{outline-color:var(--foreground)}
.sheet .cells button[aria-pressed=true]{outline:2px solid var(--sidebar-primary);outline-offset:-2px}
.sl{display:grid;grid-template-columns:52px minmax(0,1fr) 52px;align-items:center;gap:8px;height:28px}
.sl-label{color:var(--muted-foreground);cursor:ew-resize}
.sl-label:hover{color:var(--foreground)}
.track{position:relative;height:20px;cursor:pointer;touch-action:none}
.track::before{content:"";position:absolute;left:0;right:0;top:8px;height:4px;background:var(--muted)}
.track .fill{position:absolute;left:0;top:8px;height:4px;background:var(--sidebar-primary)}
.track .thumb{position:absolute;top:4px;width:12px;height:12px;margin-left:-6px;background:var(--foreground);outline:1px solid var(--sidebar-primary)}
.track:focus-visible{outline-offset:2px}
.status{display:flex;gap:6px;align-items:center;margin:0;color:var(--muted-foreground);font-weight:400}
.status b{color:var(--foreground);font-weight:500}
.credit{margin:0;color:var(--muted-foreground);font-weight:400;line-height:1.5}
.credit b{color:var(--foreground);font-weight:500}
.licfix{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;padding:8px;border:1px solid color-mix(in oklch,var(--destructive),transparent 60%);background:var(--background)}
.licfix span{color:var(--destructive);display:flex;gap:6px;align-items:center}
.revs{display:grid}
.rev{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:8px;height:32px;border-top:1px solid var(--border)}
.rev:first-child{border-top:0}
.rev b{font-weight:500;font-variant-numeric:tabular-nums}
.rev span{color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rail.right .live{margin-top:auto;border-top:1px solid var(--border);border-bottom:0}
.rail.right .live .revs{max-height:192px;overflow:auto;scrollbar-width:thin}

.button[data-mode][aria-pressed=true]{background:var(--primary);border-color:transparent;color:var(--primary-foreground)}
.ed>.tb,.rail,.strip,.handle,.shield{pointer-events:auto}
.hole{flex:1;min-width:0}
.shield{position:fixed;z-index:3;cursor:default}
.shield[data-over]{cursor:crosshair}

/* tooltip (ui-sdk Tooltip) */
.tip{position:fixed;z-index:60;display:flex;align-items:center;gap:6px;padding:4px 8px;background:var(--foreground);color:var(--background);font:500 11px/1.4 var(--font-sans);pointer-events:none;white-space:nowrap}
.tip kbd{background:transparent;border-color:color-mix(in oklch,var(--background),transparent 70%);color:var(--background)}
.tip[data-anim]{animation:tip 125ms var(--ease-out)}
@keyframes tip{from{opacity:0;transform:scale(.97)}}
@media (prefers-reduced-motion:reduce){
  .button,.secb,.sect svg{transition:none}.button:enabled:active{transform:none}
  .tip[data-anim],.menu{animation:none}
}
```

Port into `src/components/game-ui/engine-frame.css`, replacing the whole file. These rules live in the light DOM:

```css
html[data-engine] [data-game-frame] {
  position: fixed;
  display: block;
  top: var(--engine-frame-top);
  left: var(--engine-frame-left);
  width: var(--engine-frame-width);
  height: var(--engine-frame-height);
  transform: scale(var(--engine-frame-scale, 1));
  transform-origin: 0 0;
  contain: layout paint;
  outline: 1px solid var(--border);
  box-shadow: 0 0 0 100vmax var(--background);
}
html[data-engine] [data-game-frame] > main {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
html[data-engine][data-engine-playing] [data-game-frame] {
  outline: 2px solid var(--sidebar-primary);
  outline-offset: calc(2px / var(--engine-frame-scale, 1));
}
.engine-host {
  position: fixed;
  inset: 0;
  z-index: var(--z-tooltip);
  pointer-events: none;
}
```

`EngineHost.layout(next)` sets these on `<html>`, in CSS px:

- `--engine-frame-width` and `--engine-frame-height`: the logical size, i.e. `fitFrame().width` / `.height`.
- `--engine-frame-scale`: `fitFrame().scale`.
- `--engine-frame-top` and `--engine-frame-left`: the centring offset, `inset + 12 + (available − size × scale) / 2`.

It toggles `data-engine-playing` when `playing` is true. Changes apply synchronously, with no transition.

### DOM/Class Contract

```html
<!-- light DOM, created by EngineToggle -->
<div class="engine-host" data-engine-host>
  #shadow-root (open)
    <style>{editor.css with :root → :host}</style>
    <div class="ed" style="--lw:{left.width}px;--rw:{right.width}px">
      <!-- Toolbar -->
      <header class="tb">
        <div class="tb-path"><b>{scenePath}</b> · {copy.sceneTitle}</div>
        <div class="tb-view">
          <Button data-mode aria-pressed="{mode==='play'}">{Play|Pencil icon}{copy.play|copy.playing}</Button>
          <span class="sep"></span>
          <div class="seg" role="group" aria-label="{copy.previewWidth}">
            <Button aria-pressed data-view="fit">{Monitor}{copy.fit}</Button>
            <Button aria-pressed data-view="tablet">{Tablet}{copy.tablet}</Button>
            <Button aria-pressed data-view="phone">{Smartphone}{copy.phone}</Button>
          </div>
          <span class="tb-dims">{frameLabel(frame)}</span>
        </div>
        <div class="tb-end">
          <span class="draft" data-state="{syncing|differs|live|error}"><span class="dot"></span>{copy.draft*}</span>
          <Button data-variant="primary">{Upload}{copy.publish|copy.publishing}</Button>   <!-- or data-variant="warn" {TriangleAlert}{copy.license} -->
          <span class="sep"></span>
          <Button data-variant="ghost" data-size="icon" aria-label="{copy.exit}">{LogOut}</Button>
        </div>
      </header>
      <div class="body">
        <!-- Left rail (open) | <Button class="strip left">{GripVertical}</Button> (closed) -->
        <aside class="rail left" aria-label="{copy.library}" [data-snapping]>
          <div class="lhead">
            <label class="input">{Search}<Input placeholder="{copy.search}"/><kbd>/</kbd></label>
            <div class="lrow">
              <div class="seg" role="group" aria-label="{copy.show}">
                <Button aria-pressed>{copy.all}</Button><Button aria-pressed>{copy.favorites}</Button><Button aria-pressed>{copy.recent}</Button>
              </div>
              <Select class="select">{copy.allPacks | pack title}</Select>
            </div>
          </div>
          <ScrollArea class="lscroll">
            <div class="grid" role="grid" aria-label="{copy.floorTextures}">
              <Button class="sw" aria-label="{name}" aria-pressed="{kept}" [data-preview] tabindex="{0|-1}">
                <img src="{thumb}" alt="" loading="lazy">
                <span class="fav" role="button" aria-label="{copy.favorite}" aria-pressed="{fav}">{Star}</span>
              </Button>
            </div>
            <p class="empty">{copy.empty*}</p>
            <section class="sec itch" data-open>            <!-- only when search text is not blank -->
              <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.itchPacks} <span class="badge">{n}</span></Button></div>
              <div class="secb"><div>
                <div class="pack"><img alt=""><div><b>{title}</b><small>{creator} · {license|copy.licenseUnknown}</small></div>
                  <Button>{Download}{copy.import}</Button> | <span class="badge">{Check}{copy.added}</span></div>
                <!-- several uploads: rows of <div class="pack"> per upload with an Import Button each, under the pack row -->
              </div></div>
            </section>
          </ScrollArea>
          <div class="lfoot"><span>{hovered or kept name}</span><span>{copy.count}</span></div>
        </aside>
        <RailHandle class="handle" role="separator" aria-orientation="vertical" aria-label="{copy.resize}" [data-active]/>
        <main class="hole" aria-label="{copy.game}"></main>
        <RailHandle class="handle" .../>
        <!-- Right rail (open) | <Button class="strip right">{GripVertical}</Button> (closed) -->
        <aside class="rail right" aria-label="{copy.inspector}" [data-snapping]>
          <div class="obj">
            <Select class="select">{copy.floor}</Select>
            <Button data-variant="ghost" data-size="icon" aria-label="{copy.undo}">{Undo2}</Button>
            <Button … aria-label="{copy.redo}">{Redo2}</Button>
            <Button … aria-label="{copy.reset}">{RotateCcw}</Button>
            <Button … aria-label="{copy.addFavorite|copy.removeFavorite}" aria-pressed>{Star}</Button>
          </div>
          <ScrollArea class="rscroll">
            <section class="sec appearance" data-open>
              <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.appearance}</Button></div>
              <div class="secb"><div><div class="secin">
                <div class="tex"><img alt=""><div><b>{name}</b><small>{pack} · {license|copy.licenseUnknown}</small></div>
                  <div class="tex-actions"><Button data-size="icon-sm" aria-label="{copy.source}">{ExternalLink}</Button><Button aria-label="{copy.copyPath}">{Copy}</Button></div></div>
                <div class="sheet"><img alt="{name} sprite sheet"><div class="cells"><Button aria-label="Tile {n}" aria-pressed/>×cols×rows</div></div>  <!-- sheets only -->
                <div>
                  <div class="sl"><span class="sl-label">{copy.tile}</span><Slider class="track"/><NumberInput class="num"/></div>
                  <!-- Opacity, Hue: same -->
                </div>
              </div></div></div>
            </section>
          </ScrollArea>
          <section class="sec live" data-open>
            <div class="sech"><Button class="sect" aria-expanded>{ChevronDown}{copy.live}</Button></div>
            <div class="secb"><div><div class="secin">
              <div class="licfix"><span>{TriangleAlert}{copy.licenseLabel}</span><Select class="select">{copy.pickLicense}</Select></div>  <!-- missing review only -->
              <p class="credit"><b>{copy.credits}</b> {pack} — {creator} · {license} <span class="badge" data-tone="accent">{copy.plusOne}</span></p>
              <div class="revs"><div class="rev"><b>{copy.rev}</b><span>{image} · {date} · {copy.from}</span>
                <span class="badge" data-tone="accent">{copy.liveBadge}</span> | <Button data-size="icon-sm" aria-label="{copy.restore}">{History}</Button></div></div>
            </div></div></div>
          </section>
        </aside>
      </div>
    </div>
    <div class="shield" style="top;left;width;height = frame rect" [data-over]></div>   <!-- Edit mode only -->
    <div class="layer"></div>   <!-- popup container: Tooltip (.tip), Select menus (.menu) -->
</div>
```

| Element | Event | Behaviour | Timing |
|---|---|---|---|
| `.sw` | pointerenter | preview = {kept, id, crop: null} → `hall.apply`; set `data-preview`; `.lfoot` name | 0 ms |
| `.grid` | pointerleave | preview = null → apply kept | 0 ms |
| `.sw` | click / Enter | keep (history record, pushRecent, local draft, sync timer) | sync after 1500 ms idle |
| `.sw` | ArrowLeft/Right/Up/Down | roving tabindex (cols = round(gridWidth / 60)); previews the focused swatch | 0 ms |
| `.fav` | click | toggleFavorite; stopPropagation (does not keep) | 0 ms |
| `.input input` | input | filterAssets + matchPacks; itch `discover` request | itch request debounced 250 ms |
| `.sl-label` | pointerdown+move | scrub: value += dx × (max − min) / 300, clamped and stepped; preview only | 0 ms; keep on pointerup |
| `.track` | drag / dblclick / ArrowLeft/Right (+Shift ×10) | Slider drag previews and commits on release; dblclick resets to `original`; arrows commit | 0 ms |
| `.num` | Enter / blur | parse the number, clamp, keep; Escape restores the shown value | 0 ms |
| `.cells button` | click | crop = n, keep | 0 ms |
| `.handle` | pointerdown+move | `dragRail`; `data-active`; `data-snapping` on the rail when snapping | 0 ms, no transition |
| `.handle` | pointerup | `releaseRail`; persist | 0 ms |
| `.handle` | dblclick | `resetRail`; persist | 0 ms |
| `.strip` | click | `toggleRail` (open at last) | 0 ms |
| `.sect` | click | toggles `data-open`; persist | `.secb` 150 ms `--ease-out` (CSS) |
| `.seg [data-view]` | click / 1 2 3 | view → `fitFrame` → `layout` | 0 ms |
| `[data-mode]` | click / backtick | toggle Edit ↔ Play | 0 ms |
| `.ed` (any) | pointerdown while playing | mode = edit (shield returns, ring off) | 0 ms |
| `.shield` | pointermove | hit-test `rectOf("floor")` → `data-over` + `highlight` | 0 ms |
| `.shield` | click | inside floor: select floor (no-op today) | 0 ms |
| `.shield` | pointerleave | `highlight(null)`, remove `data-over` | 0 ms |
| Publish | click / ⌘↵ | flush pending sync, then publish | text "Publishing…" until it resolves |
| License? | click | expand Live if collapsed; scroll `.licfix` into view; open its Select | 0 ms |
| `.licfix` Select | change | write review, sync | 0 ms |
| Restore | click | rollback(revision) | 0 ms |
| Exit | click | flush local draft; `engine.exit()`; unmount | 0 ms |
| Tooltip trigger | hover / focus | show `.tip` 300 ms after enter; instant (no `data-anim`) if one closed < 400 ms ago | 300 / 0 ms |
| keys (Edit) | `/` `[` `]` `1` `2` `3` `F` `C` (held) `Esc` ⌘Z ⇧⌘Z ⌘↵ | via `resolveKey`; `C` keyup ends compare; `Esc` blurs the field and cancels the preview | 0 ms |
| `.cmp` label | compare active | rendered in the shadow root, absolutely centred 10px below the frame top | 0 ms |

Focus: popups trap nothing. Esc closes an open Select or Tooltip first. Opening the engine focuses nothing; the game stays unfocused until Play.

### Copy Deck

| Key | String |
|---|---|
| sceneTitle | Personal hall |
| play | Play |
| playing | Playing |
| playTip | Play the game |
| editTip | Back to edit |
| previewWidth | Preview width |
| fit | Fit |
| tablet | Tablet |
| phone | Phone |
| viewTip | {Fit\|Tablet\|Phone} width |
| scaledTip | Scaled to fit between the rails |
| draftSyncing | Syncing draft… |
| draftDiffers | Draft · not live |
| draftLive | Live · rev {n} |
| draftError | Draft not saved · {message} |
| publish | Publish |
| publishing | Publishing… |
| publishTip | Publish draft to the live hall |
| publishSameTip | Live already matches the draft |
| license | License? |
| licenseTip | Pick a license before publishing |
| exit | Exit engine · draft is kept |
| library | Library |
| search | Search textures and itch.io |
| show | Show |
| all | All |
| favorites | Favorites |
| recent | Recent |
| allPacks | All packs |
| packTip | Filter by pack |
| floorTextures | Floor textures |
| favorite | Favorite |
| emptyFavorites | No favorites yet. Press F on a texture. |
| emptySearch | No local textures match. |
| emptyAll | Nothing here yet. |
| itchPacks | itch.io packs |
| itchEmpty | No free packs match “{q}”. |
| licenseUnknown | license unknown |
| import | Import |
| importing | Importing… |
| importTip | Download, index and add to the library |
| added | Added |
| count | {n} textures |
| resize | Drag to resize · drag closed to snap |
| showLibrary | Show library |
| showInspector | Show inspector |
| game | Game |
| inspector | Inspector |
| floor | Floor |
| objectTip | Selected object · click it in the game |
| undo | Undo |
| redo | Redo |
| reset | Reset to original floor |
| addFavorite | Add to favorites |
| removeFavorite | Remove from favorites |
| appearance | Appearance |
| source | Open source page |
| copyPath | Copy asset path |
| sheetAlt | {name} sprite sheet |
| tileN | Tile {n} |
| tile | Tile |
| opacity | Opacity |
| hue | Hue |
| scrubTip | Drag to adjust {label} |
| trackTip | Double-click to reset |
| valueLabel | {label} value |
| live | Live |
| licenseLabel | License |
| pickLicense | Pick license… |
| credits | Credits |
| plusOne | +1 on publish |
| rev | rev {n} |
| from | from {n} |
| liveBadge | Live |
| restore | Restore rev {n} to live |
| floorTip | Floor · click to select |
| comparing | Comparing · kept texture |
| emptyScene | No editable objects in this scene. |
| emptySceneHint | The floor is editable in the personal hall. |
| applyFailed | Couldn’t load {name}. Kept the previous texture. |

Kbd hints shown in tooltips: Play/Edit `` ` ``, Fit `1`, Tablet `2`, Phone `3`, Undo `⌘Z`, Redo `⇧⌘Z`, Publish `⌘↵`, Favorite `F`, Resize and Show library `[`, Show inspector `]`, Search `/`.

Units shown in `.num`: Tile `px`, Opacity `%`, Hue `°`. Steps: Tile 16, Opacity 1, Hue 1.

Empty scene (no hall): both rails stay. The left rail is disabled and the right rail shows `emptyScene` and `emptySceneHint` as `.empty`. Publish is hidden.

`applyFailed` is shown in the `.lfoot` name slot (in the colour `var(--destructive)`) until the next hover.

## Clarifications

### v1 — 2026-12-16 — Initial spec

Supersedes: none

### v2 — 2026-12-16 — Section collapse timing

Supersedes: v1 DOM/Class Contract row `.sect` (timing "200 ms")
The `.secb` collapse and `.sect svg` chevron use 150 ms `var(--ease-out)`, exactly as in `### CSS (verbatim)`. The behaviour table now says 150 ms. Whenever the CSS and the table disagree on a timing, the verbatim CSS wins.

### v3 — 2026-12-16 — Implementer questions round 2

Supersedes: v1 Constraints "existing tests" rule (for protocol tests only); v1 CSS (verbatim) `.sheet .cells` column rule; v1 DOM/Class Contract `.cmp` row

- (1) **Protocol tests.**
   - Rewrite `engine-bridge/floor.test.mjs` against `HallApi` and `provideHall`/`currentHall`/`onHall`. Keep every assertion that still applies (material validation, apply/clear semantics, ranges). Drop only the assertions about message shape, origin or `isHallEvent`.
   - The same rule applies to any other existing test that only exercises the removed postMessage protocol. List each such file under **Assumptions**.
   - `engine/src/logic/rails.ts` from the earlier implementer is not trusted. Rewrite it freely.
- (2) **Sprite sheets.**
   - An asset is a sheet when all of these hold:
     - it has `image`;
     - it has no `crop`;
     - either `image.width !== image.height` or `/sprite[-_ ]?sheet|tileset|tilemap|atlas/i` matches `path + " " + pack.title`.
   - Crop size = the smallest of `tileSizes` (16, 32, 64) for which `tileGrid(w, h, size)` gives `columns <= 16 && rows <= 16`. If none qualifies, use 64. There is no size control.
   - Render `columns × rows` cells. Clicking a cell calls the existing `useTile` flow (register-tile, then the tile asset). The resulting tile asset becomes the kept material and is recorded in history.
   - `aria-pressed=true` on the cell whose crop equals the kept asset's crop, when the kept asset is a tile of this sheet. While a tile is kept, the inspector still shows its parent sheet's picker.
   - CSS change, the only allowed edit to the verbatim CSS. Replace `.sheet .cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr)}` with `.sheet .cells{position:absolute;inset:0;display:grid;grid-template-columns:repeat(var(--cols),1fr);grid-template-rows:repeat(var(--rows),1fr)}`.
   - Set `style="--cols:{columns};--rows:{rows};aspect-ratio:{w} / {h}"` on `.sheet`. The inline `aspect-ratio` overrides `aspect-ratio:1`.
- (3) **Compare label.** Add this rule to editor.css. It is now part of the verbatim CSS:
   `.cmp{position:fixed;z-index:4;transform:translateX(-50%);padding:2px 8px;background:var(--foreground);color:var(--background);font-weight:600;pointer-events:none}`.
   - Render `<span class="cmp">{copy.comparing}</span>` in the shadow root, next to `.shield`, only while comparing.
   - Inline style: `top = frameRect.top + 10px`, `left = frameRect.left + frameRect.width / 2`. `frameRect` is the visible (scaled) game frame rect.
- (4) **Unreviewed imported material.**
   - The local draft (`prehog.engine.draft.v1`) is always written on keep.
   - Remote sync is skipped while `reviewedInput` would throw because the review is missing. Do not arm the timer.
   - The toolbar draft shows `data-state="differs"` with the new copy key `draftNeedsLicense` = `Draft · needs license`. Publish shows the existing "License?" warn button.
   - Once a license is picked in `.licfix`, start a sync immediately (no 1500 ms wait).
   - Other `reviewedInput` errors (network, evidence) go to `syncFailed` → `draftError` as specified.
- (5) **Publishing unavailable (`hall.publishing === null`).**
   - Hide the Publish button and the `.sep` after it.
   - The toolbar draft shows `data-state="differs"` with the new copy key `draftLocal` = `Local draft`, and its tooltip has the new copy key `draftLocalTip` = `Publishing needs an admin session`.
   - The Live section keeps `.licfix` and `.credit`. In place of `.revs` it shows `<p class="empty">{copy.publishingUnavailable}</p>`, with the new copy key `publishingUnavailable` = `Publishing needs an admin session.`
   - ⌘↵ does nothing. No remote sync runs.

New copy keys (add to the deck): `draftNeedsLicense`, `draftLocal`, `draftLocalTip`, `publishingUnavailable`, with the strings above.

### v4 — 2026-12-16 — vp check gate scope

Supersedes: v1 Gates line `vp check`

- The repo-wide `vp check` already fails before this work, on formatting in vendored files (for example `.agents/skills/**` and `.claude/skills/**`). Treat that as baseline debt. Do not fix it.
- Replace the gate with `vp check $(git diff --name-only HEAD -- engine engine-bridge src engine.plugin.ts; git ls-files --others --exclude-standard -- engine engine-bridge src)`. This checks every file you changed or created inside ## Ownership.
  - Format, lint and type-check must pass for those files.
  - `vp check --fix` is allowed on those files only.
- Report any type-check error outside ## Ownership verbatim under **Assumptions**. Continue unless your changes caused it.
- Run every other gate unchanged.

### v5 — 2026-12-16 — Revision names and live identity without backend changes

Supersedes: v1 DOM/Class Contract `.rev` content; v1 `draftStatus` live input source

Backend contracts stay unchanged. Spec 2 moves this to Convex.

- (1) **Revision rows.**
  - Show the image name only when it is known from the local revision map below: `{image} · {date}` (plus ` · from {n}`).
  - When it is unknown, show `{date}` (plus ` · from {n}`).
  - Format `date` with `new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" })`.
  - Never fabricate names.
- (2) **Local revision map.** `localStorage["prehog.engine.revisions.v1"]` = `{ [revision: string]: { material: Material, pack?: string } }`, capped at the 50 highest revisions. It goes through a parser that falls back to `{}`.
  - After a successful `publish`, record `head → { material: published material, pack: asset.pack?.id }`.
  - After a successful `rollback(revision)`, record `newHead → map[revision]` when that entry exists.
- (3) **Live material.** `live = map[state.head]?.material ?? null`.
  - With `head === 0` (never published), `live = original`.
  - Pass `live` to `draftStatus`. When `live === null`, the status is `differs` ("Draft · not live") and Publish is enabled.
  - This is expected until the first publish from the new editor establishes identity.
- (4) **"+1 on publish" badge.** Show it only when `live` is known, `map[head].pack !== keptAsset.pack?.id`, and the kept asset has a pack. Hide it when `live` is unknown.
- (5) Add a pure helper and tests to `engine/src/logic/draft-sync.ts`:
  - `readRevisionMap(stored: string | null)`, plus
  - `recordRevision(map, revision, entry)`, which caps at 50 and drops the lowest revisions,
  - with one `test(...)` each: invalid JSON → `{}`, cap drops the lowest.
