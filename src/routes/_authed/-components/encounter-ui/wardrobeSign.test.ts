import { describe, expect, it } from 'vitest'
import { along, quarterTurns, standsUp, tiles } from './wardrobeSignLayout'

describe('along', () => {
  it('spaces the bulbs evenly around a corner and keeps both ends', () => {
    expect(
      along(
        [
          [0, 0],
          [10, 0],
          [10, 30],
        ],
        5,
      ),
    ).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [10, 20],
      [10, 30],
    ])
  })
  it('puts a single bulb at the start', () => {
    expect(
      along(
        [
          [3, 4],
          [9, 4],
        ],
        1,
      ),
    ).toEqual([[3, 4]])
  })
})

describe('the slot of a sign', () => {
  it('turns back by whole quarters only, so a small slant survives', () => {
    expect([undefined, 0, 4, 89.49, -90, 181].map((rotate) => quarterTurns(rotate))).toEqual([0, 0, 0, 1, -1, 2])
  })
  it('knows a slot that stands from one that lies', () => {
    expect(standsUp({ width: 279, height: 102, rotate: 89.49 })).toBe(true)
    expect(standsUp({ width: 279, height: 102, rotate: -90 })).toBe(true)
    expect(standsUp({ width: 102, height: 279 })).toBe(true)
    expect(standsUp({ width: 525, height: 192 })).toBe(false)
    expect(standsUp({ width: 102, height: 279, rotate: 90 })).toBe(false)
  })
})

it('fills eight tiles with either word', () => {
  expect(tiles('Wardrobe')).toEqual([...'WARDROBE'])
  expect(tiles('Closet')).toEqual(['hanger', ...'CLOSET', 'star'])
})
