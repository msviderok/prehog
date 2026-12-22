import { COMMON_SCENE_HEIGHT } from '@/lib/constants'
import { createSignal, untrack } from 'solid-js'

/**
 * How much of the screen the street gets, and how far away the camera is. Visitors pick one with the switcher.
 * - `a`: Classic. The scene is as tall as the screen, up to 1080px, and floats in the middle beyond that.
 * - `b`: Full street. The camera steps back on phones; sky and road fill whatever is left.
 * - `c`: Split screen. The street in a window in the top half, a handheld console with the controls in the bottom half.
 *   Only on screens that are taller than wide, and the only thing they offer: a wide one has no room to give away.
 */
export type FramingVariant = 'a' | 'b' | 'c'
export type FramingShape = 'narrow' | 'wide'

/** What each shape of screen offers, best first. The first one is what a new visitor gets. */
export const FRAMING_CHOICES = {
  narrow: ['c'],
  wide: ['b', 'a'],
} as const satisfies Record<FramingShape, readonly FramingVariant[]>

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

/** How much of the street there is to see from left to right, at least. */
const STREET = { b: 820, c: 1000 }
/**
 * `frame` is how thick the frame around the street is. `share` goes to the street, always, so that nothing that opens
 * below it can move it. Only on tiny screens it gives way, because the deck never gets less than `controls`.
 */
const SPLIT = { frame: 7, share: 0.52, controls: 236 }
/** From here on a touch screen is a tablet. */
const TABLET_WIDTH = 600
/** On very tall screens the scene grows after all, instead of drowning in sky. */
const MOST_HEIGHT = 1500

/** Only the shape counts, not the pointer: a slim browser tab is as narrow as a phone. */
export const framingShape = (width: number, height: number): FramingShape => (height > width ? 'narrow' : 'wide')

export function layoutFraming(
  chosen: FramingVariant,
  width: number,
  height: number,
  { notch = 0, thumbs = false } = {},
): FramingLayout {
  const shape = framingShape(width, height)
  const variant = shape === 'wide' && chosen === 'c' ? 'b' : chosen
  const pad = thumbs && width < TABLET_WIDTH ? 'stick' : 'cross'
  if (variant === 'a') {
    const scale = Math.min(height / COMMON_SCENE_HEIGHT, 1)
    const sceneHeight = COMMON_SCENE_HEIGHT * scale
    const y = (height - sceneHeight) / 2
    return {
      shape,
      variant,
      frame: 'none',
      pad,
      scale,
      stage: { x: 0, y, width, height: sceneHeight },
      sky: 0,
      road: 0,
    }
  }

  if (variant === 'c') {
    const { frame, share, controls } = SPLIT
    const usable = height - notch
    const stageWidth = width - frame * 2
    const stageHeight = Math.min(usable * share, usable - frame * 2 - controls)
    const scale = Math.min(stageWidth / STREET.c, stageHeight / COMMON_SCENE_HEIGHT)
    const spare = Math.max(0, stageHeight - COMMON_SCENE_HEIGHT * scale)
    return {
      shape,
      variant,
      frame: 'deck',
      pad,
      scale,
      stage: { x: frame, y: frame, width: stageWidth, height: stageHeight },
      sky: spare * 0.72,
      road: spare * 0.28,
    }
  }

  const stage = { x: 0, y: 0, width, height }
  const scale = Math.min(
    height / COMMON_SCENE_HEIGHT,
    width / STREET.b,
    Math.max(1, height / MOST_HEIGHT),
  )
  const spare = Math.max(0, height - COMMON_SCENE_HEIGHT * scale)
  const road = spare * (shape === 'narrow' ? 0.42 : 0.34)
  return { shape, variant, frame: 'none', pad, scale, stage, sky: spare - road, road }
}

/** Each shape remembers its own choice. A tall screen has nothing to choose right now. */
const KEYS = { narrow: 'prehog:framing', wide: 'prehog:framing-wide' } as const satisfies Record<FramingShape, string>

function saved(shape: FramingShape): FramingVariant {
  const choices: readonly FramingVariant[] = FRAMING_CHOICES[shape]
  if (typeof window === 'undefined') return choices[0]!
  try {
    const value = localStorage.getItem(KEYS[shape]) ?? localStorage.getItem(KEYS.narrow)
    return choices.find((variant) => variant === value) ?? choices[0]!
  } catch {
    return choices[0]!
  }
}

const [chosen, setChosen] = createSignal<Record<FramingShape, FramingVariant>>({
  narrow: saved('narrow'),
  wide: saved('wide'),
})
const [layout, setLayout] = createSignal<FramingLayout>()

/** Nothing to point with but fingers. Anybody else gets the thumb controls when they first touch the street. */
export const TOUCH_ONLY = '(hover: none) and (pointer: coarse)'
let thumbs = typeof window !== 'undefined' && matchMedia(TOUCH_ONLY).matches

/** The engine editor brings its own frame, so it always gets the plain layout. */
function fit(): FramingLayout {
  const frame = document.querySelector<HTMLElement>('[data-game-frame]')
  const editing = document.documentElement.hasAttribute('data-engine')
  const width = frame?.clientWidth || window.innerWidth
  const height = frame?.clientHeight || window.innerHeight
  const style = getComputedStyle(document.documentElement)
  const inset = (side: string) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0
  return layoutFraming(editing ? 'a' : untrack(chosen)[framingShape(width, height)], width, height, {
    thumbs,
    notch: inset('top') + inset('bottom'),
  })
}

export const framing = {
  /** What is on screen right now. */
  layout,
  /** The variants this screen can show. With only one there is nothing to switch. */
  choices: (): readonly FramingVariant[] => FRAMING_CHOICES[layout()?.shape ?? 'wide'],
  /** Remembers the choice for screens of this shape. */
  choose(variant: FramingVariant) {
    const shape = layout()?.shape ?? 'wide'
    setChosen((current) => ({ ...current, [shape]: variant }))
    try {
      localStorage.setItem(KEYS[shape], variant)
    } catch {}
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
