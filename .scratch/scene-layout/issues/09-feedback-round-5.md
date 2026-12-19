# 09 Publish popover and Floor-locked Perspective

Status: resolved

## Comments

- 2026-12-17 — Implemented 09-SPEC v2. The header Publish button opens its own anchored confirmation. Live retains rollback and the comparison line. Perspective edits only the shared scales. Sloped Floors use their own top and bottom, and a Flat Floor uses Near and displays one line. Convex accepts legacy anchors and strips Y on reads and writes. No migration ran.
- Manual check 1 — Partial. The popover opened 8px below Publish with Live collapsed, and Cancel closed it. The browser had a pre-existing DEV draft. I left it unpublished. The Convex test verified publishing increments the revision.
- Manual check 2 — Pass. Esc returned focus to the header, an outside click dismissed the popover, and rollback opened inside Live with its scale comparison. Enter and Space opened the popover and focused its Publish action.
- Manual check 3 — Partial. On Main, the two scales were the only numeric controls, and the lines matched Floor edges at 81% and 100%. Both lines had pointer events disabled. The Flat scene and live edge movement were not verified in the browser.
- Manual check 4 — Browser check incomplete. Geometry tests verified the two endpoints with two different Floor bands and checked the clamped Near scale across a Flat Floor.
- Manual check 5 — Pass. DEV Perspective rev 1 loaded in the history preview and its scales appeared in the rollback comparison. The Convex test separately verified reads and new writes against a stored revision with Y fields.
- Evidence — Screenshots in `shots/09/` show the collapsed Live popover, rollback and Perspective inspector.
- Gates — Root TypeScript, engine check/build/design-system verification, 44 engine logic tests, DEV Convex preparation and `vp build` passed. `vp test` had 165 passing tests in 18 files and exactly the eight baseline files failed with “No test suite found” (url, credits, library-geometry, attribution, frame, keymap, library-filter and rails).
- Formatting — All 15 files in the targeted check passed. The full formatter gate found 16 files outside the ticket edits: `convex/model/users.ts`, `convex/schema.ts`, `engine-bridge/publishing.ts`, `engine/server/library.ts`, `engine/src/asset-detail.tsx`, `engine/src/components/ui/Adjustment.tsx`, `engine/src/components/ui/Controls.tsx`, `engine/src/credits.ts`, `GameState.ts`, `TouchControls.tsx`, `useGameLoop.ts` under `src/routes/_authed/-components`, `application/-scenery.tsx`, `application/-walkthrough/store.ts`, `application/index.tsx`, `tour/-scenery.tsx` and `tour/index.tsx` under `src/routes/_authed`.
