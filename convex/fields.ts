import { v } from 'convex/values'

export const sceneSchema = v.union(
  v.literal('main'),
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

export const touchPhysicsSettings = v.object({
  basePxPerSec: v.number(),
  mobileMod: v.optional(v.number()), // absent in settings saved before it existed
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
