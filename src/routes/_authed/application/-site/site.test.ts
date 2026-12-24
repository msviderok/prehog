import { expect, it } from 'vite-plus/test'
import { validateSnapshot } from '../../../../../engine-bridge/layout-types'
import { withHelperPieces } from '../../-components/helperPieces'
import type { Layout } from '../../-components/scene-geometry'
import { layout, withSite } from './layout'
import { shifted } from './shifted'
import { ANSWERS, remaining, WAYS } from './story'

const old = { ...layout, elements: layout.elements.slice(0, 3) } as Layout

it('replaces a layout from before the crew, and keeps it the same object', () => {
  expect(withSite(old).elements).toEqual(layout.elements)
  expect(withSite(old)).toBe(withSite(old))
  expect(withHelperPieces(old)).toBe(withSite(old))
})

it('leaves a published layout of the site alone', () => {
  const published = { ...layout, spawn: { x: 50, y: 80 } }
  expect(withSite(published)).toBe(published)
})

it('is a valid layout with one of everything', () => {
  expect(validateSnapshot('application', layout)).toBeUndefined()
  const ids = layout.elements.map((element) => element.id)
  expect(new Set(ids).size).toBe(ids.length)
  const spots = layout.elements.flatMap((element) => (element.kind === 'encounter' ? [element.encounter] : []))
  expect(new Set(spots).size).toBe(spots.length)
})

it('moves what belongs to an element along with it', () => {
  const gate = layout.elements.find((element) => element.kind === 'encounter' && element.encounter === 'gate')!
  const moved = shifted(gate, { dx: 384, dy: 108 })
  expect(moved.x).toBeCloseTo(gate.x + 10)
  expect(moved.y).toBeCloseTo(gate.y + 10)
  if (moved.kind !== 'encounter' || gate.kind !== 'encounter') throw new Error('not a marker')
  expect(moved.trigger.x1).toBeCloseTo(gate.trigger.x1 + 10)
  expect(moved.trigger.y2).toBeCloseTo(gate.trigger.y2 + 10)
  expect(shifted(gate, {})).toEqual(gate)
})

it('asks everything once before it starts over, and never the same twice in a row', () => {
  const all = ['a', 'b', 'c']
  expect(remaining(all, undefined, undefined)).toEqual(all)
  expect(remaining(all, ['b'], 'a')).toEqual(['b'])
  expect(remaining(all, [], 'c')).toEqual(['a', 'b'])
})

it('has short questions, so two of them fit next to each other', () => {
  for (const { ask } of Object.values(ANSWERS).flat()) expect(ask.length, ask).toBeLessThanOrEqual(13)
  expect(Object.keys(WAYS)).toHaveLength(5)
})
