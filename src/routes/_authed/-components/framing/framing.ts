import { COMMON_SCENE_HEIGHT } from '@/lib/constants'
import { createSignal } from 'solid-js'

/**
 * How much of the screen the street gets, and how far away the camera is. Visitors pick one with the switcher.
 * - `a`: Classic. The scene is as tall as the screen, up to 1080px, and floats in the middle beyond that.
 * - `b`: Full street. The camera steps back on phones; sky and road fill whatever is left.
 * - `c`: Framed window. The street behind a frame, with the controls below it instead of on top of it.
 *   Only on screens that are taller than wide: a wide one has no room to give away below the street.
 */
export type FramingVariant = 'a' | 'b' | 'c'
export type FramingShape = 'narrow' | 'wide'

/** What each shape of screen offers, best first. The first one is what a new visitor gets. */
export const FRAMING_CHOICES = {
  narrow: ['c', 'b', 'a'],
  wide: ['b', 'a'],
} as const satisfies Record<FramingShape, readonly FramingVariant[]>

export interface FramingLayout {
  shape: FramingShape
  variant: FramingVariant
  /** `deck` puts a frame around the street and the controls below it. */
  frame: 'none' | 'deck'
  scale: number
  /** The part of the screen that shows the street, in CSS px. */
  stage: { x: number; y: number; width: number; height: number }
  /** Sky above the scene and road below it, inside the stage, in CSS px. */
  sky: number
  road: number
}

const STREET_ON_A_PHONE = { b: 820, c: 1000 }
/** The frame around the street in `c`. `map` is the strip with the little street, `controls` holds the thumbs. */
const DECK = { side: 11, top: 12, map: 58, controls: 176, controlsWithoutTouch: 46 }
/** The street never gets more sky and road than this, however tall the screen is. The thumbs get the rest. */
const TALLEST_STAGE = 1.7
/** On very tall screens the scene grows after all, instead of drowning in sky. */
const MOST_HEIGHT = 1500

/** Only the shape counts, not the pointer: a slim browser tab is as narrow as a phone. */
export const framingShape = (width: number, height: number): FramingShape => (height > width ? 'narrow' : 'wide')

export function layoutFraming(
  chosen: FramingVariant,
  width: number,
  height: number,
  { touch = true, notch = 0 } = {},
): FramingLayout {
  const shape = framingShape(width, height)
  const variant = shape === 'wide' && chosen === 'c' ? 'b' : chosen
  if (variant === 'a') {
    const scale = Math.min(height / COMMON_SCENE_HEIGHT, 1)
    const sceneHeight = COMMON_SCENE_HEIGHT * scale
    const y = (height - sceneHeight) / 2
    return { shape, variant, frame: 'none', scale, stage: { x: 0, y, width, height: sceneHeight }, sky: 0, road: 0 }
  }

  if (variant === 'c') {
    const stageWidth = width - DECK.side * 2
    const room = height - notch - DECK.top - DECK.map - (touch ? DECK.controls : DECK.controlsWithoutTouch)
    const scale = Math.min(stageWidth / STREET_ON_A_PHONE.c, room / COMMON_SCENE_HEIGHT)
    const sceneHeight = COMMON_SCENE_HEIGHT * scale
    const stageHeight = Math.min(room, sceneHeight * TALLEST_STAGE)
    const spare = Math.max(0, stageHeight - sceneHeight)
    return {
      shape,
      variant,
      frame: 'deck',
      scale,
      stage: { x: DECK.side, y: DECK.top, width: stageWidth, height: stageHeight },
      sky: spare * 0.72,
      road: spare * 0.28,
    }
  }

  const stage = { x: 0, y: 0, width, height }
  const scale = Math.min(
    height / COMMON_SCENE_HEIGHT,
    width / STREET_ON_A_PHONE.b,
    Math.max(1, height / MOST_HEIGHT),
  )
  const spare = Math.max(0, height - COMMON_SCENE_HEIGHT * scale)
  const road = spare * (shape === 'narrow' ? 0.42 : 0.34)
  return { shape, variant, frame: 'none', scale, stage, sky: spare - road, road }
}

/** Each shape remembers its own choice, so turning a phone doesn't lose the framed window. */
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

export const framing = {
  /** What is on screen right now. */
  layout,
  /** The variants this screen can show. */
  choices: (): readonly FramingVariant[] => FRAMING_CHOICES[layout()?.shape ?? 'wide'],
  /** Remembers the choice for screens of this shape. */
  choose(variant: FramingVariant) {
    const shape = layout()?.shape ?? 'wide'
    setChosen((current) => ({ ...current, [shape]: variant }))
    try {
      localStorage.setItem(KEYS[shape], variant)
    } catch {}
  },
  /** Measures the screen again. The engine editor brings its own frame, so it always gets the plain layout. */
  measure() {
    const frame = document.querySelector<HTMLElement>('[data-game-frame]')
    const editing = document.documentElement.hasAttribute('data-engine')
    const width = frame?.clientWidth || window.innerWidth
    const height = frame?.clientHeight || window.innerHeight
    const style = getComputedStyle(document.documentElement)
    const inset = (side: string) => Number.parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0
    const next = layoutFraming(editing ? 'a' : chosen()[framingShape(width, height)], width, height, {
      touch: matchMedia('(any-pointer: coarse)').matches,
      notch: inset('top') + inset('bottom'),
    })
    setLayout(next)
    return next
  },
}
