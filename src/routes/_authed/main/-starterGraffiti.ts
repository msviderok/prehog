import type { Point, Stroke } from './-savedStrokes'

const INK = '#151515'
const ORANGE = '#F54E00'

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    return { x: Math.round(cx + rx * Math.cos(angle)), y: Math.round(cy + ry * Math.sin(angle)) }
  })

const line = (...points: [number, number][]): Point[] => points.map(([x, y]) => ({ x, y }))

/** The spines: a zigzag that follows the back, from the forehead round to the tail. */
const SPINES: Point[] = arc(250, 330, 92, 80, -62, -196, 16).map((point, i) => {
  if (i % 2 === 0) return point
  return { x: Math.round(250 + (point.x - 250) * 1.27), y: Math.round(330 + (point.y - 330) * 1.27) }
})

/**
 * What the wall looks like before anybody has drawn on it: a tiny hog saying hi. Ordinary strokes, in the format the
 * drawboard saves, so they can be drawn over, erased, undone and cleared. In drawboard units, 1094 by 516.
 */
export const starterGraffiti = (): Stroke[] =>
  (
    [
      ['spines', INK, 8, SPINES],
      ['face', INK, 8, [...line([293, 259], [318, 270], [340, 294], [366, 322], [388, 340]), ...line([370, 358], [346, 368])]],
      ['belly', INK, 8, line([161, 352], [168, 376], [196, 388], [250, 392], [306, 388], [334, 378], [346, 368])],
      ['nose', INK, 15, line([388, 339])],
      ['eye', INK, 12, line([330, 316])],
      ['ear', INK, 6, arc(296, 288, 13, 14, 100, 330, 8)],
      ['smile', INK, 6, line([332, 346], [342, 352], [354, 348])],
      ['foot-1', INK, 8, line([208, 390], [206, 408], [222, 409])],
      ['foot-2', INK, 8, line([292, 390], [290, 408], [306, 409])],
      ['h-stem', ORANGE, 15, line([478, 168], [474, 220], [472, 290])],
      ['h-arch', ORANGE, 15, line([473, 262], [488, 238], [508, 232], [522, 246], [524, 268], [523, 291])],
      ['i-stem', ORANGE, 15, line([562, 236], [560, 262], [560, 290])],
      ['i-dot', ORANGE, 15, line([564, 198])],
      ['bang-stem', ORANGE, 15, line([608, 164], [604, 210], [600, 252])],
      ['bang-dot', ORANGE, 15, line([598, 288])],
    ] satisfies [string, string, number, Point[]][]
  ).map(([id, color, size, points]) => ({ id: `starter_${id}`, color, size, points }))
