# 07 — Shortcuts, preferences and integration

Status: implemented and signed off on isolated development fixtures. Live network replication remains open.
Area: ui

Implemented under the approved [phase scope](../spec.md#07--shortcuts-preferences-and-integration) and [shared contracts](../spec.md#shared-contracts).

## Acceptance

Run placement → multi-edit → compare → restore → undo → Play. Verify modifier hints, typing, focus, Escape order, reload, reset, shortcut help, multiplayer geometry and game input isolation. Audit evidence for all seven phases.

## Comments

### 18 December 2026 — Fixture sign-off

Verified on port 3000 with the built editor, game Asset renderer, scene geometry, a copy of the game keyboard guard, local artwork, fixture footprints and versioned drafts in namespaced browser storage. The fixture kept revision histories in memory. Native browser keys and drags covered navigation, typing, dismissal and resizing. Synthetic keyboard and pointer events covered held modifiers and precise gesture sequences. Both tabs were closed and the temporary fixture was removed from public before building. No shared draft writes, production writes, publishing, deployment or commit.

| Before | After | Why |
| --- | --- | --- |
| Editor subscribed to the underlying tracker directly | TanStack `createHeldKeys` feeds `formatForDisplay` in the engine bundle | The status bar uses the specified adapter and clears stale keys across mode changes. |
| Escape while renaming also cleared selection | The input consumes Escape. The canvas picker uses the central handler. | One press dismisses one layer of UI. |
| Separator drags could continue after Escape | Rail and Assets drags restore the initial dimension on Escape, pointer cancellation or blur | Releasing the pointer after cancellation cannot commit the canceled size. |

#### Browser evidence

1. [Placement preview](../shots/integration-ghost.png) → [placed asset](../shots/integration-placed.png) → [two selected](../shots/integration-multi.png) → [pinned comparison](../shots/integration-compare.png) → [restored Scene r2](../shots/integration-restore.png) → [one undo](../shots/integration-undo.png) → [Play](../shots/integration-play.png). Shift+Right moved both assets by one world unit. Restore matched Scene r2 exactly. One undo returned the saved multi-edit byte for byte, including IDs and the attached obstacle. The final saved draft was version 7. No publish calls.
2. [Held Option](../shots/integration-held.png) and [Command during a drag](../shots/integration-drag.png). The status changed from alignment and grid distances to Snap off and unsnapped coordinates without another pointer move. Blur and Edit → Play → Edit cleared held keys without keyup. W, D, Space and E reached neither the document game listener nor the game held-key subscriber while editing. Both received all four in Play. Play and final exit removed the camera transform. D reached both listeners after exit.
3. [Field typing](../shots/integration-typing.png), [resized workspace](../shots/integration-resize.png) and [Tab focus](../shots/integration-focus.png). Search accepted shortcut characters and Tab advanced to Revisions. Canvas Tab hid both rails and retained the 36 px toolbar and status bar. A second Tab restored 335 and 352 px insets, the 336 px Assets height and 96 px thumbnails. Repeated with a collapsed rail, including a reload. Escape during native resize drags preserved selection and starting sizes. Completed drags restored after reload.
4. [Shortcut help](../shots/integration-help.png) and [paste search](../shots/integration-search.png). Question mark opened the native dialog with focus in search. Five task groups included the shared keymap registrations. Searching for paste returned Paste and Paste in place. Escape canceled a move without changing x 27 or the draft version. Verified [Snap above collision](../shots/integration-collision-popup.png), [Publish confirmation](../shots/integration-publish.png) from the earlier run, and help above pinned comparison. Separate Escape presses closed help, left comparison, deselected, then exited without an exception. Closing Snap retained collision until the next press. Canceling F2 rename and dismissing the focused layer picker each preserved the selection.
5. [Reload](../shots/integration-reload.png) and [Reset workspace](../shots/integration-reset.png). Restored both rail sizes, collapsed Look, right-side Revisions, Assets dimensions, grid visible at 16 px, object snapping off and rulers off. Application restored 55.47% zoom, a 704 px guide, Perspective on, hidden art1, locked door and selected art0. Deleted, duplicate, hidden and locked IDs did not enter selection. Tour used 10.47%, no guide and separate overlays. Returning restored Application. Reset cleared global and both scenes’ preference keys, returned to fit and defaults, and preserved both versioned draft records, revision histories and publication log byte for byte.

#### Two-client geometry

[1536 × 960 at 44.38%](../shots/integration-wide.png) and [1280 × 720 at 27.17%](../shots/integration-small.png) reloaded the same saved version 7. The full serialized world results matched exactly. The table rounds values for readability.

| Probe | Both clients |
| --- | --- |
| Moved asset and placed copy (x, y) | (27, 36) and (7.0703125, 49.027778) |
| Asset foot Y and floor limits | 67.388889, 67.388889 and 64.722222. Movement clamped at 65 and 95. |
| Player at (15, 80) | Scale 0.965. Foot box x 13–17 and y 78.5–81.5. |
| Horizontal sweep at y 66 | Drawn obstacle stopped x at 29. Sprite stopped x at 61.125. |
| Door trigger at y 75 | Outside at x 80, inside at 89, outside at 96 using the game loop’s rectangle overlap rule. |

This verifies geometry across simultaneous clients sharing an isolated saved layout. Live transport, real remote player movement and deployed validators were outside the fixture.

#### Engineering checks

- Passed root and Convex `vp exec tsc --noEmit` (Convex with `-p convex`), engine `vp run check`, both `vp run build` and both `vp run verify:ds`. Focused `vp check` passed 20 files with no warnings or errors.
- All seven Phase 07 tests passed. Two overlapping focused Vitest runs passed 54 tests across integration and geometry and 40 across integration, revisions, draft history and Convex safeguards. Node passed 64 of 64 tests.
- Full `vp test` ran 216 passing tests across 23 suites. It exited nonzero for the same eight Node-only files as Phase 06 with “No test suite found” (url, credits, library-geometry, attribution, frame, keymap, library-filter and rails). They passed under Node.
- Repository `vp check` and `vp run check` flagged 60 formatting files. The file list matched the pre-Phase 07 baseline exactly.
- Compatibility note. The installed TanStack Solid adapter 0.24.1 declares Solid ^1.7.0. The engine uses Solid 2.0.5 and maps the older web import to `@solidjs/web` during bundling. pnpm reports the peer mismatch. Both builds and the exercised held-key path passed.

#### Phase evidence audit

All earlier tickets contain browser evidence and engineering results. Checked all 47 earlier screenshot links on disk.

| Ticket | Screenshots | Remaining coverage |
| --- | ---: | --- |
| [01 Workspace](01-workspace.md) | 5 | No outstanding workspace check recorded. |
| [02 Camera](02-camera.md) | 5 | Physical mouse and trackpad, native guide prompt and real-draft edge scrolling. |
| [03 Selection](03-selection.md) | 8 | Live floor occlusion, network replication and deployed metadata validation. |
| [04 Placement](04-placement.md) | 5 | Live replication and external UploadThing transfer. |
| [05 Transformations](05-transformations.md) | 10 | Live replication. |
| [06 Revisions](06-revisions.md) | 14 | Live replication and deployed Convex. Mutation coverage used convex-test. |
| 07 Integration | 20 | Fixture acceptance passed. Live multiplayer replication remains open. |

#### Verification after resuming on 18 December

Repeated the engineering checks against the signed-off implementation. The results matched the counts above. Compared both formatting reports with the pre-phase file list and all eight Vitest discovery failures with Phase 06. Neither list changed. All 67 linked screenshots have valid PNG headers and end markers. The temporary fixture is absent from both the public directory and the built site.

The two sign-off tabs were closed. One earlier preview tab from the interrupted session still points to the removed fixture. T3 reported “This tab belongs to another agent session. You can read it, but open your own tab to act.” when asked to close it.
