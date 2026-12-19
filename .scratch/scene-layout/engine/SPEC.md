---
id: scene-layout-engine
version: v5
domain: ui
owner-design: claudeAgent/claude-opus-5-5
implementer: codex/gpt-6.2-sol
substantial: true
title: Engine edits every Scene Layout and the Perspective
status: locked
platform: web
mockup: .scratch/scene-layout/mockup.html
approved-at: 2026-12-16
---

# Engine layout editor

> The design is finished. You make zero design decisions. Implement exactly what this spec says.
> If this spec and anything else disagree, this spec wins. If something is covered by neither, stop and ask (see ## Stop Conditions).
> Match the approved `mockup.html` (variant A "Rails") for layout, styling, copy and behaviour.

## Scope

### Goal

Admins can edit every Scene's Layout and the shared Perspective from the engine, preview the edits in their own view, and publish them live or roll them back. This works in dev and, for admins only, in production. The engine's floor-material UI (removed in ticket 02) is replaced by an Outline/Assets left rail, a selection inspector on the right, and on-canvas overlays. This is ticket `.scratch/scene-layout/issues/04-engine-layout-editing.md`.

### In scope

- Left rail tabs **Outline** (groups: World, Encounters, Floor plane, Backdrop) and **Assets** (route images from `src/routeAssets.gen.ts`, click to add).
- Right rail inspector for the selection:
  - asset: Transform, Look, Obstacle, Behaviour
  - encounter: unknown-code alert, Code select, Marker, Trigger area
  - Floor edges
  - Spawn
  - Perspective
- Live section: status, Publish with inline confirm, history with rollback and inline confirm, stale-head and save-failure alerts.
- Toolbar overlay toggles: Obstacles, Triggers, Floor, Perspective. The existing Edit/Play toggle and draft status stay.
- Canvas overlays drawn by the engine over the game frame:
  - selection outline
  - drag to move an asset or encounter
  - Floor edge handles (hide the bottom handle when `top === bottom`)
  - spawn cross
  - Obstacle boxes, sprite and drawn
  - trigger areas and marker pins (red when the code is missing)
  - perspective lines with ghost hogs
- Keyboard:
  - arrows nudge by 0.1, Shift+arrows by 1
  - ⌫/Delete removes the selected asset or encounter
  - Esc closes the confirm, else deselects, else leaves Play
  - ⌘/Ctrl+Z undo, ⇧⌘Z redo
  - `[` and `]` toggle the rails (existing)
- Draft autosave per key, 600 ms after the last change. Undo/redo per key, 100 steps, in memory.
- The preview applies only to the editor's own view. Leaving the editor restores the live Revision.
- Production: build the engine bundle in `vp build`. Mount the engine toggle when `import.meta.env.DEV || player.isAdmin()`.
- Remove `SceneControls` (floor sliders, collider and point overlays, marker style, "Copy scene JSON") from `DebugPanel.tsx`.

### Out of scope

- Mockup variants B (Modes) and C (Canvas): its floating `.hud`, `.pop`, `#modes`, `#find`, `#cpub` and devbar. MUST NOT be implemented.
- Editable groups, uploads, adding new Encounter code, editing Scene width/height.
- The itch asset library: leave `engine/src/{library,virtual-library,asset-detail}.tsx`, `engine/src/credits.ts` and `engine/server/**` unmounted and unedited, and list them in the report as orphaned.

### Read first

1. This spec, then `.scratch/scene-layout/spec.md` v1.1 (D1–D13, `Layout`/`Perspective` types) and `GLOSSARY.md`.
2. `.scratch/scene-layout/mockup.template.html`, the visual and behavioural source of truth. Build and open it: `python3 -I .scratch/scene-layout/build-mockup.py && open .scratch/scene-layout/mockup.html`.
3. `engine/DESIGN.md`, `engine/src/main.tsx` (shell, rails, shield, keymap), `engine/src/styles/editor.css`, `engine/src/components/ui/*`.
4. `convex/layoutPublishing.ts` and `engine-bridge/` as left by ticket 02. `src/routes/_authed/-components/scene-geometry/` and the Scene rendering as left by ticket 03.
5. `convex/_generated/ai/guidelines.md`.

## Ownership

| Agent | May edit | Read only |
|---|---|---|
| implementer | `engine/src/**`, `engine/build.mjs`, `engine.plugin.ts`, `engine-bridge/**`, `src/components/game-ui/EngineToggle.tsx`, `src/components/game-ui/DebugPanel.tsx`, `src/routes/_authed/-components/**`, `vite.config.ts`, `tests/**`, `.scratch/scene-layout/issues/04-engine-layout-editing.md` | `convex/**`, `src/routes/_authed/*/-scenery.tsx`, `engine/server/**`, `.scratch/scene-layout/mockup.template.html` |

- Every path not listed under **May edit**: MUST NOT be created, modified, renamed or deleted.
- New files are allowed only inside **May edit** globs.

## Interfaces

```ts
// engine-bridge/layout.ts — the only seam between the game and the engine
import type { Layout, Perspective, CurrentScene } from './layout-types' // the spec.md v1.1 types, already moved here by ticket 02
export type LayoutKey = CurrentScene | 'perspective'
export type Snapshot = Layout | Perspective

export interface LayoutHost {            // provided by the game
  scene(): CurrentScene
  onScene(cb: (scene: CurrentScene) => void): () => void
  frame(): DOMRect                       // game frame in client px; overlays map world units → px with it
  preview(key: LayoutKey, draft: Snapshot | null): void   // null = show live again
  elementAt(clientX: number, clientY: number): string | null  // topmost asset/encounter id
  registry(): { encounters: readonly string[]; behaviours: readonly string[] }
  images(): readonly { routeId: string; name: string; src: string; width: number; height: number }[]
  footprint(elementId: string): Rect | null  // sprite Obstacle box in world units, from sceneGeometry
}

export interface LayoutBackend {         // Convex adapter in prod, in-memory adapter in tests
  live(key: LayoutKey): Promise<{ revision: number; snapshot: Snapshot } | null>
  state(key: LayoutKey): Promise<{ draft: { version: number; snapshot: Snapshot } | null; head: number }>
  history(key: LayoutKey, before?: number): Promise<{ revision: number; date: number; restoredFrom?: number; summary: string }[]>
  saveDraft(key: LayoutKey, snapshot: Snapshot, expectedDraft: number): Promise<{ version: number }>
  publish(key: LayoutKey, expectedDraft: number, expectedHead: number): Promise<number>
  rollback(key: LayoutKey, revision: number, expectedHead: number): Promise<number>
}

// engine/src/logic/layout-edit.ts — pure, every edit goes through it
export type Selection = string | 'floor' | 'spawn' | 'perspective' | null
export type DraftState = 'live' | 'syncing' | 'differs' | 'error'
export declare function applyEdit(s: Snapshot, edit: LayoutEdit): Snapshot   // move, set field, add, remove, obstacle mode, edges, spawn, perspective
export declare function spriteToDrawn(box: Rect): { box: 'drawn' } & Rect   // rounds to 0.1, used when switching Sprite → Drawn
export declare function worldToFrame(p: Point, frame: DOMRect): { x: number; y: number }
export declare function frameToWorldDelta(dx: number, dy: number, frame: DOMRect): Point
```

## Constraints

- MUST reuse the existing engine primitives for matching controls: `Adjustment` for slider plus number rows, `Section` for collapsible sections, `Segments` for segmented buttons, `Action` for icon buttons with tooltips, `Select`, `Button`. The new CSS below covers only what they don't.
- MUST keep the slider ranges and steps from the mockup's `field(...)` calls:
  - X/Y: −20…120, step 0.1
  - Scale: 0.05…3, step 0.01
  - Stretch Y: 0.25…3, step 0.01
  - Rotate: ±180, step 1
  - Skew: ±30, step 0.5
  - Opacity and Sepia: 0…1, step 0.01
  - Blur: 0…8, step 0.1
  - Hue: 0…360, step 1
  - Edges, spawn and marker: 0…100, step 0.1
  - Trigger width/height: 1…30, step 0.1
  - Perspective Y: 0…100; Perspective scale: 0.5…1.5, step 0.01
  - Constraint: far.y ≤ near.y − 1
- MUST make switching Obstacle to Drawn copy the current sprite box (`spriteToDrawn`). Switching Plane to Backdrop clears the Obstacle. The Obstacle section is hidden for Backdrop.
- MUST show a "Walk on X only" checkbox that sets `bottom = top`; unchecking sets `bottom = min(100, top + 10)`.
- MUST keep the publish and rollback confirms inline in the Live section; never use a modal. A stale head shows the stale alert with **Load live**. A failed save shows the save alert with **Retry save**.
- MUST make the outline Floor plane list sort by foot Y and show `y <foot>` meta. Backdrop keeps Layout order. Locked elements (the scene background) are not listed or selectable.
- MUST gate production on the server (ticket 02's `admin()`). The client gate `player.isAdmin()` only hides the toggle.
- MUST keep all existing tests passing.
- MUST NOT add dependencies.
- MUST NOT commit, push, or open a PR.
- MUST NOT edit files outside ## Ownership.
- MUST NOT branch on Scene names in engine code. Anything scene-specific comes from `LayoutHost`.
- MUST NOT write to production Convex.

### Forbidden patterns

```bash
! rg -n "SceneControls|currentFloor\(|sceneSettings\(" src engine/src
! rg -n "class=\"(hud|pop)\"|id=\"(modes|find|cpub)\"" engine/src
! rg -n "'application'|\"application\"|'personal'|\"personal\"" engine/src
```

## Gates

```bash
pnpm --filter @prehog/engine check
pnpm --filter @prehog/engine build
pnpm --filter @prehog/engine verify:ds
node --test engine/src/logic/*.test.mjs
vp check
vp test
vp build
```

### Manual checklist

1. Dev server (port 3000, main checkout) → `/application?engine` → Outline lists 4 groups and matches the mockup at 1920/1440/1280. Compare screenshots with `.scratch/scene-layout/shots/mockup/A*.png`.
2. Drag the Noting hog → the inspector X/Y update live → the status goes "Saving draft…" then "Draft differs from live" → Publish, then Publish in the confirm → "Live matches draft · rev N+1" → a second, non-admin tab shows the move without reloading.
3. Roll back to the previous rev → the confirm reads "Make rev N live again as rev N+2?" → the second tab reverts.
4. Toggle Perspective → drag the far line → ghost hogs rescale → publish → main/tour/pet/personal players rescale.
5. Select Piano → red alert with "Use an existing encounter" and "Delete".
6. A production build run with an admin user shows the toggle; a non-admin doesn't; calling a mutation directly as a non-admin is rejected.

## Tests

```js
// engine/src/logic/layout-edit.test.mjs
test("move shifts x/y and a drawn Obstacle box by the same delta", () => {}); // asset {x:10,y:20,drawn x1..} + (1,-2) → all shifted
test("Sprite → Drawn copies the sprite box rounded to 0.1", () => {});
test("Backdrop plane clears the Obstacle", () => {});
test("Walk on X only sets bottom = top; unchecking sets top + 10 capped at 100", () => {});
test("edges keep left < right - 2 and top <= bottom while dragging", () => {});
test("perspective keeps far.y <= near.y - 1", () => {});
test("remove ignores locked elements", () => {});
test("worldToFrame and frameToWorldDelta round-trip within 0.01", () => {});
// engine/src/logic/draft-status.test.mjs
test("edit → syncing → differs after 600 ms; equal to live → live", () => {});
test("save failure → error; retry → syncing", () => {});
test("publish with a stale head surfaces the stale alert and keeps the draft", () => {});
test("undo/redo per key, 100-step cap, any new edit clears redo", () => {});
```

## Stop Conditions

- Stop and ask if any gate cannot pass without editing a file outside ## Ownership.
- Stop and ask if an interface in ## Interfaces cannot be implemented as written, e.g. if ticket 02/03 shapes differ. Report the exact difference.
- Stop and ask on any visual, copy or design question, or any behaviour this spec and the mockup don't define.
- Stop and report on a provider capacity, quota or rate-limit error.
- Settle mechanical, non-behavioural gaps (naming of private helpers, file-internal order) yourself and list each under **Assumptions** in your report.
- Stop and ask if `vp build` can't include the engine bundle without changing the game's Solid 1 compile. The engine is Solid 2 and must stay a separate bundle.

## UI Addendum

### Grill Summary

1. Every Scene uses the application Perspective (scale 0.85 at y 58 → 1.0 at y 92, extrapolated, clamped 0.5–1.5). The Perspective is shared and editable in the engine.
2. Every Scene has rectangular Floor edges in X and Y. In main, top equals bottom for now.
3. Obstacles are assets with a sprite or a drawn box.
4. Layouts and the Perspective are Draft → Revision → live in Convex, with rollback (ADR 0001).
5. The engine is the only tuning place. It ships to prod for admins; the asset library stays dev-only.
6. The Layout holds position and look (x, y, scale, stretchY, rotate, skew, plane, repeat, opacity, blur, hue, sepia). Groups are flattened; motion and child parts stay in code as behaviours.
7. Engine UI is variant A "Rails".

### Approval

Approved-at: 2026-12-16

> a, a

(Q1: variant (a) Rails. Q2: (a) the Layout holds position and look; behaviours stay in code.)

### Mockup

Path: `.scratch/scene-layout/mockup.html`
Chosen variant: A · Rails
Rejected variants (MUST NOT be implemented): B · Modes, C · Canvas
Build and open: `python3 -I .scratch/scene-layout/build-mockup.py && open .scratch/scene-layout/mockup.html`

- Styling mode: `plain-css`. Port `### CSS (verbatim)` verbatim into `engine/src/styles/editor.css`. The only allowed change is the class prefix `lo-` on every class below, because the editor already uses `.sect`, `.live` and `.row`.
- Only existing tokens. Allowed exceptions: `--obst` (aliases `--destructive`), `--trig` (aliases `--chart-1`), `--edge` (aliases `--sidebar-primary`).
- The mockup's composition of the application scene is approximate. The real canvas is the live game frame; the engine draws only the overlays.
- Do NOT load design-ideation skills (`frontend-design`, `emil-design-eng`, ...); they invite redesign.

### CSS (verbatim)

```css
:host{--obst:var(--destructive);--trig:var(--chart-1);--edge:var(--sidebar-primary)}
.tabs{display:flex;gap:2px;padding:10px 10px 6px}
.tabs .btn{flex:1}
.outline{overflow:auto;padding:0 6px 10px;flex:1}
.ogroup{margin-top:8px}
.ogroup h3{margin:0;padding:4px 6px;font-size:11px;font-weight:500;color:var(--muted-foreground);display:flex;justify-content:space-between}
.orow{display:flex;align-items:center;gap:8px;width:100%;height:28px;padding:0 6px;border:0;background:transparent;cursor:pointer;text-align:left}
.orow:hover{background:var(--accent)}
.orow[aria-selected=true]{background:var(--secondary);box-shadow:inset 2px 0 var(--sidebar-primary)}
.orow .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.orow .meta{color:var(--muted-foreground);font-variant-numeric:tabular-nums}
.orow .warn{color:var(--destructive)}
.glyph{width:10px;height:10px;flex:none;border:1px solid var(--muted-foreground)}
.glyph.obst{background:color-mix(in oklch,var(--obst) 60%,transparent);border-color:var(--obst)}
.glyph.enc{border-style:dashed;border-color:var(--trig);border-radius:50%}
.glyph.world{border-color:var(--edge)}
.empty{padding:10px 6px;color:var(--muted-foreground)}
.assets{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:0 10px 10px;overflow:auto}
.asset{aspect-ratio:1;border:1px solid var(--border);background:oklch(0.2 0 0) center/contain no-repeat;cursor:pointer;position:relative}
.asset:hover{border-color:var(--sidebar-primary)}
.asset span{position:absolute;inset:auto 0 0;padding:2px 4px;font-size:10px;background:color-mix(in oklch,var(--background) 80%,transparent);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.railfoot{display:flex;justify-content:space-between;padding:8px 10px;border-top:1px solid var(--border);color:var(--muted-foreground)}
.ihead{display:flex;align-items:center;gap:6px;padding:10px;border-bottom:1px solid var(--border)}
.ihead .ttl{flex:1;min-width:0}
.ihead .ttl b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ihead .ttl small{color:var(--muted-foreground)}
.row2{display:grid;grid-template-columns:64px 1fr;align-items:center;gap:8px;min-height:28px}
.row2 label{color:var(--muted-foreground)}
.hint{color:var(--muted-foreground);margin:6px 0 0}
.alert{border:1px solid color-mix(in oklch,var(--destructive) 50%,transparent);background:color-mix(in oklch,var(--destructive) 10%,transparent);padding:8px;margin-top:6px;display:grid;gap:6px}
.code{display:flex;gap:6px;align-items:center;padding:6px 8px;background:var(--card);border:1px solid var(--border);color:var(--muted-foreground)}
.status{display:flex;align-items:center;gap:6px;margin-bottom:8px}
.confirm{display:grid;gap:6px;padding:8px;background:var(--card);border:1px solid var(--border);margin-bottom:8px}
.confirm .acts{display:flex;gap:6px;justify-content:flex-end}
.hist{display:grid}
.hrow{display:grid;grid-template-columns:44px 1fr auto;align-items:center;gap:8px;height:32px;border-bottom:1px solid var(--border)}
.hrow b{font-weight:500}
.hrow small{color:var(--muted-foreground);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill{padding:2px 6px;background:var(--primary);color:var(--primary-foreground)}
.ov{position:absolute;pointer-events:none}
.ov.box{background:color-mix(in oklch,var(--obst) 28%,transparent);border:1px solid var(--obst)}
.ov.box.drawn{border-style:solid;border-width:2px}
.ov.trig{border:1px dashed var(--trig);background:color-mix(in oklch,var(--trig) 10%,transparent);border-radius:999px}
.ov.trig.bad{border-color:var(--destructive);background:color-mix(in oklch,var(--destructive) 12%,transparent)}
.sel{position:absolute;outline:1px solid var(--sidebar-primary);pointer-events:none}
.pin{position:absolute;translate:-50% -100%;pointer-events:auto;cursor:grab;display:flex;flex-direction:column;align-items:center;gap:2px}
.pin i{display:block;width:12px;height:12px;background:var(--background);border:2px solid var(--trig);rotate:45deg;margin-bottom:-6px}
.pin span{font-size:10px;padding:1px 5px;background:var(--background);border:1px solid var(--trig);white-space:nowrap}
.pin.bad i{border-color:var(--destructive)}.pin.bad span{border-color:var(--destructive);color:var(--destructive)}
.pin[aria-selected=true] span{background:var(--trig);color:var(--background)}.pin.bad[aria-selected=true] span{background:var(--destructive);color:var(--background)}
.floorbox{position:absolute;border:1px solid var(--edge);background:color-mix(in oklch,var(--edge) 7%,transparent);pointer-events:none}
.floorbox[data-flat=true]{border-width:2px 1px}
.hdl{position:absolute;width:12px;height:12px;background:var(--background);border:2px solid var(--edge);translate:-50% -50%;pointer-events:auto}
.hdl.x{cursor:ew-resize}.hdl.y{cursor:ns-resize}
.spawn{position:absolute;width:18px;height:18px;translate:-50% -50%;pointer-events:auto;cursor:grab}
.spawn:before,.spawn:after{content:"";position:absolute;background:var(--edge)}
.spawn:before{left:8px;top:0;width:2px;height:18px}.spawn:after{top:8px;left:0;height:2px;width:18px}
.hog{position:absolute;translate:-50% -100%;background-repeat:no-repeat;image-rendering:pixelated;pointer-events:none;opacity:.55;filter:grayscale(1) brightness(1.6)}
.pline{position:absolute;left:0;right:0;height:0;border-top:2px dashed var(--chart-2);pointer-events:auto;cursor:ns-resize}
.pline:after{content:"";position:absolute;inset:-8px 0}
.pline span{position:absolute;left:8px;top:-22px;font-size:10px;padding:1px 6px;background:var(--background);border:1px solid var(--chart-2);white-space:nowrap}
.pline.near{border-top-color:var(--chart-4)}.pline.near span{border-color:var(--chart-4)}
.canvas-empty{position:absolute;inset:auto 0 18% 0;text-align:center;pointer-events:none}
.canvas-empty span{background:var(--background);border:1px solid var(--border);padding:4px 10px}
```

### DOM/Class Contract

```html
<!-- Toolbar centre (replaces nothing; existing path/view/draft/Edit-Play stay) -->
<span class="seg" role="group" aria-label="Overlays">
  <button class="button ghost" aria-pressed="true"><span class="lo-glyph lo-obst"></span>{ov.obstacles}</button>
  <button class="button ghost" aria-pressed="true"><span class="lo-glyph lo-enc"></span>{ov.triggers}</button>
  <button class="button ghost" aria-pressed="true"><span class="lo-glyph lo-world"></span>{ov.floor}</button>
  <button class="button ghost" aria-pressed="false"><span class="lo-glyph lo-world"></span>{ov.perspective}</button>
</span>

<!-- Left rail -->
<div class="lo-tabs"><button aria-pressed>{tab.outline}</button><button aria-pressed>{tab.assets}</button></div>
<div class="lo-outline" role="listbox" aria-label="{tab.outline}">
  <div class="lo-ogroup"><h3><span>{group.world}</span></h3>
    <button class="lo-orow" role="option" aria-selected><span class="lo-glyph lo-world"></span><span class="lo-nm">{world.floor}</span></button>
    <!-- Spawn; Perspective with <span class="lo-meta">{meta.allScenes}</span> -->
  </div>
  <!-- Encounters (count): lo-glyph lo-enc, lo-meta = key, ⚠ lo-warn when unregistered
       Floor plane (count): lo-glyph (lo-obst when Obstacle), lo-meta "y {footY}"; empty → <div class="lo-empty">{empty.assets}</div>
       Backdrop (count) -->
</div>
<div class="lo-assets"><button class="lo-asset" title="Add {name}"><span>{name}</span></button></div>
<div class="lo-railfoot"><span>{n} assets</span><span>{n} encounters</span></div>

<!-- Right rail -->
<div class="lo-ihead"><div class="lo-ttl"><b>{name}</b><small>{img} · {plane}</small></div><!-- Action undo, redo, delete --></div>
<!-- Section Transform / Look / Obstacle / Behaviour, or Encounter / Marker / Trigger area, or Edges, or Position, or Far line / Near line -->
<!-- Section Live: lo-status, lo-alert, lo-confirm(.lo-acts), lo-hist > lo-hrow -->

<!-- Overlay layer: absolutely positioned over the game frame inside the shadow root (same as .shield) -->
<div class="lo-ov lo-box [lo-drawn]"></div> <div class="lo-ov lo-trig [lo-bad]"></div>
<div class="lo-pin [lo-bad]" aria-selected><span>{name | ⚠ key}</span><i></i></div>
<div class="lo-floorbox" data-flat></div> <div class="lo-hdl lo-x|lo-y"></div> <div class="lo-spawn"></div>
<div class="lo-pline lo-far|lo-near"><span>Far · y {y} · {scale}×</span></div> <div class="lo-hog"></div> <div class="lo-sel"></div>
```

| Element | Event | Behaviour | Timing |
|---|---|---|---|
| asset/encounter on canvas | pointerdown + move | select, then move by frame-px → world delta (drawn box moves with it); one undo step per drag | live |
| `.lo-hdl` | drag | moves that Floor edge (left < right − 2, top ≤ bottom; flat moves both) | live |
| `.lo-spawn` | drag | moves spawn | live |
| `.lo-pline` | drag | moves far/near y (far ≤ near − 1) | live |
| empty canvas | pointerdown | deselect | 0 ms |
| any edit | — | status "Saving draft…" → saveDraft → "Draft differs from live" / "Live matches draft" / error | 600 ms debounce |
| Publish | click | inline confirm → publish → "Live matches draft · rev N" | — |
| history rollback icon | click | inline confirm → rollback | — |
| Esc | key | confirm → deselect → leave Play | 0 ms, no animation |

### Copy Deck

| Key | String |
|---|---|
| tab.outline | Outline |
| tab.assets | Assets |
| group.world | World |
| group.encounters | Encounters |
| group.floor | Floor plane |
| group.backdrop | Backdrop |
| world.floor | Floor edges |
| world.spawn | Spawn |
| world.perspective | Perspective |
| meta.allScenes | all scenes |
| ov.obstacles | Obstacles |
| ov.triggers | Triggers |
| ov.floor | Floor |
| ov.perspective | Perspective |
| empty.assets | No assets yet. Add one from Assets. |
| empty.selection.sub | Select an element in the scene or the outline |
| floor.sub | Where the player's feet can go |
| floor.section | Edges |
| floor.left / right / top / bottom | Left / Right / Top / Bottom |
| floor.depth | Depth |
| floor.flat | Walk on X only |
| floor.hint | Obstacles carve out any other shape. |
| spawn.sub | Where players appear when they enter |
| spawn.section | Position |
| spawn.hint | Players are moved inside the Floor edges if this point is outside them. |
| persp.sub | Shared by every scene |
| persp.far | Far line |
| persp.near | Near line |
| persp.hint | Players get bigger toward the near line. Assets keep the scale you give them. |
| persp.reset | Reset to application values |
| persp.label | Far · y {y} · {scale}× / Near · y {y} · {scale}× |
| asset.transform | Transform |
| asset.fields | X / Y / Scale / Stretch Y / Rotate / Skew |
| asset.look | Look |
| asset.lookFields | Plane / Repeat / Opacity / Blur / Hue / Sepia |
| asset.plane | Floor / Backdrop |
| asset.repeat | None / Across |
| asset.obstacle | Obstacle |
| asset.box | Box |
| asset.boxModes | Off / Sprite / Drawn |
| asset.spriteHint | Box from the bottom of the sprite's opaque pixels. |
| asset.behaviour | Behaviour |
| enc.sub | Encounter · {key} |
| enc.missing | No code is registered for “{key}”. Players won't see it. |
| enc.useExisting | Use an existing encounter |
| enc.delete | Delete |
| enc.section | Encounter |
| enc.code | Code |
| enc.missingOption | {key} (missing) |
| enc.marker | Marker |
| enc.trigger | Trigger area |
| enc.triggerFields | Width / Height |
| enc.triggerHint | Fires when the player's feet enter it. |
| live.title | Live |
| live.publish | Publish |
| live.matches | Live matches draft |
| live.differs | Draft differs from live |
| live.syncing | Saving draft… |
| live.error | Couldn't save draft |
| live.errorBody | Your edits are only in this tab. Check your connection, then retry. |
| live.retry | Retry save |
| live.stale | Rev {n} was published from another tab. Load it, then reapply your changes. |
| live.loadLive | Load live |
| live.confirmPublish | Publish rev {n} to every player? |
| live.confirmRollback | Make rev {r} live again as rev {n}? |
| live.cancel | Cancel |
| live.rollback | Roll back |
| live.rollbackTip | Roll back to rev {r} |
| live.pill | Live |
| hist.row | rev {n} · {date} · {summary} |
| hist.from | from {r} |
| tip.undo | Undo (⌘Z) |
| tip.redo | Redo (⇧⌘Z) |
| tip.delete | Delete (⌫) |
| play.banner | Playing the draft · Esc to edit |

## Clarifications

### v1 — 2026-12-16 — Initial spec

Supersedes: none

### v2 — 2026-12-16 — Look fields from scene-layout spec D14

Supersedes: § MUST keep the slider ranges (Look rows only); § Copy Deck asset.lookFields, asset.repeat

- The Look section order is: Plane, Mirror (Off / On), Repeat (None / Across / Down / Both), Tile size (0…100, step 1, shown only when Repeat ≠ None, with hint), Opacity, Brightness (0…2, step 0.01), Blur, Hue, Sepia. This matches the rebuilt `mockup.html`.
- Copy: `asset.lookFields` = Plane / Mirror / Repeat / Tile size / Opacity / Brightness / Blur / Hue / Sepia. `asset.repeat` = None / Across / Down / Both. `asset.mirror` = Off / On. `asset.tileHint` = Percent of the element's width. 0 keeps the image's own size.
- A Tile size of 0 in the UI means `tile` is absent from the snapshot.

### v3 — 2026-12-16 — Restore Adjustment primitive

Supersedes: § Constraints (first MUST, the Adjustment reference only)

- Ticket 02 deleted `engine/src/components/ui/Adjustment.tsx` together with the floor panel. Restore it verbatim with `git show HEAD:engine/src/components/ui/Adjustment.tsx`, use it for every slider plus number row, and add it back to `/?engine=components` as `engine/DESIGN.md` requires.

### v4 — 2026-12-16 — Spawn clamp, locked elements, foot Y, minimum spans

Supersedes: § Interfaces (LayoutHost gains `locked` and `footY`)

- Spawn: `applyEdit` clamps the spawn into the Floor edges whenever spawn or an edge changes, so every saved Draft passes `validateSnapshot` unchanged. Do not relax the validator; `convex/**` stays read only. The spawn handle follows the clamp visibly, which matches the `spawn.hint` copy.
- LayoutHost gains `locked(): readonly string[]`. The game returns the ids of backdrop assets at `x = 0`, `y = 0` whose `width` and `height` equal that Scene's `SCENE` size (the Scene background, such as `main_v2`). Locked ids are not listed, selectable, hit by `elementAt`, or removable. `applyEdit` takes the locked ids and ignores edits to them.
- LayoutHost gains `footY(asset: AssetElement): number`, backed by the existing `sceneGeometry(...).assetFootY`, using the image's natural size from `images()`. It takes the Draft element, not an id, so the outline sorts the Draft and not the live Layout.
- Drawn Obstacle boxes and Floor `left`/`right` keep a span of at least `0.1` world units: `applyEdit` clamps the edge being dragged. Floor `top = bottom` stays legal (Walk on X only).

### v5 — 2026-12-16 — Parameterized Adjustment

Supersedes: v3 (the "restore verbatim" wording only)

- Restore `engine/src/components/ui/Adjustment.tsx` from `HEAD`, then parameterize it. Keep its markup, classes, scrub, double-click reset, Escape and unit behaviour. Replace the floor-material `field` prop and the `engine-bridge` import (`ranges`, `original`) with props: `label: string`, `min: number`, `max: number`, `step: number`, `unit?: string`, `reset: number`, `value`, `change`, `commit`. Round to `step` with float-safe rounding (e.g. `Number((Math.round(v / step) * step).toFixed(decimals(step)))`). Base the unit padding on the unit's length, not on `px`. Do not restore `engine-bridge/index.ts`.
