import { v } from 'convex/values'

/**
 * `tour` is what `experience` was called. Rows and open tabs may still have it, see `migrations.ts`. Read it through
 * `model/scenes.ts`, and drop it once the migration has run everywhere.
 */
export const sceneSchema = v.union(
  v.literal('main'),
  v.literal('experience'),
  v.literal('tour'),
  v.literal('application'),
  v.literal('pet'),
  v.literal('personal'),
)

export const walkthroughStopId = v.union(
  v.literal('values'),
  v.literal('role'),
  v.literal('who'),
  v.literal('do'),
  v.literal('requirements'),
  v.literal('nice'),
)

export const introTourStatus = v.union(
  v.literal('idle'),
  v.literal('active'),
  v.literal('paused'),
  v.literal('completed'),
)

/** `quick` is the two doors and the phone, `full` is everybody on the street. */
export const introTourTrack = v.union(v.literal('quick'), v.literal('full'))

/** Whom Hawg introduces next. The shops go by the names of their encounters. */
export const introTourStep = v.union(
  v.literal('experience'),
  v.literal('wardrobe'),
  v.literal('pet'),
  v.literal('application'),
  v.literal('drawboard'),
  v.literal('personal'),
  v.literal('temp2'),
  v.literal('phone'),
  v.literal('done'),
)

export const shadowSettings = v.object({
  restOpacity: v.number(),
  restBrightness: v.number(),
  peakOpacity: v.number(),
  peakBlur: v.number(),
  lowScale: v.number(),
  peakScale: v.number(),
})

export const touchPhysicsSettings = v.object({
  basePxPerSec: v.number(),
  mobileMod: v.number(),
  shiftRunMod: v.number(),
  ringPx: v.number(),
  knobPx: v.number(),
  deadZone: v.number(),
  minSpeed: v.number(),
  maxSpeed: v.number(),
  curve: v.number(),
  runAnimAt: v.number(),
  flickJumpAt: v.number(),
  flickRearmAt: v.number(),
  jumpCrouchMs: v.number(),
  jumpAirMs: v.number(),
  jumpLandMs: v.number(),
  jumpHeightPx: v.number(),
  airMomentum: v.boolean(),
  airSteer: v.boolean(),
  hapticMs: v.number(),
  touchUi: v.union(v.literal('auto'), v.literal('on'), v.literal('off')),
})

export const worldSettings = v.object({
  filmGrain: v.number(),
  shadow: shadowSettings,
  touch: touchPhysicsSettings,
})
