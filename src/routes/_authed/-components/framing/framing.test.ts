import { expect, it } from 'vite-plus/test'
import { FRAMING_CHOICES, framingShape, layoutFraming } from './framing'

const SCREENS = [
  [390, 844],
  [375, 667],
  [320, 568],
  [560, 900],
  [768, 1024],
  [844, 390],
  [1024, 768],
  [1440, 900],
  [1440, 1200],
  [1920, 1200],
  [2560, 1440],
] as const

it('fills the stage exactly and keeps it on the screen', () => {
  for (const variant of ['a', 'b', 'c'] as const)
    for (const [width, height] of SCREENS)
      for (const touch of [true, false]) {
        const { scale, stage, sky, road } = layoutFraming(variant, width, height, { touch })
        const at = `${variant} at ${width}x${height}`
        expect(sky + 1080 * scale + road, at).toBeCloseTo(stage.height, 5)
        expect(Math.min(stage.x, stage.y, sky, road), at).toBeGreaterThanOrEqual(0)
        expect(stage.x + stage.width, at).toBeLessThanOrEqual(width)
        expect(stage.y + stage.height, at).toBeLessThanOrEqual(height + 0.001)
      }
})

it('keeps Classic as it was', () => {
  expect(layoutFraming('a', 1920, 1200)).toMatchObject({ scale: 1, stage: { x: 0, y: 60, width: 1920, height: 1080 } })
  expect(layoutFraming('a', 390, 844).scale).toBeCloseTo(844 / 1080)
})

it('goes by the shape of the screen, not by the pointer', () => {
  expect(framingShape(560, 900)).toBe('narrow')
  expect(framingShape(768, 1024)).toBe('narrow')
  expect(framingShape(844, 390)).toBe('wide')
  expect(framingShape(1440, 900)).toBe('wide')
  expect(FRAMING_CHOICES.wide).not.toContain('c')
})

it('shows the full street when the framed window has no room', () => {
  for (const [width, height] of SCREENS.filter(([width, height]) => width >= height))
    expect(layoutFraming('c', width, height)).toEqual(layoutFraming('b', width, height))
})

it('shows more of the street on a phone, and leaves the thumbs their own place', () => {
  const [a, b, c] = (['a', 'b', 'c'] as const).map((variant) => {
    const { stage, scale } = layoutFraming(variant, 390, 844)
    return Math.round(stage.width / scale)
  })
  expect([a, b, c]).toEqual([499, 820, 1000])
  for (const [width, height] of SCREENS.filter(([width, height]) => width < height)) {
    const { stage } = layoutFraming('c', width, height)
    expect(height - stage.y - stage.height, `${width}x${height}`).toBeGreaterThanOrEqual(230)
    expect(stage.height / height, `${width}x${height}`).toBeGreaterThan(0.55)
  }
})
