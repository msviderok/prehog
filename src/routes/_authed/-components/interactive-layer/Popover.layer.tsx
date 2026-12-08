import { PopoverArrow, PopoverPopup } from '@/components/ui/popover'
import { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import { cn } from 'cn'
import { createMemo, Show } from 'solid-js'
import { Dynamic } from 'solid-js/web'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'

export function PopoverLayer() {
  const { gameState, scene, popover, interaction } = useGlobalState()
  const sceneName = useSceneContext()
  const activeId = createMemo(() => popover.activeNodeId() ?? popover.prevActiveNodeId())

  const currentlyRenderedElement = createMemo(() => {
    const id = activeId()
    const node = id ? gameState.scene(sceneName).nodes.get(id) : undefined
    return node?.type === 'popover' ? node : undefined
  })

  const content = createMemo(() => {
    const id = activeId()
    return id ? gameState.scene(sceneName).nodes.slots[id]?.popoverContent?.component : undefined
  })

  const backdropVariant = createMemo(() => {
    const el = currentlyRenderedElement()
    if (!el?.collided()) return undefined
    return el.status() === 'interacting' ? 'engaged' : 'collided'
  })

  return (
    <>
      <PopoverPrimitive.Backdrop
        data-slot="popover-backdrop"
        data-variant={backdropVariant()}
        class="fixed -inset-100 z-1 bg-black opacity-0 transition-opacity ease-in-out data-starting-style:opacity-0 data-closed:opacity-0 data-[variant=collided]:opacity-30 data-[variant=engaged]:opacity-50"
      />

      <PopoverPrimitive.Portal keepMounted container={scene.ref}>
        <div class="pointer-events-none fixed inset-0 z-3">
          <div class="absolute top-0 left-0 size-full">
            <Show when={currentlyRenderedElement()?.data.popover.anchorRef()}>
              {(anchor) => (
                <PopoverPrimitive.Positioner
                  {...currentlyRenderedElement()?.data.popover.positioner}
                  class={cn('isolate z-(--z-popover)', currentlyRenderedElement()?.data.popover.positioner.class)}
                  align={currentlyRenderedElement()?.data.popover.positioner.align}
                  side={currentlyRenderedElement()?.data.popover.positioner.side}
                  anchor={currentlyRenderedElement()?.data.popover.positioner.anchor ?? anchor()}
                  arrowPadding={currentlyRenderedElement()?.data.popover.positioner.arrowPadding ?? 52}
                  alignOffset={currentlyRenderedElement()?.data.popover.positioner.alignOffset ?? 0}
                  sideOffset={currentlyRenderedElement()?.data.popover.positioner.sideOffset ?? 0}
                  trackAnchor={currentlyRenderedElement()?.data.popover.positioner.trackAnchor ?? true}
                  sticky={currentlyRenderedElement()?.data.popover.positioner.sticky ?? true}
                  collisionBoundary={
                    currentlyRenderedElement()?.data.popover.positioner.collisionBoundary ??
                    (typeof document !== 'undefined' ? document.documentElement : undefined)
                  }
                  collisionPadding={currentlyRenderedElement()?.data.popover.positioner.collisionPadding ?? 24}
                  collisionAvoidance={
                    currentlyRenderedElement()?.data.popover.positioner.collisionAvoidance ?? {
                      align: 'shift',
                      side: 'none',
                    }
                  }
                >
                  <PopoverPopup
                    variant="scenery"
                    class={cn(interaction.isActive() && 'quick-hide', content() == null && 'hidden')}
                  >
                    <PopoverArrow variant="scenery" />
                    <Show when={content()}>{(c) => <Dynamic component={c()} />}</Show>
                  </PopoverPopup>
                </PopoverPrimitive.Positioner>
              )}
            </Show>
          </div>
        </div>
      </PopoverPrimitive.Portal>
    </>
  )
}
