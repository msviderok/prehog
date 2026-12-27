import { assets, type RouteAsset } from '@/routeAssets.gen'
import { createEffect, createMemo, createSignal, on, onCleanup, Show } from 'solid-js'
import { maskFor, propsInFront, type Prop } from './behindProps'
import { useGlobalState } from './GlobalStateContext'
import { introGuide } from './introGuide'
import { mirrored, silhouetteSheet } from './spriteCutouts'

const catalog: Record<string, Record<string, RouteAsset>> = assets

/**
 * The part of the player that a prop hides, drawn as an outline on top of the prop. It lives inside the player, so it
 * walks, hops and animates along. Positions come from the layout; nothing on the page is measured.
 */
export function PlayerBehind() {
  const { gameState, player, interaction } = useGlobalState()

  const staticProps = createMemo(() => {
    const layout = gameState.renderedLayout()?.layout.snapshot
    if (!layout) return []
    const { worldUnitX, worldUnitY, geometry } = gameState.scene(layout.scene).static
    return layout.elements.flatMap((element) => {
      if (element.kind !== 'asset' || element.plane !== 'floor' || element.disabled) return []
      // A mask can't follow these.
      if (element.rotate || element.skew || element.stretchY || element.repeat || element.tile) return []
      // Only a part of the picture is painted, see `application/-site/cuts.ts`.
      if (element.behaviour?.startsWith('cut:')) return []
      const image = element.upload
        ? { src: element.upload.url, size: element.upload }
        : catalog[element.routeId]?.[element.asset]
      if (!image) return []
      return {
        isHawg: layout.scene === 'main' && (element.behaviour ?? element.id) === 'experience',
        prop: {
          src: image.src,
          flipX: !!element.flipX,
          x: element.x * worldUnitX,
          y: element.y * worldUnitY,
          width: (element.width ?? image.size.width) * element.scale,
          height: (element.height ?? image.size.height) * element.scale,
          footY: (element.depthY ?? geometry.assetFootY(element, image.size)) * worldUnitY,
        } satisfies Prop,
      }
    })
  })

  const props = createMemo((): Prop[] => {
    const walk = introGuide.hawgWalk()
    return staticProps().map(({ isHawg, prop }) =>
      isHawg && walk ? { ...prop, x: prop.x + walk.dx, flipX: walk.flipX } : prop,
    )
  })

  const foot = () => {
    const { worldUnitX, worldUnitY, geometry } = gameState.scene().static
    const { x, y } = player.floorPosition()
    return { x: x * worldUnitX, y: y * worldUnitY, scale: geometry.depth(y).scale }
  }
  // Stays the same list while the player keeps walking behind the same props, so only the mask moves.
  const inFront = createMemo(
    () => {
      if (interaction.isActive() || !props().length) return []
      const at = foot()
      return propsInFront(props(), at, at.scale)
    },
    [] as Prop[],
    { equals: (a, b) => a.length === b.length && a.every((prop, i) => prop === b[i]) },
  )

  return (
    <Show when={inFront().length > 0}>
      <Silhouette props={inFront()} foot={foot()} />
    </Show>
  )
}

function Silhouette(props: { props: readonly Prop[]; foot: { x: number; y: number; scale: number } }) {
  const { player } = useGlobalState()
  const [sheet, setSheet] = createSignal<string>()
  const [images, setImages] = createSignal<readonly string[]>([])

  createEffect(
    on([player.skin, player.action], () => {
      if (!player.ref) return
      const src = /url\("(.+?)"\)/.exec(getComputedStyle(player.ref).backgroundImage)?.[1]
      if (!src) return
      let stale = false
      onCleanup(() => (stale = true))
      void silhouetteSheet(src).then(
        (url) => !stale && setSheet(url),
        (error: unknown) => console.warn('Could not draw the silhouette', error),
      )
    }),
  )
  createEffect(() => {
    let stale = false
    onCleanup(() => (stale = true))
    void Promise.all(props.props.map((prop) => (prop.flipX ? mirrored(prop.src) : prop.src))).then(
      (urls) => !stale && setImages(urls),
      (error: unknown) => console.warn('Could not mirror a prop', error),
    )
  })

  const masks = createMemo(() => props.props.map((prop) => maskFor(prop, props.foot, props.foot.scale)))

  return (
    <Show when={sheet() && images().length === props.props.length}>
      <div
        class="player-behind"
        aria-hidden="true"
        style={{
          'mask-image': images()
            .map((src) => `url("${src}")`)
            .join(', '),
          'mask-size': masks()
            .map(({ width, height }) => `${width}px ${height}px`)
            .join(', '),
          'mask-position': masks()
            .map(({ x, y }) => `${x}px calc(${y}px - var(--skin-foot-pad) + var(--hop-lift, 0px))`)
            .join(', '),
        }}
      >
        <div style={{ 'background-image': `url("${sheet()}")` }} />
      </div>
    </Show>
  )
}
