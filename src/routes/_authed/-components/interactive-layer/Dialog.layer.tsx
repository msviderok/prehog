import { DialogContent, DialogOverlay } from '@/components/ui/dialog'
import { createMemo, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

export function DialogLayer() {
  const { gameState, dialog, scene } = useGlobalState()
  const sceneName = useSceneContext()
  const slot = createMemo(() => {
    const id = dialog.activeNodeId()
    return id ? gameState.scene(sceneName).nodes.slots[id]?.dialogContent : undefined
  })
  const variant = () => slot()?.dialogVariant ?? 'scenery'

  return (
    <>
      <DialogOverlay variant={variant()} />
      <DialogContent variant={variant()} surface="paper" container={scene.viewportRef()}>
        <Show when={slot()?.component}>{(c) => <Dynamic component={c()} />}</Show>
      </DialogContent>
    </>
  )
}
