import { expect, it } from 'vite-plus/test'
import { maskFor, propsInFront, type Prop } from './behindProps'

const hawg: Prop = { src: 'hawg.png', flipX: false, x: 783, y: 559, width: 414, height: 461, footY: 1024 }

it('finds the prop the player walks behind', () => {
  expect(propsInFront([hawg], { x: 990, y: 980 }, 1)).toEqual([hawg])
})

it('leaves the player alone in front of it, next to it and far above it', () => {
  expect(propsInFront([hawg], { x: 990, y: 1040 }, 1)).toEqual([])
  expect(propsInFront([hawg], { x: 600, y: 980 }, 1)).toEqual([])
  expect(propsInFront([{ ...hawg, y: 990, height: 30 }], { x: 990, y: 980 }, 1)).toEqual([])
})

it('lays the prop over the player exactly where it is on the street', () => {
  expect(maskFor(hawg, { x: 990, y: 980 }, 1)).toEqual({ x: -57, y: -137.2, width: 414, height: 461 })
  // Twice as far away: the player's square covers twice as much street.
  expect(maskFor(hawg, { x: 990, y: 980 }, 0.5)).toEqual({ x: -264, y: -558.2, width: 828, height: 922 })
})
