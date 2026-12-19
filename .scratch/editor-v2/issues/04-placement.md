# 04 — Placement and snapping

Status: implemented, live multiplayer and external upload verification open
Area: ui

Implemented under the approved [Editor v2 design](../spec.md). Follow the [phase scope](../spec.md#04--placement-and-snapping) and shared contracts. Preserve earlier phases.

## Acceptance

Test ghost-to-drop agreement at multiple zoom levels, repeated stamping, replacement, cancellation, snap priority and bypass. Verify pending credits survive draft reload without false confirmation or unintended publication. Check identical placement across clients.

The implementing agent records automated results, browser evidence and any outstanding gaps here.

## Comments

### 17 December 2026 — Implementation and verification

Choose Floor or Backdrop in Assets. Click inspects, double-click inserts at the visible canvas centre. Drag previews the asset, anchor, prospective footprint and snap results. Floor uses bottom centre and Backdrop uses centre. Existing insertion scales remain 0.3 for scene art and 1 for uploads. Placement leaves obstacle creation opt-in. Shift replaces the image. Alt at release enables repeated stamping until Escape or an outside click.

Snap preferences persist locally. Grid snapping defaults to 8 logical pixels with the grid hidden. At overview zoom only major grid lines render. Object alignment wins within five CSS pixels per axis, followed by grid and pixel alignment. Cmd or Ctrl bypasses all three. A group moves by one shared delta.

Browser checks on port 3000 used the built editor with an isolated scene, synthetic pointer and keyboard events, local draft storage and an upload stub.

1. [Floor ghost](../shots/placement-ghost.png) and [placed assets](../shots/placement-small.png). At Fit the difference between preview and placement was under 0.01 CSS px. At 100% both measured 180 × 216 at the same position. Edge scrolling shifted the frame by 184 px and the subsequent drop matched the preview. Escape and an outside drop left the element count unchanged.
2. [Replacement](../shots/placement-replace.png) kept the original ID, position, scale, depth override and drawn obstacle. Pressing Shift without moving updated the preview. Alt placed two copies and Escape stopped stamping. Verified backdrop insertion by double-click.
3. [Snap controls](../shots/placement-snap.png). Checked visibility, object snapping, a 12.5 px custom step, restoration to 8 px and Cmd bypass. The 1536 × 960 and 1280 × 800 tabs produced the same grid-only world position (44.4791667, 17.7777778) at 100% and 31.04%. At different zoom levels the same pointer can be within the five-screen-pixel object tolerance in one tab only. Saved world geometry stays independent of zoom.
4. [Pending credits](../shots/placement-pending.png). A local itch.io texture passed through image decoding, footprint extraction and evidence lookup. Reload preserved its source, file and unconfirmed flag. Publish stayed blocked. Convex tests separately covered the stored-upload path, saving, reloading, rejecting a false confirmation and refusing publication without advancing live.
5. Both builds and design checks passed, as did app, engine and Convex type checks and focused checks for 21 files. 183 Vite tests and 50 Node tests passed. The same eight Vite suites failed to load. Repository formatting flagged 64 files.

The live game stalled at Loading Game State on reload. Live multiplayer replication and actual UploadThing transfer remain unverified. No shared draft, production write, deployment or publish. Temporary browser fixture removed.
