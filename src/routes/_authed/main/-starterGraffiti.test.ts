import { afterEach, expect, it, vi } from 'vite-plus/test'
import { starterGraffiti } from './-starterGraffiti'

const KEY = 'prehog:drawboard:v2'

/** The drawboard reads the storage it finds on `window`. */
async function wallWith(saved: string | null) {
  vi.stubGlobal('window', { localStorage: { getItem: (key: string) => (key === KEY ? saved : null) } })
  const { loadSavedStrokes } = await import('./-savedStrokes')
  return loadSavedStrokes()
}
afterEach(() => vi.unstubAllGlobals())

it('greets whoever has never drawn, with strokes that fit on the wall', async () => {
  expect(await wallWith(null)).toEqual(starterGraffiti())
  const points = starterGraffiti().flatMap(({ points }) => points)
  for (const { x, y } of points) {
    expect(x).toBeGreaterThan(0)
    expect(x).toBeLessThan(1094)
    expect(y).toBeGreaterThan(22)
    expect(y).toBeLessThan(516)
  }
  const ids = starterGraffiti().map(({ id }) => id)
  expect(new Set(ids).size).toBe(ids.length)
})

it('stays away from a wall that was cleared', async () => {
  expect(await wallWith('[]')).toEqual([])
})

it('never mixes with somebody’s own drawing', async () => {
  const own = [{ id: 's1', color: '#151515', size: 8, points: [{ x: 5, y: 40 }] }]
  expect(await wallWith(JSON.stringify(own))).toEqual(own)
})
