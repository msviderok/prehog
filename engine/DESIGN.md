# Prehog Engine

Use [b5de5C2ni](https://ui.shadcn.com/create?preset=b5de5C2ni) for editor surfaces only. Mira, neutral dark base, teal theme and charts, Geist with inherited headings, Lucide, zero radius, default translucent menus and subtle menu accents. The host game retains its own design system.

Use the checked-in dark values from the shadcn init registry in src/styles/theme.css. Adapt registry markup to @ui-sdk/solid in src/components/ui. Never install React registry components directly. Use the shared 28px Mira button and 14px button icons. Keep keyboard focus visible and avoid animated viewport resizing. Add each new primitive to /?engine=components.

## Layout

- One 36px toolbar of icons, each with a tooltip and its key. It must fit at 900px wide.
- Layers and Assets dock on the left, one inspector without tabs on the right. Under 1120px wide Layers opens over the canvas. Both rails resize and snap shut.
- The canvas opens at the height of the scene, at the player. The strip below shows the whole street, and the 28px bar under it holds status and zoom.
- The draft panel covers the inspector: what goes live, what is in the way, and the versions before it. Publish is one click and undo stays available.
- Play hides everything but the toolbar and outlines the frame.

## Rules

- Teal marks the selection, Publish when it is ready and the way back from Play. A toggle that is on uses the secondary fill and the foreground color.
- Actions that belong to a section sit as icons at the end of its header.
- Positions and sizes are in scene pixels. Arrows move by 1, Shift by a grid step.
- Escape cancels a gesture, closes a popup or panel, leaves a mode, then deselects. It never closes the engine.
- Nothing started from the keyboard animates. Press 100ms, hover 120ms, tooltips 125ms, sections 150ms. Reduced motion drops movement.

Run `pnpm --filter @prehog/engine verify:ds` after changing controls. When deliberately replacing the preset, review the decoded options, update components.json and the theme, then update the snapshot in the verifier.
