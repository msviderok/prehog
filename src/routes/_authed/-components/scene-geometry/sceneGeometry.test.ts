import { expect, it } from 'vite-plus/test'
import { layouts, perspective } from '../../../../../scripts/layout-seed'
import footprints from './footprints.gen.json'
import { sceneGeometry, type Layout, type Point } from '.'

const { application: layout, main } = layouts
const stops = layout.elements.filter((element) => element.kind === 'encounter')
const geometry = sceneGeometry(layout, perspective, footprints)

const obstacles = layout.elements.flatMap((element) =>
  element.kind === 'asset' && element.obstacle?.box === 'drawn' ? [element.obstacle.rect] : [],
)
const wall = { x1: 40, x2: 60, y1: 68, y2: 72 }
const walled = sceneGeometry(
  {
    ...layout,
    elements: [
      { ...layout.elements.find((element) => element.kind === 'asset')!, obstacle: { box: 'drawn', rect: wall } },
    ],
  } as Layout,
  perspective,
  footprints,
)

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
  expect(geometry.spawn()).toEqual(layout.spawn)
})

it('keeps Player feet on the ground line when both Y edges meet', () => {
  const scene = sceneGeometry(main, perspective, footprints)
  const spawn = scene.spawn()
  expect(scene.move(spawn, { x: 1, y: 20 })).toEqual({ x: spawn.x + 1, y: main.floor.top })
  expect(scene.move(spawn, { x: 0, y: -20 })).toEqual(spawn)
})

it('sweeps and slides along both axes of a drawn box', () => {
  const { x1, x2, y1, y2 } = wall
  // Half of the feet: 38.4 of 3840 px and 16.2 of 1080 px.
  expect(walled.move({ x: x1 - 3, y: 70 }, { x: 40, y: 1 })).toEqual({ x: x1 - 1, y: 71 })
  expect(walled.move({ x: x2 + 3, y: 70 }, { x: -40, y: 0 }).x).toBeCloseTo(x2 + 1)
  const slide = walled.move({ x: 50, y: 60 }, { x: 1, y: 30 })
  expect(slide.x).toEqual(51)
  expect(slide.y).toBeCloseTo(y1 - 1.5)
  expect(walled.move({ x: 50, y: 90 }, { x: 0, y: -30 }).y).toBeCloseTo(y2 + 1.5)
})

it('never penetrates an Obstacle across 1000 seeded moves', () => {
  let seed = 35
  const delta = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 100
  let p: { x: number; y: number } = stops.find((element) => element.encounter === 'gate')!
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
  expect(geometry.footBox(foot)).toEqual({ x1: 49, x2: 51, y1: 73.5, y2: 76.5 })
  const box = sceneGeometry(main, perspective, footprints).footBox(foot)
  expect(((box.x2 - box.x1) * 9785) / 100).toBeCloseTo(76.8)
  expect(box.y2 - box.y1).toBeCloseTo(3)
})

/** The markers nobody gets to, after a walk in every direction that notes one point per `key`. */
function unreached(goals: typeof stops, key: (point: Point) => string) {
  if (!goals.length) return goals
  const start = geometry.spawn()
  const seen = new Map([[key(start), start]])
  for (const p of seen.values()) {
    for (const [x, y] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = geometry.move(p, { x, y })
      if (!seen.has(key(next))) seen.set(key(next), next)
    }
  }
  const visited = [...seen.values()]
  return goals.filter(
    ({ trigger }) => !visited.some((p) => p.x > trigger.x1 && p.x < trigger.x2 && p.y > trigger.y1 && p.y < trigger.y2),
  )
}

it('reaches every marker of the site on foot, from where they come in', () => {
  // Nobody walks up the tower: its story starts at the foreman.
  const goals = stops.filter((stop) => stop.encounter !== 'tower')
  for (const { encounter, x, y } of goals) expect(insideObstacle({ x, y }), encounter).toBe(false)
  // Bumping into things shifts the steps, so the fine walk sees over a million points. The rough one keeps one per
  // step and takes milliseconds, but can miss a narrow gap. So the fine walk decides about what the rough one missed.
  const missed = unreached(goals, (p) => `${Math.round(p.x * 2)},${Math.round(p.y)}`)
  const never = unreached(missed, (p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
  expect(never.map((stop) => stop.encounter)).toEqual([])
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

it('a collision box of its own stops the player like one that belongs to an asset', () => {
  const { x1, y1, x2, y2 } = wall
  const own = sceneGeometry(
    {
      ...layout,
      elements: [{ kind: 'obstacle', id: 'box-1', x: x1, y: y1, width: x2 - x1, height: y2 - y1 }],
    } as Layout,
    perspective,
    footprints,
  )
  const from = { x: 30, y: 70 }
  expect(own.move(from, { x: 20, y: 0 })).toEqual(walled.move(from, { x: 20, y: 0 }))
  expect(own.move(from, { x: 20, y: 0 }).x).toBeLessThan(x1)
})
