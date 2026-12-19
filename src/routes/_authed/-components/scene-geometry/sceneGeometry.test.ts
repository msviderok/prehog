import { expect, it } from 'vite-plus/test'
import { layouts, perspective } from '../../../../../scripts/layout-seed'
import footprints from './footprints.gen.json'
import { sceneGeometry, type Layout, type Point } from '.'

const { application: layout, main } = layouts
const stops = layout.elements.filter((element) => element.kind === 'encounter')
const geometry = sceneGeometry(layout, perspective, footprints)

// Expected Obstacle boxes are from the original application Floor.
const noting = {
  x1: 74 + (2 * 0.55) / 19.2,
  x2: 74 + (852 * 0.55) / 19.2,
  y1: 25 + (848 * 0.55) / 10.8,
  y2: 25 + (1061 * 0.55) / 10.8,
}
const ladderShift = (row: number) => (row - 335 / 2) * Math.tan(-Math.PI / 30)
const obstacles = [
  noting,
  { x1: 18 / 38.4, x2: 854 / 38.4, y1: 58, y2: 20 + 944 / 21.6 },
  ...[30, 37.5].map((x) => ({ x1: x, x2: x + (221 * 0.9) / 19.2, y1: 30 + (269 * 0.9) / 10.8, y2: 58 })),
  {
    x1: 33 + (ladderShift(335) * 0.9) / 19.2,
    x2: 33 + ((67 + ladderShift(268)) * 0.9) / 19.2,
    y1: 32 + (268 * 0.9) / 10.8,
    y2: 32 + (335 * 0.9) / 10.8,
  },
]

function insideObstacle(point: Point) {
  const box = geometry.footBox(point)
  const tolerance = 1e-10
  return obstacles.some(
    (rect) =>
      box.x2 - rect.x1 > tolerance &&
      rect.x2 - box.x1 > tolerance &&
      box.y2 - rect.y1 > tolerance &&
      rect.y2 - box.y1 > tolerance,
  )
}

it('clamps spawn and movement to the Floor edges on both axes', () => {
  const empty: Layout = { ...layout, spawn: { x: -5, y: 105 }, elements: [] }
  const scene = sceneGeometry(empty, perspective, {})
  const { left, right, bottom, top } = empty.floor
  expect(scene.spawn()).toEqual({ x: left, y: bottom })
  expect(scene.move(scene.spawn(), { x: 1000, y: -1000 })).toEqual({ x: right, y: top })
  expect(geometry.spawn()).toEqual({ x: left, y: 68 })
})

it('keeps Player feet on the ground line when both Y edges meet', () => {
  const scene = sceneGeometry(main, perspective, footprints)
  const spawn = scene.spawn()
  expect(scene.move(spawn, { x: 1, y: 20 })).toEqual({ x: spawn.x + 1, y: main.floor.top })
  expect(scene.move(spawn, { x: 0, y: -20 })).toEqual(spawn)
})

it('sweeps and slides along both axes of the noting hog', () => {
  const { x1, x2, y1, y2 } = noting
  const x = (x1 + x2) / 2
  const y = (y1 + y2) / 2
  const left = x1 - 2
  expect(geometry.move({ x: left - 1, y }, { x: 40, y: 1 }).x).toBeCloseTo(left)
  expect(geometry.move({ x: left - 1, y }, { x: 40, y: 1 }).y).toEqual(y + 1)
  const extended = sceneGeometry({ ...layout, floor: { ...layout.floor, right: x2 + 3 } }, perspective, footprints)
  expect(extended.move({ x: x2 + 3, y }, { x: -40, y: 0 }).x).toBeCloseTo(x2 + 2)
  const slide = geometry.move({ x, y: 58 }, { x: 1, y: 40 })
  expect(slide.x).toEqual(x + 1)
  expect(slide.y).toBeCloseTo(y1 - 1.5)
  expect(geometry.move({ x, y: 92 }, { x: 0, y: -40 }).y).toBeCloseTo(y2 + 1.5)
})

it('blocks the drawn box even where it extends above the sprite footprint', () => {
  expect(geometry.move({ x: 26, y: 59 }, { x: -40, y: 0 }).x).toBeCloseTo(854 / 38.4 + 2)
})

