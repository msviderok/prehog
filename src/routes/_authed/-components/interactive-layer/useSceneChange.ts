import { api } from '@/convex/api'
import { engine } from '@/components/game-ui/engine'
import { guest } from '@/lib/guest'
import { sceneTravel } from '@/lib/sceneTravel'
import { signInPrompt } from '@/lib/signInPrompt'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { useNavigate } from '@tanstack/solid-router'
import { useGlobalState } from '../GlobalStateContext'
import { warmSceneExtras } from '../liveScene'
import { useWarmScene } from '../useWarmScenes'

const WAIT_NOTE_DELAY_MS = 600

/** Only on a slow connection: say what the hedgehog is up to while it is down the hole. */
function showWaitNote(progress: [number, number]) {
  const root = document.documentElement
  const update = () => {
    const [done, total] = progress
    root.dataset.travelNote = total ? `Digging a tunnel, ${done} of ${total} pictures` : 'Digging a tunnel'
  }
  let interval: ReturnType<typeof setInterval> | undefined
  const timer = setTimeout(() => {
    update()
    interval = setInterval(update, 150)
  }, WAIT_NOTE_DELAY_MS)
  return () => {
    clearTimeout(timer)
    clearInterval(interval)
    delete root.dataset.travelNote
  }
}

export function useSceneChange(): (opts: {
  nodeId: string
  goTo: CurrentScene
  dramatic?: boolean
  fromScene: CurrentScene
}) => Promise<void> {
  const navigate = useNavigate()
  const warmScene = useWarmScene()
  const { player, gameState, animations } = useGlobalState()
  const setScene = useSingleFlightMutation(api.gameState.setScene)

  return async ({ nodeId, goTo, dramatic, fromScene }) => {
    if (guest.playing() && goTo !== 'main' && !guest.canVisit(goTo)) return signInPrompt.open(goTo)

    const newScene = goTo
    const lastKnownX = goTo === 'main' ? gameState.scene(fromScene).static.geometry.spawn().x : player.x

    gameState.initiateSceneChange(newScene)
    const next = warmScene(newScene)
    // Settled here so a failure during the jump isn't reported as unhandled.
    const arrived = next.loaded.then(
      () => true,
      (error: unknown) => {
        console.error('Could not load scene', newScene, error)
        return false
      },
    )
    await animations.enterMarker(nodeId, dramatic, { keepClosedOnFinish: true })

    // A view transition freezes the screen until its update is done, so wait before it, not in it.
    const hideWaitNote = showWaitNote(next.progress)
    const ready = await arrived
    hideWaitNote()
    if (!ready) {
      gameState.cancelSceneChange()
      animations.cancelEnterMarker()
      animations.prepareExitMarker()
      await animations.exitMarker()
      return
    }

    if (!guest.playing()) void setScene.mutate({ scene: goTo, x: lastKnownX })
    sceneTravel.begin(newScene)

    const update = async () => {
      await navigate({ to: `/${newScene}` })
      gameState.update(newScene)
      animations.cancelEnterMarker()
      animations.prepareExitMarker()
    }
    // On the engine's board both scenes are there already, and its camera makes the trip.
    const transition = engine.isEditing()
      ? { finished: update() }
      : document.startViewTransition({ types: ['slide-top'], update })

    try {
      await transition.finished
    } catch (e) {
      console.error('VT Error', e)
    } finally {
      sceneTravel.end()
      animations.cancelEnterMarker()
      gameState.sceneChangeSettled()
    }

    warmSceneExtras(newScene)
    await animations.exitMarker()
  }
}
