# 05 — Transformations and clipboard

Status: implemented and browser-verified on isolated fixtures, live multiplayer replication open
Area: ui

Implemented under the approved [Editor v2 design](../spec.md#05--transformations-and-clipboard) and shared contracts.

## Acceptance

Test modifier changes mid-drag, opposite anchors, rotation, tile edges, collision alignment, undo, cross-scene paste and repeated duplication. Check keyboard and pointer cancellation leave no partial edits.

## Comments

### 17 December 2026 — Implementation and verification

Scale is proportional by default. Stretch keeps free resizing active. Tile resizes the frame and preserves tile pitch. Shift frees the dragged axes and Alt fixes the centre. Rotation starts outside a corner. Numeric fields display up to three decimal places at rest and expose full precision on focus. The editor uses the framework-independent TanStack Hotkeys 0.30.0 formatter for held keys.

H or Edit collision previews a sprite or fallback box. The first direct edit makes it drawn. Entering and leaving the mode alone leaves the draft unchanged. Attached drawn boxes move and resize with the image. Detached boxes stay in world space when the original moves. Copying a group translates its drawn boxes with the copies and preserves their attachment settings. Clipboard contents stay in the editor tab across scenes.

#### Browser evidence

Used the existing server on port 3000, the built editor, the game Asset renderer and scene geometry, local art, fixture footprints and a versioned local draft store. Used synthetic pointer and keyboard events for precise modifier and cancellation checks, plus native browser drags for resize and label scrubbing.

1. [Starting selection](../shots/transform-start.png), [Shift on the east side](../shots/transform-shift.png), [Alt from centre](../shots/transform-centre.png). A 40 CSS px drag increased width by 40 with the opposite midpoint fixed. Shift kept the original height. Releasing Shift without moving restored the proportional scale. Alt increased width by 80 with both centre coordinates fixed. North-west drag held the south-east corner fixed. Checked both independent deltas, ratio restoration, pointer cancellation and one-step undo.
2. [Rotation](../shots/transform-rotation.png). The live 38.07° angle snapped to 45° with Shift. Escape discarded the preview. Enter evaluated (30+5)*2 as 70°. Checked arrow increments of 1, 10 and 0.1, text-field shortcut passthrough, scrub undo, Escape and pointer cancellation. A native scrub after focusing a slider also undid in one step.
3. [Tile edges](../shots/transform-tile.png). Across, Down and Both rendered repeat-x, repeat-y and repeat. A Shift resize retained the original image pitch at a clipped edge. Returning to Scale cleared tile size. Stretch changed width alone on a side drag.
4. [Collision](../shots/transform-collision.png). Checked four distinct handles, subdued floor and encounter overlays, aligned edges and 32 CSS px edge movement. Undo restored the edge. Detached geometry stayed fixed. The resized sprite footprint matched its overlay within 0.03 CSS px. Cancelling an edit kept a sprite box derived. Escape returned to normal selection.
5. [Repeated duplication](../shots/transform-duplicate.png) and [cross-scene paste](../shots/transform-paste.png). Escape and pointer cancellation discarded Alt-drag previews. Cmd+D repeated the committed displacement. Tested cut and undo, pointer paste and visible-centre paste. Cmd+Shift+V copied two assets from Application to Tour with fresh IDs and otherwise identical data. Two Cmd+D operations added 8 logical px on both axes each time. Three undos removed those three operations. The source scene stayed intact.
6. [1536 × 960 at 44.38%](../shots/transform-reload.png) and [1280 × 720 at 100%](../shots/transform-small.png). After save and reload both clients returned identical world layouts, trigger rectangles, player foot boxes, sprite footprints and movement results. The floor stopped movement at y 95, collision at x 28.821453630653913 on y 66, and player scale was 0.925 at y 80. Play and editor exit removed the camera transform and released arrow and duplication keys.

#### Engineering checks

- Root and engine builds and both verify:ds scripts passed. Root, engine and Convex TypeScript checks passed. Focused vp check passed on all 17 implementation and test files.
- 73 focused tests passed across nine suites, including 17 new Phase 05 cases covering all handles on rotated, skewed and stretched art, snapping, collision, arithmetic, copy offsets, cropped provenance and pending credit status. Convex tests exercised the new optional sizing and detached fields.
- Full vp test ran 200 passing tests. The same eight Node-only .mjs suites as Phase 04 reported “No test suite found” under Vitest. All 50 Node tests passed under the Node runner.
- Root vp check and vp run check flagged 63 files, all on the previous 64-file formatting list. Adjustment.tsx now passes.

Live network replication remains unverified. The two clients shared only the isolated local draft store. No shared draft changes, production writes, publishing or deployment. Both tabs were closed and the temporary fixture was removed before the root build.
