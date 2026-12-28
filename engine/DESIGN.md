# Prehog Engine

Uses shadcn preset `b5de5C2ni` (Mira, neutral dark, teal, Geist, zero radius, translucent menus). Adapt registry markup to `@ui-sdk/solid` in `src/components/ui`; never install React registry components directly. Add each new primitive to `/?engine=components`.

- One right sidebar, nothing else: two rows of icon toggles (tooltip + key), then the selected object, Scene, Perspective, Scenery, Assets, Debug, in two alternating shades. It resizes, snaps shut and fits a 900px window.
- No explanations on screen. A label, a number or an icon says it, or a tooltip does.
- The game keeps running while the engine is open. Pause (`F8`) freezes everything in it, with an amber ring and a Resume button; panning and editing still work.
- The canvas is a board: Main on top, the other scenes under their doors. The player's scene is live, the rest are still and dimmed. Clicking one makes it active; the player stays put.
- Opening the engine over the game moves nothing: the canvas starts with the picture that was there, and the sidebar and the strip lie over it. After a reload it is where it was left.
- The canvas never follows the player. A pointer at the edge shows where they are; going through a door glides there.
- WASD walks and `` ` `` switches it to moving the canvas. Space jumps, Space + drag pans. Arrows move the selection 1px (Shift: a grid step), and walk when nothing is selected.
- Desktop, Tablet and Phone replace the board with the game as a player gets it, controls included.
- Every change is saved live at once. No drafts, no Publish. One undo history covers all scenes and survives a reload.
- `B` draws collision boxes of their own, one per drag, until Escape. A ring in their color and a pill say so: a mode is always visible on the canvas, not only on its button. `H` draws the one that belongs to the selected floor asset, and so does a click on that box while the asset is selected. A click on the asset beside the box, or Escape, goes back.
- Debug is rendered by the game (`DebugPanel.tsx`) into `<slot name="debug">`, so it uses the game's Tailwind with the engine's tokens.
- The hedgehog's phone (`P`) is the game's real one. The keyboard is the phone's only while the focus is on it.
- Teal marks selection and the active scene; amber marks pause.
- Positions and sizes are in scene pixels.
- Escape: cancel gesture → close popup or phone → leave mode → deselect (never closes the engine; Shift+Enter does, and opens it). While the game has a dialog or a prompt open, it is the game's.
- Keyboard-initiated actions never animate; reduced motion drops movement.
