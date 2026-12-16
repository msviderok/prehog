---
id: engine-redesign
version: v1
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
