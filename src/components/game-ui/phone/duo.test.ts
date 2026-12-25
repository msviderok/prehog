import { expect, it } from 'vite-plus/test'
import { DUO, duoFit } from './duo'

it('has the shape of the real one', () => {
  expect(DUO.closed / DUO.height).toBeCloseTo(84.1 / 117.8, 2)
  expect(DUO.open / DUO.height).toBeCloseTo(164.6 / 117.8, 2)
})

it('is never larger than the screen when it is open, and stays closed where it has no room', () => {
  expect(duoFit(1440, 900)).toBe(1)
  expect(duoFit(800, 600) * DUO.open).toBeLessThanOrEqual(800)
  expect(duoFit(1200, 500) * DUO.height).toBeLessThanOrEqual(500)
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [600, 500],
  ] as const)
    expect(duoFit(width, height)).toBe(0)
})
