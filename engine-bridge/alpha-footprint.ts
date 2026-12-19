import type { Rect } from './layout-types.ts'

// Pixel rectangles use exclusive right/bottom edges, just like scene hitboxes.
export function alphaFootprint(
  alphaRows: ArrayLike<number>[],
  w: number,
  h: number,
  sliceRatio = 0.2,
  threshold = 32,
): Rect {
  const opaque = (y: number) => {
    for (let x = 0; x < w; x++) if (alphaRows[y]![x]! > threshold) return true
    return false
  }
  let top = 0,
    y2 = h
  while (top < h && !opaque(top)) top++
  if (top === h) throw new Error('Floor sprite is transparent')
  while (!opaque(y2 - 1)) y2--
  const start = y2 - Math.ceil((y2 - top) * sliceRatio)
  let x1 = w,
    y1 = y2,
    x2 = 0
  for (let y = start; y < y2; y++) {
    for (let x = 0; x < w; x++) {
      if (alphaRows[y]![x]! <= threshold) continue
      x1 = Math.min(x1, x)
      x2 = Math.max(x2, x + 1)
      y1 = Math.min(y1, y)
    }
  }
  return { x1, y1, x2, y2 }
}
