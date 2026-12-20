import { createEffect, createSignal, on, type ParentProps } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { createInteractiveNode } from './createInteractiveNode'
import { InteractiveNodeContext } from './context'

export function Root(props: ParentProps<{ id: string }>) {
  const { gameState, popover } = useGlobalState()
  const nodes = gameState.scene(useSceneContext()).nodes
  const [anchorRef, setAnchorRef] = createSignal<HTMLButtonElement>()
  const node = createInteractiveNode(props.id, 'popover', {
    popover: { positioner: {}, anchorRef, setAnchorRef },
    dialog: {},
    marker: { x: 0, y: 0, reactive: {} as any },
  })

  createEffect(
    on(node.collided, (c) => {
      if (c) popover.setActiveNode(props.id)
      else if (popover.activeNodeId() === props.id) {
        const remaining = Array.from(nodes.byType('popover')).find(([, candidate]) => candidate.collided())
        popover.setActiveNode(remaining?.[0])
      }
    }),
  )

  return (
    <InteractiveNodeContext.Provider value={{ id: props.id, node }}>{props.children}</InteractiveNodeContext.Provider>
  )
}
