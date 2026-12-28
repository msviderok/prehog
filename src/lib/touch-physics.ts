export type TouchUiMode = 'auto' | 'on' | 'off'

export interface TouchPhysics {
  basePxPerSec: number // scene px/s at 1× (was PLAYER_BASE_SPEED_PX_PER_SEC)
  mobileMod: number // all movement × on touch-first devices
  shiftRunMod: number // keyboard Shift speed (was hard-coded 2)
  ringPx: number // stick ring diameter, px
  knobPx: number // knob diameter, px
  deadZone: number // fraction of ring radius
  minSpeed: number // speed × just outside the dead zone
  maxSpeed: number // speed × at the ring edge
  curve: number // exponent of the speed curve
  runAnimAt: number // speed × at/above which isRunning = true
  flickJumpAt: number // upward knob offset / radius that triggers a jump
  flickRearmAt: number // offset below which the flick re-arms
  jumpCrouchMs: number
  jumpAirMs: number
  jumpLandMs: number
  jumpHeightPx: number // apex lift in scene px (1080-tall scene)
  airMomentum: boolean // keep take-off speed while airborne
  airSteer: boolean // input direction can flip airborne direction
  hapticMs: number // navigator.vibrate on flick-jump; 0 = off
  touchUi: TouchUiMode
}

export const TOUCH_PHYSICS_DEFAULTS: TouchPhysics = {
  basePxPerSec: 1000,
  mobileMod: 0.65,
  shiftRunMod: 2,
  ringPx: 120,
  knobPx: 52,
  deadZone: 0.15,
  minSpeed: 0.35,
  maxSpeed: 2,
  curve: 1.24,
  runAnimAt: 1.3,
  flickJumpAt: 0.4,
  flickRearmAt: 0.2,
  jumpCrouchMs: 175,
  jumpAirMs: 420,
  jumpLandMs: 175,
  jumpHeightPx: 140,
  airMomentum: true,
  airSteer: true,
  hapticMs: 12,
  touchUi: 'auto',
}

