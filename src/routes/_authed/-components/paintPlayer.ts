import { PLAYER_FOOT_PX, zFor, type Point, type SceneGeometry } from './scene-geometry'

type PaintTarget = { style: Pick<CSSStyleDeclaration, 'setProperty'> }

export function paintPlayer(
  element: PaintTarget | undefined,
  slot: PaintTarget | undefined,
  point: Point,
  tx: string,
  scene: { worldUnitY: number; playerHalfHeight: number; geometry: SceneGeometry },
) {
  const { worldUnitY, playerHalfHeight, geometry } = scene
  const { scale, order } = geometry.depth(point.y)
  element?.style.setProperty('--tx', tx)
  element?.style.setProperty('--ty', `calc(${(point.y - playerHalfHeight) * worldUnitY}px - var(--hop-lift, 0px))`)
  element?.style.setProperty('--foot-align-y', `${PLAYER_FOOT_PX.halfH}px`)
  slot?.style.setProperty('--foot-origin', `${tx} ${point.y * worldUnitY}px`)
  slot?.style.setProperty('--depth-scale', String(scale))
  slot?.style.setProperty('--depth', String(order))
  slot?.style.setProperty('--depth-z', `${zFor({ footY: point.y, worldUnitY })}px`)
}
