import { expect, it } from 'vite-plus/test'
import { beamFrom } from './-beam'

const topLeft = { x: 6, y: 6 }
const topRight = { x: 67, y: 6 }
const bottomRight = { x: 67, y: 68 }
const bottomLeft = { x: 6, y: 68 }

it('covers the whole code from every side', () => {
  expect(beamFrom({ x: -200, y: 37 })).toEqual([topLeft, topRight, bottomRight, bottomLeft])
  expect(beamFrom({ x: 300, y: 37 })).toEqual([bottomRight, bottomLeft, topLeft, topRight])
  // From below, which is where the marker is.
  expect(beamFrom({ x: 36, y: 180 }, -60)).toEqual([bottomLeft, topLeft, topRight, bottomRight])
  expect(beamFrom({ x: 200, y: 180 })).toEqual([bottomLeft, topLeft, topRight])
})

it('has nothing to show from right in front of the code', () => {
  expect(beamFrom({ x: 36, y: 40 })).toBeUndefined()
  expect(beamFrom({ x: 75, y: 75 }, 140)).toBeUndefined()
  expect(beamFrom({ x: 110, y: 130 }, 50)).toBeUndefined()
})