/** Slider metadata (EngineTools) and server-side clamp ranges. Order = render order. */
export const TOUCH_PHYSICS_FIELDS = [
  {
    group: 'Movement',
    key: 'basePxPerSec',
    label: 'Base px/s',
    min: 200,
    max: 2000,
    step: 10,
    unit: '',
  },
  { group: 'Movement', key: 'mobileMod', label: 'On phones', min: 0.3, max: 1, step: 0.05, unit: 'x' },
  {
    group: 'Movement',
    key: 'shiftRunMod',
    label: 'Shift run',
    min: 1,
    max: 4,
    step: 0.05,
    unit: 'x',
  },
  { group: 'Stick', key: 'ringPx', label: 'Ring px', min: 80, max: 200, step: 2, unit: '' },
  { group: 'Stick', key: 'knobPx', label: 'Knob px', min: 32, max: 80, step: 2, unit: '' },
  { group: 'Stick', key: 'deadZone', label: 'Dead zone', min: 0, max: 0.5, step: 0.01, unit: '' },
  { group: 'Stick', key: 'minSpeed', label: 'Min speed', min: 0.1, max: 1, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'maxSpeed', label: 'Max speed', min: 1, max: 4, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'curve', label: 'Curve', min: 0.5, max: 3, step: 0.01, unit: '' },
  { group: 'Stick', key: 'runAnimAt', label: 'Run anim ≥', min: 1, max: 3, step: 0.05, unit: 'x' },
  {
    group: 'Flick',
    key: 'flickJumpAt',
    label: 'Jump at',
    min: 0.2,
    max: 0.9,
    step: 0.01,
    unit: '',
  },
  {
    group: 'Flick',
    key: 'flickRearmAt',
    label: 'Re-arm <',
    min: 0,
    max: 0.5,
    step: 0.01,
    unit: '',
  },
  { group: 'Jump', key: 'jumpHeightPx', label: 'Height px', min: 0, max: 400, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpCrouchMs', label: 'Crouch ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpAirMs', label: 'Air ms', min: 150, max: 1500, step: 10, unit: '' },
  { group: 'Jump', key: 'jumpLandMs', label: 'Land ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Haptics', key: 'hapticMs', label: 'Vibrate ms', min: 0, max: 50, step: 1, unit: '' },
] as const

export type MoveInput = { direction: -1 | 0 | 1; speed: number; forceRunning?: boolean }
export type HopState = {
  active: boolean
  airDirection: MoveInput['direction']
  airSpeed: number
  airRunning: boolean
}

type Point = { x: number; y: number }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function sanitizeTouchPhysics(input: unknown): TouchPhysics {
  const settings = { ...TOUCH_PHYSICS_DEFAULTS }
  if (typeof input !== 'object' || input === null) return settings
  const fields = input as Record<string, unknown>
  // An unknown object can expose throwing getters or proxy traps.
  const read = (key: keyof TouchPhysics): unknown => {
    try {
      return fields[key]
    } catch {
      return undefined
    }
  }
  for (const { key, min, max } of TOUCH_PHYSICS_FIELDS) {
    const value = read(key)
    if (typeof value === 'number' && Number.isFinite(value)) settings[key] = clamp(value, min, max)
  }
  for (const key of ['airMomentum', 'airSteer'] as const) {
    const value = read(key)
    if (typeof value === 'boolean') settings[key] = value
  }
  const mode = read('touchUi')
  if (mode === 'auto' || mode === 'on' || mode === 'off') settings.touchUi = mode
  return settings
}

export function stickSpeed(n: number, c: TouchPhysics): number {
  if (n <= c.deadZone) return 0
  const t = Math.min(1, (n - c.deadZone) / (1 - c.deadZone))
  return c.minSpeed + (c.maxSpeed - c.minSpeed) * Math.pow(t, c.curve)
}

export function followRing(center: Point, finger: Point, radius: number): Point {
  const dx = finger.x - center.x
  const dy = finger.y - center.y
  const distance = Math.hypot(dx, dy)
  if (distance <= radius) return center
  const offset = (distance - radius) / distance
  return { x: center.x + dx * offset, y: center.y + dy * offset }
}

export function flickStep(armed: boolean, up: number, c: TouchPhysics) {
  if (armed && up >= c.flickJumpAt) return { armed: false, jump: true }
  if (!armed && up < c.flickRearmAt) return { armed: true, jump: false }
  return { armed, jump: false }
}

export function jumpTotal(c: TouchPhysics): number {
  return c.jumpCrouchMs + c.jumpAirMs + c.jumpLandMs
}

export function jumpPose(t: number, c: TouchPhysics) {
  const apex = c.jumpCrouchMs + c.jumpAirMs / 2
  const sprite = t < apex ? 'jump-start' : 'jump-end'
  const airElapsed = t - c.jumpCrouchMs
  const phase = airElapsed < 0 ? 'crouch' : airElapsed < c.jumpAirMs ? 'air' : 'land'
  const progress = airElapsed / c.jumpAirMs
  const lift = phase === 'air' ? 4 * c.jumpHeightPx * progress * (1 - progress) : 0
  return { phase, sprite, lift } as const
}

export function startHop(input: MoveInput, c: TouchPhysics): HopState {
  const airSpeed = input.direction ? input.speed : 0
  return {
    active: true,
    airDirection: input.direction,
    airSpeed,
    airRunning: input.forceRunning ?? (airSpeed > 0 && airSpeed >= c.runAnimAt),
  }
}

export function resolveMovement(input: MoveInput, hop: HopState, c: TouchPhysics) {
  const keepMomentum = hop.active && c.airMomentum
  if (keepMomentum && c.airSteer && input.direction !== 0 && input.direction !== hop.airDirection) {
    hop = { ...hop, airDirection: input.direction }
  }
  const direction = keepMomentum ? hop.airDirection : input.direction
  const speed = keepMomentum ? hop.airSpeed : direction ? input.speed : 0
  const walking = direction !== 0 && speed > 0
  const running = keepMomentum ? hop.airRunning : (input.forceRunning ?? (walking && speed >= c.runAnimAt))
  return { direction, speed, walking, running, hop }
}
