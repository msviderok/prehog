import type { AssetElement, SpriteFootprint } from './index'

const SPREAD = 1.7
const ASPECT = 4.2

/** Shadow ellipse in % of the sprite box, sized from the pixels that touch the ground. */
export function assetShadow(asset: Pick<AssetElement, 'flipX' | 'shadow'>, sprite: SpriteFootprint) {
  const { x1, x2, y2 } = sprite.contact ?? sprite.rect
  const contact = x2 - x1
  const width = Math.min(contact * SPREAD, sprite.width) * (asset.shadow?.radius ?? 1)
  const center = (x1 + x2) / 2
  return {
    left: ((asset.flipX ? sprite.width - center : center) / sprite.width) * 100,
    top: ((y2 - contact * 0.1) / sprite.height) * 100,
    width: (width / sprite.width) * 100,
    aspectRatio: ASPECT,
  }
}
