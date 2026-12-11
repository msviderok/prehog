---
title: Mobile touch controls (flick stick) + real jump arc + global touch-physics settings
owner-design: Claude Opus 5.5 (all design decisions are final)
implementer: codex / gpt-6.2-sol (implementation only)
version: v1.3
---

The design is finished. You make zero design decisions. If something visual or behavioural is not covered by this spec or the mockup, stop and ask (§11).

## §0 Read first

1. This spec, top to bottom.
2. The mockup, the visual and behavioural source of truth:
   - `python3 -I .scratch/mobile-controls/build-mockup.py && open .scratch/mobile-controls/mockup.html`
   - Source: `.scratch/mobile-controls/mockup.template.html`. The `PURE LOGIC` script block and the `PRODUCT CSS — touch controls (.tc-*)` CSS block are what you port. Everything else (dev bar, device frames, fake scene, fake popovers, `.avatar` sprite stand-in) is scaffolding.
   - URL params for checking states: `?dev=phone&demo=stick`, `?dev=phone&demo=jump`, `?dev=land&demo=stick`, `?lock=1`, `?hint=1`.
3. `DESIGN.md` (tokens, surfaces, z-layers, reduced motion).
4. `convex/_generated/ai/guidelines.md` (Convex rules; mandatory before touching `convex/`).
5. Existing files you will change (read them fully before editing):
   - `src/routes/_authed/-components/GlobalStateProvider.tsx` (`createPlayer`, `createMovement`, `useKeyboardManager`, `GameEngine`)
   - `src/routes/_authed/-components/useGameLoop.ts`
   - `src/routes/_authed/-components/Player.tsx`
   - `src/styles/player.css`
   - `src/components/game-ui/DebugPanel.tsx`
   - `src/routes/_authed/-components/interactive-layer/InteractiveNode.popover.tsx` (info tooltip trigger)
   - `src/routes/__root.tsx`, `src/routes/_authed/route.tsx`
   - `convex/schema.ts`, `convex/gameState.ts` (pattern for `env.ADMIN_ID`), `convex/model/users.ts`
   - `src/lib/constants.ts`

Conflict rule: this spec wins over the mockup. If neither covers it, stop and ask.
Do **not** load design-ideation skills (`frontend-design`, `emil-design-eng`, `modern-web-guidance`, …). They invite redesign.

## §1 What we're building

