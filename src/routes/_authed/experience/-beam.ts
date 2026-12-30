type Point = { x: number; y: number }

/** Where the code is on the paper, in px of the scene. */
const CODE = { left: 6, top: 6, right: 67, bottom: 68 }
/** Closer than this the light would come out of the middle of the code. */
const TOO_CLOSE = 12
/** The hedgehog itself is in front of the code, and the light would go over its face. */
const IN_THE_WAY = 60

/**
 * The far side of the light from the phone, from one edge of it to the other. It covers all of the code from wherever
 * the hedgehog stands. `undefined` when the phone or its owner, whose middle is at `hogX`, is right in front of
 * the code and there is no beam to see.
 */
export function beamFrom({ x, y }: Point, hogX = x): Point[] | undefined {
  const { left, top, right, bottom } = CODE
  if (Math.abs(hogX - (left + right) / 2) < IN_THE_WAY) return undefined
  if (x > left - TOO_CLOSE && x < right + TOO_CLOSE && y > top - TOO_CLOSE && y < bottom + TOO_CLOSE) return undefined
  const middle = Math.atan2((top + bottom) / 2 - y, (left + right) / 2 - x)
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ]
  const angles = corners.map((corner) => {
    const angle = Math.atan2(corner.y - y, corner.x - x) - middle
    return Math.atan2(Math.sin(angle), Math.cos(angle))
  })
  // Clockwise around the code, the side away from the phone is between its outermost corners.
  const first = angles.indexOf(Math.min(...angles))
  const last = angles.indexOf(Math.max(...angles))
  const count = ((last - first + 4) % 4) + 1
  return Array.from({ length: count }, (_, step) => corners[(first + step) % 4]!)
}
