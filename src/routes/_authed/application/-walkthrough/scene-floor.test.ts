import { expect, it } from 'vite-plus/test'
import {
  assetFootY,
  clampToBand,
  depthOrder,
  depthScaleAt,
  alphaFootprint,
  sceneFootprint,
  resolveMove,
} from './scene-floor'
import { FLOOR, normalizeVisited, STOP_POS, SCRIPT } from './walkthroughState'

const inside = ({ x, y }: { x: number; y: number }) => {
  const { halfW, halfH } = FLOOR.playerFoot
  return FLOOR.colliders.some(
    ({ rect }) => x > rect.x1 - halfW && x < rect.x2 + halfW && y > rect.y1 - halfH && y < rect.y2 + halfH,
  )
}

it('converts scaled asset height to marker units', () => {
  expect(assetFootY({ y: 30, height: 336, scale: 0.9 }, 1080)).toBeCloseTo(58)
})

it('slides and sweeps even across the entire noting hog', () => {
  const { rect } = FLOOR.colliders.find((c) => c.id === 'hog_noting')!
  const { halfW, halfH } = FLOOR.playerFoot
  const x = (rect.x1 + rect.x2) / 2,
    y = (rect.y1 + rect.y2) / 2
  expect(resolveMove({ x: rect.x1 - halfW - 1, y }, { x: 40, y: 1 }, FLOOR)).toEqual({
    x: rect.x1 - halfW,
    y: y + 1,
  })
  // The original wheelbarrow reaches past the walkable edge. Exercise the reverse sweep on an extended floor.
  expect(FLOOR.maxX).toBeLessThan(rect.x2 + halfW)
  const maxX = rect.x2 + halfW + 1
  expect(resolveMove({ x: maxX, y }, { x: -40, y: 0 }, { ...FLOOR, maxX }).x).toBe(rect.x2 + halfW)
  expect(resolveMove({ x, y: FLOOR.top }, { x: 0, y: 40 }, FLOOR).y).toBe(rect.y1 - halfH)
  expect(resolveMove({ x, y: FLOOR.bottom }, { x: 0, y: -40 }, FLOOR).y).toBe(rect.y2 + halfH)
})

it('never penetrates a prop across 1000 seeded moves', () => {
  let seed = 35
  const delta = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 100
  let p = STOP_POS.door
  for (let i = 0; i < 1000; i++) {
    p = resolveMove(p, { x: delta(), y: delta() }, FLOOR)
    expect(inside(p)).toBe(false)
  }
})

it('clamps both axes, interpolates scale and orders depth', () => {
  expect(clampToBand({ x: -1, y: 150 }, FLOOR)).toEqual({ x: FLOOR.minX, y: 92 })
  expect(clampToBand({ x: 101, y: 0 }, FLOOR)).toEqual({ x: FLOOR.maxX, y: 58 })
  expect([0, 58, 75, 92, 120].map((y) => depthScaleAt(y, FLOOR))).toEqual([0.85, 0.85, 0.925, 1, 1])
  for (let y = 58; y < 92; y++) expect(depthOrder(y, FLOOR)).toBeLessThan(depthOrder(y + 1, FLOOR))
})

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

it('converts pixel edges using both scene axes and sprite scale', () => {
  expect(
    sceneFootprint({ x1: 10, x2: 30, y1: 40, y2: 60 }, { x: 5, y: 10, scale: 0.5 }, { width: 500, height: 200 }),
  ).toEqual({ x1: 6, x2: 8, y1: 20, y2: 25 })
})

it('reaches every approach from every free grid start by sliding alone', () => {
  for (const target of Object.values(STOP_POS)) {
    expect(clampToBand(target, FLOOR)).toEqual(target)
    expect(inside(target)).toBe(false)
    for (let x = FLOOR.minX; x <= FLOOR.maxX; x += 2) {
      for (let y = FLOOR.top; y <= FLOOR.bottom; y += 2) {
        let p = { x, y }
        if (inside(p)) continue
        const distance = () => Math.hypot(target.x - p.x, target.y - p.y)
        for (let i = 0; i < 2000 && distance() > 0.5; i++) {
          const step = 0.25 / distance()
          p = resolveMove(p, { x: (target.x - p.x) * step, y: (target.y - p.y) * step }, FLOOR)
        }
        expect(distance(), `${x},${y} to ${target.x},${target.y}`).toBeLessThanOrEqual(0.5)
      }
    }
  }
})

it('merges legacy progress and keeps the tour at four stops', () => {
  expect(normalizeVisited(['who', 'do', 'values'])).toEqual(['role', 'values'])
  expect(SCRIPT.stops.map(({ id }) => id)).toEqual(['values', 'role', 'requirements', 'nice'])
})
