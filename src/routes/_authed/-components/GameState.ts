import type { LayoutKey, Snapshot } from '../../../../engine-bridge/layout'
import { barsZoom, cameraEdge, framing, layoutFraming } from './framing/framing'
import { sceneGeometry, type SceneGeometry } from './scene-geometry'
import footprints from './scene-geometry/footprints.gen.json'
import type { SceneRevisions } from './liveScene'
import type { EncounterElement } from './scene-geometry'
import { paintPlayer } from './paintPlayer'
import { api } from '@/convex/api'
import {
  EVENT_MARKER_SIZE,
  GAME_CONTENT_HEIGHT_RATIO,
  PLAYER_HITBOX_SIZE,
  PLAYER_JUMP_ANIMATION_MS,
  PLAYER_JUMP_ANIMATION_MS_PER_FRAME,
  PLAYER_JUMP_END_ANIMATION_MS,
  PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  PLAYER_JUMP_START_ANIMATION_MS,
  PLAYER_MARKER_FALL_ANIMATION_MS,
  PLAYER_MARKER_RISE_ANIMATION_MS,
  PLAYER_MARKER_VOID_CLOSE_MS,
  PLAYER_MARKER_VOID_OPEN_MS,
  PLAYER_SIZE,
  SCENE,
} from '@/lib/constants'
import { guest } from '@/lib/guest'
import { useQuery } from 'convex-solidjs'
import type { FunctionReturnType } from 'convex/server'
import {
  type Accessor,
  batch,
  createEffect,
  createMemo,
  createSignal,
  type JSX,
  on,
  onCleanup,
  onMount,
  type Setter,
} from 'solid-js'
import { createStore, type SetStoreFunction, type Store } from 'solid-js/store'

declare global {
  type SceneCache = _SceneCache
}

type InitialState = FunctionReturnType<typeof api.gameState.getMyInitialState>
type _PartialGlobalState = Pick<GlobalState, 'player' | 'scene'>

interface _SceneCache {
  nodes: {
    list: Map<string, InteractiveNode>
    views: Map<InteractiveNode['type'], Map<string, InteractiveNode>>
    slots: Store<Record<string, NodeSlots>>
    setSlots: SetStoreFunction<Record<string, NodeSlots>>
    registerSlot(
      interactiveNodeId: string,
      slot: keyof NodeSlots,
      component: () => JSX.Element,
      dialogVariant?: SceneryDialogSlotVariant,
    ): void
    register<T extends InteractiveNode>(id: string, node: T): void
    get<
      K extends InteractiveNode['type'] | undefined = undefined,
      R = K extends string ? InteractiveNodeOf<K> : InteractiveNode,
    >(
      id: string,
    ): R
    byType<K extends InteractiveNode['type'], R = Map<string, InteractiveNodeOf<K>>>(type: K): R
  }
  static: {
    geometry: SceneGeometry
    originalSceneWidth: number
    originalSceneHeight: number
    /** PX value for 1 world width unit */
    worldUnitX: number
    /** PX value for 1 world height unit */
    worldUnitY: number
    playerWidth: number
    playerHeight: number
    playerHalfWidth: number
    playerHalfHeight: number
    eventMarkerRadius: number
    eventMarkerHeight: number
  }
  scaled: {
    /**
     * Scale of the scene, see `layoutFraming`.
     */
    scale: number
    width: number
    height: number
    /** 50% of the current viewport width in PX */
    s50PX: number
    /** 50% of the current viewport width in world units */
    s50WU: number
    cameraStartTravelAtX: number
    cameraEndTravelAtX: number
  }
}

function defineEnumNames<T extends PropertyKey>() {
  return <const Names extends readonly T[]>(
    enumValues: Exclude<T, Names[number]> extends never ? Names : never,
  ): Names => enumValues
}

const SCENE_NAMES = defineEnumNames<CurrentScene>()(['main', 'tour', 'application', 'pet', 'personal'])
const NODE_VIEW_NAMES = defineEnumNames<InteractiveNode['type']>()(['player', 'popover'])

