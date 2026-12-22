import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { guest } from '@/lib/guest'
import { FramingChrome, FramingSwitcher } from '@/routes/_authed/-components/framing/FramingChrome'
import { useStableQuery } from '@/lib/useStableQuery'
import { SnapModifier } from '@dnd-kit/abstract/modifiers'
import { Feedback, PointerSensor } from '@dnd-kit/dom'
import { RestrictToWindow } from '@dnd-kit/dom/modifiers'
import { DragDropProvider } from '@dnd-kit/solid'
import { useMutation } from 'convex-solidjs'
import { For, Show } from 'solid-js'
import { FloatingPanel } from './FloatingPanel'
import { SignInModal } from './SignInModal'
import { useArrivalPing } from './useArrivalPing'

/** What floats over the game. Chats, account and pings are painted on a shop window, see `ShopWindow`. */
export function GameUI() {
  useArrivalPing()
  return (
    <>
      <Show when={!guest.playing()}>
        <OpenChats />
      </Show>
      <FramingChrome />
      <FramingSwitcher />
      <SignInModal />
    </>
  )
}

/** The windows of the chats and calls somebody has open. They need an account. */
function OpenChats() {
  const floatingPanels = useStableQuery(api.users.floatingPanels, {}, { initialData: [] })
  const updatePosition = useMutation(api.floatingPanels.updatePosition)

  function updatePanelPosition(id: Id<'floating_panels_position'>, rect: Pick<DOMRect, 'left' | 'top'>) {
    void updatePosition.mutate({ id, x: Math.round(rect.left), y: Math.round(rect.top) })
  }

  return (
    <DragDropProvider
      modifiers={[SnapModifier.configure({ size: 1 }), RestrictToWindow]}
      plugins={(defaults) => [...defaults, Feedback.configure({ feedback: 'move' })]}
      sensors={[
        PointerSensor.configure({
          preventActivation(e) {
            return e.target instanceof Element && e.target.closest('[data-no-drag]') !== null
          },
        }),
      ]}
      onDragEnd={(e) => {
        if (!e.operation.shape || !e.operation.source) return
        const { source, shape } = e.operation

        updatePanelPosition(source.id as Id<'floating_panels_position'>, shape.current.boundingRectangle)
      }}
    >
      <For each={floatingPanels.data()}>{(panel) => <FloatingPanel id={panel._id} />}</For>
    </DragDropProvider>
  )
}
