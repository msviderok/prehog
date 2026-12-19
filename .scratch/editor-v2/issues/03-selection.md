# 03 — Selection and Layers

Status: implemented, live multiplayer verification open
Area: ui

Implemented under the approved [Editor v2 design](../spec.md). Follow the [phase scope](../spec.md#03--selection-and-layers) and shared contracts. Preserve earlier phases.

## Acceptance

Exercise overlapping, hidden and locked assets, marquee at zoom with auto-pan, multi-object edits and undo. Compare backdrop order and player occlusion in Play. Verify local hiding never changes another client.

The implementing agent records automated results, browser evidence and any outstanding gaps here.

## Comments

### 17 December 2026 — Implementation and verification

Assets support Shift-toggle, additive marquee, Cmd/Ctrl+A, overlap cycling, a right-click picker, group movement and nudging. Encounters remain individually selectable. The scene backdrop stays protected. Local hide and lock settings persist per scene. Layer names, disabled assets, optional floor depth and backdrop ordering belong to the draft. Blank Depth Y restores foot sorting. Match size uses the first selected asset and spacing uses logical pixels.

Browser evidence on port 3000

1. In the live Main scene, [Shift-select](../shots/layers-multi.png) produced one bounding box and mixed fields. Repeated Cmd-click picked Intro, Building 3 and Intro again. The [layer picker](../shots/layers-picker.png) showed both. [Play](../shots/layers-play.png) restored locally hidden art and removed the camera transform. All backdrop depths matched Edit.
2. In an isolated browser fixture, [marquee](../shots/layers-marquee.png) selected two assets at 31.09%. [Shift-marquee at the edge](../shots/layers-autopan.png) extended the selection to four and moved the frame origin from 332 to 195 px. [Group drag](../shots/layers-drag.png) kept the 25-unit X and 10-unit Y offsets. Holding for 800 ms produced zero saves. Release saved once. Undo restored both. Escape canceled without saving.
3. Verified rename without changing ID, layer search, drag reorder, Bring to front, Depth Y, Disable in game and undo, mixed X input, left alignment and undo, three nudges in one undo, and Select All skipping hidden and locked assets. Hidden and locked state survived reload. A second open tab kept its layer visible. Play ignored local hiding.
4. Reloaded the same isolated saved draft at 1281 × 801 with a 597 px scene and 1440 × 810 with a 1920 px scene. The game geometry module produced identical positions, foot Y 68.8889, player scale 0.92105 at Y 85, sprite collision, player foot box and encounter trigger. A Play fixture using game depth calculations moved a player marker [behind](../shots/layers-depth-back.png) and [in front](../shots/layers-depth-front.png) of the floor asset. Browser hit order could differ from painted depth, so the game bridge now sorts hits by rendered Z. A browser probe of the actual bridge returned the front asset first with reversed DOM order.
5. Verification used synthetic browser input. No shared draft writes, publishing or deployments. The temporary fixture was removed. Live Main contained no floor assets. Real multiplayer replication, player occlusion on a live floor asset and saving the new metadata against a deployed Convex validator remain open. The game sometimes stayed at Loading Game State on reload.

Checks passed for the 19 touched source and test files, engine and app builds, both design systems, and app, engine and Convex types. Six new selection tests and one disabled-collision test pass. 176 Vite tests and 50 Node tests passed. The existing eight Vite suite failures and 65 repository formatting issues remain.