it('never penetrates an Obstacle across 1000 seeded moves', () => {
  let seed = 35
  const delta = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 100
  let p: { x: number; y: number } = stops.find((element) => element.encounter === 'door')!
  for (let i = 0; i < 1000; i++) {
    p = geometry.move(p, { x: delta(), y: delta() })
    expect(insideObstacle(p)).toBe(false)
  }
})

it('reproduces the Perspective anchors, extrapolates, clamps and orders by Y', () => {
  expect(geometry.depth(58).scale).toBe(0.85)
  expect(geometry.depth(75).scale).toBe(0.925)
  expect(geometry.depth(92).scale).toBe(1)
  expect(geometry.depth(98).scale).toBeGreaterThan(1)
  expect(geometry.depth(-100).scale).toBe(0.5)
  expect(geometry.depth(300).scale).toBe(1.5)
  for (let y = 0; y < 100; y++) expect(geometry.depth(y).order).toBeLessThan(geometry.depth(y + 1).order)
})

it('applies the shared scales at each scene’s Floor edges', () => {
  const other = { ...main, floor: { ...main.floor, top: 65, bottom: 90 } }
  for (const band of [layout, other]) {
    const scene = sceneGeometry(band, perspective, {})
    expect(scene.depth(band.floor.top).scale).toBe(perspective.far.scale)
    expect(scene.depth(band.floor.bottom).scale).toBe(perspective.near.scale)
  }
})

it('uses the clamped Near scale at every depth on a Flat floor', () => {
  const flat = { ...layout, floor: { ...layout.floor, bottom: layout.floor.top } }
  const scene = sceneGeometry(flat, { ...perspective, near: { scale: 1.2 } }, {})
  for (const y of [0, flat.floor.top, 100]) expect(scene.depth(y).scale).toBe(1.2)
  expect(sceneGeometry(flat, { ...perspective, near: { scale: 2 } }, {}).depth(flat.floor.top).scale).toBe(1.5)
})

it('converts the same pixel foot size on both Scene widths', () => {
  const foot = { x: 50, y: 75 }
  expect(geometry.footBox(foot)).toEqual({ x1: 48, x2: 52, y1: 73.5, y2: 76.5 })
  const box = sceneGeometry(main, perspective, footprints).footBox(foot)
  expect(((box.x2 - box.x1) * 9785) / 100).toBeCloseTo(76.8)
  expect(box.y2 - box.y1).toBeCloseTo(3)
})

it('reaches every approach from every free grid start by sliding alone', () => {
  for (const { x: targetX, y: targetY } of stops) {
    const target = { x: targetX, y: targetY }
    expect(geometry.move(target, { x: 0, y: 0 })).toEqual(target)
    expect(insideObstacle(target)).toBe(false)
    for (let x = layout.floor.left; x <= layout.floor.right; x += 2) {
      for (let y = layout.floor.top; y <= layout.floor.bottom; y += 2) {
        let p = { x, y }
        if (insideObstacle(p)) continue
        const distance = () => Math.hypot(target.x - p.x, target.y - p.y)
        for (let i = 0; i < 2000 && distance() > 0.5; i++) {
          const step = 0.25 / distance()
          p = geometry.move(p, { x: (target.x - p.x) * step, y: (target.y - p.y) * step })
        }
        expect(distance(), `${x},${y} to ${target.x},${target.y}`).toBeLessThanOrEqual(0.5)
      }
    }
  }
})

it('disabled assets leave no sprite collision or drawn obstacle in the game', () => {
  const withoutAssets = sceneGeometry({ ...layout, elements: stops }, perspective, footprints)
  const disabled = sceneGeometry(
    {
      ...layout,
      elements: layout.elements.map((item) => (item.kind === 'asset' ? { ...item, disabled: true } : item)),
    },
    perspective,
    footprints,
  )
  for (const item of layout.elements) expect(disabled.footprint(item.id)).toBeNull()
  for (const x of [10, 30, 55, 85]) {
    const point = { x, y: 55 }
    const delta = { x: 5, y: 15 }
    expect(disabled.move(point, delta)).toEqual(withoutAssets.move(point, delta))
  }
})
