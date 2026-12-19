# 08: Feedback round 4

Status: waiting on the user (noted 2026-12-17 00:35)
Implementer: PERSONAL Sol (`codex_36360d5c-abfb-423c-9229-8df1acabba18`, gpt-6.2-sol, medium). Hand off when the user is back (user decision, 2026-12-17).
Area: engine, game
Blocked by: 07
Screenshot: `/Users/msv/.t3/userdata/attachments/83c802c9-6339-4352-822b-0cc41e237ada-87e5efc3-d456-4269-ae6c-9fe93fb26ebb.png`

## Items

1. **The itch.io switch is gone from the Assets tab (07 item 6 regressed).** The screenshot shows the Assets grid with no "Scene art / itch.io" switch. Before 07 it was visible.
   - Lead: 07 changed `layout-editor.ts` to create the library in the catalog probe's `.then()` via `setLibrary(() => runWithOwner(owner, createLibrary))`, and the rejection handler `() => {}` swallows every error. If `createLibrary` throws there (a Solid 2 owner or async context issue), `itch()` stays false and nothing is shown.
   - Next: log the error, then confirm the probe resolves and whether `createLibrary` throws.
   - Fallback: create the library eagerly in `createLayoutEditor`, as HEAD's `main.tsx` did. Gate only the UI on the probe.
2. **The two-shade highlight on marker enter is not fixed (07 item 8).** The sign-transition theory was wrong or incomplete.
   - Next: record it frame by frame in the browser.
   - Suspects: the `.asset:before` plate's opacity transition over the dimmed backdrop; the backdrop's opacity transition (`Popover.layer.tsx`, -75000); the timing of `active()` versus the depth change in `LayoutAsset`; the `:after` drop-shadow transition from `none`.
   - Compare with HEAD `b169f18`, where the highlight raised the asset with `z-index: 1 !important`.
3. **New request:** the right sidebar's "Live" section (`Live` in `layout-inspector.tsx`) should stick to the bottom of the panel.
4. **Keyboard input still reaches the game in edit mode.** This is probably in scope, because the engine owns the frame while editing.
   - Next: find the game key handlers (`useGameLoop`, keymap, `TouchControls`) and suppress them while `[data-engine-host]` is open and not playing. Keep Esc and the engine shortcuts.

## Comments

- 2026-12-17 07:45 — planner: At its 03:27 quota reset, the ticket 06 Sol run resumed by itself. It stopped at the planner's request.
  - **Item 1 is probably fixed (needs your browser check).** Sol now creates the library on mount, gated on the game's `import.meta.env.DEV` (via `LayoutBackend.dev`), and defers the catalog and discover calls until after the first render to avoid a Solid reactivity error. It saw the itch.io grid in DEV (`shots/06/itch-grid.png`).
  - **Gates after Sol's run:** fmt, tsc, the engine check, build and verify:ds, and `vp build` all pass. Engine logic tests: 44/44. Convex upload tests: 6/6. `vp test`: 162 pass, with the 8 baseline failing files.
  - **Still unverified:** the real UploadThing upload, crop, publish and the prod Assets check.
  - **Blocker:** the dev server on port 3000 returns HTTP 500 from the Clerk server function. It needs a restart.
  - **Rejected:** a crop or Tiles picker in the itch rail. It's out of v4 scope; ask the user if crops are wanted.

- 2026-12-17 — implementation of 08-SPEC
  - **1. Assets switch passed.** Verified the existing DEV library creation in `engine/src/layout-editor.ts:18` and deferred loading in `engine/src/library.tsx:400` through `/?engine=1`. Assets showed Scene art and itch.io, and itch.io listed 36 packs with an empty search. Screenshot: `shots/08/01-itch.png`.
  - **2. Marker highlight passed on /main.** Used the drawboard marker and `building_1`, per the corrected scene scope. The marker collision and active depth landed in the same sampled frame, from about −100000px to −50000px. The outer asset's computed filter was `none`, and forcing it to `none` preserved the behavior. Disabling only the backdrop's opacity transition also preserved the color jump. Stepping through the glow showed the actual cause: Chromium interpolated the `::after` drop-shadow from `none` to nearly black through 199 ms, then switched to mustard at 200 ms. `src/styles/asset.component.css:83` starts the drop-shadow at zero blur and transparent mustard in a compatible color space. In the final source, samples at 20, 65, 100, 150, 199 and 200 ms kept the final mustard color as alpha rose from 0.16 to 1. The 65 ms before and after frames are in `shots/08/02-before.png` and `shots/08/02-after.png`.
  - **3. Live panel passed.** `engine/src/layout-inspector.tsx:624` places Live after the inspector scroll area. `engine/src/styles/editor.css:1368` pins it to the rail bottom, caps it at 45% and scrolls its body independently. With short content, temporary long content and history, and collapsed content, all measured bottoms matched the rail bottom at 960px. The long footer measured 416px in a 924px rail and both regions scrolled. The collapsed footer measured 37px with a zero-height body. Screenshots: `shots/08/03-live-{short,long,collapsed}.png`.
  - **4. Keyboard passed.** `src/components/game-ui/EngineToggle.tsx:52` installs the Edit-mode guard and removes it at detach. Verified WASD, arrows, Space and E from the page and inside the engine host, including zero walking or action changes in Edit. Typed into the itch.io search, toggled the left rail with the bracket shortcut, and used Esc to return from Play to Edit. Play movement shifted the scene by 63px. Switching modes with a movement key held cleared the walking state, including on return to Play. Screenshot: `shots/08/04-edit-input.png`.
  - **Gate outputs.** The full `vp fmt --check` command checked 52 files and exited 1 on 14 existing formatting failures outside this implementation. All four files edited here passed the targeted format check. Root TypeScript and engine check, build and design-system verification passed. Engine logic tests passed 44/44. `vp test` reported 162 passing tests in 18 files and the eight baseline files as failed with “No test suite found” (url, credits, library-geometry, attribution, frame, keymap, library-filter and rails). `vp build` passed.
