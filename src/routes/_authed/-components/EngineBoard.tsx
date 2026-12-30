import { api } from '@/convex/api'
import { SCENE } from '@/lib/constants'
import { useQuery } from 'convex-solidjs'
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  untrack,
  type Component,
} from 'solid-js'
import { SiteContext, type Site } from '../application/-site/site'
import { arrangeBoard, board, setBoard } from './board'
import { useGlobalState } from './GlobalStateContext'
import { withHelperPieces } from './helperPieces'
import { SceneContext } from './Scene.context'
import { LayoutAsset } from './Scene'
import type { EncounterElement } from './scene-geometry'
import type { BehaviourRegistry, EncounterRegistry } from './sceneRegistry'
import type { SceneRevisions } from './liveScene'

type Scenery = {
  encounters: EncounterRegistry
  behaviours?: BehaviourRegistry
  Still?: Component<{ encounters: readonly EncounterElement[] }>
}

const scenery: Record<CurrentScene, () => Promise<Scenery>> = {
  main: () => import('../main/-scenery'),
  experience: () => import('../experience/-scenery'),
  application: () => import('../application/-scenery'),
  pet: () => import('../pet/-scenery'),
  personal: () => import('../personal/-scenery'),
}
const scenes = Object.keys(scenery) as CurrentScene[]

/** The construction site before anybody has said a word. The real one moves the player and changes their hat. */
const quietSite = {
  tags: new Map<string, string>(),
  words: () => ['THIS WAY'],
  storeys: () => 3,
  loaded: () => true,
  carried: () => undefined,
  register: () => {},
} satisfies Partial<Site>

/** Every scene the player is not in, for the engine's board. The one that runs is drawn by its route, on top of this. */
export default function EngineBoard() {
  const { gameState } = useGlobalState()
  // Without the street, e.g. offline, the board still opens. Its rows just start at the left.
  const late = setTimeout(() => untrack(board) ?? setBoard(arrangeBoard(undefined)), 4000)
  createEffect(() => {
    const street = gameState.layoutOf('main')
    if (street && !untrack(board)) setBoard(arrangeBoard(street.layout.snapshot))
  })
  onCleanup(() => {
    clearTimeout(late)
    setBoard(undefined)
  })
  return (
    <div data-board aria-hidden="true">
      <For each={scenes}>
        {(scene) => (
          <Show when={gameState.liveScene() !== scene}>
            <SceneContext.Provider value={scene}>
              <Still scene={scene} />
            </SceneContext.Provider>
          </Show>
        )}
      </For>
    </div>
  )
}

function Still(props: { scene: CurrentScene }) {
  const { gameState } = useGlobalState()
  const scene = untrack(() => props.scene)
  const { width, height } = SCENE[scene]
  const layout = useQuery(api.layoutPublishing.live, { key: scene })
  const perspective = useQuery(api.layoutPublishing.live, { key: 'perspective' })
  const [code, setCode] = createSignal<Scenery>()
  onMount(() => {
    let gone = false
    onCleanup(() => (gone = true))
    scenery[scene]().then(
      (loaded) => {
        if (gone) return
        gameState.registerStill(scene, {
          encounters: Object.keys(loaded.encounters),
          behaviours: Object.keys(loaded.behaviours ?? {}),
        })
        setCode(loaded)
      },
      (error: unknown) => console.warn('Could not draw scene', scene, error),
    )
  })
  const revisions = createMemo((): SceneRevisions | undefined => {
    const shape = layout.data()
    const depth = perspective.data()
    if (!shape || !('scene' in shape.snapshot) || !depth || !('far' in depth.snapshot)) return
    return gameState.withLayoutPreview({
      layout: { revision: shape.revision, snapshot: withHelperPieces(shape.snapshot) },
      perspective: { revision: depth.revision, snapshot: depth.snapshot },
    })
  })
  // Before anything below asks for the geometry.
  const elements = createMemo(() => {
    const next = revisions()
    if (!next) return
    untrack(() => gameState.setRevisions(next))
    return next.layout.snapshot.elements
  })
  const byId = createMemo(() => new Map(elements()?.map((element, index) => [element.id, { element, index }])))
  const assetIds = createMemo(
    () => elements()?.flatMap((one) => (one.kind === 'asset' && !one.disabled ? [one.id] : [])) ?? [],
  )
  return (
    <div
      data-board-scene={scene}
      style={{
        left: `${board()?.[scene].x ?? 0}px`,
        top: `${board()?.[scene].y ?? 0}px`,
        width: `${width}px`,
        height: `${height}px`,
        // The page has these too, for the scene that runs.
        '--original-scene-width': `${width}px`,
        '--original-scene-height': `${height}px`,
        '--wux': `${width / 100}px`,
        '--wuy': `${height / 100}px`,
      }}
    >
      <Show when={code() && elements()}>
        <SiteContext.Provider value={quietSite as unknown as Site}>
          <For each={assetIds()}>
            {(id) => (
              <Show when={byId().get(id)}>
                {(one) => {
                  const asset = () => one().element
                  return (
                    <Show
                      when={
                        asset().kind === 'asset' && (asset() as Extract<ReturnType<typeof asset>, { kind: 'asset' }>)
                      }
                    >
                      {(element) => (
                        <LayoutAsset element={element()} index={one().index} behaviours={code()!.behaviours} />
                      )}
                    </Show>
                  )
                }}
              </Show>
            )}
          </For>
          <Show when={code()!.Still}>
            {(Extra) => {
              const Painted = Extra()
              return <Painted encounters={elements()!.filter((one) => one.kind === 'encounter')} />
            }}
          </Show>
        </SiteContext.Provider>
      </Show>
    </div>
  )
}
