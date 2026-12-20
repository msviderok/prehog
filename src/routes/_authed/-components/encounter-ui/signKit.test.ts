import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SIGN } from './signKit'

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({ measureText: () => ({ width: 32 }) }),
    }),
    createElementNS: () => ({
      setAttribute() {},
      getTotalLength: () => 100,
      getPointAtLength: (length: number) => ({ x: length, y: length / 2 }),
    }),
  })
})
afterEach(() => vi.unstubAllGlobals())

it.each([
  ['Experience', SIGN.cx1],
  ['Application', SIGN.application],
  ['Café', SIGN.cafe],
  ['Wardrobe', () => SIGN.wardrobe('var(--face)', 'var(--edge)', 'Wardrobe', 'tea')],
  ['Closet', () => SIGN.wardrobe('var(--face)', 'var(--edge)', 'Closet', 'eagle')],
  ['Drawboard', SIGN.drawboard],
  ['Exit', SIGN.exit],
] as const)('builds the %s marquee with a chase and one glyph per letter', (label, sign) => {
  const svg = sign()
  expect(svg).toMatch(/^<svg viewBox="0 0 480 176"/)
  expect(svg).toContain(`aria-label="${label}"`)
  expect(svg).toMatch(/class="sk-beam\b/)
  expect(svg.match(/class="sk-glyph\b/g)).toHaveLength(Array.from(label).length)
})
