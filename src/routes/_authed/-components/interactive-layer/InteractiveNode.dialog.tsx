import { splitProps, type ComponentProps } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { useInteractiveNode } from './context'
import { cn } from 'cn'

export function Dialog(props: ComponentProps<'div'> & { variant?: SceneryDialogSlotVariant }) {
  const { gameState } = useGlobalState()
  const { id } = useInteractiveNode<'popover'>()
  const sceneName = useSceneContext()
  const [local, rest] = splitProps(props, ['class', 'variant'])
  const variant = local.variant ?? 'scenery'
  gameState
    .scene(sceneName)
    .nodes.registerSlot(
      id,
      'dialogContent',
      () =>
        variant === 'scenery-fullscreen' ? (
          rest.children
        ) : (
          <div class={cn('flex size-full flex-col gap-10', local.class)} {...rest} />
        ),
      variant,
    )
  return null
}
