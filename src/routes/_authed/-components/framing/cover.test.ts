import { expect, it } from 'vite-plus/test'
import { framing, phoneCover } from './framing'

it('covers a part of a wide screen and nothing of a tall one', () => {
  expect(phoneCover(1440, 900)).toBe(438)
  expect(phoneCover(844, 390)).toBe(356)
  expect(phoneCover(390, 844)).toBe(0)
})

it('glides there and stops', () => {
  framing.coverTo(438)
  let frames = 0
  let last = 0
  while (framing.stepCover(1 / 60)) {
    expect(framing.cover()).toBeGreaterThan(last)
    last = framing.cover()
    frames++
  }
  expect(framing.cover()).toBe(438)
  expect(frames).toBeGreaterThan(20)
  expect(frames).toBeLessThan(60)
})

it('jumps when it has to', () => {
  framing.coverTo(0, true)
  expect(framing.cover()).toBe(0)
  expect(framing.stepCover(1 / 60)).toBe(false)
})
