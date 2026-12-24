import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { createMemo } from 'solid-js'
import { SCENE_TITLES, stopAt, stopsOf } from './places'

/** Where the hedgehog is. */
export function useHere() {
  const { gameState, player } = useGlobalState()
  const scene = () => gameState.currentScene()
  const stops = createMemo(() => stopsOf(scene(), gameState.encounters()))
  return {
    title: () => SCENE_TITLES[scene()],
    stops,
    stop: createMemo(() => stopAt(stops(), player.floorPosition().x, gameState.scene(scene()).static.worldUnitX)),
  }
}
