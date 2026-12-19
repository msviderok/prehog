---
id: scene-layout-09
version: v2
domain: ui
owner-design: opus (planner)
implementer: PERSONAL Sol (codex_36360d5c-abfb-423c-9229-8df1acabba18, gpt-6.2-sol, low)
substantial: false
---

# 09 SPEC: Publish popover + Perspective locked to Floor edges

Repo: `/Users/msv/codeforfun/prehog`, branch `main`, large uncommitted working tree. It belongs to this effort, so keep all of it. Follows ticket 08 (`.scratch/scene-layout/issues/08-SPEC.md`). The user's decisions are dated 2026-12-17.

## Constraints (hard)

- Do NOT commit, push, deploy, or write production Convex data. Pushing functions or schema to the DEV deployment with `pnpm exec convex dev --once` is allowed.
- Do NOT start, stop or restart the dev server. The user's server runs on port 3000 in this checkout. No git worktrees. Do not edit images under `-assets/`.
- Read `convex/_generated/ai/guidelines.md` before touching `convex/`.
- The engine (`engine/`) is Solid 2, in a shadow root. The game (`src/`) is Solid 1. `engine/verify-design-system.mjs` rules apply:
  - no raw colours;
  - `box-shadow`/`border-radius`/`font-family` values only through `var(...)`;
  - native `button`/`select`/`input` only inside `engine/src/components/ui`.
- Formatting: root uses single quotes and no semicolons. `engine/**` uses double quotes, semicolons and printWidth 100. `engine/src/main.tsx` already fails the formatter for the whole file. Do not reformat the whole file; keep your own lines in the house style.
- Scope is exactly items A and B. If a case is not covered, stop and ask.

## A. Publish confirmation in a popover on the header Publish button

**Current state.** The Publish button sits in the header toolbar (`engine/src/main.tsx`, the `editor && (() => …)()` block after `.lo-draft` in `.tb-end`). On click it calls `editor.active().setConfirm({ kind: "publish" })` and opens the right rail. The confirm UI renders in the Live section (`engine/src/layout-inspector.tsx`, `<Show when={confirm()}>`, class `lo-confirm`). If Live is collapsed at the bottom of the rail, the user never sees the confirm.

**Required:**
1. Add `engine/src/components/ui/Popover.tsx`, a small anchored popover built on the HTML Popover API (`popover="manual"`, `showPopover`/`hidePopover`).
   - Place it with CSS anchor positioning (`anchor-name` on the trigger, `position-anchor` plus `position-area: block-end span-inline-start` or the equivalent on the popover, with an 8px gap). Use `position-try-fallbacks: flip-block` if it's supported.
   - Close it on Esc and on a pointerdown outside the popover or trigger. Closing it must call the same cancel path as the Cancel button.
   - Style it with engine tokens only, as a `.cmp` card look consistent with the existing `.lo-confirm`.
2. The header Publish button opens the popover anchored to itself, showing:
   - `Publish rev N+1 to every player?`, using the active draft's `revision`;
   - the actions **Cancel** (`setConfirm(null)`) and **Publish** (primary, `confirmChange()`).
   - The popover is open while `active().confirm?.kind === "publish"`. It closes when the confirm clears: on success, on cancel, or on a selection change (`layout-editor.ts:105` already clears confirm).
   - While `draft().busy`, the Publish action shows as busy or disabled.
3. Remove the "open the right rail" side effect from the header button.
4. In Live, the `lo-confirm` block renders only for `kind === "rollback"`. Rollback stays where it is today, including its `peekChange` diff line.
5. Keyboard: with focus on the header button, Enter or Space opens the popover and moves focus to its Publish action. Esc closes it and returns focus to the trigger.

Visual reference (layout, not pixels):

```text
header .tb-end:  ● Unsaved   [ Publish ]  |  [Edit|Play]  ⎋
                              ┌──────────────────────────────┐
                              │ Publish rev 7 to every player?│
                              │            [Cancel] [Publish] │
                              └──────────────────────────────┘
```

## B. Perspective Y locked to Floor edges; only the scale is editable

**User decision:** Perspective stays one app-wide snapshot but stores only the scales. In every scene, `far.scale` applies at that scene's Floor `top` and `near.scale` at its Floor `bottom`. Y is no longer stored or editable.

**Required:**
1. **Types:** in `engine-bridge/layout-types.ts`, change to `Perspective = { far: { scale: number }; near: { scale: number } }`.
   - Validation: both scales positive and within `[0.5, 1.5]`.
   - Floor-edge validation is unchanged: only `top > bottom` is invalid. Equal edges (Flat) stay valid. See Clarifications v2.
