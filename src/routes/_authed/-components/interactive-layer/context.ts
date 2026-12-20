import { createContext, useContext, type JSX } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

export const InteractiveNodeContext = createContext<{ id: string; node: InteractiveNode }>()

/** @throws */
export function useInteractiveNode<
  T extends InteractiveNode['type'] | undefined,
  R = {
    id: string
    node: T extends string ? InteractiveNodeOf<T> : InteractiveNode
  },
>(): R {
  const ctx = useContext(InteractiveNodeContext)
  if (!ctx) throw new Error('useInteractiveNode must be used within a InteractiveNodeContext')
  return ctx as R
}

export function useInteractiveNodeContext() {
  return useContext(InteractiveNodeContext)
}

export const EncounterUiContext = createContext<{
  active: () => boolean
  reduced: () => boolean
}>()

export function useEncounterUi() {
  const context = useContext(EncounterUiContext)
  if (!context) throw new Error('Encounter views must be rendered in EncounterUiLayer')
  return context
}

export function registerEncounterSlot(kind: 'talk' | 'helper' | 'hint', component: () => JSX.Element) {
  const { id } = useInteractiveNode()
  const { gameState } = useGlobalState()
  gameState.scene(useSceneContext()).nodes.registerSlot(id, kind, component)
  return null
}
