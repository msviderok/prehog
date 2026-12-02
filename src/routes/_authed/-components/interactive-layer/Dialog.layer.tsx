import { DialogContent, DialogOverlay } from '@/components/ui/dialog'
import { createMemo, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

export function DialogLayer() {
  const { gameState, dialog, scene } = useGlobalState()
  const sceneName = useSceneContext()
  const content = createMemo(() => {
    const id = dialog.activeNodeId()
    return id ? gameState.scene(sceneName).nodes.slots[id]?.dialogContent?.component : undefined
  })

  return (
    <>
      <DialogOverlay variant="scenery" />
      <DialogContent variant="scenery" surface="paper" container={scene.viewportRef()}>
        <Show when={content()}>{(c) => <Dynamic component={c()} />}</Show>
      </DialogContent>
    </>
  )
}
