import { SCENE } from '@/lib/constants'
import type { Layout } from '../../-components/scene-geometry'

const { width: W, height: H } = SCENE.application
/** In scene px. */
export type Shift = { dx?: number; dy?: number }

/** Moves an element of the layout, with everything that belongs to it. */
export function shifted<E extends Layout['elements'][number]>(element: E, { dx = 0, dy = 0 }: Shift): E {
  const x = (dx * 100) / W
  const y = (dy * 100) / H
  const rect = (r: { x1: number; x2: number; y1: number; y2: number }) => ({
    x1: r.x1 + x,
    x2: r.x2 + x,
    y1: r.y1 + y,
    y2: r.y2 + y,
  })
  const next = { ...element, x: element.x + x, y: element.y + y }
  if (next.kind === 'encounter') next.trigger = rect(next.trigger)
  else if (next.kind === 'asset') {
    if (next.depthY !== undefined) next.depthY += y
    if (next.obstacle?.box === 'drawn') next.obstacle = { ...next.obstacle, rect: rect(next.obstacle.rect) }
  }
  return next
}
