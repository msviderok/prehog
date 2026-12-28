# Engine layout: what was agreed (2026-12-28)

Mockups: `panels.html` (choose Tabs and Tray), `depth.html` (Colour and Tilt; Above was dropped).

## Strip
- The sidebar becomes a strip of icons on the right with one panel at a time. Clicking the open icon closes it.
- Panels: Scene, Assets, Sound, Feel, Player. Object settings have no icon.
- Labels sit under the icons, on by default. Show has the switch, and it is remembered.
- Foot of the strip: Pause, Walk, Snap, Screen, Show, Exit. Snap, Screen and Show fly out on hover, and a click pins them.
- The engine opens with only the strip. Panels remember their last tab.

## Panels
- Every panel with several parts uses the same tab row.
- Scene: Scenery, Floor, Perspective. Assets: art only. Feel: Touch, Void, Float, Film. Player: Go to, Outfit, Fixes.
- Sound: Library, Mix. `+` on a clip opens the composer as a tray under the list; it goes away when empty. Recipes are listed in Library.
- Debug is gone. Hitboxes and the live readouts move to Show; the readouts sit on the canvas.

## Objects
- One click selects and shows the bar. A double-click opens the settings. An open settings panel follows the selection.
- Bar: W, H, depth, duplicate, lock. Backdrop objects have front/back. Several objects: align, duplicate, lock.
- A click on a locked object offers only Unlock.
- Picking in Scenery keeps the list; a double-click opens the settings.

## Depth view
- Opens from the bar or from Show. Colour is for editing, Tilt for looking and reordering.
- Colour: dimmed scene, blue (far) to amber (near), matching lines and a back-to-front list with the hedgehog in it.
- One depth per object: reordering also moves the point where the hedgehog passes in front.
- The collision box (Off, Feet, Drawn) is moved and resized on both axes in the same view.
