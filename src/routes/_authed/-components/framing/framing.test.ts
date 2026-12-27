import { expect, it } from 'vite-plus/test'
import { barsZoom, cameraEdge, framingShape, layoutFraming } from './framing'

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
  for (const editing of [false, true])
    for (const [width, height] of SCREENS) {
      const { variant, scale, stage, sky, road } = layoutFraming(width, height, { editing })
      const at = `${variant} at ${width}x${height}`
      expect(sky + 1080 * scale + road, at).toBeCloseTo(stage.height, 5)
      expect(Math.min(stage.x, stage.y, sky, road), at).toBeGreaterThanOrEqual(0)
      expect(stage.x + stage.width, at).toBeLessThanOrEqual(width)
      expect(stage.y + stage.height, at).toBeLessThanOrEqual(height + 0.001)
    }
})

it('leaves the editor its plain layout', () => {
  const editing = true
  expect(layoutFraming(1920, 1200, { editing })).toMatchObject({
    variant: 'plain',
    scale: 1,
    stage: { x: 0, y: 60, width: 1920, height: 1080 },
  })
  expect(layoutFraming(390, 844, { editing }).scale).toBeCloseTo(844 / 1080)
})

it('goes by the shape of the screen, not by the pointer', () => {
  expect(framingShape(560, 900)).toBe('narrow')
  expect(framingShape(768, 1024)).toBe('narrow')
  expect(framingShape(844, 390)).toBe('wide')
  expect(framingShape(1440, 900)).toBe('wide')
  for (const [width, height] of SCREENS)
    expect(layoutFraming(width, height).variant).toBe(width >= height ? 'full' : 'split')
})

it('fills wide screens with the picture alone, however large they are', () => {
  for (const [width, height] of SCREENS.filter(([width, height]) => width >= height))
    expect(layoutFraming(width, height)).toMatchObject({
      scale: height / 1080,
      stage: { x: 0, y: 0, width, height },
      sky: 0,
      road: 0,
    })
})

it('makes room for the bars above and below, without cutting anything off the street', () => {
  const { stage, scale, sky, road } = layoutFraming(1440, 900, { bars: 1 })
  expect(stage.y).toBeGreaterThan(60)
  expect(stage.y * 2 + stage.height).toBe(900)
  expect(scale * 1080 + sky + road).toBeCloseTo(stage.height)
  // Not on a phone on its side, not on a tall screen, and not in the editor.
  for (const [width, height, editing] of [
    [844, 390, false],
    [390, 844, false],
    [1440, 900, true],
  ] as const)
    expect(layoutFraming(width, height, { bars: 1, editing })).toEqual(layoutFraming(width, height, { editing }))
})

it('zooms out from the middle of the screen, also at both ends of the street', () => {
  const seen = (bars: number) => {
    const layout = layoutFraming(1440, 900, { bars })
    return { half: (layout.stage.width / layout.scale / 9785) * 50, zoom: barsZoom(layout) }
  }
  const whole = seen(0).half
  for (const x of [0, 2, 8, 50, 97, 100])
    for (const bars of [0.2, 0.5, 1]) {
      const { half, zoom } = seen(bars)
      expect(half * zoom).toBeCloseTo(whole)
      expect(cameraEdge(x, half, whole) + half).toBeCloseTo(cameraEdge(x, whole) + whole)
    }
  expect(barsZoom(layoutFraming(1920, 1200, { editing: true }))).toBe(1)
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

it('gives the street the same half of every tall screen, and shows enough of it', () => {
  for (const [width, height] of [...PHONES, ...BIGGER])
    for (const thumbs of [false, true]) {
      const layout = layoutFraming(width, height, { thumbs })
      const at = `${width}x${height}`
      expect(layout.stage.height / height, at).toBeCloseTo(0.52)
      expect(below(height, layout), at).toBeGreaterThanOrEqual(236)
      expect(layout.stage.width / layout.scale, at).toBeGreaterThanOrEqual(999.9)
    }
})

it('has a stick for the thumb on phones and a cross everywhere else', () => {
  for (const [width, height] of PHONES) {
    expect(layoutFraming(width, height, { thumbs: true }).pad).toBe('stick')
    expect(layoutFraming(width, height).pad).toBe('cross')
  }
  for (const thumbs of [false, true]) expect(layoutFraming(768, 1024, { thumbs }).pad).toBe('cross')
  // The pad is all that a first touch changes.
  const { pad: _, ...mouse } = layoutFraming(560, 900)
  expect(layoutFraming(560, 900, { thumbs: true })).toEqual({ ...mouse, pad: 'stick' })
})

it('leaves the controls their room on a phone with a notch and a browser bar', () => {
  const notch = 47 + 34
  const { stage } = layoutFraming(320, 500, { notch, thumbs: true })
  expect(500 - notch - stage.y - stage.height).toBeGreaterThanOrEqual(236)
})
