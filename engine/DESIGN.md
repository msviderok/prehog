# Prehog Engine

Uses shadcn preset `b5de5C2ni` (Mira, neutral dark, teal, Geist, zero radius, translucent menus). Adapt registry markup to `@ui-sdk/solid` in `src/components/ui`; never install React registry components directly. Add each new primitive to `/?engine=components`.

- The only thing that is always there is a strip of icons on the right. An icon opens its panel, one at a time, and closes it again (`]`): Scene, Sound, Feel, Player. The engine opens with none of them. The labels under the icons can be switched off in Show.
- Scene is one list of sections, from the ground up: Floor and perspective, Scenery, Library, itch.io. Each opens and closes; the lists that are open share the height and scroll on their own.
- Everything with levels is the same tree (`FileTree`): scenery, sounds, packs. Rows are told apart by their value, so one that changes keeps its place and the focus. A click on a branch opens it; the controls of a row are at its end.
- Scenery lists an object that blocks the way twice: under Floor for the picture, under Collisions for its box. Cmd-click adds, Shift-click takes a range, F2 renames, and rows of Backdrop are dragged into order.
- The library has a search and a size, nothing else, and goes on as it is scrolled. What is placed stands on the floor; its settings put it on the backdrop.
- The open tab has the ground of its panel and a teal line on top; the others lie behind it.
- Every other panel has the same row of tabs and shows one part at a time; it opens on the part it was left on, exactly as it was: open folders, search, scroll and drafts stay, also after a reload. A new tool becomes a tab of the panel it belongs to: never a section to unfold, and never a panel for leftovers.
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
- Sounds in a folder drop what all their names start with; the full name is the title. In a narrow panel a row shows its controls on hover or focus. Closing a folder stops what plays in it.
- Packs from itch.io work the same for images and sounds (`pack-shelf.tsx`): Downloaded and Available, with sizes, a button or the reason there is none, and progress in the row. An image pack with several files opens to show them. Images are dragged from their row onto the canvas.
- Deleting takes two clicks on the same trash button, within three seconds. A file, a folder or a whole pack can go, but not while anything in it is in use: by the game, by a recipe or in any scene. The button then says where. An image that is in no scene anymore is free again. A pack that can't be imported shows its size, the reason and a link instead of a download.
- Sections alternate between two grounds (`--band`), each under a 32px header with its name, its count and the tools that belong to it.
- What the game puts into a panel is built from `src/components/game-ui/EngineToolsUi.tsx`, which copies the engine's controls. Change both together.
- Muting is for the game. What is played on purpose in the engine is always heard, and stops when its panel is left.
- Teal marks selection and the active scene; amber marks pause.
- Positions and sizes are in scene pixels.
- Escape: cancel gesture → close popup or phone → leave mode → deselect (never closes the engine; Shift+Enter does, and opens it). While the game has a dialog or a prompt open, it is the game's.
- Keyboard-initiated actions never animate; reduced motion drops movement.
