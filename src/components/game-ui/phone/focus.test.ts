import { expect, it } from 'vite-plus/test'
import { nextIn, type Box } from './focus'

const box = (left: number, top: number, width = 70, height = 90): Box => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
})
// Three tiles in a row, two in the next one, and a wide button below them.
const [a, b, c, d, e, wide] = [
  box(0, 0),
  box(100, 0),
  box(200, 0),
  box(0, 110),
  box(100, 110),
  box(0, 220, 270, 40),
] as [Box, Box, Box, Box, Box, Box]
const all = [a, b, c, d, e, wide]
const from = (start: Box, way: Parameters<typeof nextIn>[0]) => {
  const others = all.filter((each) => each !== start)
  const index = nextIn(way, start, others)
  return index === undefined ? undefined : others[index]
}

it('walks along a row and a column', () => {
  expect(from(a, 'right')).toBe(b)
  expect(from(c, 'left')).toBe(b)
  expect(from(b, 'down')).toBe(e)
  expect(from(d, 'up')).toBe(a)
})

it('stops at the edges', () => {
  expect(from(a, 'left')).toBeUndefined()
  expect(from(a, 'up')).toBeUndefined()
  expect(from(wide, 'down')).toBeUndefined()
})

it('takes what lines up before what is closer', () => {
  expect(from(c, 'down')).toBe(wide)
  expect(from(e, 'down')).toBe(wide)
})

it('finds something off to the side when nothing lines up', () => {
  expect(nextIn('down', c, [d])).toBe(0)
  expect(nextIn('down', c, [])).toBeUndefined()
})
