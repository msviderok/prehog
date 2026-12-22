import { expect, it } from 'vite-plus/test'
import { crossWay, NO_WAY, steering } from './steering'

it('walks straight when the thumb is a bit off', () => {
  expect(crossWay(-0.7, 0)).toEqual({ x: -1, y: 0 })
  expect(crossWay(0.7, 0.35)).toEqual({ x: 1, y: 0 })
  expect(crossWay(0.2, -0.8)).toEqual({ x: 0, y: -1 })
  expect(crossWay(-0.1, 0.6)).toEqual({ x: 0, y: 1 })
})

it('presses two arms between them', () => {
  expect(crossWay(0.6, 0.6)).toEqual({ x: 1, y: 1 })
  expect(crossWay(-0.6, -0.5)).toEqual({ x: -1, y: -1 })
})

it('stops in the middle and away from the cross', () => {
  expect(crossWay(0.05, -0.1)).toBe(NO_WAY)
  expect(crossWay(1.2, 0)).toEqual({ x: 1, y: 0 })
  expect(crossWay(1.5, 0)).toBe(NO_WAY)
})

it('lets only one of them steer', () => {
  expect(steering.take('cross')).toBe(true)
  expect(steering.take('cross')).toBe(true)
  expect(steering.take('stick')).toBe(false)
  steering.drop('stick')
  expect(steering.take('stick')).toBe(false)
  steering.drop('cross')
  expect(steering.take('stick')).toBe(true)
  steering.drop('stick')
})
