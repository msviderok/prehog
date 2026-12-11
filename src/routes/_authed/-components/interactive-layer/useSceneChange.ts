import { api } from '@/convex/api'
import { SCENE } from '@/lib/constants'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { useNavigate } from '@tanstack/solid-router'
import { useGlobalState } from '../GlobalStateContext'

export function useSceneChange(): (opts: {
  nodeId: string
  goTo: CurrentScene
  dramatic?: boolean
  fromScene: CurrentScene
}) => Promise<void> {
  const navigate = useNavigate()
  const { player, gameState, animations } = useGlobalState()
  const setScene = useSingleFlightMutation(api.gameState.setScene)

  return async ({ nodeId, goTo, dramatic, fromScene }) => {
    const newScene = goTo
    const lastKnownX = goTo === 'main' ? SCENE[fromScene].playerInitialX : player.x

    gameState.initiateSceneChange(newScene)
    await animations.enterMarker(nodeId, dramatic, { keepClosedOnFinish: true })
    void setScene.mutate({ scene: goTo, x: lastKnownX })

    const transition = document.startViewTransition({
      types: ['slide-top'],
      update: async () => {
        await navigate({ to: `/${newScene}` })
        gameState.update(newScene)
        animations.cancelEnterMarker()
        animations.prepareExitMarker()
      },
    })

    try {
      await transition.finished
    } catch (e) {
      console.error('VT Error', e)
    } finally {
      animations.cancelEnterMarker()
      gameState.sceneChangeSettled()
    }

    await animations.exitMarker()
  }
}
