import { PHONES_COUNT, SKIN_INDEX } from '@/lib/constants'
import { expect, it } from 'vite-plus/test'
import { lensOf, lookOf, LOOKS } from './looks'

it('has as many phones as the server accepts, and the first one for everything else', () => {
  expect(LOOKS).toHaveLength(PHONES_COUNT)
  expect(lookOf(undefined)).toBe(LOOKS[0])
  expect(lookOf(99)).toBe(LOOKS[0])
})

it('knows where the phone is in the paw of every skin', () => {
  for (const skin of Object.values(SKIN_INDEX)) {
    const { x, y } = lensOf(skin)
    expect(x).toBeGreaterThan(0.5)
    expect(x).toBeLessThan(1)
    expect(y).toBeGreaterThan(0.3)
    expect(y).toBeLessThan(0.7)
    // The picture is mirrored when they look the other way.
    expect(lensOf(skin, 'left')).toEqual({ x: 1 - x, y })
  }
})