export class GameState {
  public sceneCache = new Map<CurrentScene, SceneCache>()
  public currentScene: Accessor<CurrentScene>
  public sceneCacheForGameLoop: Accessor<SceneCache>

  #editorDrafts = createSignal<Partial<Record<LayoutKey, Snapshot>>>({})
  #editorScene = createSignal<CurrentScene>()
  #registries = new Map<CurrentScene, { encounters: readonly string[]; behaviours: readonly string[] }>()

  public registerLayout(
    scene: CurrentScene,
    registry: { encounters: readonly string[]; behaviours: readonly string[] },
  ) {
    this.#registries.set(scene, registry)
    this.#editorScene[1](scene)
  }

  /** A scene that is only drawn, for the engine's board. Nobody can walk in it. */
  public registerStill(
    scene: CurrentScene,
    registry: { encounters: readonly string[]; behaviours: readonly string[] },
  ) {
    this.#registries.set(scene, registry)
  }

  /** The scene that runs. During a trip it changes before `currentScene`. */
  public liveScene() {
    return this.#editorScene[0]() ?? this.currentScene()
  }

  public layoutOf(scene: CurrentScene) {
    return this.#revisions[0]()[scene]
  }

  public layoutRegistry(scene: CurrentScene) {
    return this.#registries.get(scene) ?? { encounters: [], behaviours: [] }
  }

  public renderedLayout() {
    return this.layoutOf(this.liveScene())
  }

