import { expect, test } from 'vitest'
import { readFootprint } from '../../../../../scripts/read-footprint'
import { castsShadow } from '../../../../../engine-bridge/asset-shadow'
import { assetShadow } from './assetShadow'

const at = (asset: string, routeId = '/_authed/main/', plane: 'floor' | 'backdrop' = 'floor') => ({
  routeId,
  asset,
  plane,
})

test('art that already has a painted shadow does not get a second one', () => {
  expect(castsShadow(at('temp2.png'))).toBe(false)
  expect(castsShadow(at('hog_noting.png', '/_authed/application/'))).toBe(false)
  expect(castsShadow(at('temp1_with_table.png'))).toBe(true)
  expect(castsShadow({ ...at('temp2.png'), shadow: { enabled: true } })).toBe(true)
})

test('experience hogs keep their shadow on the backdrop plane', () => {
  expect(castsShadow(at('stage1.png', '/_authed/experience/', 'backdrop'))).toBe(true)
  expect(castsShadow(at('evolution.png', '/_authed/experience/', 'backdrop'))).toBe(false)
})

test('the shadow is centered on the feet, not on the body, and follows a flip', async () => {
  const sprite = await readFootprint(new URL('../../main/-assets/pet.png', import.meta.url))
  const shadow = assetShadow({}, sprite)
  // Feet span roughly x 104..206 of 264; the body starts at 9.
  expect((shadow.left / 100) * sprite.width).toBeCloseTo(154, -1)
  expect(shadow.width).toBeLessThan(75)
  expect(assetShadow({ flipX: true }, sprite).left).toBeCloseTo(100 - shadow.left)
})
