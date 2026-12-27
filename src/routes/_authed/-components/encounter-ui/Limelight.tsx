import { assets, type RouteAsset } from '@/routeAssets.gen'
import { createMemo, createUniqueId, For, Show } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { introGuide, type Pool } from '../introGuide'
import { useSceneContext } from '../Scene.context'
import { zFor, type AssetElement, type Layout } from '../scene-geometry'
import outlinesJson from '../scene-geometry/outlines.gen.json'
import type { BehaviourRegistry } from '../sceneRegistry'
import './limelight.css'

const catalog: Record<string, Record<string, RouteAsset>> = assets
const outlines: Record<string, Record<string, string>> = outlinesJson

/** Above everything painted on the street's back wall, behind everyone standing on the pavement. */
const CURTAIN = 10000
/** Where a piece of the back wall goes while the light is on it: in front of the curtain. */
export const inTheLight = (index: number) => zFor({ index: CURTAIN + 1 + index, active: true })
/** Light that falls on the darkness itself, behind everybody on the pavement. */
export const ON_THE_CURTAIN = zFor({ index: CURTAIN + 0.5, active: true })

/** The silhouette of a whole picture, if `scripts/trace-outlines.mjs` knows it. Uploads don't have one. */
export const outlineOf = (element: AssetElement) =>
  element.upload ? undefined : outlines[element.routeId]?.[element.asset]

/** While the player is at an encounter the street goes dark, except for what the encounter is about. */
export function useLimelight() {
  const { gameState, popover } = useGlobalState()
  const sceneName = useSceneContext()
  const { nodes } = gameState.scene(sceneName)
  return createMemo(() => {
    if (sceneName === 'main' && introGuide.night()) return true
    const id = popover.activeNodeId()
    if (!id || !nodes.get(id)?.collided()) return false
    // Hawg's light is on for as long as he asks. Once he has his answer it is day again, also on his marker.
    return gameState.encounters(sceneName).find((point) => point.id === id)?.encounter !== 'intro'
  })
}

/** Darkens the back wall. Everything on the pavement stands in front of it and darkens itself, see the CSS. */
export function Limelight() {
  const sceneName = useSceneContext()
  return (
    <div
      class="limelight"
      style={{
        '--z': `${zFor({ index: CURTAIN, active: true })}px`,
        mask: sceneName === 'main' ? holes(Object.values(introGuide.pools())) : undefined,
      }}
      aria-hidden="true"
    />
  )
}

/** How far the darkness reaches over the edge of the scene, see `.limelight`. */
const OVER = 400
/** Every shop that is on is a hole in the darkness. It opens up while it comes on. */
function holes(pools: readonly Pool[]) {
  const on = pools.filter(({ light }) => light > 0)
  if (!on.length) return undefined
  return on
    .map(({ x, width, light }) => {
      const open = 0.35 + 0.65 * light
      const size = `${Math.round((width / 2) * open)}px ${Math.round(810 * open)}px`
      const rest = `rgb(0 0 0 / ${(1 - light).toFixed(3)})`
      return `radial-gradient(${size} at ${Math.round(x + OVER)}px ${594 + OVER}px, ${rest} 62%, #000) intersect`
    })
    .join(', ')
}

/** The glowing edge of whatever the light is on. `scale` keeps it equally thick on every picture. */
export function OutlineLines(props: { d: string; scale: number; on: boolean }) {
  return (
    <g class="outline-lines" data-on={props.on ? '' : undefined} style={{ '--k': 1 / props.scale }}>
      <path class="glow" d={props.d} />
      <path class="line" d={props.d} />
    </g>
  )
}

/** Lies behind the picture it belongs to, so only its outer half is visible. */
export function AssetOutline(props: { d: string; element: AssetElement; size: RouteAsset['size']; on: boolean }) {
  return (
    <svg
      class="asset-outline"
      viewBox={`0 0 ${props.size.width} ${props.size.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <OutlineLines d={props.d} scale={props.element.scale ?? 1} on={props.on} />
    </svg>
  )
}

/** Shopkeepers are painted into their shops. The light cuts them out of the dark picture. */
export function PaintedSpeakers(props: {
  elements: readonly Layout['elements'][number][]
  behaviours?: BehaviourRegistry
}) {
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const { nodes } = gameState.scene(sceneName)
  const painted = createMemo(() =>
    props.elements.flatMap((element, index) => {
      if (element.kind !== 'asset' || element.disabled || element.upload) return []
      const behaviour = props.behaviours?.[element.behaviour ?? element.id]
      const image = catalog[element.routeId]?.[element.asset]
      const outline = behaviour?.speaker?.outline
      return image && outline ? [{ element, index, image, outline, encounter: behaviour.encounter }] : []
    }),
  )
  return (
    <For each={painted()}>
      {({ element, index, image, outline, encounter }) => {
        const id = createUniqueId()
        const { width, height } = image.size
        const scale = element.scale ?? 1
        const on = () =>
          gameState
            .encounters(sceneName)
            .some((point) => point.encounter === encounter && nodes.get(point.id)?.collided())
        return (
          <svg
            class="painted-speaker"
            data-on={on() ? '' : undefined}
            style={{
              '--x': element.x,
              '--y': element.y,
              // Right in front of their shop, which may be in the light itself.
              '--z': `${inTheLight(index + 0.5)}px`,
              width: `${(element.width ?? width) * scale}px`,
              height: `${(element.height ?? height) * scale}px`,
            }}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <clipPath id={id}>
              <path d={outline} />
            </clipPath>
            <g transform={element.flipX ? `translate(${width} 0) scale(-1 1)` : undefined}>
              <OutlineLines d={outline} scale={scale} on={on()} />
              <image href={image.src} width={width} height={height} clip-path={`url(#${id})`} />
            </g>
          </svg>
        )
      }}
    </For>
  )
}
