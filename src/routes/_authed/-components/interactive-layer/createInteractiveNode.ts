import { createSignal, onCleanup } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

export function createInteractiveNode<T extends InteractiveNode['type']>(
  id: string,
  type: T,
  data: InteractiveNodeOf<T>['data'],
): InteractiveNodeOf<T> {
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const [collided, setCollided] = createSignal(false)
  const [status, setStatus] = createSignal<InteractiveNodeStatus>('idle')

  const node = {
    size: { width: 0, height: 0 },
    hitbox: { x1: 0, y1: 0, x2: 0, y2: 0 },
    collided,
    setCollided,
    status,
    setStatus,
    type,
    data,
  } as InteractiveNodeOf<T>

  const nodes = gameState.scene(sceneName).nodes
  nodes.register(id, node)
  onCleanup(() => {
    if (nodes.get(id) !== node) return
    nodes.list.delete(id)
    nodes.byType(type).delete(id)
    nodes.setSlots(id, undefined!)
  })
  return node
}