  public previewLayout(key: LayoutKey, draft: Snapshot | null) {
    this.#editorDrafts[1]((current) => {
      if (current[key] === draft || (!draft && !current[key])) return current
      const next = { ...current }
      if (draft) next[key] = draft
      else delete next[key]
      return next
    })
  }

  public withLayoutPreview(revisions: SceneRevisions): SceneRevisions {
    const draft = this.#editorDrafts[0]()
    const layout = draft[revisions.layout.snapshot.scene]
    const perspective = draft.perspective
    return {
      layout: layout && 'scene' in layout ? { ...revisions.layout, snapshot: layout } : revisions.layout,
      perspective:
        perspective && 'far' in perspective
          ? { ...revisions.perspective, snapshot: perspective }
          : revisions.perspective,
    }
  }

  #revisions = createSignal<Partial<Record<CurrentScene, SceneRevisions>>>({})

  #globalState: _PartialGlobalState
  #lastKnownXPosition = new Map<CurrentScene, number | undefined>()
  #nextScene: Accessor<CurrentScene | null>
  #setNextScene: Setter<CurrentScene | null>
  #setCurrentScene: Setter<CurrentScene>

  constructor(props: { globalState: _PartialGlobalState; initialState: InitialState; revisions: SceneRevisions }) {
    this.#revisions[1]({ [props.initialState.scene]: props.revisions })
    framing.measure()
    for (const scene of SCENE_NAMES) {
      const geometry = createMemo(() => {
        const revisions = this.#revisions[0]()[scene]
        return revisions && sceneGeometry(revisions.layout.snapshot, revisions.perspective.snapshot, footprints)
      })
      const sceneStatic = createSceneStatic(scene, () => {
        const current = geometry()
        if (!current) throw new Error(`Layout for ${scene} has not loaded.`)
        return current
      })
      const sceneScaled = createSceneScaled(sceneStatic)
      const [slots, setSlots] = createStore<Record<string, NodeSlots>>({})

      this.sceneCache.set(scene, {
        static: sceneStatic,
        scaled: sceneScaled,
        nodes: {
          list: new Map(),
          views: new Map(NODE_VIEW_NAMES.map((view) => [view, new Map()])),
          slots,
          setSlots,
          get<
            K extends InteractiveNode['type'] | undefined = undefined,
            R = K extends string ? InteractiveNodeOf<K> : InteractiveNode,
          >(id: string): R {
            return this.list.get(id) as R
          },
          register<T extends InteractiveNode>(id: string, node: T) {
            this.list.set(id, node)
            setSlots(id, {})
            const view = this.views.get(node.type) ?? new Map()
            view.set(id, node)
          },
          registerSlot(
            interactiveNodeId: string,
            slot: keyof NodeSlots,
            component: () => JSX.Element,
            dialogVariant?: SceneryDialogSlotVariant,
          ) {
            const [containerRef, setContainerRef] = createSignal<HTMLElement>()
            setSlots(interactiveNodeId, slot, () => ({
              ref: undefined,
              setRef: (el) => setSlots(interactiveNodeId, slot, 'ref', el),
              component,
              dialogVariant,
              containerRef,
              setContainerRef,
            }))
          },
          byType<K extends InteractiveNode['type'], R = Map<string, InteractiveNodeOf<K>>>(type: K): R {
            return this.views.get(type) as R
          },
        },
      })
    }

    const [__currentScene, __setCurrentScene] = createSignal(props.initialState.scene)
    const [__nextScene, __setNextScene] = createSignal<CurrentScene | null>(null)
    this.currentScene = __currentScene
    this.#setCurrentScene = __setCurrentScene
    this.#nextScene = __nextScene
    this.#setNextScene = __setNextScene
    this.sceneCacheForGameLoop = createMemo(() => {
      const next = this.#nextScene()
      return this.scene(next && this.#revisions[0]()[next] ? next : this.currentScene())
    })
    this.#globalState = props.globalState

    this.#registerWindowResizeListener()
    this.#registerStaticCssVariables()
    this.#registerLastKnownXPositionsListener(props.initialState)

    onMount(() => {
      this.update(this.currentScene(), props.initialState.y ?? undefined)
    })
  }

  public scene(): SceneCache
  public scene(sceneName: CurrentScene): SceneCache
  public scene(sceneName?: CurrentScene): SceneCache {
    return this.sceneCache.get(sceneName ?? this.currentScene())!
  }

  public encounters(scene = this.currentScene()): EncounterElement[] {
    const layout = this.#revisions[0]()[scene]?.layout.snapshot
    return layout?.elements.filter((element) => element.kind === 'encounter') ?? []
  }

  public encounter(key: string): EncounterElement | undefined {
    return this.encounters().find((element) => element.encounter === key)
  }

  public encounterKey(id: string): string | undefined {
    return this.encounters().find((element) => element.id === id)?.encounter
  }

  public setRevisions(revisions: SceneRevisions) {
    const scene = revisions.layout.snapshot.scene
    const previous = this.#revisions[0]()[scene]
    if (
      previous?.layout.revision === revisions.layout.revision &&
      previous.layout.snapshot === revisions.layout.snapshot &&
      previous.perspective.revision === revisions.perspective.revision &&
      previous.perspective.snapshot === revisions.perspective.snapshot
    )
      return
    this.#revisions[1]((current) => ({ ...current, [scene]: revisions }))
    if (scene !== this.currentScene()) return
    const cache = this.scene(scene)
    const { geometry, worldUnitX } = cache.static
    const player = this.#globalState.player
    const point = geometry.move(player, { x: 0, y: 0 })
    this.updateSceneCssVariables(scene)
    player.updatePosition(point.x, cache, point.y)
    this.#globalState.scene.centerCameraAtPlayer(player, cache)
    for (const { data, hitbox } of cache.nodes.byType('player').values()) {
      const point = geometry.move(data, { x: 0, y: 0 })
      Object.assign(data, point)
      Object.assign(hitbox, geometry.footBox(point))
      paintPlayer(data.ref, data.slot, point, `${Math.round(point.x * worldUnitX)}px`, cache.static)
    }
  }

  public update(scene = this.currentScene(), savedY?: number) {
    const cache = this.sceneCache.get(scene)!
    this.updateSceneCssVariables(scene)
    this.#globalState.player.updateForNewScene(cache, this.#lastKnownXPosition.get(scene), savedY)
    this.#globalState.scene.centerCameraAtPlayer(this.#globalState.player, cache)
  }

  public initiateSceneChange(newScene: CurrentScene) {
    this.#lastKnownXPosition.set(this.currentScene(), this.#globalState.player.x)
    this.#setNextScene(newScene)
  }

  /** The next scene never arrived: stay where we are. */
  public cancelSceneChange() {
    this.#setNextScene(null)
  }

  public sceneChangeSettled() {
    const next = this.#nextScene()
    if (!next) throw new Error('No next scene to settle to')
    batch(() => {
      this.#setCurrentScene(next)
      this.#setNextScene(null)
    })
  }

  public updateSceneCssVariables(scene = this.currentScene()) {
    const root = document.documentElement
    const cache = this.sceneCache.get(scene)!
    root.style.setProperty('--player-offset-y', `${cache.static.geometry.spawn().y - cache.static.playerHalfHeight}`)
    root.style.setProperty('--original-scene-width', `${cache.static.originalSceneWidth}px`)
    root.style.setProperty('--original-scene-height', `${cache.static.originalSceneHeight}px`)
    root.style.setProperty('--wux', `${cache.static.worldUnitX}px`)
    root.style.setProperty('--wuy', `${cache.static.worldUnitY}px`)
    root.style.setProperty('--scale', `${cache.scaled.scale}`)
    root.style.setProperty('--real-scene-width', `${cache.scaled.width}px`)
    root.style.setProperty('--real-scene-height', `${cache.scaled.height}px`)
    const { variant, frame, stage, sky, road } = framing.layout() ?? framing.measure()
    root.dataset.framing = variant
    root.dataset.frame = frame
    root.style.setProperty('--stage-y', `${stage.y}px`)
    root.style.setProperty('--stage-width', `${stage.width}px`)
    root.style.setProperty('--stage-height', `${stage.height}px`)
    root.style.setProperty('--scene-sky', `${sky}px`)
    root.style.setProperty('--scene-road', `${road}px`)
    const frameEl = document.querySelector<HTMLElement>('[data-game-frame]')
    root.style.setProperty(
      '--ui-scale',
      `${layoutFraming(frameEl?.clientWidth || window.innerWidth, frameEl?.clientHeight || window.innerHeight, { editing: true }).scale}`,
    )
  }

  #registerLastKnownXPositionsListener(initialState: InitialState) {
    const { data: lastKnownX } = useQuery(api.gameState.getLastKnownXPositions, {}, () => ({
      enabled: !guest.playing(),
    }))
    this.#lastKnownXPosition.set(initialState.scene, initialState.x ?? undefined)

    createEffect(
      on(
        () => lastKnownX(),
        (lastKnown) => {
          if (lastKnownX == null) return
          for (const x in lastKnown) {
            this.#lastKnownXPosition.set(x as CurrentScene, lastKnown[x as CurrentScene])
          }
        },
      ),
    )
  }

  public resizeFrame() {
    framing.measure()
    for (const scene of SCENE_NAMES) {
      const cache = this.scene(scene)
      cache.scaled = createSceneScaled(cache.static)
    }
    this.updateSceneCssVariables()
    const cache = this.scene()
    const { player, scene } = this.#globalState
    if (!scene.ref?.isConnected) return
    player.updatePosition(player.x, cache, player.y)
    scene.centerCameraAtPlayer(player, cache)
  }

  #registerWindowResizeListener() {
    const onResize = () => this.resizeFrame()
    onMount(() => {
      window.addEventListener('resize', onResize)
      const frame = document.querySelector('[data-game-frame]')
      const observer = frame ? new ResizeObserver(onResize) : undefined
      if (frame) observer?.observe(frame)
      onCleanup(() => {
        observer?.disconnect()
        window.removeEventListener('resize', onResize)
      })
    })
  }

  #registerStaticCssVariables() {
    onMount(() => {
      const root = document.documentElement
      root.style.setProperty('--game-content-height-ratio', `${GAME_CONTENT_HEIGHT_RATIO}`)
      root.style.setProperty('--player-jump-animation-ms', `${PLAYER_JUMP_ANIMATION_MS}ms`)
      root.style.setProperty('--player-jump-start-animation-ms', `${PLAYER_JUMP_START_ANIMATION_MS}ms`)
      root.style.setProperty('--player-jump-end-animation-ms', `${PLAYER_JUMP_END_ANIMATION_MS}ms`)
      root.style.setProperty('--player-marker-fall-ms', `${PLAYER_MARKER_FALL_ANIMATION_MS}ms`)
      root.style.setProperty('--player-marker-void-close-ms', `${PLAYER_MARKER_VOID_CLOSE_MS}ms`)
      root.style.setProperty('--player-marker-void-open-ms', `${PLAYER_MARKER_VOID_OPEN_MS}ms`)
      root.style.setProperty('--player-marker-rise-ms', `${PLAYER_MARKER_RISE_ANIMATION_MS}ms`)
      root.style.setProperty('--player-marker-fall-dramatic-ms', `${PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS}ms`)
      root.style.setProperty('--player-jump-animation-ms-per-frame', `${PLAYER_JUMP_ANIMATION_MS_PER_FRAME}ms`)
      root.style.setProperty('--original-player-width', `${PLAYER_SIZE.width}px`)
      root.style.setProperty('--original-player-height', `${PLAYER_SIZE.height}px`)
      root.style.setProperty('--original-player-hitbox-width', `${PLAYER_HITBOX_SIZE.width}px`)
      root.style.setProperty('--original-player-hitbox-height', `${PLAYER_HITBOX_SIZE.height}px`)
    })
  }
}

