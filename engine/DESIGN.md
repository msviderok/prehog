# Prehog Engine

Uses shadcn preset `b5de5C2ni` (Mira, neutral dark, teal, Geist, zero radius, translucent menus). Adapt registry markup to `@ui-sdk/solid` in `src/components/ui`; never install React registry components directly. Add each new primitive to `/?engine=components`.

- The only thing that is always there is a strip of icons on the right. An icon opens its panel, one at a time, and closes it again (`]`): Scene, Assets, Sound, Feel, Player. The engine opens with none of them. The labels under the icons can be switched off in Show.
- Every panel has the same row of tabs and shows one part at a time; it opens on the part it was left on. A new tool becomes a tab of the panel it belongs to: never a section to unfold, and never a panel for leftovers.
- At the foot of the strip: Pause, Walk, Snap, Screen, Show, Exit. Snap, Screen and Show open their options on hover, and a click keeps them open. Show has everything that can be drawn over the canvas.
- A panel appears only for something to work on: the sound composer is a tray under the library, there from the first `+` until it is empty.
- One click selects an object and shows a bar next to it, with only what is changed most. A double click opens its settings (Transform, Look, Collision), and they then follow the selection. The same goes for a row in Scenery, and the list stays. Clicking something locked offers nothing but Unlock.
- Depth, from the bar or from Show, is one view for what covers what and for what blocks the way. Colour tints the real scene from blue (far) to amber (near), with a line where each object is passed; Tilt pulls it apart into sheets. An object has one depth, for the picture and for the hedgehog; the list, the lines and the bar all change that number.
- The panel resizes, snaps shut and fits a 900px window.
- No explanations on screen. A label, a number or an icon says it, or a tooltip does.
- The game keeps running while the engine is open. Pause (`F8`) freezes everything in it, with an amber ring and a Resume button; panning and editing still work.
- The canvas is a board: Main on top, the other scenes under their doors. The player's scene is live, the rest are still and dimmed. Clicking one makes it active; the player stays put.
- Opening the engine over the game moves nothing: the canvas starts with the picture that was there, and the strip, the panel and the street lie over it. Neither does opening or closing a panel. After a reload the canvas is where it was left.
- The canvas never follows the player. A pointer at the edge shows where they are; going through a door glides there.
- WASD walks and `` ` `` switches it to moving the canvas. Space jumps, Space + drag pans. Arrows move the selection 1px (Shift: a grid step), and walk when nothing is selected.
- Desktop, Tablet and Phone replace the board with the game as a player gets it, controls included. Nothing can be selected there, and the view is remembered, so the Screen button is lit and has its name.
- Every change is saved live at once. No drafts, no Publish. One undo history covers all scenes and survives a reload.
- `B` draws collision boxes of their own, one per drag, until Escape. A ring in their color and a pill say so: a mode is always visible on the canvas, not only on its button. `H` draws the one that belongs to the selected floor asset; the depth view has the same handles. A click on the asset beside the box, or Escape, goes back.
- Feel, Player, Mix and the readouts are rendered by the game (`EngineTools.tsx`) into `<slot name="tool">` and `<slot name="readouts">`, so they use the game's Tailwind with the engine's tokens.
- The hedgehog's phone (`P`) is the game's real one. The keyboard is the phone's only while the focus is on it.
- Teal marks selection and the active scene; amber marks pause.
- Positions and sizes are in scene pixels.
- Escape: cancel gesture → close popup or phone → leave mode → deselect (never closes the engine; Shift+Enter does, and opens it). While the game has a dialog or a prompt open, it is the game's.
- Keyboard-initiated actions never animate; reduced motion drops movement.
