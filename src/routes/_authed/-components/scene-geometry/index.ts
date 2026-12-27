import { SCENE } from '../../../../lib/constants'

import {
  obstacleRect,
  type AssetElement,
  type Layout,
  type Perspective,
  type Point,
  type Rect,
} from '../../../../../engine-bridge/layout-types'
export type {
  AssetElement,
  EncounterElement,
  FloorEdges,
  Layout,
  Perspective,
  Point,
  Rect,
} from '../../../../../engine-bridge/layout-types'

/** `contact` bounds only the lowest pixels, where the sprite touches the ground. Uploads don't have it. */
export type SpriteFootprint = { width: number; height: number; rect: Rect; contact?: Rect }
export type SpriteFootprints = Record<string, Record<string, SpriteFootprint>>
export type SceneGeometry = {
  spawn(): Point
  move(from: Point, delta: Point): Point
  depth(y: number): { scale: number; order: number; t: number }
  footBox(p: Point): Rect
  footprint(id: string): Rect | null
  assetFootY(asset: AssetElement, size: { width: number; height: number }): number
}

type SceneDepth = { footY: number; worldUnitY: number } | { index: number; active?: boolean }

export function zFor(depth: SceneDepth): number {
  if ('footY' in depth) return depth.footY * depth.worldUnitY
  return (depth.active ? -50000 : -100000) + depth.index
}

export const PLAYER_FOOT_PX = { halfW: 38.4, halfH: 16.2 }

export function sceneGeometry(layout: Layout, perspective: Perspective, footprints: SpriteFootprints): SceneGeometry {
  const { width, height } = SCENE[layout.scene]
  const { left, right, top, bottom } = layout.floor
  const halfW = (PLAYER_FOOT_PX.halfW * 100) / width
  const halfH = (PLAYER_FOOT_PX.halfH * 100) / height
  const { far, near } = perspective
  const boxes = new Map<string, Rect>()
  const obstacles: Rect[] = []
  for (const asset of layout.elements) {
    if (asset.kind === 'obstacle') obstacles.push(obstacleRect(asset))
    if (asset.kind !== 'asset' || asset.disabled || !asset.obstacle) continue
    if (asset.obstacle.box === 'drawn') {
      obstacles.push(asset.obstacle.rect)
      continue
    }
    const sprite = spriteFor(footprints, asset)
    if (!sprite) continue
    const box = sceneFootprint(sprite, asset, { width, height })
    boxes.set(asset.id, box)
    obstacles.push(box)
  }

  const clampToEdges = ({ x, y }: Point): Point => ({
    x: Math.max(left, Math.min(right, x)),
    y: Math.max(top, Math.min(bottom, y)),
  })

  return {
    spawn: () => clampToEdges(layout.spawn),
    move(from, delta) {
      let x = from.x + delta.x
      let y = from.y + delta.y
      for (const rect of obstacles) {
        if (from.y > rect.y1 - halfH && from.y < rect.y2 + halfH) x = sweep(from.x, x, rect.x1 - halfW, rect.x2 + halfW)
      }
      x = Math.max(left, Math.min(right, x))
      for (const rect of obstacles) {
        if (x > rect.x1 - halfW && x < rect.x2 + halfW) y = sweep(from.y, y, rect.y1 - halfH, rect.y2 + halfH)
      }
      return clampToEdges({ x, y })
    },
    depth(y) {
      const rawT = bottom === top ? 1 : (y - top) / (bottom - top)
      const scale = bottom === top ? near.scale : far.scale + rawT * (near.scale - far.scale)
      return {
        scale: Math.max(0.5, Math.min(1.5, scale)),
        order: 1 + Math.round(y * 1000),
        t: Math.max(0, Math.min(1, rawT)),
      }
    },
    footBox({ x, y }) {
      return { x1: x - halfW, x2: x + halfW, y1: y - halfH, y2: y + halfH }
    },
    footprint: (id) => boxes.get(id) ?? null,
    assetFootY(asset, size) {
      const sprite = spriteFor(footprints, asset)
      return sceneFootprint(
        sprite ?? {
          ...size,
          rect: { x1: 0, y1: 0, x2: size.width, y2: size.height },
        },
        asset,
        { width, height },
      ).y2
    },
  }
}

// Sweep the foot center against expanded rectangles. Contact is legal, so the other axis can slide.
function sweep(start: number, end: number, low: number, high: number) {
  if (start <= low) return Math.min(end, low)
  if (start >= high) return Math.max(end, high)
  return end
}

export function sceneFootprint(
  sprite: SpriteFootprint,
  asset: AssetElement,
  scene: { width: number; height: number },
): Rect {
  const placedWidth = (asset.width ?? sprite.width) * asset.scale
  const placedHeight = (asset.height ?? sprite.height) * asset.scale
  const radians = (Math.PI / 180) * (asset.rotate ?? 0)
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const skew = Math.tan((Math.PI / 180) * (asset.skew ?? 0))
  const { x1, x2, y1, y2 } = sprite.rect
  const corners = [
    [x1, y1],
    [x1, y2],
    [x2, y1],
    [x2, y2],
  ].map(([px, py]) => {
    const dy = (py! / sprite.height - 0.5) * placedHeight * (asset.stretchY ?? 1)
    const dx = (px! / sprite.width - 0.5) * placedWidth * (asset.flipX ? -1 : 1) + dy * skew
    return {
      x: asset.x + ((placedWidth / 2 + dx * cos - dy * sin) * 100) / scene.width,
      y: asset.y + ((placedHeight / 2 + dx * sin + dy * cos) * 100) / scene.height,
    }
  })
  return {
    x1: Math.min(...corners.map(({ x }) => x)),
    x2: Math.max(...corners.map(({ x }) => x)),
    y1: Math.min(...corners.map(({ y }) => y)),
    y2: Math.max(...corners.map(({ y }) => y)),
  }
}

// Uploaded itch.io images carry the footprint computed in the engine at upload time.
function spriteFor(footprints: SpriteFootprints, asset: AssetElement): SpriteFootprint | undefined {
  const { upload } = asset
  if (upload) return { width: upload.width, height: upload.height, rect: upload.footprint }
  return footprints[asset.routeId]?.[asset.asset]
}
