import { EVENT_MARKER_SIZE, PLAYER_HITBOX_SIZE, SCENE } from '../../src/lib/constants'
import type { EncounterElement, Layout, Point } from '../../engine-bridge/layout-types'

export function floorEdges(scene: Layout['scene'], top: number, bottom = top): Layout['floor'] {
  const left = (PLAYER_HITBOX_SIZE.width * 50) / SCENE[scene].width
  return { left, right: 100 - left, top, bottom }
}

export function encounter(scene: Layout['scene'], key: string, { x, y }: Point): EncounterElement {
  const { width, height } = SCENE[scene]
  const radiusX = (EVENT_MARKER_SIZE.width * 100) / width
  const radiusY = (EVENT_MARKER_SIZE.height * 100) / height
  return {
    kind: 'encounter',
    id: `encounter-${key}`,
    encounter: key,
    x,
    y,
    trigger: { x1: x - radiusX, x2: x + radiusX, y1: y - radiusY, y2: y + radiusY },
  }
}

export function levelLayout(scene: Layout['scene'], playerInitialX: number, playerInitialY: number, elements: Layout['elements']): Layout {
  const { height } = SCENE[scene]
  const footY = playerInitialY + (PLAYER_HITBOX_SIZE.height * 50) / height
  const floor = floorEdges(scene, footY)
  return { scene, floor, spawn: { x: Math.max(floor.left, Math.min(playerInitialX, floor.right)), y: footY }, elements }
}
