type Box = { x: number; y: number; width: number; height: number }
export type Speech = { x: number; y: number; side: 'left' | 'right' | 'top'; tail: number }

const GAP = 16
export const EDGE = 10

export const within = (low: number, value: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)))

/**
 * Where the bubble goes: next to whoever is talking, on the side away from the player, or above them when there is no
 * room. `above` turns that around. All in px from the top left of the visible street. `tail` is how far along its side
 * the bubble points at them.
 */
export function placeSpeech(
  /** `headX` is where the bubble points when it is above them. Otherwise that is their middle. */
  speaker: Box & { headX?: number },
  playerX: number,
  bubble: { width: number; height: number },
  stage: { width: number; height: number },
  /** `gap` is the air between them and a bubble above them. */
  { above = false, gap = GAP } = {},
): Speech {
  const { width, height } = bubble
  const middle = speaker.x + speaker.width / 2
  const head = speaker.y + speaker.height * 0.38
  const maxX = stage.width - width - EDGE
  const maxY = stage.height - height - EDGE

  const away = middle < playerX ? 'left' : 'right'
  const beside = { left: speaker.x - GAP - width, right: speaker.x + speaker.width + GAP }
  const fits = (side: 'left' | 'right') => beside[side] >= EDGE && beside[side] <= maxX
  // Somebody with a name has it over their head. The bubble must not cover that, so either side will do, below it.
  const side = !above || fits(away) ? away : away === 'left' ? 'right' : 'left'
  const fitsAbove = speaker.y - gap - height >= EDGE
  if (!(above && fitsAbove) && fits(side)) {
    const y = within(above ? Math.min(speaker.y, maxY) : EDGE, head - height / 2, maxY)
    return { x: beside[side], y, side, tail: within(24, head - y, height - 24) }
  }
  const pointAt = speaker.headX ?? middle
  const left = within(EDGE, pointAt - width / 2, maxX)
  return {
    x: left,
    y: within(EDGE, speaker.y - gap - height, maxY),
    side: 'top',
    tail: within(28, pointAt - left, width - 28),
  }
}
