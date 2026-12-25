# Prehog Engine

Uses shadcn preset `b5de5C2ni` (Mira, neutral dark, teal, Geist, zero radius, translucent menus). Adapt registry markup to `@ui-sdk/solid` in `src/components/ui`; never install React registry components directly. Add each new primitive to `/?engine=components`.

- One 36px icon toolbar (tooltip + key) fitting 900px wide.
- Layers & Assets dock left, single tabless inspector right; under 1120px Layers overlays canvas. Rails resize and snap shut.
- Draft panel covers inspector; Publish is one click, undo stays available. Play hides everything except toolbar + frame outline.
- Teal marks selection, ready Publish, and exit from Play.
- Positions/sizes in scene pixels; Arrows move 1px, Shift moves grid step.
- Escape: cancel gesture → close popup/panel → leave mode → deselect (never closes engine).
- Keyboard-initiated actions never animate; reduced motion drops movement.
