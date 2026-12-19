# Editor v2

Approved · 17 December 2026 · Incremental implementation

The editor should let an author find an object, place it precisely, check how players will interact with it and compare the result with a published revision. Keep the existing Rails styling, tokens, locked surfaces and layer boundaries in DESIGN.md. Use the sibling sprite-editor as a reference for gestures and geometry tests. Add only the interactions specified here.

## Scope boundaries

Keep scene dimensions fixed. Defer persistent groups, nested layers, reparenting, spritesheet cropping, partial revision restoration and the Option-hover measurement mode. Multi-selection is temporary. Existing cropped images and older snapshots must keep working. Skip license confirmation during placement. Preserve source metadata and never claim that an unreviewed license has been confirmed.

## Shared contracts

- **World coordinates.** Positions, bounds, movement, collision and multiplayer synchronization use the same 0–100 world coordinate system on every client. Keep full precision. Existing image metadata and dimensionless scale factors retain their own units. Persist no viewport-dependent coordinates.
- **Editor coordinates.** Establish a fixed logical reference width and height for each scene from its authored geometry. Document the values before shipping phase 2. On each axis, logical pixels = world coordinate × reference extent / 100. Invert the camera transform before converting pointer positions. Snap in logical space, then convert back once. Inspector defaults to world units with an optional pixel display. Unit changes never mutate geometry.
- **Drafts.** Preserve autosave. Preview gestures locally, commit one operation on completion and save the resulting draft. Cancel restores the starting state. Keep explicit publishing and existing stale-draft protection. Local workspace preferences never enter layout history.
- **Undo.** One entry per drag, resize, rotation, multi-object operation, continuous numeric edit, burst of nudges or revision restore. Keep scene stacks separate. Undo the latest applicable edit across the current scene and shared Perspective in chronological order. Redo follows the reverse sequence. Camera, selection and panel changes stay outside history.
- **Verification.** The implementing agent runs the acceptance checks for every phase in the existing browser environment on port 3000. Capture screenshots for states and recordings or a sequence of frames for gestures. Record test results, evidence paths and any gaps in the phase issue. A blocked check stays open. No production writes. Use isolated development fixtures for publishing and restoration.
- **Multiplayer.** For every geometry change, compare two clients with different viewport sizes, aspect ratios and editor zoom. Verify world positions, floor contacts, player scale, collision and triggers agree after save and reload. Compare world values, not screen pixels. Verify Play and editor exit remove editor-only transforms and input guards.
- **Engineering checks.** Follow AGENTS.md, inspect project scripts and run vp check, vp test, affected engine checks, design-system checks and builds. Include focused geometry tests and report baseline failures separately. Read convex/_generated/ai/guidelines.md before backend changes.

## Implementation issues

- [01 — Workspace and asset browser](issues/01-workspace.md)
- [02 — Editor camera and rulers](issues/02-camera.md)
- [03 — Selection and Layers](issues/03-selection.md)
- [04 — Placement and snapping](issues/04-placement.md)
- [05 — Transformations and clipboard](issues/05-transformations.md)
- [06 — Revisions and publishing](issues/06-revisions.md)
- [07 — Shortcuts, preferences and integration](issues/07-integration.md)

## 01 — Workspace and asset browser

Left sidebar contains placed assets and encounters in Layers. Right sidebar has Design and World tabs above a collapsible Assets browser. Selecting an asset opens Design. Empty canvas deselects without changing tabs. Keep scene selection, undo/redo, overlays, snapping, Play and Publish in the toolbar. Publish confirmation remains anchored to its button.

World collects read-only scene dimensions, background, floor boundaries and Flat mode, shared Far/Near scales, player spawn and collision preview, encounters and trigger regions. Perspective follows floor edges. Flat floors use Near. Hovering or expanding a section temporarily reveals its overlays without changing toolbar choices.

Both sidebars resize horizontally. Assets starts collapsed with a visible toggle, remembers its expanded height and resizes vertically down to one thumbnail row. Keep it accessible under both tabs. Rename Live to Revisions. Start collapsed at bottom left with revision number and side switch. When docked right, pin Revisions below Assets. Let each region scroll independently and keep both headers reachable as available height shrinks.

