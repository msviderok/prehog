import { COMMON_SCENE_HEIGHT } from '@/lib/constants'
import { createSignal, untrack } from 'solid-js'

/**
 * How much of the screen the street gets. The shape of the screen decides, there is nothing to pick.
 * - `full`: wide screens. The street is exactly as tall as the screen, so nothing has to be made up around the picture.
 * - `split`: screens that are taller than wide. The street in a window in the top half, a handheld console with the
 *   controls in the bottom half.
 * - `plain`: the engine editor, which brings its own frame. Never larger than 1080px, in the middle.
 */
export type FramingVariant = 'full' | 'split' | 'plain'
export type FramingShape = 'narrow' | 'wide'

export interface FramingLayout {
  shape: FramingShape
  variant: FramingVariant
  /** `deck` puts a frame around the street and the controls below it. */
  frame: 'none' | 'deck'
  /** What the deck is steered with: phones have the stick under the thumb, everything else has a cross to press. */
  pad: 'stick' | 'cross'
  scale: number
  /** The part of the screen that shows the street, in CSS px. */
  stage: { x: number; y: number; width: number; height: number }
  /** Sky above the scene and road below it, inside the stage, in CSS px. */
  sky: number
  road: number
}

/** How much of the street there is to see from left to right in the split, at least. */
const STREET_WIDTH = 1000
/**
 * `frame` is how thick the frame around the street is. `share` goes to the street, always, so that nothing that opens
 * below it can move it. Only on tiny screens it gives way, because the deck never gets less than `controls`.
 */
const SPLIT = { frame: 7, share: 0.52, controls: 236 }
/** Like in the cinema: how much of a wide screen each of the two bars takes. Tiny screens need all they have. */
const BARS = { share: 0.085, least: 64, most: 120, from: 560 }
/** From here on a touch screen is a tablet. */
const TABLET_WIDTH = 600

const within = (low: number, value: number, high: number) => Math.max(low, Math.min(value, high))

/** Only the shape counts, not the pointer: a slim browser tab is as narrow as a phone. */
export const framingShape = (width: number, height: number): FramingShape => (height > width ? 'narrow' : 'wide')

export function layoutFraming(
  width: number,
  height: number,
  { editing = false, notch = 0, thumbs = false, bars = 0 } = {},
): FramingLayout {
  const shape = framingShape(width, height)
  const pad = thumbs && width < TABLET_WIDTH ? 'stick' : 'cross'
  if (editing) {
    const scale = Math.min(height / COMMON_SCENE_HEIGHT, 1)
    const sceneHeight = COMMON_SCENE_HEIGHT * scale
    const y = (height - sceneHeight) / 2
    return {
      shape,
      variant: 'plain',
      frame: 'none',
      pad,
      scale,
      stage: { x: 0, y, width, height: sceneHeight },
      sky: 0,
      road: 0,
    }
  }

  if (shape === 'narrow') {
    const { frame, share, controls } = SPLIT
    const usable = height - notch
    const stageWidth = width - frame * 2
    const stageHeight = Math.min(usable * share, usable - frame * 2 - controls)
    const scale = Math.min(stageWidth / STREET_WIDTH, stageHeight / COMMON_SCENE_HEIGHT)
    const spare = Math.max(0, stageHeight - COMMON_SCENE_HEIGHT * scale)
    return {
      shape,
      variant: 'split',
      frame: 'deck',
      pad,
      scale,
      stage: { x: frame, y: frame, width: stageWidth, height: stageHeight },
      sky: spare * 0.72,
      road: spare * 0.28,
    }
  }

  // The street gets smaller instead of losing its top and its pavement. The page behind it is what the bars are made of.
  // Whole px once they are in, any part of one on the way there. Whole steps would stutter.
  const bar = height < BARS.from ? 0 : bars * Math.round(within(BARS.least, height * BARS.share, BARS.most))
  const stageHeight = height - bar * 2
  return {
    shape,
    variant: 'full',
    frame: 'none',
    pad,
    scale: stageHeight / COMMON_SCENE_HEIGHT,
    stage: { x: 0, y: bar, width, height: stageHeight },
    sky: 0,
    road: 0,
  }
}

