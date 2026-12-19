# 02 — Editor camera and rulers

Status: implemented
Area: ui

Implemented under the approved [Editor v2 design](../spec.md). Follow the [phase scope](../spec.md#02--editor-camera-and-rulers) and shared contracts. Preserve earlier phases.

## Acceptance

Test conversion round trips and identical snap locations across resolutions. Verify picking and overlay alignment at both zoom limits, cursor anchoring, guide persistence, camera restoration and no player movement while editing.

The implementing agent records automated results, browser evidence and any outstanding gaps here.

## Comments

### 17 December 2026 — Implementation and verification

The camera stores a logical scene centre and zoom locally per scene. Rulers and guides use the authored reference sizes from SCENE in src/lib/constants.ts. All heights are 1080. Widths are 9785 for main, 6000 for tour, 1920 for application, 5000 for pet and 4200 for personal. Camera movement never writes a layout or changes network coordinates. Manual zoom spans 10–1600%. Fit can go below 10% to show the whole scene on narrower displays.

Browser evidence from the development app on /main

- [Fit at 1280 × 800](../shots/camera-fit-small.png) and [Fit at 1590 × 880](../shots/camera-fit.png). Resizing shifted the scene origin by half the canvas size change while retaining the same logical centre. At 100%, the 9785 × 1080 scene rendered at 9785 × 1080 CSS pixels.
- [Fit selection](../shots/camera-selection.png). At both 10% and 1600%, clicking Application selected the asset. At 1600% its rendered width and selection width both measured 19352 CSS pixels and the top edges differed by under 0.01 px.
- [Middle drag](../shots/camera-middle.png) and [Space drag](../shots/camera-space.png) each moved the canvas by 40 px. Tested with simulated pointer events. Wheel and pinch-style input used browser WheelEvents. A zoom and inverse zoom at the same cursor position restored the original scene bounds.
- Dragged a guide from the ruler, reloaded, verified its 4883 px coordinate and dragged it back to remove. The local player stayed still on W in Edit. Verified the player centre and foot marker line up horizontally at both limits. Play restored game tracking and returning to Edit restored the prior camera. Exit removed the camera attributes, inline transform and editor host.
- Four new Vite tests cover camera fitting, coordinate conversion, logical grid consistency, zoom anchoring, edge acceleration and tick spacing. Existing Node tests also pass.

Remaining coverage — Physical mouse and trackpad hardware, native guide editing dialog, edge scrolling during a real draft edit and simultaneous multiplayer clients were not exercised. Wheel input uses a heuristic because WheelEvent lacks a device type. No geometry, upload, publish or production write was required for verification.