Unify search across All, Scene art, Uploaded, itch.io, Favorites and Recently used. Respect source availability. Preserve search, filter and scroll on collapse. Provide adjustable thumbnail size, responsive columns, crisp previews and optional filenames. Click inspects dimensions, attribution and placement choices. Preserve existing insertion until drag placement lands.

**Accept** — Resize both rails and the browser with short and overflowing content. Move Revisions between sides, collapse and reopen panels, switch tabs and reload. Verify pinned headers, remembered sizes, search continuity, transient overlays and accessible Publish confirmation.

## 02 — Editor camera and rulers

Detach the editor view from player tracking. Show the player in place on a neutral pannable workspace with a toggleable playable viewport outline. Allow navigation outside scene bounds without changing the world. First visit fits the whole scene. Restore the last camera per scene, preserve canvas centre on rail resize and restore the edit camera after Play. Keep HUD, handles, labels and rulers at constant screen size.

Support cursor-centred pinch and mouse-wheel zoom, trackpad two-finger pan, Space-drag and middle-button pan. Zoom range 10–1600%. Provide clickable zoom in the status bar, +/− steps, Shift+1 fit scene, Shift+2 fit selection and Cmd+0 actual size. At 100% one logical pixel equals one CSS pixel. Device preview remains independent. Test mouse and trackpad behavior separately.

Rulers default on. Drag out local per-scene guides, double-click to edit and drag back to remove. During object gestures disable manual camera changes and accelerate auto-pan near canvas edges, accounting for camera movement in pointer mapping.

**Accept** — Test conversion round trips and identical snap locations across resolutions. Verify picking and overlay alignment at both zoom limits, cursor anchoring, guide persistence, camera restoration and no player movement while editing.

## 03 — Selection and Layers

Click selects, Shift-click toggles membership, empty-space drag draws a marquee and Shift-drag extends selection. Cmd+A selects all eligible visible unlocked objects. Cmd-click picks through overlaps and repeated clicks cycle. Right-click offers a layer picker. Keep handles screen-sized, use a contrasting double stroke, silhouette hover, rectangular selection bounds and dimensions below. Synchronize hover in both directions and reveal canvas selections in Layers.

Provide inline rename, search, thumbnails, hover lock/visibility controls and a context menu. Keep stable identities separate from display names. Hidden and locked state is local. Disable in game is an explicit draft property. Backdrops support manual ordering. Floor assets retain foot-based depth with explicit overrides. Keep encounters individually selectable.

Multi-selection has one bounding box and mixed-value fields. Move together, nudge with arrows or larger Shift steps, align edges or centres, distribute on either axis, set spacing and match width, height or both. Preserve relative offsets when snapping a move.

**Accept** — Exercise overlapping, hidden and locked assets, marquee at zoom with auto-pan, multi-object edits and undo. Compare backdrop order and player occlusion in Play. Verify local hiding never changes another client.

## 04 — Placement and snapping

Drag from Assets to show a rendered-size ghost, anchor, collision footprint, coordinates and winning guides. Floor assets follow the pointer at bottom centre, backdrops at centre. Drop commits once. Esc or invalid drop cancels. Double-click inserts at canvas centre. Alt during placement keeps stamping active. Shift-drop on an asset previews replacement and retains position, transforms, depth and manually drawn hitboxes.

Allow unreviewed itch.io placement and draft reload without confirmation. Separate pending credit status from confirmed data through upload and draft validation. Keep attribution, provenance and existing publication safeguards. Surface unresolved credits before publication. Defer the license review workflow.

Grid snapping defaults on at 8 logical px. Offer 1, 2, 4, 8, 16, 32, 64 and custom positive steps. Grid visibility defaults off. Independent object snapping and whole-pixel alignment default on. Preserve untouched fractional geometry. Prefer nearby object edges, centres, foot points, floor and scene boundaries and custom guides within a small screen-space tolerance, then grid, then pixel alignment. Cmd temporarily bypasses snapping. Show relevant distances only during active manipulation.

