import { createPolygonClipPath } from '@/lib/utils'
import { api } from '@/convex/api'
import { boot } from '@/lib/boot'
import { assets, type Assets, type RouteAsset } from '@/routeAssets.gen'
import { cn } from 'cn'
import { createEffect, createMemo, For, on, onMount, Show, untrack, type JSX } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { useQuery } from 'convex-solidjs'
import { Asset } from './Asset'
import { useGlobalState } from './GlobalStateContext'
import { introGuide } from './introGuide'
import { Player } from './Player'
import { SceneContext, useSceneContext } from './Scene.context'
import { Beyond } from './framing/Beyond'
import { AssetOutline, inTheLight, Limelight, outlineOf, PaintedSpeakers, useLimelight } from './encounter-ui/Limelight'
import { EncounterUiLayer } from './encounter-ui/EncounterUi.layer'
import { DialogLayer } from './interactive-layer/Dialog.layer'
import { MarkersLayer } from './interactive-layer/Markers.layer'
import { PopoverLayer } from './interactive-layer/Popover.layer'
import {
  zFor,
  type AssetElement,
  type EncounterElement,
  type Layout as SceneLayout,
  type SpriteFootprints,
} from './scene-geometry'
import { castsShadow } from '../../../../engine-bridge/asset-shadow'
import { assetShadow } from './scene-geometry/assetShadow'
import footprintsJson from './scene-geometry/footprints.gen.json'
import { withHelperPieces } from './helperPieces'
import type { SceneRevisions } from './liveScene'
import { warnMissingEncounter, type BehaviourRegistry, type EncounterRegistry } from './sceneRegistry'
import { SlotLayer } from './interactive-layer/Slot.layer'

export function Root(props: { scene: CurrentScene; children: JSX.Element }) {
  const { scene, interaction, player } = useGlobalState()
  createEffect(on([player.skin, player.hat], () => requestAnimationFrame(() => void boot.rememberOutfit())))
  // Two frames, so the street is painted before the loading screen starts to lift.
  onMount(() => requestAnimationFrame(() => requestAnimationFrame(() => boot.finish())))
  return (
    <SceneContext.Provider value={props.scene}>
      <div
        data-viewport
        class="relative box-content h-(--stage-height) w-min max-w-(--stage-width) overflow-hidden [view-transition-name:scene]"
      >
        <div
          data-scaled-box
          class="relative top-(--scene-sky) z-1 box-content h-(--real-scene-height) w-(--real-scene-width)"
        >
          <div
            data-scrollable-scene
            class="h-(--original-scene-height) w-(--original-scene-width) origin-top-left scale-(--scale)"
          >
            <div data-scene ref={(el) => (scene.ref = el)} class="relative z-1 size-full">
              <Beyond scene={props.scene} />
              {props.children}
            </div>
          </div>
        </div>

        <div
          data-dialog-slot
          class={cn(
            'fixed top-[calc((100%-var(--real-scene-height))/2)] left-0 z-0 flex h-(--real-scene-height) w-full items-center justify-center',
            interaction.isActive() && 'z-1',
          )}
        >
          <div ref={scene.setViewportRef} class="scale-(--scale)" />
        </div>
      </div>
    </SceneContext.Provider>
  )
}

export function Elements(props: { children: JSX.Element; limelight?: boolean }) {
  const { scene } = useGlobalState()
  return (
    <div
      ref={(el) => (scene.elementsContainerRef = el)}
      class="pass-pointer absolute top-0 left-0 z-2 size-[inherit] transform-3d"
      data-scene-elements
      data-limelight={props.limelight ? '' : undefined}
    >
      {props.children}
    </div>
  )
}

