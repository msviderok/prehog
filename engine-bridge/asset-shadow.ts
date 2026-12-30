import type { AssetElement } from './layout-types.ts'

// Floor sprites that must not get a generated shadow by default.
const WITHOUT_SHADOW = new Set([
  // The shadow is already painted into main_v2.png.
  '/_authed/main/temp2.png',
  // The shadow is already painted into the sprite.
  '/_authed/application/hog_donotcross.png',
  '/_authed/application/hog_noting.png',
  // Open frames, nothing solid to cast an ellipse.
  '/_authed/application/c_asset_normal.png',
  '/_authed/application/c_asset_ladder.png',
])

// Experience hogs stand on the ground but live on the backdrop plane.
const EXPERIENCE_STAGE = /^\/_authed\/experience\/stage\d+\.png$/

/** An explicit per-asset toggle wins over the default. */
export function castsShadow(asset: Pick<AssetElement, 'routeId' | 'asset' | 'plane' | 'shadow'>): boolean {
  if (asset.shadow) return asset.shadow.enabled
  const key = asset.routeId + asset.asset
  return EXPERIENCE_STAGE.test(key) || (asset.plane === 'floor' && !WITHOUT_SHADOW.has(key))
}
