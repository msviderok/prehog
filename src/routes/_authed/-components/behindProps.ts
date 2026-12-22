import { PLAYER_FOOT_PX } from './scene-geometry'

/** A prop on the pavement, in scene px. */
export type Prop = { src: string; flipX: boolean; x: number; y: number; width: number; height: number; footY: number }

/** The player's picture is a 300px square with its feet near the bottom. The hog itself is slimmer than that. */
const BOX = 300
const BODY = { halfWidth: 100, height: 285 }

/** The props between us and the player: they stand closer, and their picture reaches over the player's. */
export function propsInFront(props: readonly Prop[], foot: { x: number; y: number }, depthScale: number): Prop[] {
  const halfWidth = BODY.halfWidth * depthScale
  const top = foot.y - BODY.height * depthScale
  return props.filter(
    (prop) =>
      prop.footY > foot.y &&
      prop.x < foot.x + halfWidth &&
      prop.x + prop.width > foot.x - halfWidth &&
      prop.y < foot.y &&
      prop.y + prop.height > top,
  )
}

/**
 * Where a prop's picture lies inside the player's square, as `mask-position` and `mask-size`. The square is scaled
 * around the feet, so the mask has to be scaled back.
 */
export function maskFor(prop: Prop, foot: { x: number; y: number }, depthScale: number) {
  const px = (value: number) => Math.round(value * 10) / 10
  return {
    x: px(BOX / 2 + (prop.x - foot.x) / depthScale),
    y: px(BOX - PLAYER_FOOT_PX.halfH + (prop.y - foot.y) / depthScale),
    width: px(prop.width / depthScale),
    height: px(prop.height / depthScale),
  }
}
