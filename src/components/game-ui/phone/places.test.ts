import { expect, it } from 'vite-plus/test'
import { isStageWithCode, stopAt, stopsOf } from './places'

const stops = stopsOf('main', [
  { encounter: 'wardrobe', x: 30 },
  { encounter: 'intro', x: 5 },
  { encounter: 'something-new', x: 10 },
  { encounter: 'constructor', x: 11 },
])

it('lists the named places from left to right', () => {
  expect(stops.map(({ name }) => name)).toEqual(['Hawg', 'Wardrobe'])
})

it('knows where you are, if you are anywhere', () => {
  expect(stopAt(stops, 6, 97)?.key).toBe('intro')
  expect(stopAt(stops, 15, 97)).toBeUndefined()
})

it('has codes on the first four stages only', () => {
  expect(['stage1', 'stage4', 'stage5', 'door'].map(isStageWithCode)).toEqual([true, true, false, false])
})