**Accept** — Test ghost-to-drop agreement at multiple zoom levels, repeated stamping, replacement, cancellation, snap priority and bypass. Verify pending credits survive draft reload without false confirmation or unintended publication. Check identical placement across clients.

## 05 — Transformations and clipboard

Side and corner drags preserve aspect by default. Fix the opposite edge midpoint or opposite corner. Shift frees only the dragged axis on sides and both axes on corners. Alt resizes from centre. Releasing Shift restores the original ratio during the gesture. Rotate just outside corners with a live angle, Shift for 15° steps and numeric input. Offer Scale, Stretch and Tile sizing with axis-specific repetition.

Move and resize drawn hitboxes with their assets, preserving relative geometry unless explicitly detached. Recompute sprite-derived boxes. Provide dedicated collision editing through inspector and shortcut, with distinct handles and subdued unrelated overlays. Esc returns to regular editing.

Scrub numeric labels, increment with arrows by 1, Shift by 10 and Option by 0.1. Support basic arithmetic expressions and Esc to revert. Use bounded arithmetic parsing. Expose active mode and held-key feedback as each gesture ships.

Cmd+C/X copy or cut. Cmd+V pastes near the canvas pointer or at canvas centre. Cmd+Shift+V pastes in place. Cmd+D duplicates by one grid step and repeats the last duplication offset. Alt-drag duplicates. Preserve multi-selection offsets, transforms, hitboxes and attribution across scenes with fresh IDs. Keep normal text editing shortcuts in fields.

**Accept** — Test modifier changes mid-drag, opposite anchors, rotation, tile edges, collision alignment, undo, cross-scene paste and repeated duplication. Check keyboard and pointer cancellation leave no partial edits.

## 06 — Revisions and publishing

Combine current scene and shared Perspective history chronologically with All, Scene and Global filters and scope labels. Publish popover includes an optional description and generated change counts. Keep scene and shared changes distinguishable.

Hover compares the historical snapshot with the active draft in the same camera. Keep current art visible. Show historical geometry in a contrasting translucent colour with a legend. Highlight additions, ghost removals and connect previous and current positions for moved objects. Keep unchanged art quiet. Force hitboxes, triggers, floor edges, spawn and perspective visible for both states even when toolbar toggles are off. Compare only the selected scope, holding the other scope constant.

Mouse leave restores the exact prior view. Click pins comparison. Esc unpins. Restore replaces the relevant draft as a single undoable operation. It never publishes automatically or clears the undo stack. Preserve stale and in-flight guards.

**Accept** — Compare known edits with all toolbar overlays off, pin, leave and escape. Verify both scopes, flat floors and legacy revisions. Restore, undo and redo without changing live data. Test explicit publish on a development fixture and verify summary, description and revision scope.

## 07 — Shortcuts, preferences and integration

Keep a compact status bar showing current action, coordinates or dimensions, active constraints, contextual shortcuts, held keys and zoom. Use TanStack createHeldKeys and formatForDisplay for platform-aware labels. Clear stale keys on blur and mode changes. Provide searchable shortcut help via ? grouped by task and sourced from registrations where possible.

Tab toggles both rails while keeping toolbar and status bar. Restore previous dimensions exactly. Respect text fields and focus navigation. Esc cancels the current gesture, then dismisses a dialog or popover, exits comparison or collision mode, clears selection and finally exits the editor, one step per press. Preserve normal game keys in Play.

Remember rail and browser dimensions, collapsed states, Revisions side, thumbnail size, grid, snapping and rulers globally. Store camera, guides, hidden and locked layers, last selection and overlays locally per scene. Ignore deleted IDs. Reset workspace clears preferences without editing draft or published data.

**Accept** — Run the full placement → multi-edit → compare → restore → undo → Play flow. Verify live modifier hints, field typing, focus, Esc order, reload, reset, shortcut help, multiplayer geometry and absence of game input leakage. Attach evidence for each phase before sign-off.
