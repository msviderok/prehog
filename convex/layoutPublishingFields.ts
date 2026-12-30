import { v, type Infer } from 'convex/values'
import type {
  AssetElement,
  CurrentScene,
  EncounterElement,
  Layout,
  LayoutKey,
  ObstacleElement,
  Perspective,
  Snapshot,
} from '../engine-bridge/layout-types'
import { sceneSchema } from './fields'

export const layoutKey = v.union(sceneSchema, v.literal('perspective'))
const point = v.object({ x: v.number(), y: v.number() })
export const rect = v.object({ x1: v.number(), y1: v.number(), x2: v.number(), y2: v.number() })
const anchor = v.object({ scale: v.number(), y: v.optional(v.number()) })
const perspective = v.object({ far: anchor, near: anchor })
export const layoutCredit = v.object({
  packId: v.string(),
  pack: v.string(),
  image: v.string(),
  originalHash: v.string(),
  width: v.number(),
  height: v.number(),
  source: v.string(),
  creator: v.string(),
  license: v.string(),
  licenseLink: v.optional(v.string()),
  attribution: v.string(),
  evidence: v.string(),
  confirmed: v.boolean(),
  crop: v.optional(
    v.object({ x: v.number(), y: v.number(), size: v.union(v.literal(16), v.literal(32), v.literal(64)) }),
  ),
})
export const uploadFields = v.object({
  sha256: v.string(),
  key: v.string(),
  url: v.string(),
  width: v.number(),
  height: v.number(),
  footprint: rect,
})
const assetElement = point.extend({
  kind: v.literal('asset'),
  name: v.optional(v.string()),
  behaviour: v.optional(v.string()),
  disabled: v.optional(v.boolean()),
  depthY: v.optional(v.number()),
  id: v.string(),
  routeId: v.string(),
  asset: v.string(),
  scale: v.number(),
  skew: v.optional(v.number()),
  rotate: v.optional(v.number()),
  sizing: v.optional(v.union(v.literal('scale'), v.literal('stretch'))),
  repeat: v.optional(v.union(v.literal('none'), v.literal('x'), v.literal('y'), v.literal('both'))),
  tile: v.optional(v.number()),
  flipX: v.optional(v.boolean()),
  brightness: v.optional(v.number()),
  width: v.optional(v.number()),
  height: v.optional(v.number()),
  stretchY: v.optional(v.number()),
  opacity: v.optional(v.number()),
  blur: v.optional(v.number()),
  hue: v.optional(v.number()),
  sepia: v.optional(v.number()),
  shadow: v.optional(v.object({ enabled: v.boolean(), radius: v.optional(v.number()) })),
  float: v.optional(v.boolean()),
  upload: v.optional(uploadFields.extend({ credit: layoutCredit })),
  plane: v.union(v.literal('backdrop'), v.literal('floor')),
  obstacle: v.optional(
    v.union(
      v.object({ box: v.literal('sprite') }),
      v.object({ box: v.literal('drawn'), rect, detached: v.optional(v.boolean()) }),
    ),
  ),
})
const encounterElement = point.extend({
  kind: v.literal('encounter'),
  name: v.optional(v.string()),
  id: v.string(),
  encounter: v.string(),
  trigger: rect,
})
const obstacleElement = point.extend({
  kind: v.literal('obstacle'),
  name: v.optional(v.string()),
  id: v.string(),
  width: v.number(),
  height: v.number(),
})
const layout = v.object({
  scene: sceneSchema,
  floor: v.object({ left: v.number(), right: v.number(), top: v.number(), bottom: v.number() }),
  spawn: point,
  elements: v.array(v.union(assetElement, encounterElement, obstacleElement)),
})
export const snapshot = v.union(layout, perspective)

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Assert<T extends true> = T
/** What is stored may also have the old name of a scene, see `model/scenes.ts`. */
type Stored<T> = T extends { scene: CurrentScene } ? Omit<T, 'scene'> & { scene: CurrentScene | 'tour' } : T
type Flat<T> = { [K in keyof T]: T[K] }
export type ValidatorTypesMatch = Assert<
  Equal<
    [
      Infer<typeof layoutKey>,
      Infer<typeof assetElement>,
      Infer<typeof encounterElement>,
      Infer<typeof obstacleElement>,
      Flat<Infer<typeof layout>>,
      Perspective extends Infer<typeof perspective> ? true : false,
      Snapshot extends Infer<typeof snapshot> ? true : false,
    ],
    [LayoutKey | 'tour', AssetElement, EncounterElement, ObstacleElement, Flat<Stored<Layout>>, true, true]
  >
>
