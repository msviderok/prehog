# Prehog

A walkable, game-like site: a **Player** moves through **Scenes** and meets **Encounters**.

## Language

**Scene**:
A self-contained place the **Player** walks through (main, **Experience**, application, pet, personal), drawn in the shared **Perspective**.
_Avoid_: room, level, page

**Experience**:
The **Scene** showcasing past work and career stages, plus the closing PostHog imagination finale.
_Avoid_: tour (the **Scene**), walkthrour

**Experience Stage**:
One milestone pedestal in **Experience**—either a scannable past-work chapter or the closing PostHog imagination finale.
_Avoid_: stage (unqualified, which collides with the viewport stage), chapter

**Stage Sign**:
The wall plaque mounted on an **Experience Stage**, carrying a scannable QR code and year range for past-work stages or a non-QR capstone plaque for the finale.
_Avoid_: poster, QR card

**Tour**:
Hawg's guided walk down the main **Scene**, introducing stops along the street and handing off into **Scenes** like **Experience**.
_Avoid_: intro guide, walkthrough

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
Anything that blocks the **Player**'s feet: an asset, with a box from its sprite or drawn by hand, or a box of its own with no picture.
_Avoid_: collider, on-the-way asset, wall

**Depth**:
The line on the floor that decides what is in front: whoever stands below it is drawn over the asset, whoever stands above it is behind. It is at the asset's feet unless set by hand, and is separate from its **Obstacle** box.
_Avoid_: z-index, layer, collision layer

**Revision**:
A numbered snapshot of a **Scene**'s **Layout**, or of the **Perspective**. Exactly one is live. The engine saves its changes straight into the live one.
_Avoid_: version, release

**Draft**:
An unpublished **Layout** (or **Perspective**) in Convex. The engine no longer makes any.
_Avoid_: working copy, staging

**Encounter**:
Something in a **Scene** the **Player** can trigger: a marker dialog, an easter egg, a mini-mode, a toast.
_Avoid_: thing, hotspot, interaction (when you mean the trigger itself)

**SFX library**:
A collection of sound effects from itch.io packs that can be heard individually before choosing any for the game.
_Avoid_: scrambler

**Footstep trial**:
A temporary audition of a sound as the **Player**'s footsteps during play. The game's saved sounds stay unchanged.
_Avoid_: replacement, import

**Footstep candidate**:
A walking loop or a set of individual step sounds heard in variation. The same candidate can be heard in a simulated walk or a **Footstep trial**.
_Avoid_: track, sample

**SFX shortlist**:
A personal collection of sounds or **Footstep candidates** kept for later comparison with their sources and license information. Shortlisting leaves the game's sounds unchanged.
_Avoid_: playlist

**SFX recipe**:
A local, editable set of source clips (Project or **SFX library**), trim bounds, per-clip gain, pace, volume/pitch jitter, step count, and seed used to build a **Footstep candidate**. Kept out of git as a dev-only scratchpad.
_Avoid_: preset, project, session

**Baked loop**:
The single looping audio file exported from an **SFX recipe** into the project's sound manifest and UploadThing. Once baked, the game plays the loop directly without needing the recipe.
_Avoid_: export, render, bounce