export function Layout(props: {
  revisions: SceneRevisions
  encounters: EncounterRegistry
  behaviours?: BehaviourRegistry
  children?: JSX.Element
  backdropContent?: JSX.Element
  showPopovers?: boolean
  /** What a scene's story does to the layout for a while. The engine edits the layout without it. */
  arrange?: (layout: SceneLayout) => SceneLayout
}) {
  const { gameState, scene } = useGlobalState()
  const sceneName = useSceneContext()
  const liveLayout = useQuery(api.layoutPublishing.live, { key: sceneName }, { initialData: props.revisions.layout })
  const livePerspective = useQuery(
    api.layoutPublishing.live,
    { key: 'perspective' },
    { initialData: props.revisions.perspective },
  )
  const revisions = createMemo((): SceneRevisions => {
    const layout = liveLayout.data()
    const perspective = livePerspective.data()
    const current =
      layout && 'scene' in layout.snapshot
        ? { revision: layout.revision, snapshot: withHelperPieces(layout.snapshot) }
        : props.revisions.layout
    return gameState.withLayoutPreview({
      layout: props.arrange ? { ...current, snapshot: props.arrange(current.snapshot) } : current,
      perspective:
        perspective && 'far' in perspective.snapshot
          ? { revision: perspective.revision, snapshot: perspective.snapshot }
          : props.revisions.perspective,
    })
  })
  gameState.setRevisions(untrack(revisions))
  gameState.registerLayout(sceneName, {
    encounters: Object.keys(props.encounters),
    behaviours: Object.keys(props.behaviours ?? {}),
  })
  createEffect(() => {
    const next = revisions()
    untrack(() => gameState.setRevisions(next))
  })

  const elements = createMemo(
    () => new Map(revisions().layout.snapshot.elements.map((element) => [element.id, element])),
  )
  const encounterIds = createMemo(() =>
    [...elements().values()].filter((element) => element.kind === 'encounter').map(({ id }) => id),
  )
  const assetIds = createMemo(() =>
    [...elements().values()].filter((element) => element.kind === 'asset' && !element.disabled).map(({ id }) => id),
  )
  const limelight = useLimelight()
  const indices = createMemo(() => new Map(revisions().layout.snapshot.elements.map(({ id }, index) => [id, index])))

  return (
    <>
      <div class="absolute inset-0 bg-background" data-layout-backdrop ref={(el) => (scene.backgroundRef = el)} />
      <Elements limelight={props.showPopovers !== false && limelight()}>
        <For each={encounterIds()}>
          {(id) => {
            const element = () => elements().get(id) as EncounterElement
            const component = () => {
              const key = element().encounter
              const registered = Object.hasOwn(props.encounters, key) ? props.encounters[key] : undefined
              if (!registered) warnMissingEncounter(sceneName, key)
              return registered
            }
            return <Dynamic component={component()} {...element()} />
          }}
        </For>
        <For each={assetIds()}>
          {(id) => (
            <LayoutAsset
              element={elements().get(id) as AssetElement}
              index={indices().get(id)!}
              behaviours={props.behaviours}
            />
          )}
        </For>
        {props.backdropContent}
        {props.children}
        <Show when={props.showPopovers ?? true}>
          <Limelight />
          <PaintedSpeakers elements={[...elements().values()]} behaviours={props.behaviours} />
        </Show>
        <Players />
      </Elements>
      <Show when={props.showPopovers ?? true}>
        <PopoverLayer />
        <EncounterUiLayer />
        <SlotLayer type="popoverAnchor" />
      </Show>
      <DialogLayer />
    </>
  )
}

const catalog: Record<string, Record<string, RouteAsset>> = assets
const spriteFootprints: SpriteFootprints = footprintsJson

