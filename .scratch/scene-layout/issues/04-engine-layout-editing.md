# 04: Engine edits every Layout and the Perspective

Status: resolved
Area: ui
Blocked by: 03
Spec: `.scratch/scene-layout/spec.md` (D1, D3, D5, D6)

The mockup was approved on 2026-12-16 (variant A, Rails). The implementation spec is `.scratch/scene-layout/engine/SPEC.md`.

## Scope to be designed

- **Select:** click any element in the live Scene (asset, Encounter marker, Obstacle box, Floor edges, spawn) or pick it from a per-Scene element list.
- **Edit:**
  - x, y, scale, skew, rotate, repeat, plane
  - obstacle on/off, and `sprite` vs `drawn` box (drag handles to draw it)
  - Encounter trigger rect
  - Floor edges (drag handles)
  - spawn
  - add, duplicate and delete assets, picking from any route's `-assets`
  - add or delete Encounters, limited to keys in the registry; unknown keys are flagged
- **Perspective:** edit the far/near anchors with a live preview, on a separate key, `perspective`.
- **Preview:** shows only in the editor's own view until published. The Draft autosaves to Convex per key.
- **Publish:** save, publish with an inline confirm, rollback from history, and stale-head errors.
- **Overlays:** the old `SceneControls` toggles (colliders, points, marker style) move here for every Scene, and are deleted from the debug panel.
- **Prod:** build the engine bundle during `vp build` and serve it statically. Show it only when `player.isAdmin()`. The `/engine/library/*` middleware and the asset library stay dev-only.

## Comments

### Ticket 04 verification

- Scene editor at 1920 × 1080 CSS pixels. [Main](../shots/04/main.png), [Application](../shots/04/application.png), [Personal](../shots/04/personal.png), [Tour](../shots/04/tour.png), [Pet](../shots/04/pet.png).
- Inspector and overlay states. [Drawn obstacle handles](../shots/04/drawn-obstacle.png), [Floor edges](../shots/04/floor-edges.png), [Perspective](../shots/04/perspective.png), [Town](../shots/04/town.png), [Unknown Piano encounter](../shots/04/piano-dev-draft.png).
- Smaller viewports. [Application at 1440 × 900](../shots/04/application-1440.png), [inline publish confirmation at 1280 × 800](../shots/04/publish-confirm-1280.png).
- Compared with [the approved Rails screenshots](../shots/mockup/). The game uses the live scene composition and camera. The inspector uses the existing Adjustment and Section primitives.
- On DEV, Noting hog moved from X 74 to 75 in Application revision 2 and returned to X 74 in rollback revision 3. A separate public Convex subscription received both updates without reconnecting. A Perspective far-line edit was published and rolled back on DEV. The temporary Piano draft was restored after capture.

### Planner check (2026-12-16)

- I re-ran the engine tests: 39/39 pass. The forbidden-pattern grep is clean. I compared the screenshots in `shots/04` with `shots/mockup`: the Rails layout, the outline groups, the inspector sections, the overlays and the Perspective preview match.
- Polish left for later:
  - Drawn box fields show values like `0.469` and `63.704`. These are unrounded seed values, so they should show at 0.1 precision.
  - Outline names come from element ids (e.g. "C asset normal left"), because the Layout has no `name` field.
