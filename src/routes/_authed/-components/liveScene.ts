import { api } from '@/convex/api'
import { boot } from '@/lib/boot'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import type { ConvexHttpClient } from 'convex/browser'
import type { FunctionReturnType } from 'convex/server'
import { withHelperPieces } from './helperPieces'
import type { Layout, Perspective } from './scene-geometry'

export type SceneRevisions = {
  layout: { revision: number; snapshot: Layout }
  perspective: { revision: number; snapshot: Perspective }
}

type LoadedScene = { revisions: SceneRevisions }
type LiveRevision = FunctionReturnType<typeof api.layoutPublishing.live>
type Progress = (done: number, total: number) => void

const catalog: Record<string, Record<string, RouteAsset>> = assets
// Keep decoded images alive, and share downloads that are already on their way.
const images = new Map<string, Promise<unknown>>()
const warmScenes = new Map<CurrentScene, { loaded: Promise<LoadedScene>; progress: [number, number] }>()

function decodeImage(src: string) {
  let pending = images.get(src)
  if (!pending) {
    const image = new Image()
    image.src = src
    pending = image.decode().then(
      () => image,
      (error: unknown) => {
        images.delete(src)
        console.warn('Could not decode scene picture', src, error)
      },
    )
    images.set(src, pending)
  }
  return pending
}

/** Only the pictures this layout puts on screen, not everything in the route's folder. */
function scenePictures(layout: Layout) {
  const sources = new Set<string>()
  for (const element of layout.elements) {
    if (element.kind !== 'asset' || element.disabled) continue
    const src = element.upload?.url ?? catalog[element.routeId]?.[element.asset]?.src
    if (src) sources.add(src)
  }
  return [...sources]
}

async function load(
  live: (key: CurrentScene | 'perspective') => Promise<LiveRevision>,
  scene: CurrentScene,
  onProgress: Progress,
): Promise<LoadedScene> {
  const [layout, perspective] = await Promise.all([live(scene), live('perspective')])
  if (
    !layout ||
    !('scene' in layout.snapshot) ||
    layout.snapshot.scene !== scene ||
    !perspective ||
    !('far' in perspective.snapshot)
  ) {
    throw new Error(`Live Layout or Perspective unavailable for ${scene}.`)
  }

  const snapshot = withHelperPieces(layout.snapshot)
  const pictures = scenePictures(snapshot)
  let done = 0
  onProgress(0, pictures.length)
  await Promise.all(pictures.map((src) => decodeImage(src).then(() => onProgress(++done, pictures.length))))

  return {
    revisions: {
      layout: { revision: layout.revision, snapshot },
      perspective: { revision: perspective.revision, snapshot: perspective.snapshot },
    },
  }
}

/** Route loader: a scene that was warmed up is ready at once, otherwise fetch it here. */
export function loadScene({ convexHttpClient }: { convexHttpClient: ConvexHttpClient }, scene: CurrentScene) {
  return (
    warmScenes.get(scene)?.loaded ??
    load(
      (key) => convexHttpClient.query(api.layoutPublishing.live, { key }),
      scene,
      (done, total) => boot.step('pictures', done, total),
    )
  )
}

/** Fetch everything a scene needs before the player gets there. Safe to call repeatedly. */
export function warmScene(
  scene: CurrentScene,
  loadCode: () => Promise<unknown> | undefined,
  live: (key: CurrentScene | 'perspective') => Promise<LiveRevision>,
  onProgress?: Progress,
) {
  let warm = warmScenes.get(scene)
  if (!warm) {
    const progress: [number, number] = [0, 0]
    const loaded = Promise.all([
      load(live, scene, (done, total) => {
        progress[0] = done
        progress[1] = total
        onProgress?.(done, total)
      }),
      loadCode(),
    ]).then(([result]) => result)
    // A failure must not stick: the next attempt starts over.
    loaded.catch(() => warmScenes.delete(scene))
    warm = { loaded, progress }
    warmScenes.set(scene, warm)
  }
  return warm
}

// Raw tiles for the layout editor and old full-street exports. Layouts that use one load it above.
const SOURCE_ART_RE = /^(?:(?:Brick|Dirt|Plaster|Stone|Tile|Wood)_\d+|main|main_empty|temp1|shop_sign)\b/

/** Dialog and helper art that isn't in the layout. Nice to have early, never worth waiting for. */
export function warmSceneExtras(scene: CurrentScene) {
  for (const { name, src } of Object.values(catalog[`/_authed/${scene}/`] ?? {})) {
    if (!SOURCE_ART_RE.test(name)) void decodeImage(src)
  }
}
