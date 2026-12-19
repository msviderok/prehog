# Prehog

A walkable, game-like site: a **Player** moves through **Scenes** and meets **Encounters**.

## Language

**Scene**:
A self-contained place the **Player** walks through (main, tour, application, pet, personal), drawn in the shared **Perspective**.
_Avoid_: room, level, page

**Perspective**:
The single depth model all **Scenes** share: things nearer the bottom of the **Floor** are drawn larger and in front. It is the model the application **Scene** established.
_Avoid_: camera, projection, view

**Floor**:
The area of a **Scene** where the **Player**'s feet can be, bounded by explicit X and Y **Floor edges**.
_Avoid_: band, ground, walkable area

**Floor edges**:
The authored left, right, top and bottom limits of a **Floor**. A **Scene** where the **Player** can't move vertically has top and bottom edges that meet.
_Avoid_: bounds, clamp

**Layout**:
Where every element of a **Scene** sits: assets, **Encounter** markers, **Obstacles**, **Floor edges** and spawn. It is authored in the engine and kept apart from what the elements do.
_Avoid_: scenery, positions, config

**Obstacle**:
An asset that blocks the **Player**'s feet. Its collision box comes from the sprite or is drawn by hand.
_Avoid_: collider, on-the-way asset, wall

**Revision**:
A published, numbered snapshot of a **Scene**'s **Layout**, or of the **Perspective**. Exactly one is live, and you can roll back to an earlier one.
_Avoid_: version, release

**Draft**:
The unpublished **Layout** (or **Perspective**) being edited. Publishing it creates a new **Revision**.
_Avoid_: working copy, staging

**Encounter**:
Something in a **Scene** the **Player** can trigger: a marker dialog, an easter egg, a mini-mode, a toast.
_Avoid_: thing, hotspot, interaction (when you mean the trigger itself)
