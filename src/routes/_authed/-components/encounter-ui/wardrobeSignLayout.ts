export type Spot = readonly [x: number, y: number]

/** Spreads `count` bulbs evenly along a line with corners, from its first point to its last. */
export function along(points: readonly Spot[], count: number): Spot[] {
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i]![0], y - points[i]![1]))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  return Array.from({ length: count }, (_, i) => {
    let rest = count === 1 ? 0 : (total * i) / (count - 1)
    let leg = 0
    while (leg < lengths.length - 1 && rest > lengths[leg]!) rest -= lengths[leg++]!
    const [ax, ay] = points[leg]!
    const [bx, by] = points[leg + 1]!
    const t = lengths[leg] ? rest / lengths[leg]! : 0
    return [ax + (bx - ax) * t, ay + (by - ay) * t] as const
  })
}

/**
 * The slot in the layout is stood up by turning it a quarter. The sign inside must stay readable, so it turns back by
 * the same number of quarters. What is left is the small slant somebody gave it on purpose.
 */
export const quarterTurns = (rotate = 0) => Math.round(rotate / 90)
/** A slot that still lies on its side has no room for a tall sign. */
export const standsUp = (slot: { width?: number; height?: number; rotate?: number }) => {
  const wide = (slot.width ?? 1) >= (slot.height ?? 0)
  return wide === (Math.abs(quarterTurns(slot.rotate)) % 2 === 1)
}

/** Eight tiles, always: the six letters of Closet get a hanger above and a star below. */
export const tiles = (word: string) => {
  const letters = [...word.toUpperCase()]
  return letters.length === 8 ? letters : ['hanger', ...letters, 'star']
}
