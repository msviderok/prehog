type Box = { x: number; y: number; width: number; height: number }
export type Speech = { x: number; y: number; side: 'left' | 'right' | 'top'; tail: number }

const GAP = 16
const EDGE = 10

const within = (low: number, value: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)))

/**
 * Where the bubble goes: next to whoever is talking, on the side away from the player, or above them when there is no
 * room. All in px from the top left of the visible street. `tail` is how far along its side the bubble points at them.
 */
export function placeSpeech(
  speaker: Box,
  playerX: number,
  bubble: { width: number; height: number },
  stage: { width: number; height: number },
): Speech {
  const { width, height } = bubble
  const middle = speaker.x + speaker.width / 2
  const head = speaker.y + speaker.height * 0.38
  const maxX = stage.width - width - EDGE
  const maxY = stage.height - height - EDGE

  const side = middle < playerX ? 'left' : 'right'
  const x = side === 'left' ? speaker.x - GAP - width : speaker.x + speaker.width + GAP
  if (x >= EDGE && x <= maxX) {
    const y = within(EDGE, head - height / 2, maxY)
    return { x, y, side, tail: within(24, head - y, height - 24) }
  }
  const above = within(EDGE, middle - width / 2, maxX)
  return {
    x: above,
    y: within(EDGE, speaker.y - GAP - height, maxY),
    side: 'top',
    tail: within(28, middle - above, width - 28),
  }
}
