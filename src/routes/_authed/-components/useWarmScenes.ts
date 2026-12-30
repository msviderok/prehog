import { api } from '@/convex/api'
import { boot } from '@/lib/boot'
import { guest } from '@/lib/guest'
import { useRouter } from '@tanstack/solid-router'
import { useConvexClient } from 'convex-solidjs'
import { onCleanup, onMount } from 'solid-js'
import { useGlobalState } from './GlobalStateContext'
import { warmScene, warmSceneExtras } from './liveScene'
import { markRevealed } from './Loading'

const SCENES: CurrentScene[] = ['main', 'experience', 'application', 'personal', 'pet']

export function useWarmScene() {
  const router = useRouter()
  const client = useConvexClient()
  return (scene: CurrentScene) =>
    warmScene(
      scene,
      () => router.loadRouteChunk(router.routesById[`/_authed/${scene}/`]),
      (key) => {
        if (!client) throw new Error('Convex client is not ready.')
        return client.query(api.layoutPublishing.live, { key })
      },
    )
}

/** Once the first scene is up, quietly fetch the others, one at a time, so doors open instantly. */
export function useWarmScenes() {
  const { gameState } = useGlobalState()
  const warm = useWarmScene()

  onMount(() => {
    let stopped = false
    onCleanup(() => {
      stopped = true
    })
    void boot.revealed().then(async () => {
      markRevealed()
      if (stopped) return
      warmSceneExtras(gameState.currentScene())
      const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
      if (connection?.saveData) return
      for (const scene of SCENES) {
        if (stopped) return
        if (guest.playing() && !guest.canVisit(scene)) continue
        await warm(scene).loaded.catch((error: unknown) => console.warn('Could not warm scene', scene, error))
      }
    })
  })
}
