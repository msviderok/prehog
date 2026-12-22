import { expect, it } from 'vite-plus/test'
import { placeSpeech } from './placeSpeech'

const stage = { width: 1000, height: 700 }
const bubble = { width: 300, height: 160 }
const speaker = { x: 400, y: 300, width: 200, height: 300 }

it('speaks on the side away from the player', () => {
  expect(placeSpeech(speaker, 800, bubble, stage)).toMatchObject({ side: 'left', x: 84 })
  expect(placeSpeech(speaker, 200, bubble, stage)).toMatchObject({ side: 'right', x: 616 })
})

it('goes above when there is no room beside', () => {
  const speech = placeSpeech({ ...speaker, x: 100 }, 800, bubble, stage)
  expect(speech).toEqual({ side: 'top', x: 50, y: 124, tail: 150 })
})

it('never leaves the visible street, even when the speaker does', () => {
  for (const x of [-500, -100, 0, 450, 900, 1400])
    for (const y of [-200, 0, 300, 650])
      for (const small of [stage, { width: 368, height: 420 }]) {
        const at = placeSpeech({ ...speaker, x, y }, 500, bubble, small)
        expect(at.x).toBeGreaterThanOrEqual(10)
        expect(at.y).toBeGreaterThanOrEqual(10)
        expect(at.x + bubble.width).toBeLessThanOrEqual(small.width - 10)
        expect(at.y + bubble.height).toBeLessThanOrEqual(small.height - 10)
      }
})
