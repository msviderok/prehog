# 01 — Workspace and asset browser

Status: implemented
Area: ui

Implemented under the approved [Editor v2 design](../spec.md). Follow the [phase scope](../spec.md#01--workspace-and-asset-browser) and shared contracts. Preserve earlier phases.

## Acceptance

Resize both rails and the browser with short and overflowing content. Move Revisions between sides, collapse and reopen panels, switch tabs and reload. Verify pinned headers, remembered sizes, search continuity, transient overlays and accessible Publish confirmation.

The implementing agent records automated results, browser evidence and any outstanding gaps here.

## Comments

### 17 December 2026 — Verification

Verified on /main at 1536 × 960. Both rails reached 480 px and reset on double-click. Resized Assets in both directions. Collapse preserved the “wood” query and 180 px scroll offset. Reload restored the expanded height and right dock. Revisions stayed pinned on both sides. Selecting a placed asset opened Design. Hovering Perspective displayed two lines with the toolbar toggle off. Closing the section and leaving removed both lines.

An isolated in-memory browser fixture supplied a changed draft and 30 revisions. History scrolled independently and Publish confirmation appeared at the toolbar. Nothing published. The existing itch.io credit workflow remains until phase 04.

Evidence — [Design](../shots/design.png), [World](../shots/world.png), [resized rails](../shots/resized.png), [asset search](../shots/search.png), [Publish fixture](../shots/publish-fixture.png).

Engine and root TypeScript, both builds, both design-system checks and targeted lint passed. Node ran 50 tests successfully. vp test passed 165 tests and reported the same eight Node test files as failed suites. vp check flagged 65 files outside phase edits. No multiplayer geometry changed.
