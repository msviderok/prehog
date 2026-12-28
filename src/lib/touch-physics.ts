import {
  TOUCH_PHYSICS_DEFAULTS,
  TOUCH_PHYSICS_FIELDS,
  sanitizeTouchPhysics,
  type TouchPhysics,
  type TouchUiMode,
} from '../../engine-bridge/world-settings'

export { TOUCH_PHYSICS_DEFAULTS, TOUCH_PHYSICS_FIELDS, sanitizeTouchPhysics, type TouchPhysics, type TouchUiMode }

export type MoveInput = { direction: -1 | 0 | 1; speed: number; forceRunning?: boolean }
export type HopState = {
  active: boolean
  airDirection: MoveInput['direction']
  airSpeed: number
  airRunning: boolean
}

type Point = { x: number; y: number }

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
