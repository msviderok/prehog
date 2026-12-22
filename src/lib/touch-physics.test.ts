import { describe, expect, it } from 'vite-plus/test'
import {
  TOUCH_PHYSICS_DEFAULTS as defaults,
  flickStep,
  followRing,
  jumpPose,
  resolveMovement,
  sanitizeTouchPhysics,
  startHop,
  stickSpeed,
  type HopState,
} from './touch-physics'

const grounded: HopState = { active: false, airDirection: 0, airSpeed: 0, airRunning: false }

describe('touch physics', () => {
  it('returns zero at and inside the dead zone', () => {
    expect(stickSpeed(0, defaults)).toBe(0)
    expect(stickSpeed(defaults.deadZone, defaults)).toBe(0)
  })

  it('ranges from minimum just outside the dead zone to the clamped maximum', () => {
    expect(stickSpeed(defaults.deadZone + 0.000001, defaults)).toBeCloseTo(defaults.minSpeed)
    expect(stickSpeed(1, defaults)).toBe(defaults.maxSpeed)
    expect(stickSpeed(2, defaults)).toBe(defaults.maxSpeed)
  })

  it('moves at about 1× at 55% of the ring radius', () => {
    expect(Math.abs(stickSpeed(0.55, defaults) - 1)).toBeLessThanOrEqual(0.05)
  })

  it('keeps the centre when the finger stays inside the ring', () => {
    const center = { x: 10, y: 20 }
    expect(followRing(center, { x: 20, y: 30 }, 60)).toBe(center)
  })

  it('moves the centre to keep an outside finger on the ring edge', () => {
    const finger = { x: 90, y: 100 }
    const center = followRing({ x: 0, y: 0 }, finger, 60)
    expect(Math.hypot(finger.x - center.x, finger.y - center.y)).toBeCloseTo(60)
  })

  it('flicks once and only rearms strictly below the rearm threshold', () => {
    const first = flickStep(true, defaults.flickJumpAt, defaults)
    expect(first).toEqual({ armed: false, jump: true })
    expect(flickStep(first.armed, 1, defaults)).toEqual({ armed: false, jump: false })
    expect(flickStep(false, defaults.flickRearmAt, defaults).armed).toBe(false)
    const rearmed = flickStep(false, defaults.flickRearmAt - 0.01, defaults)
    expect(rearmed).toEqual({ armed: true, jump: false })
    expect(flickStep(rearmed.armed, defaults.flickJumpAt, defaults).jump).toBe(true)
  })

  it('lifts only in the air and switches sprites at the apex', () => {
    const apex = defaults.jumpCrouchMs + defaults.jumpAirMs / 2
    expect(jumpPose(0, defaults)).toEqual({ phase: 'crouch', sprite: 'jump-start', lift: 0 })
    expect(jumpPose(apex - 1, defaults).sprite).toBe('jump-start')
    expect(jumpPose(apex, defaults)).toEqual({
      phase: 'air',
      sprite: 'jump-end',
      lift: defaults.jumpHeightPx,
    })
    expect(jumpPose(defaults.jumpCrouchMs + defaults.jumpAirMs, defaults)).toEqual({
      phase: 'land',
      sprite: 'jump-end',
      lift: 0,
    })
  })

  it('uses the threshold for touch and Shift for keyboard running', () => {
    expect(resolveMovement({ direction: 1, speed: defaults.runAnimAt }, grounded, defaults).running).toBe(true)
    expect(resolveMovement({ direction: 1, speed: defaults.runAnimAt - 0.01 }, grounded, defaults).running).toBe(false)
    expect(
      resolveMovement({ direction: 1, speed: 2, forceRunning: true }, grounded, {
        ...defaults,
        runAnimAt: 3,
      }).running,
    ).toBe(true)
  })

  it('preserves Shift running at rest', () => {
    expect(resolveMovement({ direction: 0, speed: 2, forceRunning: true }, grounded, defaults)).toMatchObject({
      speed: 0,
      walking: false,
      running: true,
    })
  })

  it('honors a false forceRunning even at speed 2', () => {
    expect(resolveMovement({ direction: 1, speed: 2, forceRunning: false }, grounded, defaults).running).toBe(false)
  })

  it('retains take-off direction, speed and running after release', () => {
    const hop = startHop({ direction: 1, speed: 2, forceRunning: true }, defaults)
    expect(resolveMovement({ direction: 0, speed: 0, forceRunning: false }, hop, defaults)).toMatchObject({
      direction: 1,
      speed: 2,
      walking: true,
      running: true,
    })
  })

  it('can steer without changing take-off speed when allowed', () => {
    const hop = startHop({ direction: 1, speed: 1.5 }, defaults)
    const input = { direction: -1, speed: 0.5 } as const
    expect(resolveMovement(input, hop, defaults)).toMatchObject({
      direction: -1,
      speed: 1.5,
      hop: { airDirection: -1 },
    })
    expect(resolveMovement(input, hop, { ...defaults, airSteer: false })).toMatchObject({
      direction: 1,
      speed: 1.5,
    })
  })

  it('follows the input exactly with air momentum disabled', () => {
    const hop = startHop({ direction: 1, speed: 2 }, defaults)
    expect(resolveMovement({ direction: -1, speed: 0.4 }, hop, { ...defaults, airMomentum: false })).toMatchObject({
      direction: -1,
      speed: 0.4,
      running: false,
    })
  })

  it('clamps finite values and defaults missing or invalid settings', () => {
    expect(
      sanitizeTouchPhysics({
        basePxPerSec: 9,
        ringPx: 999,
        maxSpeed: '5',
        curve: Infinity,
        airMomentum: 0,
        airSteer: false,
        touchUi: 'manual',
      }),
    ).toEqual({
      ...defaults,
      basePxPerSec: 200,
      ringPx: 200,
      airSteer: false,
    })
    expect(sanitizeTouchPhysics(null)).toEqual(defaults)
  })

  it('slows phones down even when the saved settings predate that field', () => {
    const { mobileMod: _, ...saved } = defaults
    expect(sanitizeTouchPhysics(saved).mobileMod).toBe(0.65)
  })
})