export function LayoutAsset(props: { element: AssetElement; index: number; behaviours?: BehaviourRegistry }) {
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const cache = gameState.scene(sceneName)
  const meta = (): RouteAsset | undefined => {
    const { upload, asset, routeId } = props.element
    return upload
      ? { name: asset, src: upload.url, size: { width: upload.width, height: upload.height } }
      : catalog[routeId]?.[asset]
  }
  const behaviourKey = () => props.element.behaviour ?? props.element.id
  const behaviour = () =>
    props.behaviours && Object.hasOwn(props.behaviours, behaviourKey()) ? props.behaviours[behaviourKey()] : undefined
  const isHawg = () => sceneName === 'main' && behaviour()?.encounter === 'intro'
  const active = () => {
    const key = behaviour()?.encounter
    if (!key) return false
    if (isHawg()) return introGuide.asking()
    return gameState
      .encounters(sceneName)
      .some(({ encounter, id }) => encounter === key && cache.nodes.slots[id] && cache.nodes.get(id)?.collided())
  }

  const light = () => (behaviour()?.encounter ? (behaviour()?.light ?? 'outline') : 'none')
  /** Hawg has introduced them, or he is the one who walks along. */
  const introduced = () =>
    sceneName === 'main' && introGuide.night() && (isHawg() || introGuide.isLit(behaviour()?.encounter))
  const lit = () => {
    if (props.element.plane === 'floor' && introduced()) return true
    // On his walk the darkness has holes in it. A building stays behind it, or it would get dark twice.
    if (light() === 'parts' && sceneName === 'main' && introGuide.night()) return false
    return light() !== 'none' && active()
  }

  const shadowStyle = (size: { width: number; height: number }) => {
    const { upload, routeId, asset } = props.element
    const sprite = upload
      ? { width: upload.width, height: upload.height, rect: upload.footprint }
      : (spriteFootprints[routeId]?.[asset] ?? { ...size, rect: { x1: 0, y1: 0, x2: size.width, y2: size.height } })
    const shadow = assetShadow(props.element, sprite)
    return {
      // The parent's transform already applies; don't inherit and apply it twice.
      '--tx': '0px',
      '--ty': '0px',
      '--rz': '0deg',
      '--skx': '0deg',
      '--sy': 1,
      '--asset-flip-x': 1,
      left: `${shadow.left}%`,
      top: `${shadow.top}%`,
      translate: '-50% -50%',
      width: `${shadow.width}%`,
      height: 'auto',
      'aspect-ratio': shadow.aspectRatio,
      'pointer-events': 'none',
    } as const
  }

  return (
    <Show when={meta()}>
      {(image) => (
        <Asset
          routeId={props.element.routeId as keyof Assets}
          asset={props.element.asset as never}
          image={props.element.upload ? image() : undefined}
          data-layout-id={props.element.id}
          data-layout-element={props.element.id}
          data-layout-plane={props.element.plane}
          data-highlightable={light() === 'outline' ? '' : undefined}
          data-lit={lit() ? '' : undefined}
          data-outlined={light() === 'outline' && outlineOf(props.element) ? '' : undefined}
          data-asset-float={props.element.float ? 'true' : undefined}
          x={props.element.x}
          y={props.element.y}
          width={props.element.width}
          height={props.element.height}
          scale={props.element.scale}
          repeat={props.element.repeat}
          look={props.element}
          highlight={light() === 'outline' && active()}
          class={behaviour()?.class?.(props.element, active())}
          style={behaviour()?.style}
          depth={
            props.element.plane === 'floor'
              ? zFor({
                  footY: props.element.depthY ?? cache.static.geometry.assetFootY(props.element, image().size),
                  worldUnitY: cache.static.worldUnitY,
                })
              : lit()
                ? inTheLight(props.index)
                : zFor({ index: props.index })
          }
        >
          <Show when={light() === 'outline' && outlineOf(props.element)}>
            {(d) => <AssetOutline d={d()} element={props.element} size={image().size} on={active()} />}
          </Show>
          <Show when={castsShadow(props.element)}>
            <Asset
              data-asset-shadow=""
              routeId="/_authed/experience/"
              asset="shadow.png"
              highlight={false}
              style={shadowStyle(image().size)}
            />
          </Show>
          <Show when={light() === 'parts'}>
            <div class="limelight-shade" />
          </Show>
          <Dynamic component={behaviour()?.parts} element={props.element} active={active() || introduced()} />
        </Asset>
      )}
    </Show>
  )
}

const EXIT_VOID_CLIP_PATH = createPolygonClipPath(14)

export function Players() {
  const { gameState, player, otherPlayersIds } = useGlobalState()
  const scene = useSceneContext()
  const depth = () => zFor({ footY: player.floorPosition().y, worldUnitY: gameState.scene(scene).static.worldUnitY })
  return (
    <>
      <For each={otherPlayersIds()}>{(userId) => <Player.Other id={userId} />}</For>
      <div
        class="marker-exit-void"
        style={{ '--bottom-clip-path': EXIT_VOID_CLIP_PATH, '--depth-z': `${depth()}px` }}
        aria-hidden="true"
      />
      <div class="pass-pointer transform-3d" data-player-slot ref={player.setRenderedSlotRef}>
        <Player.Me />
      </div>
      <MarkersLayer />
    </>
  )
}
