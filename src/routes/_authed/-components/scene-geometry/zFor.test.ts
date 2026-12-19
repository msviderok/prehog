import { expect, test } from 'vite-plus/test'
import { zFor } from '.'

test('floor plane, player and marker share z = footY * worldUnitY', () => {
  const depth = { footY: 68, worldUnitY: 10.8 }
  expect(zFor(depth)).toBeCloseTo(734.4)
  expect(zFor({ ...depth, footY: 92 })).toBeGreaterThan(zFor(depth))
})

test('backdrop z keeps Layout order and stays below every floor z', () => {
  expect(zFor({ index: 0 })).toBe(-100000)
  expect(zFor({ index: 1 })).toBeGreaterThan(zFor({ index: 0 }))
  expect(zFor({ index: 1 })).toBeLessThan(zFor({ footY: 0, worldUnitY: 10.8 }))
})

test('active backdrop z is above every inactive backdrop and below every floor z', () => {
  expect(zFor({ index: 0, active: true })).toBe(-50000)
  expect(zFor({ index: 300 })).toBeLessThan(zFor({ index: 0, active: true }))
  expect(zFor({ index: 300, active: true })).toBeLessThan(zFor({ footY: 0, worldUnitY: 10.8 }))
})