function createSceneStatic(scene: CurrentScene, geometry: () => SceneGeometry): SceneCache['static'] {
  const initial = SCENE[scene]
  const playerWidth = (PLAYER_HITBOX_SIZE.width / initial.width) * 100
  const playerHeight = (PLAYER_HITBOX_SIZE.height / initial.height) * 100
  const playerHalfWidth = playerWidth / 2
  const playerHalfHeight = playerHeight / 2
  const worldUnitX = initial.width / 100
  const worldUnitY = initial.height / 100
  return {
    playerWidth,
    playerHeight,
    playerHalfWidth,
    playerHalfHeight,
    get geometry() {
      return geometry()
    },
    originalSceneWidth: initial.width,
    originalSceneHeight: initial.height,
    worldUnitX,
    worldUnitY,
    eventMarkerRadius: EVENT_MARKER_SIZE.width / worldUnitX,
    eventMarkerHeight: EVENT_MARKER_SIZE.height / worldUnitY,
  }
}

function createSceneScaled(staticCache: SceneCache['static']): SceneCache['scaled'] {
  const { scale, stage } = framing.layout() ?? framing.measure()
  const scaledWidth = staticCache.originalSceneWidth * scale
  const scaledHeight = staticCache.originalSceneHeight * scale
  const s50PX = Math.min(stage.width, scaledWidth) / 2
  const s50WU = (s50PX / scaledWidth) * 100
  return {
    scale,
    s50PX,
    s50WU,
    width: scaledWidth,
    height: scaledHeight,
    cameraStartTravelAtX: s50WU,
    cameraEndTravelAtX: 100 - s50WU,
  }
}

/** Half of the street that can be seen, in world units. The phone covers a part of it. */
export function seenHalf({ scaled }: SceneCache, zoom = 1) {
  const screen = framing.layout()?.stage.width ?? 0
  const width = scaled.width / zoom
  // A scene that is narrower than the screen has room beside it.
  const beside = Math.max(0, (screen - width) / 2)
  const covered = Math.max(0, framing.cover() - beside)
  const seen = zoom === 1 ? scaled.s50WU : (Math.min(screen, width) / width) * 50
  return seen - (covered / width) * 50
}

export function getCameraOffset(player: { x: number }, sceneCache: SceneCache) {
  const layout = framing.layout()
  const half = seenHalf(sceneCache)
  // All of it is on the screen, in the middle.
  if (!layout || sceneCache.scaled.width <= layout.stage.width) return cameraEdge(player.x, half)
  return cameraEdge(player.x, half, seenHalf(sceneCache, barsZoom(layout)))
}