/**
 * How much of a wide street the phone covers from the right, with the gap beside it, in CSS px. On a tall screen the
 * phone is the whole screen. Same numbers as in `phone.css`.
 */
export const phoneCover = (width: number, height: number) =>
  framingShape(width, height) === 'narrow' ? 0 : height <= 480 ? 356 : 438

/** How much smaller the street is because of the bars. 1 without them. */
export const barsZoom = ({ variant, stage }: Pick<FramingLayout, 'variant' | 'stage'>) =>
  variant === 'full' ? stage.height / (stage.height + stage.y * 2) : 1

/**
 * The left edge of the camera, in world units. `half` is half of what can be seen, `whole` the same without the bars.
 * The bars zoom out from the middle of the screen: whatever is there without them is there with them. So at both ends of
 * the street the camera sees a bit past it, see `Beyond.tsx`.
 */
export const cameraEdge = (x: number, half: number, whole = half) =>
  within(0, x - whole, Math.max(0, 100 - whole * 2)) + whole - half

/** The camera makes room for the phone as fast as the phone comes in. */
const COVER_MS = 110
const [cover, setCover] = createSignal(0)
let coverGoal = 0

/** 0 without the bars, 1 with them all the way in. */
const BARS_MS = 420
let bars = 0
let barsGoal = 0
/** Everything else about the walk appears at once, which takes a long frame. The bars let it pass, or they would jump. */
const BARS_WAIT = 3
let barsWait = 0

const [layout, setLayout] = createSignal<FramingLayout>()

/** Nothing to point with but fingers. Anybody else gets the thumb controls when they first touch the street. */
export const TOUCH_ONLY = '(hover: none) and (pointer: coarse)'
let thumbs = typeof window !== 'undefined' && matchMedia(TOUCH_ONLY).matches

/** The canvas of the engine brings its own frame, so it gets the plain layout. Its phone and tablet get their own. */
function fit(): FramingLayout {
  const frame = document.querySelector<HTMLElement>('[data-game-frame]')
  const editing = document.documentElement.matches('[data-engine]:not([data-engine-preview])')
  const width = frame?.clientWidth || window.innerWidth
  const height = frame?.clientHeight || window.innerHeight
  const style = getComputedStyle(document.documentElement)
  const inset = (side: string) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0
  return layoutFraming(width, height, {
    editing,
    thumbs,
    // Starts and stops softly.
    bars: bars * bars * (3 - 2 * bars),
    notch: inset('top') + inset('bottom'),
  })
}

export const framing = {
  /** What is on screen right now. */
  layout,
  /** The px on the right that the camera leaves to the phone. Glides towards what `coverTo` asked for. */
  cover,
  coverTo(px: number, now = false) {
    coverGoal = px
    if (now) setCover(px)
  },
  /** The next frame of that. Returns whether the camera has to move. */
  stepCover(seconds: number) {
    const from = untrack(cover)
    if (from === coverGoal) return false
    const next = from + (coverGoal - from) * (1 - Math.exp((-seconds * 1000) / COVER_MS))
    setCover(Math.abs(coverGoal - next) < 0.5 ? coverGoal : next)
    return true
  },
  /** The bars above and below the street. They take a moment, see `stepBars`. */
  barsTo(on: boolean) {
    if (on && !barsGoal) barsWait = BARS_WAIT
    barsGoal = on ? 1 : 0
  },
  /** The next frame of that, or all of it `now`. Returns whether the screen has to be measured again. */
  stepBars(seconds: number, now = false) {
    if (bars === barsGoal || (barsGoal && !now && barsWait-- > 0)) return false
    const step = now ? 1 : (seconds * 1000) / BARS_MS
    bars = barsGoal > bars ? Math.min(barsGoal, bars + step) : Math.max(barsGoal, bars - step)
    return true
  },
  /** Measures the screen again. */
  measure() {
    const next = fit()
    setLayout(next)
    return next
  },
  /** Somebody walks with their thumbs, or stopped to. That changes the pad on a phone, never the street. */
  useThumbs(use: boolean) {
    if (thumbs === use) return
    thumbs = use
    if (untrack(layout)) framing.measure()
  },
}
