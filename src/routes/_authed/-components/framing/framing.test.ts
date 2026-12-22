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
    for (const [width, height] of SCREENS) {
      const { scale, stage, sky, road } = layoutFraming(variant, width, height)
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

it('locks tall screens to the split', () => {
  expect(FRAMING_CHOICES.narrow).toEqual(['c'])
  expect(FRAMING_CHOICES.wide).toEqual(['b', 'a'])
})

const PHONES = [
  [390, 844],
  [375, 667],
  [320, 568],
] as const
/** Slim browser tabs and upright tablets. */
const BIGGER = [
  [560, 900],
  [680, 860],
  [768, 1024],
  [820, 1180],
  [1024, 1366],
] as const
const below = (height: number, { stage }: { stage: { y: number; height: number } }) => height - stage.y - stage.height

it('gives the street the same half of every tall screen, and shows more of it than the other views', () => {
  for (const [width, height] of [...PHONES, ...BIGGER])
    for (const thumbs of [false, true]) {
      const layout = layoutFraming('c', width, height, { thumbs })
      const at = `${width}x${height}`
      expect(layout.stage.height / height, at).toBeCloseTo(0.52)
      expect(below(height, layout), at).toBeGreaterThanOrEqual(236)
      const [a, b, c] = (['a', 'b', 'c'] as const).map((variant) => {
        const { stage, scale } = layoutFraming(variant, width, height, { thumbs })
        return stage.width / scale
      })
      expect(c, at).toBeGreaterThan(Math.max(a!, b!))
      expect(c, at).toBeGreaterThanOrEqual(999.9)
    }
})

it('has a stick for the thumb on phones and a cross everywhere else', () => {
  for (const [width, height] of PHONES) {
    expect(layoutFraming('c', width, height, { thumbs: true }).pad).toBe('stick')
    expect(layoutFraming('c', width, height).pad).toBe('cross')
  }
  for (const thumbs of [false, true]) expect(layoutFraming('c', 768, 1024, { thumbs }).pad).toBe('cross')
  // The pad is all that a first touch changes.
  const { pad: _, ...mouse } = layoutFraming('c', 560, 900)
  expect(layoutFraming('c', 560, 900, { thumbs: true })).toEqual({ ...mouse, pad: 'stick' })
})

it('leaves the controls their room on a phone with a notch and a browser bar', () => {
  const notch = 47 + 34
  const { stage } = layoutFraming('c', 320, 500, { notch, thumbs: true })
  expect(500 - notch - stage.y - stage.height).toBeGreaterThanOrEqual(236)
})
