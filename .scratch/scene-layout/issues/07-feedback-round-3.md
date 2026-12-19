# 07: Feedback round 3 (sign, outline, hitboxes, perspective, rollback preview, itch, highlights)

Status: resolved (planner-implemented, 2026-12-17; Sol quota exhausted)
Area: engine, game
Blocked by: 06

## Fixes

1. **Experience sign hidden and trailing the camera.** `transition-transform` animated the whole transform, and that transform also carries the camera X and the depth Z. The sign trailed the camera and slid through the dimmed backdrop (-75000) whenever it toggled. Its 30° tilt also pushed it behind the awning's plane. Now it transitions only `--rx`/`--sy`, and `--tz:100px` lifts it, as at HEAD (`main/-scenery.tsx`).
2. **Outline not following a flipped sprite.** `.asset:before` (the glow mask) now mirrors with `--asset-flip-x`, like `:after`.
3. **Player hitboxes.** `EngineHost.players()` returns each Player's foot box and foot point. They are drawn under the Floor overlay, and the local Player is drawn in the accent colour.
4. **Perspective not reacting to Y.** Dragging a line or editing its Y now slides the anchor along the scale line (`slide` edit and `slideAnchor`). The ghost hogs resize as you drag. Scale still changes the perspective.
5. **Rollback preview.**
   - New admin query `layoutPublishing.revision` and backend method `revision()`.
   - Hovering a history row shows that revision on the canvas and hides the draft handles. A banner reads "Previewing rev N · …".
   - The rollback confirm stays previewed and shows "Compared with your draft: 2 added · 1 removed · …" (`logic/revision-diff.ts`).
6. **itch.io panel empty until typing.**
   - Cause: the library was created lazily inside the panel's render. It is now created when the catalog probe succeeds.
   - Free itch.io packs are discovered once and listed without a search; typing filters them.
7. **Outline hover highlight and vivid selection.**
   - Hovering a row draws a dashed accent box on the scene.
   - The selection gets a 3px accent outline with a halo and glow.
   - Idle obstacle and trigger boxes are drawn at 55% opacity.
8. **Two-shade highlight on marker enter.** This most likely has the same cause as fix 1: the neon sign's Z animated through the dim backdrop. Not verified in a browser.

## Checks

- Passed:
  - engine tsc, root tsc, and `convex dev --once` (DEV);
  - engine build and verify:ds;
  - `vp build`;
  - `vp fmt --check` on touched files.
- Engine logic tests: 44/44, including 3 new tests for `revision-diff`.
- `vp test`: 162 pass; the 8 failing files are the existing baseline.
- Not done: a browser check (the user's manual pass).
