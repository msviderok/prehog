import { expect, it } from 'vite-plus/test'
import { alphaFootprint } from './alphaFootprint'

it('trims transparent borders and ignores alpha at the threshold', () => {
  expect(
    alphaFootprint(
      [
        [0, 0, 0],
        [32, 33, 32],
        [0, 0, 0],
      ],
      3,
      3,
    ),
  ).toEqual({ x1: 1, y1: 1, x2: 2, y2: 2 })
})

it('slices opaque height before measuring the base', () => {
  const rows = [
    [0, 0],
    [255, 255],
    [255, 255],
    [255, 255],
    [255, 255],
    [0, 255],
    [0, 0],
  ]
  expect(alphaFootprint(rows, 2, 7)).toEqual({ x1: 1, y1: 5, x2: 2, y2: 6 })
  expect(alphaFootprint(rows, 2, 7, 0.4)).toEqual({ x1: 0, y1: 4, x2: 2, y2: 6 })
})