2. **Reading stored data:** keep the old shape readable. Older DEV Revisions and Drafts still hold `{ y, scale }`.
   - In `convex/layoutPublishingFields.ts`, make the anchor `v.object({ scale: v.number(), y: v.optional(v.number()) })`.
   - Every reader normalises to the new type by dropping `y`.
   - Writers save only `{ scale }`.
   - No data migration.
3. **Geometry:** in `src/routes/_authed/-components/scene-geometry/index.ts`, `depth(y)` uses `t = (y - floor.top) / (floor.bottom - floor.top)`, then `scale = far.scale + t * (near.scale - far.scale)`, clamped to `[0.5, 1.5]` as today. For a Flat floor (`bottom === top`), skip the division and use `near.scale`, clamped the same way. Update `sceneGeometry.test.ts`. Add a Flat-floor case, and a case where two scenes with different floor bands get `far.scale` at their own top and `near.scale` at their own bottom.
4. **Engine editing:**
   - Remove the `slide` edit and `slideAnchor` from `engine/src/logic/layout-edit.ts`, along with every Y edit path for perspective.
   - Scale edits remain.
   - Update the default perspective at `layout-edit.ts:35` to scales only.
   - Update `layout-edit.test.mjs`.
5. **Inspector** (`layout-inspector.tsx`, `PerspectiveInspector`):
   - Remove the Y fields. Keep the Far scale and Near scale fields.
   - Hint text: `Far applies at each scene's Floor top, Near at its Floor bottom. Move the Floor edges to change where.` In a Flat scene, add: `Flat floor: uses the Near scale.`
   - Keep the Floor inspector's Flat toggle as it is.
6. **Overlays** (`layout-overlays.tsx`):
   - The perspective lines are drawn at the current scene's Floor top and bottom, labelled with their scale.
   - They are no longer draggable for Y: remove the drag handler and the drag cursor.
   - Moving the Floor edges moves the lines live.
   - For a Flat floor, draw one line at that Y, labelled with the Near scale.
7. **Revision diff** (`engine/src/logic/revision-diff.ts`): perspective text becomes `Far 0.85× → 0.9×, Near 1× → 1.05×`, listing changed values only, or `Same as your draft`. Update `revision-diff.test.mjs`.
8. Fix every remaining reference. Search for `far.y`, `near.y` and `slide` across `src`, `engine/src`, `engine-bridge` and `convex`.

## Gates

```bash
cd /Users/msv/codeforfun/prehog
vp fmt --check $(git diff --name-only HEAD -- 'src/**' 'engine/**' 'engine-bridge/**' 'convex/**' | grep -E '\.(ts|tsx|css)$' | grep -v '^engine/src/main.tsx$')
pnpm exec tsc --noEmit -p tsconfig.json
(cd engine && pnpm run check && pnpm run build && pnpm run verify:ds)
node --test engine/src/logic/*.test.mjs
pnpm exec convex dev --once
vp test   # baseline: exactly 8 files fail (url, credits, library-geometry, attribution, frame, keymap, library-filter, rails); no new failures
vp build
```

The formatter gate covers every file changed in this effort except `main.tsx`. Files that failed before this task and that you did not touch may still fail; report them, do not reformat them.

Manual checks at `http://localhost:3000/?engine=1` (report each as pass/fail; screenshots under `.scratch/scene-layout/shots/09/`):
1. With Live collapsed, make an edit and click the header Publish. The popover appears under the button. Cancel closes it. Publish publishes, and the rev increments.
2. Esc and an outside click close the popover. Roll back from the Live history still confirms inside Live.
3. Select Perspective, in a sloped scene and in a Flat scene. There are no Y fields. The lines sit exactly on the Floor top and bottom and can't be dragged. Changing the Floor edges moves them.
4. In the game, the player's scale equals the far scale at the floor top and the near scale at the floor bottom, in at least two scenes.
5. An old DEV Revision with `y` values still loads and previews in the history.

## Clarifications

- v1 (2026-12-17): the user chose "Lock Y, shared scales". Per-scene scales and free Y were rejected.
- v2 (2026-12-17): Flat floors (`top === bottom`) stay valid. They use `near.scale` and draw one perspective line. Seeds, the Flat toggle and DEV snapshots stay untouched, with no migration.

## Report

- For A and B: what changed (file:line), how it was verified, and the gate outputs.
- Then create `.scratch/scene-layout/issues/09-feedback-round-5.md` with Status: resolved and a Comments entry. Do not commit.
