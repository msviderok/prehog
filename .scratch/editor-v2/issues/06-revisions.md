# 06 — Revisions and publishing

Status: implemented and browser-verified on isolated development fixtures
Area: ui

Implemented under the approved [Editor v2 design](../spec.md#06--revisions-and-publishing) and shared contracts.

## Acceptance

Compare known edits with all toolbar overlays off, pin, leave and escape. Verify both scopes, flat floors and legacy revisions. Restore, undo and redo without changing live data. Test explicit publish on a development fixture and verify summary, description and revision scope.

## Comments

### 17 December 2026 — Implementation and verification

All merges the current scene and shared Perspective by publication date, newest first. Scene and Global filter the same timeline. Click a row to pin its comparison and expose Restore. Restore saves the entire selected draft with checks on both the draft version and live head. It adds one undo entry after the save succeeds. Undo and redo follow edit order across the current scene and shared Perspective.

Publish shows separate counts for each scope and publishes one explicitly selected scope at a time. The optional description is limited to 280 characters. Convex derives the change summary from the previous live snapshot and the saved draft. Both fields are optional on older rows. The editor has no direct rollback action.

#### Browser evidence

Used the existing server on port 3000, the built editor, game Asset renderer, scene geometry, local art, fixture footprints, versioned local drafts and in-memory revision histories. Native pointer and keyboard input covered hover, click, leave, Escape and typing. DOM clicks and keyboard events exercised filters, restore, undo, redo and confirmation.

1. [Draft](../shots/revisions-draft.png), [hover](../shots/revisions-hover.png) and [pin after leaving](../shots/revisions-pinned.png). All four toolbar overlays were off. Scene r2 showed one addition, one removal, one moved object with a connector, changed floor edges and spawn. Both states displayed hitboxes, triggers, floor edges, spawn and the draft Perspective. On hover, leave and Escape the camera transform, frame, draft art, Perspective and toolbar values matched the starting state. Leaving a pinned row kept the comparison active until Escape.
2. [Flat Scene r1](../shots/revisions-flat.png), [legacy Global r1](../shots/revisions-global.png) and [Global on a flat floor](../shots/revisions-global-flat.png). Verified both filters and interleaved dates with overlapping revision numbers. Legacy anchors used the current floor and ignored stored Y coordinates. Global comparison drew zero art outlines or movement lines. The flat floor used only Near at 1.24× versus 1.08×.
3. [Restored Scene](../shots/revisions-restored.png) and [one undo](../shots/revisions-undo.png). Restored, undid, redid and undid both scopes. Saved Scene r1 returned to y 80 for both floor edges. Restored Global saved scales 0.65 and 1.24 without legacy Y fields. Both live histories remained byte-identical and the publish call count stayed zero.
4. [Publish popover](../shots/revisions-publish.png), [Scene published](../shots/revisions-published.png), [both histories](../shots/revisions-both.png) and [pending credit](../shots/revisions-pending.png). Escape cancelled and returned focus. Publishing Scene r3 recorded “Move the shop and update the walkway” and the displayed counts, leaving Global at r2. Explicitly publishing Global r3 recorded one changed anchor without a description. A pending credit disabled Scene confirmation. Global still published separately with its own description.
5. [1536 × 960 at 44.38%](../shots/revisions-reload.png) and [1280 × 720 at 33.96%](../shots/revisions-small.png). Two clients read the same restored flat draft after reload. World layouts, trigger, foot box, sprite footprint, collision result and player scale matched. The collision probe stopped at x 13 and the floor clamped y to 80. Play and editor exit removed the camera transform and released keyboard input.

#### Engineering checks

- Root, engine and Convex type checks passed. Both builds and both verify:ds scripts passed. Focused vp check passed on all 17 implementation and test files.
- 33 focused Vitest tests passed across revision diffing, draft history, Convex publishing and upload safeguards. The tests cover stale head and draft rejection, in-flight protection, legacy data, metadata and scope isolation.
- Full vp test passed 209 tests. The same eight Node-only suites as Phase 05 reported “No test suite found” under Vitest. The Node runner passed all 57 tests.
- Root vp check and vp run check flagged 60 formatting files, all on the 63-file pre-phase list.

#### Verification boundary

The browser clients shared local fixture storage. Live network replication and a deployed Convex instance remain unverified. Convex mutations ran in convex-test. Both tabs were closed and the temporary fixture was removed before the root build. No shared draft edits, production writes, deployment or commit.
