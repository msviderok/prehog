// Marker space starts at the scene's top left, with positive Y down and feet at the sprite's bottom center.
type Point = { x: number; y: number }
export type Rect = { x1: number; y1: number; x2: number; y2: number }
export type Collider = { id: string; rect: Rect }
export type SceneFloorConfig = {
  top: number
  bottom: number
  minX: number
  maxX: number
  playerFoot: { halfW: number; halfH: number }
  depthScale: { top: number; bottom: number }
  colliders: Collider[]
}

export function assetFootY(asset: { y: number; height: number; scale: number }, sceneHeight: number) {
  return asset.y + (asset.height * asset.scale * 100) / sceneHeight
}

export function clampToBand(p: Point, cfg: SceneFloorConfig): Point {
  return {
    x: Math.max(cfg.minX, Math.min(cfg.maxX, p.x)),
    y: Math.max(cfg.top, Math.min(cfg.bottom, p.y)),
  }
}

// Sweep the foot center against expanded rectangles. Contact is legal, so the other axis can slide.
function sweep(start: number, end: number, low: number, high: number) {
  if (start <= low) return Math.min(end, low)
  if (start >= high) return Math.max(end, high)
  return end
}

export function resolveMove(from: Point, delta: Point, cfg: SceneFloorConfig): Point {
  const { halfW, halfH } = cfg.playerFoot
  let x = from.x + delta.x
  let y = from.y + delta.y
  for (const { rect } of cfg.colliders) {
    if (from.y > rect.y1 - halfH && from.y < rect.y2 + halfH) {
      x = sweep(from.x, x, rect.x1 - halfW, rect.x2 + halfW)
    }
  }
  x = Math.max(cfg.minX, Math.min(cfg.maxX, x))
  for (const { rect } of cfg.colliders) {
    if (x > rect.x1 - halfW && x < rect.x2 + halfW) {
      y = sweep(from.y, y, rect.y1 - halfH, rect.y2 + halfH)
    }
  }
  return clampToBand({ x, y }, cfg)
}

function depth(y: number, cfg: SceneFloorConfig) {
  return Math.max(0, Math.min(1, (y - cfg.top) / (cfg.bottom - cfg.top)))
}

export function depthScaleAt(y: number, cfg: SceneFloorConfig) {
  return cfg.depthScale.top + depth(y, cfg) * (cfg.depthScale.bottom - cfg.depthScale.top)
}

export function depthOrder(footY: number, cfg: SceneFloorConfig) {
  return Math.round(1000 * depth(footY, cfg))
}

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

export function sceneFootprint(
  px: Rect,
  asset: Point & { scale: number; skew?: number; height?: number },
  scene: { width: number; height: number },
): Rect {
  const { x, y, scale, skew = 0, height = 0 } = asset
  const shift = (row: number) => (row - height / 2) * Math.tan((skew * Math.PI) / 180)
  const dx = (scale * 100) / scene.width
  return {
    x1: x + (px.x1 + Math.min(shift(px.y1), shift(px.y2))) * dx,
    x2: x + (px.x2 + Math.max(shift(px.y1), shift(px.y2))) * dx,
    y1: assetFootY({ y, scale, height: px.y1 }, scene.height),
    y2: assetFootY({ y, scale, height: px.y2 }, scene.height),
  }
}
