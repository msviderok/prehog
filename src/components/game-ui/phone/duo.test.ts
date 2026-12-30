import { expect, it } from 'vite-plus/test'
import { DUO, duoFit, fitIn } from './duo'
import { LAND } from './land'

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

it('has room for a phone on its side exactly where the Doo-Oh has room to open', () => {
  expect(fitIn(1440, 900, LAND)).toBe(1)
  for (const [width, height] of [
    [640, 481],
    [640, 480],
    [639, 600],
    [390, 844],
    [1200, 500],
  ] as const) {
    const fit = fitIn(width, height, LAND)
    expect(fit > 0).toBe(duoFit(width, height) > 0)
    expect(fit * LAND.width).toBeLessThan(width)
    expect(fit * LAND.height).toBeLessThan(height)
  }
})