On touch devices, a floating one-thumb **flick stick** appears wherever the player puts a thumb on the scene (not on buttons, pills, popovers, dialogs or HUD). Dragging sideways walks; the farther from the ring centre, the faster (analog speed). Above a speed threshold the player is "running", which sets the existing `isRunning` flag so everything Shift does today (fire sprite, 10° lean, ×2.5 walk cycle, walking sound ×2, fire sound, other players' view) happens automatically. Flicking the knob upward jumps; while airborne, the player keeps the take-off speed (momentum) and can flip direction by steering. The jump becomes a **real arc**: crouch → the whole sprite rises and falls along a parabola with a ground shadow → land. Keyboard uses the same physics (Q20: momentum through jumps for everyone).
All tunables live in one **global settings document in Convex**, edited from a new **Touch** tab of the DebugPanel. In production the DebugPanel is shown **only to the admin** and only with the Touch tab; changes apply to every player live.
Also included: viewport meta + `dvh` shell, tappable info-tooltip trigger.

**Rejected variants — must not be implemented:** A (keycap D-pad), B (hold zones), D (stick + separate Jump keycap). No on-screen Jump button, no run toggle, no left-hand mirror setting.

## §2 Hard rules

MUST
- Port the `.tc-*` CSS from the mockup **verbatim** (property values, order, transitions), with only the deviations listed in §6.
- Use only existing tokens (`--ph-*`, `--notebook-bg`, `--radius-*`, `--shadow-*`, `--duration-*`, `--ease-*`, `--z-*`). Explicit exceptions, allowed only here: `border-radius: 50%` on `.tc-stick`, `.tc-knob`, `.player-hop-shadow`; `color-mix(... 35%/22% ...)` alphas as in the mockup.
- Keep all physics math in a pure TS module (no Solid / DOM imports) with unit tests (§5).
- Keep keyboard behaviour identical to today except: speed values come from settings, and momentum-through-jump (Q20) + the new jump arc.
- Respect `prefers-reduced-motion` exactly as in the mockup CSS.
- Server-side admin check on every write (`user._id === env.ADMIN_ID`).

MUST NOT
- No `transition: all` / Tailwind `transition-all`. No Tailwind utility classes inside the new touch-controls surface (plain CSS file). Tailwind is fine inside DebugPanel (match its existing classes).
- No new shared UI primitives in `src/components/ui/`.
- No new fonts, colours, radii, shadows beyond §2 exceptions.
- No changes to how other players render jumps (out of scope; they keep today's animation).
- No commit, push, PR, or Convex **production** deploy. `npx convex dev --once` against the dev deployment is allowed for codegen.
- No extra shortcuts, settings, URL params or features not listed here.

## §3 Files

| Path | Status | Exports / notes |
|---|---|---|
| `src/lib/touch-physics.ts` | new | Types, `TOUCH_PHYSICS_DEFAULTS`, `TOUCH_PHYSICS_FIELDS`, `sanitizeTouchPhysics`, `stickSpeed`, `followRing`, `flickStep`, `jumpTotal`, `jumpPose`, `resolveMovement`. Pure. Imported by both `src/` and `convex/`. |
| `src/lib/touch-physics.test.ts` | new | §5 cases. |
| `convex/touchPhysics.ts` | new | `get` query, `save` mutation, `reset` mutation. |
| `convex/schema.ts` | edit | add `touch_physics_settings` table. |
| `src/routes/_authed/-components/useTouchPhysics.ts` | new | `createTouchPhysics()` → `{ settings, canEdit, update, reset, saveState }`; provided via GlobalState (see §8). |
| `src/routes/_authed/-components/TouchControls.tsx` | new | Stick layer + hint + input handling. |
| `src/styles/touch-controls.css` | new | Verbatim `.tc-*` CSS port (§6). Import it where `player.css` is imported. |
| `src/routes/_authed/-components/GlobalStateProvider.tsx` | edit | analog movement, unified jump/hop controller, mount `TouchControls`, DebugPanel gating. |
| `src/routes/_authed/-components/useGameLoop.ts` | edit | base speed from settings. |
| `src/routes/_authed/-components/Player.tsx` | edit | hop shadow child in `Player.Me` only. |
| `src/styles/player.css` | edit | hop lift + hop durations + hop shadow. |
| `src/components/game-ui/DebugPanel.tsx` | edit | new `touch` tab; prod mode = Touch tab only. |
| `src/routes/_authed/-components/interactive-layer/InteractiveNode.popover.tsx` | edit | info trigger = button, toggles on tap. |
| `src/routes/__root.tsx` | edit | viewport meta. |
| `src/routes/_authed/route.tsx` | edit | `h-screen`/`min-h-screen`/`max-h-screen` → `h-dvh`/`min-h-dvh`/`max-h-dvh`. |

## §4 Data model

Copy verbatim into `src/lib/touch-physics.ts`:

```ts
export type TouchUiMode = 'auto' | 'on' | 'off'

export interface TouchPhysics {
  basePxPerSec: number   // scene px/s at 1× (was PLAYER_BASE_SPEED_PX_PER_SEC)
  shiftRunMod: number    // keyboard Shift speed (was hard-coded 2)
  ringPx: number         // stick ring diameter, px
  knobPx: number         // knob diameter, px
  deadZone: number       // fraction of ring radius
  minSpeed: number       // speed × just outside the dead zone
  maxSpeed: number       // speed × at the ring edge
  curve: number          // exponent of the speed curve
  runAnimAt: number      // speed × at/above which isRunning = true
  flickJumpAt: number    // upward knob offset / radius that triggers a jump
  flickRearmAt: number   // offset below which the flick re-arms
  jumpCrouchMs: number
  jumpAirMs: number
  jumpLandMs: number
  jumpHeightPx: number   // apex lift in scene px (1080-tall scene)
  airMomentum: boolean   // keep take-off speed while airborne
  airSteer: boolean      // input direction can flip airborne direction
  hapticMs: number       // navigator.vibrate on flick-jump; 0 = off
  touchUi: TouchUiMode
}

export const TOUCH_PHYSICS_DEFAULTS: TouchPhysics = {
  basePxPerSec: 1000, shiftRunMod: 2,
  ringPx: 120, knobPx: 52, deadZone: 0.15, minSpeed: 0.35, maxSpeed: 2, curve: 1.24, runAnimAt: 1.3,
  flickJumpAt: 0.4, flickRearmAt: 0.2,
  jumpCrouchMs: 175, jumpAirMs: 420, jumpLandMs: 175, jumpHeightPx: 140, airMomentum: true, airSteer: true,
  hapticMs: 12,
  touchUi: 'auto',
}

/** Slider metadata (DebugPanel) and server-side clamp ranges. Order = render order. */
export const TOUCH_PHYSICS_FIELDS = [
  { group: 'Movement', key: 'basePxPerSec', label: 'Base px/s', min: 200, max: 2000, step: 10, unit: '' },
  { group: 'Movement', key: 'shiftRunMod', label: 'Shift run', min: 1, max: 4, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'ringPx', label: 'Ring px', min: 80, max: 200, step: 2, unit: '' },
  { group: 'Stick', key: 'knobPx', label: 'Knob px', min: 32, max: 80, step: 2, unit: '' },
  { group: 'Stick', key: 'deadZone', label: 'Dead zone', min: 0, max: 0.5, step: 0.01, unit: '' },
  { group: 'Stick', key: 'minSpeed', label: 'Min speed', min: 0.1, max: 1, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'maxSpeed', label: 'Max speed', min: 1, max: 4, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'curve', label: 'Curve', min: 0.5, max: 3, step: 0.01, unit: '' },
  { group: 'Stick', key: 'runAnimAt', label: 'Run anim ≥', min: 1, max: 3, step: 0.05, unit: 'x' },
  { group: 'Flick', key: 'flickJumpAt', label: 'Jump at', min: 0.2, max: 0.9, step: 0.01, unit: '' },
  { group: 'Flick', key: 'flickRearmAt', label: 'Re-arm <', min: 0, max: 0.5, step: 0.01, unit: '' },
  { group: 'Jump', key: 'jumpHeightPx', label: 'Height px', min: 0, max: 400, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpCrouchMs', label: 'Crouch ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpAirMs', label: 'Air ms', min: 150, max: 1500, step: 10, unit: '' },
  { group: 'Jump', key: 'jumpLandMs', label: 'Land ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Haptics', key: 'hapticMs', label: 'Vibrate ms', min: 0, max: 50, step: 1, unit: '' },
] as const
```

`sanitizeTouchPhysics(input: unknown): TouchPhysics` — start from defaults; for each numeric field take a finite number and clamp to `[min, max]`; booleans must be boolean; `touchUi` must be one of the 3 modes; anything else falls back to the default. Never throws.

Convex: table `touch_physics_settings` = singleton, fields `{ settings: v.object({...every TouchPhysics key with v.number()/v.boolean()/v.union(v.literal('auto'), v.literal('on'), v.literal('off'))}), updatedAt: v.number() }`. No index needed (read with `.first()`).

## §5 Logic (pure, `src/lib/touch-physics.ts`)

Port these from the mockup `PURE LOGIC` block **with identical math**:
- `stickSpeed(n, c)` — n = |horizontal knob offset| / ring radius. `0` when `n <= deadZone`, else `minSpeed + (maxSpeed - minSpeed) * t^curve`, `t = min(1, (n - deadZone)/(1 - deadZone))`. Speed uses the **horizontal** component only.
- `followRing(center, finger, r)` — dragging past the ring moves the centre so the finger sits on the ring edge.
- `flickStep(armed, up, c)` — `up` = (centre.y − finger.y)/radius. Armed and `up >= flickJumpAt` → `{armed:false, jump:true}`; disarmed and `up < flickRearmAt` → re-arm.
- `jumpTotal(c)` = crouch + air + land.
- `jumpPose(t, c)` → `{ phase: 'crouch'|'air'|'land', sprite: 'jump-start'|'jump-end', lift }`. `apex = crouch + air/2`; sprite = `t < apex ? 'jump-start' : 'jump-end'`; lift = `4·h·p·(1−p)` with `p = (t−crouch)/air` during air, else 0. (The mockup's `frame` field is mockup-only; the app keeps per-skin CSS keyframes.)
- `resolveMovement(input, hop, c)` (new; mirrors mockup `stepMotion` without the position integration):
  ```ts
  type MoveInput = { direction: -1 | 0 | 1; speed: number }      // speed is a multiplier; ignored when direction 0
  type HopState = { active: boolean; airDirection: -1 | 0 | 1; airSpeed: number }
  // returns { direction, speed, walking, running, hop } (hop possibly with updated airDirection)
  ```
  - Not hopping: `direction = input.direction`, `speed = direction ? input.speed : 0`.
  - Hopping and `airMomentum`: if `airSteer && input.direction !== 0` → `airDirection = input.direction`; output `direction = airDirection`, `speed = airSpeed`.
  - Hopping and `!airMomentum`: same as not hopping.
  - `walking = direction !== 0 && speed > 0`; `running = walking && speed >= runAnimAt`.
- `startHop(input, c)` → `HopState` with `airDirection = input.direction`, `airSpeed = input.direction ? input.speed : 0`.

Required tests (`src/lib/touch-physics.test.ts`, one `it` each):
1. stickSpeed is 0 at and inside the dead zone.
2. stickSpeed = minSpeed just past the dead zone, maxSpeed at n=1, clamps above 1.
3. stickSpeed ≈ 1.0 (±0.05) at n=0.55 with defaults.
4. followRing returns the same centre when inside the ring.
5. followRing keeps the finger exactly on the ring edge when outside.
6. flickStep jumps once when crossing flickJumpAt and does not jump again until re-armed below flickRearmAt.
7. jumpPose: lift 0 during crouch and land; max lift == jumpHeightPx at mid-air; sprite switches at apex.
8. resolveMovement: running true at runAnimAt, false just below; keyboard Shift (shiftRunMod 2) → running.
9. resolveMovement with momentum: input released mid-hop keeps airDirection/airSpeed.
10. resolveMovement with airSteer: opposite input flips direction, keeps airSpeed; with airSteer=false it does not flip.
11. resolveMovement with airMomentum=false follows input exactly.
12. sanitizeTouchPhysics clamps out-of-range numbers, rejects bad types and unknown touchUi, fills missing keys.

## §6 CSS port (`src/styles/touch-controls.css`)

Copy the mockup's `PRODUCT CSS — touch controls (.tc-*)` block verbatim, with only these deviations:
1. `.tc { position: absolute; inset: 0 }` → `position: fixed; inset: 0`.
2. `var(--safe-t, env(safe-area-inset-top))` → `env(safe-area-inset-top)` (the `--safe-*` vars are mockup-only).
3. `@container device (max-height: 500px)` → `@media (max-height: 500px)`.
4. Drop the `.rm …` mockup-only rule.
5. `--tc-ring` / `--tc-knob` are set inline on `.tc` from settings (`${ringPx}px`, `${knobPx}px`); `--cx/--cy/--kx/--ky` are unitless numbers set inline (as in the mockup).

`src/styles/player.css` additions (local player only, keyed by attributes the hop controller sets on `player.ref`):
```css
/* inside @utility player, replace the --ty line */
--ty: calc(var(--player-y-on-scene) - var(--hop-lift, 0px));

/* hop timing: only for the normal jump, never for marker enter/exit */
.player[data-hop='true'][data-action='jump-start'] { animation-duration: var(--hop-start-ms); }
.player[data-hop='true'][data-action='jump-end'] { animation-duration: var(--hop-end-ms); }

.player-hop-shadow {
  position: absolute; left: 50%; top: 94cqw; z-index: -1;
  width: 42cqw; height: 7cqw; border-radius: 50%;
  background: color-mix(in oklch, var(--ph-pure-black) 22%, transparent);
  translate: -50% calc(-50% + var(--hop-lift, 0px));
  scale: var(--hop-shadow, 1); opacity: calc(var(--hop-shadow, 1) * 1.4 - 0.4);
  pointer-events: none; display: none;
}
.player[data-hop-air='true'] > .player-hop-shadow { display: block; }
```
(Selector syntax may need adapting to how `player.css` nests rules — keep the same specificity intent. If `top: 94cqw` does not put the shadow on the floor line for the `hog` skin at rest, stop and report the measured offset; do not tune it yourself.)

## §7 Components and behaviour

### 7.1 `createTouchPhysics()` (`useTouchPhysics.ts`)
- `useQuery(api.touchPhysics.get, {})` → `{ settings: Partial|null, canEdit: boolean }`.
- `settings()` = `sanitizeTouchPhysics({ ...DEFAULTS, ...server, ...localDraft })`. `localDraft` holds unsaved edits so sliders feel instant; cleared once the server value matches.
- `update(patch)`: merge into draft, debounce **400ms**, then `save` mutation with the full sanitized object. `saveState`: `'idle' | 'saving' | 'saved' | 'error'` (`saved` reverts to `idle` after 1500ms).
- `reset()`: call `reset` mutation, clear draft.
- Created once in `GameEngine` and exposed on the GlobalState as `touchPhysics` (add the type in `global.d.ts` next to the other GlobalState members).

### 7.2 Convex `convex/touchPhysics.ts`
- `get` (query): requires current user (`Users.getCurrentUser`). Returns `{ settings: doc?.settings ?? null, canEdit: user._id === env.ADMIN_ID }`.
- `save` (mutation, args `{ settings: <validator> }`): non-admin → `badData()` (from `./errors`). Upsert the singleton with `sanitizeTouchPhysics(args.settings)` and `updatedAt: Date.now()`.
- `reset` (mutation): admin only; delete the singleton if present.
- Validators in `convex/fields.ts` (`touchPhysicsSettings`), reused by schema and args. Return validators on all three.

### 7.3 Movement + hop (`GlobalStateProvider.tsx`)
- `applyMovement(walking, running, direction)` becomes `applyMovement(result)` where `result` comes from `resolveMovement`. Set `isWalking`, `isRunning`, `direction`, `__gameloop.speed = result.speed` (analog), action `walk`/`idle` **only when not hopping**. Keep the existing "send mutation only when changed" logic for walking/running/direction.
- Input sources: keyboard (existing held-keys effect: `direction` from A/D/arrows, `speed = shift ? shiftRunMod : 1`) and touch (`player.setTouchInput(input | null)`, new). Touch input wins while non-null. `autoWalkTo` keeps working; it uses `{ direction, speed: distance > 20 ? shiftRunMod : 1 }`.
- Re-resolve whenever input, hop state or settings change, and every hop frame.
- **Hop controller** (`player.jump()`, replaces both the Space handler body and `playAnimation.jump`):
  1. Ignore if already hopping, locked, or typing in a field (existing guards).
  2. `hop = startHop(currentInput, settings)`; set `data-hop="true"` on `player.ref`; set CSS vars `--hop-start-ms = crouch + air/2` and `--hop-end-ms = air/2 + land` (ms) on `player.ref`; `setAction('jump-start')`.
  3. rAF loop with elapsed `t`: `pose = jumpPose(t)`; on `pose.sprite` change set action `jump-end`; set `--hop-lift: ${pose.lift}px`, `data-hop-air = pose.phase === 'air'`, `--hop-shadow = 1 - 0.45 * pose.lift / max(1, jumpHeightPx)`; re-resolve movement.
  4. At `t >= jumpTotal`: clear vars/attributes, hop inactive, set action from current walking state, re-resolve.
  5. Cancel immediately (same cleanup) when the player becomes locked or the scene changes.
- Do not touch the marker enter/exit choreography; it keeps using `--player-jump-start-animation-ms` and inline `translate`.

### 7.4 `useGameLoop.ts`
Replace `PLAYER_BASE_SPEED_PX_PER_SEC` with `touchPhysics.settings().basePxPerSec` (read per frame; no reactivity needed). Keep the constant exported as the default's source of truth only if other code imports it.

### 7.5 `Player.tsx`
`Player.Me` only: render `<div class="player-hop-shadow" aria-hidden="true" />` as a child of the player div. `Player.Other` unchanged.

### 7.6 `TouchControls.tsx`
Mounted in `GameEngine` next to `DebugPanel`. DOM contract (from mockup, minus mockup-only bits):
```html
<div class="tc" aria-hidden="true" [hidden when touch UI off] [data-hidden when locked] style="--tc-ring:120px;--tc-knob:52px">
  <div class="tc-stick" [data-active]  style="--cx:…;--cy:…">
    <svg class="tc-stick-flick" data-armed="true|false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>
    <div class="tc-knob" [data-run] style="--kx:…;--ky:…"></div>
  </div>
  <div class="tc-hint" role="status" [data-gone]><b>Drag to walk</b><span>flick up to jump</span></div>
</div>
```
- **Visibility**: `touchUi === 'on'` → shown; `'off'` → hidden; `'auto'` → shown if `matchMedia('(hover: none) and (pointer: coarse)')` matches or any `pointerdown` with `pointerType === 'touch'` happened this session.
- **Start**: `window` `pointerdown` (not passive-sensitive). Ignore when hidden, locked, typing in a field, a stick is already active (second finger ignored), or `event.target.closest(IGNORE)` where
  `IGNORE = 'button, a, input, textarea, select, label, [role="button"], [role="dialog"], [contenteditable="true"], [data-interactive], [data-surface], [data-no-drag], .marker'`.
  If a real marker pill / popover / ActionBar / DebugPanel element is not excluded by this selector, stop and report which element (§11).
  On start: `stick = { id, c: point, f: point, armed: true }`, coordinates in viewport px (`clientX/Y`).
- **Move** (`pointermove` on window, same pointer id): `f = point`, `c = followRing(c, f, ringPx/2)`; flick: `up = (c.y - f.y)/(ringPx/2)`, `flickStep`; on jump → `player.jump()` and `navigator.vibrate?.(hapticMs)` if `hapticMs > 0` (wrap in try/catch).
- **Input** each move: `n = |f.x − c.x|/(ringPx/2)`, `speed = stickSpeed(n)`, `direction = speed ? sign(f.x − c.x) : 0` → `player.setTouchInput({ direction, speed })`.
- **End**: `pointerup` / `pointercancel` for that id, window `blur`, `visibilitychange` (hidden), player locked → stick `null`, `player.setTouchInput(null)`. The player must never keep walking on its own (momentum during a hop still applies until landing).
- **Gestures**: while a stick is active, a non-passive `touchmove` listener on `window` calls `preventDefault()` (blocks scroll/pinch for that gesture only). Add `contextmenu` preventDefault while active. `.tc` already blocks selection/callout.
- **Render**: knob `--kx/--ky` = finger offset clamped to ±radius per axis (as mockup `render`); `data-run` on knob when `isRunning()`; `data-armed` on flick chevron.
- **Hint**: shown while visible, not locked, and `localStorage['prehog.touchHintSeen'] !== '1'`; on the first non-zero touch/keyboard movement or jump set it to `'1'` and add `data-gone`. All storage access in try/catch.

### 7.7 DebugPanel Touch tab
- Tab union gains `'touch'`, label **Touch**, rendered as the first tab. Tabs grid becomes 5 columns in dev.
- **Production** (`!import.meta.env.DEV`): the panel renders only for `touchPhysics.canEdit()`; only the Touch tab exists (no tab bar), and it is selected. The open button, Alt+D, drag, collapse, position persistence keep working as today. Dev: all tabs as today, default tab unchanged (`void`).
- `GlobalStateProvider`: `<Show when={import.meta.env.DEV}>` around `<DebugPanel />` → `<Show when={import.meta.env.DEV || touchPhysics.canEdit()}>`.
- Touch tab content, in order, using existing DebugPanel patterns:
  1. Section title `Touch UI` (`font-mono text-[11px] font-semibold text-muted-foreground`) + 3-column grid of `Button` `size="xs"` (`variant` `default` when selected else `outline`, like "Hold Phase"): `auto`, `on`, `off`.
  2. Live readout box (`rounded-sm border border-border bg-background/50 px-2 py-1.5 font-mono text-[11px] whitespace-pre leading-relaxed`), updated by rAF while the tab is open:
     ```
     src    stick|keys|—
     dir    ←|→|·   facing ←|→
     speed  1.42×  RUN (isRunning=true)|walk|
     air    crouch|air|land 312ms lift 98px · locked 1.65×   |   grounded
     ```
  3. For each group in `TOUCH_PHYSICS_FIELDS` order: group title + one `DebugSlider` per field (existing component; `value`, `min`, `max`, `step`, `unit`). Under **Jump**, two checkbox rows using the existing "Force float all statues" label pattern: `Keep speed in air` (`airMomentum`), `Steer in air` (`airSteer`).
  4. Actions row (`grid grid-cols-2 gap-1`): `Copy config` (existing copy pattern with CopyIcon/CheckIcon, copies `JSON.stringify(settings, null, 2)`), `Reset to defaults` (RotateCcwIcon) → `reset()`.
  5. Status line (`text-[11px] text-muted-foreground`): copy per §9 by `saveState`.
- Every control calls `touchPhysics.update({ key: value })`.

### 7.8 Info tooltip (Q9)
`TooltipTrigger render="span"` → `render="button"` with `type="button"`, `aria-label="More info"` when there is no visible text, and `onClick` toggling `open`. Keep classes and the `I` hotkey. No visual change.

## §8 Integration points (keep minimal)
- `src/routes/__root.tsx` `head`: add `meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }]` alongside existing `links` (keep any existing meta).
- `src/routes/_authed/route.tsx`: `h-screen max-h-screen min-h-screen` → `h-dvh max-h-dvh min-h-dvh`.
- `global.d.ts`: `player.jump()`, `player.setTouchInput()`, GlobalState `touchPhysics` types.

## §9 Copy deck (verbatim)
- Hint: **Drag to walk** / flick up to jump
- Debug tab: Touch
- Section titles: Touch UI · Movement · Stick · Flick · Jump · Haptics
- Mode buttons: auto · on · off
- Slider labels: exactly the `label` values in `TOUCH_PHYSICS_FIELDS`
- Checkboxes: Keep speed in air · Steer in air
- Buttons: Copy config · Reset to defaults
- Status: idle → `Saved globally for every player.` · saving → `Saving…` · saved → `Saved ✓` · error → `Couldn't save. Only the admin can change these.`
- Info trigger aria-label (icon-only case): More info

## §10 Done = all green
Run and report output for each:
1. `vp install` (if needed), `vp check`, `vp test`, `vp build`.
2. `pnpm verify:ds`.
3. `npx convex dev --once` (dev deployment, codegen + typecheck). No prod deploy.
4. Forbidden-pattern greps (each must print nothing):
   - `rg -n "transition: all|transition-all" src/styles/touch-controls.css src/routes/_authed/-components/TouchControls.tsx`
   - `rg -n 'class="[^"]*\b(flex|grid|p-|m-|bg-|text-)' src/routes/_authed/-components/TouchControls.tsx`
   - `rg -n "from 'solid-js'|document\.|window\." src/lib/touch-physics.ts`
   - `rg -n "tc-dpad|tc-zone|tc-jump|tc-key|holdRunMs|zoneHeight|slideRange" src convex`
   - `rg -n "PLAYER_RUNNING_SPEED_MOD|speed = running \? 2" src`
5. Visual parity: run the app in dev (`vp dev`), enable Touch UI `on` in the Touch tab, and compare with `mockup.html?dev=phone&demo=stick` at 390×844. Report measured computed styles for `.tc-stick` (width, border, background), `.tc-knob` (size, box-shadow, background while running), `.tc-hint` (top, padding, border, font sizes).
6. Manual checklist (report each as pass/fail):
   1. Phone (or devtools touch emulation): stick appears under the thumb, not on pills/popovers/ActionBar/DebugPanel.
   2. Small drag walks slowly, far drag runs; above 1.3× fire, lean, faster walk cycle and run sounds all appear; other player's window shows running.
   3. Flick up jumps once; holding up does not re-jump until the knob comes back down.
   4. Running flick-jump keeps speed in the air; releasing mid-air keeps moving until landing; dragging the other way mid-air flips direction.
   5. Keyboard: D + Space, release D mid-air → keeps moving until landing. Shift run still works.
   6. The hog visibly rises (~140 scene px) and lands; shadow stays on the floor and shrinks at the apex; other skins (dyno, robohog, spidey) also arc.
   7. Marker enter/exit animation is unchanged.
   8. Opening a stage dialog fades the controls and stops movement immediately.
   9. Hint shows once, disappears after the first move, stays gone after reload.
   10. Admin in a production build: DebugPanel shows only the Touch tab; changing a slider updates another browser's movement within ~1s; non-admin sees no DebugPanel and `save` rejects.
   11. Reduced motion: no transitions on `.tc*`.
   12. Info `i` trigger toggles its tooltip on tap.
7. Zero console errors from new code.

## §11 Stop conditions
- Stop and ask on anything visual or design-related not covered here (sizes, colours, copy, placement, timing values).
- Stop and report (don't work around) if: the IGNORE selector misses a real UI element; the hop shadow does not sit on the floor; `--ty` is not the property that positions the player vertically; Convex `env.ADMIN_ID` is unavailable in the new module.
- Settle mechanical, non-visual gaps by copying the mockup's behaviour, and list each under **Assumptions** in your report.

### Resolved questions
- v1.1 (supersedes the `running` rule in §5 `resolveMovement` and test 8 for keyboard input only): **keyboard keeps today's Shift behaviour exactly.** While Shift is held, `isRunning = true` even at rest (fire sprite at rest stays), regardless of `runAnimAt`; Shift speed = `shiftRunMod`. Implement by giving `MoveInput` an optional `forceRunning?: boolean` (keyboard sets it to `shiftHeld`); `running = input.forceRunning ?? (walking && speed >= runAnimAt)`. During a hop, `running` = the value at take-off (store `airRunning` in `HopState`) while `airMomentum` is on. Touch input never sets `forceRunning`. Add tests: (8b) forceRunning true at rest → running true; (8c) forceRunning false with speed 2 → running false.
- v1.2 (amends §7.6 IGNORE + §11 stop condition): the scenery popover's full-scene `[data-slot="popover-backdrop"]` counts as **playable scene** (Q6: the controls stay usable while a marker popover is open, so you can walk away). A stick may start on it; do not add it to IGNORE and do not prevent the backdrop's own close-on-press behaviour. The popover panel itself (`[data-surface]`) stays ignored.
- v1.3 (amends §6 `.player-hop-shadow`): centre the shadow on the resting foot line, like a contact shadow. Change `top: 94cqw` → `top: 97.5cqw` (measured: the 94cqw centre sat 3.5cqw, half the 7cqw height, above the feet). Nothing else changes.
