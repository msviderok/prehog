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

it('puts somebody with a name below what they say, and points at their head', () => {
  const speech = placeSpeech({ ...speaker, headX: 460 }, 800, bubble, stage, { above: true, gap: 40 })
  expect(speech).toEqual({ side: 'top', x: 310, y: 100, tail: 150 })
})

it('goes to either side when there is no room above them', () => {
  const low = { width: 1000, height: 390 }
  const sitting = { ...speaker, y: 100, height: 150 }
  expect(placeSpeech(sitting, 800, bubble, low, { above: true })).toMatchObject({ side: 'left' })
  expect(placeSpeech({ ...sitting, x: 100 }, 800, bubble, low, { above: true })).toMatchObject({
    side: 'right',
    x: 316,
  })
})
