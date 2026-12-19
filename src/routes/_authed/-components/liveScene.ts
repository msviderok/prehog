import { api } from '@/convex/api'
import { preloadAssets } from '@/lib/utils'
import type { ConvexHttpClient } from 'convex/browser'
import type { Layout, Perspective } from './scene-geometry'

export type SceneRevisions = {
  layout: { revision: number; snapshot: Layout }
  perspective: { revision: number; snapshot: Perspective }
}

export async function loadScene(
  { convexHttpClient }: { convexHttpClient: ConvexHttpClient },
  scene: CurrentScene,
  routeId: string,
) {
  const [layout, perspective] = await Promise.all([
    convexHttpClient.query(api.layoutPublishing.live, { key: scene }),
    convexHttpClient.query(api.layoutPublishing.live, { key: 'perspective' }),
  ])
  if (!layout || !('scene' in layout.snapshot) || layout.snapshot.scene !== scene ||
      !perspective || !('far' in perspective.snapshot)) {
    throw new Error(`Live Layout or Perspective unavailable for ${scene}.`)
  }
  return {
    links: preloadAssets(routeId),
    revisions: {
      layout: { revision: layout.revision, snapshot: layout.snapshot },
      perspective: { revision: perspective.revision, snapshot: perspective.snapshot },
    } satisfies SceneRevisions,
  }
}
