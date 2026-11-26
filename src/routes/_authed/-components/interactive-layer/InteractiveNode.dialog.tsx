import { splitProps, type ComponentProps, type ParentProps } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { useInteractiveNode } from './context'
import { cn } from 'cn'

export function Dialog(props: ComponentProps<'div'>) {
  const { gameState } = useGlobalState()
  const { id } = useInteractiveNode<'popover'>()
  const sceneName = useSceneContext()
  gameState.scene(sceneName).nodes.registerSlot(id, 'dialogContent', () => {
    const [local, rest] = splitProps(props, ['class'])
    return <div class={cn('flex size-full flex-col gap-10', local.class)} {...rest} />
  })
  return null
}
