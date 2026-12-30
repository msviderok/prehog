import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { guest } from '@/lib/guest'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useIntroGuideSync } from '@/routes/_authed/-components/introGuide'
import { HawgCall } from '@/routes/_authed/main/-tour/HawgCall'
import { TourCinema } from '@/routes/_authed/main/-tour/TourCinema'
import { TourSign } from '@/routes/_authed/main/-tour/TourSign'
import { useStableQuery } from '@/lib/useStableQuery'
import { SnapModifier } from '@dnd-kit/abstract/modifiers'
import { Accessibility, Feedback, PointerSensor } from '@dnd-kit/dom'
import { RestrictToElement } from '@dnd-kit/dom/modifiers'
import { DragDropProvider } from '@dnd-kit/solid'
import { useMutation } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { DeckControls } from './DeckControls'
import { FloatingPanel } from './FloatingPanel'
import { openWindows } from './openWindows'
import { coverOf } from './phone/land'
import { HogPhone } from './phone/HogPhone'
import { phone } from './phone/phone'
import { SignInModal } from './SignInModal'
import { useArrivalPing } from './useArrivalPing'

/**
 * What floats over the game. Everything there is to do is on the hedgehog's phone (`HogPhone`). Chats and calls can move
 * from there into windows of their own.
 */
export function GameUI() {
  const screen = useScreen()
  useArrivalPing()
  useIntroGuideSync()
  return (
    <>
      <Show when={!guest.playing()}>
        <OpenChats screen={screen()} />
      </Show>
      <HawgCall />
      <TourCinema />
      <TourSign />
      <DeckControls />
      <HogPhone />
      <SignInModal />
    </>
  )
}

/** The windows of the chats and calls somebody has open. They need an account, and a screen that is wide enough. */
function OpenChats(props: { screen: ReturnType<typeof measureScreen> }) {
  // By id, not by place: closing a chat must not rebuild the one next to it.
  const floatingPanels = useStableQuery(api.users.floatingPanels, { reconcileKey: '_id' }, { initialData: [] })
  const updatePosition = useMutation(api.floatingPanels.updatePosition)
  const [stepping, setStepping] = createSignal(false)
  let area!: HTMLDivElement

  // They step aside for the phone, and come back to where they were put.
  const covered = createMemo(() => (phone.isOpen() ? coverOf(props.screen.width, props.screen.height) : 0))
  const room = () => ({ width: props.screen.width - covered(), height: props.screen.height })
  createEffect(
    on(
      covered,
      () => {
        setStepping(true)
        const timer = setTimeout(() => setStepping(false), 400)
        onCleanup(() => clearTimeout(timer))
      },
      { defer: true },
    ),
  )

  async function drop(id: Id<'floating_panels_position'>, rect: Pick<DOMRect, 'left' | 'top'>) {
    const spot = { x: Math.round(rect.left), y: Math.round(rect.top) }
    openWindows.drop(id, spot)
    try {
      await updatePosition.mutateAsync({ id, ...spot })
      // Dragged again in the meantime: that place counts.
      const latest = openWindows.dropped(id)
      if (latest?.x === spot.x && latest.y === spot.y) openWindows.drop(id, undefined)
    } catch (error) {
      console.warn('Could not save where the window is', error)
    }
  }

  return (
    <Portal>
      <DragDropProvider
        modifiers={[SnapModifier.configure({ size: 1 }), RestrictToElement.configure({ element: () => area })]}
        plugins={(defaults) => [
          // It turns the title bar into one big button, with the real buttons inside.
          ...defaults.filter((plugin) => plugin !== Accessibility),
          Feedback.configure({ feedback: 'move', dropAnimation: null }),
        ]}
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
          void drop(source.id as Id<'floating_panels_position'>, shape.current.boundingRectangle)
        }}
      >
        <div
          ref={area}
          class="open-windows"
          data-stepping={stepping() ? '' : undefined}
          style={{ right: `${12 + covered()}px` }}
        >
          <Show when={framing.layout()?.frame !== 'deck'}>
            <For each={floatingPanels.data()}>{(panel) => <FloatingPanel id={panel._id} screen={room()} />}</For>
          </Show>
        </div>
      </DragDropProvider>
    </Portal>
  )
}

/** How big the screen is, and for the styles how much of it the keyboard of a phone leaves. */
function useScreen() {
  const [screen, setScreen] = createSignal(measureScreen())
  const root = document.documentElement
  onMount(() => {
    const measure = () => setScreen(measureScreen())
    window.addEventListener('resize', measure)
    // The keyboard of a phone only changes this one.
    window.visualViewport?.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('scroll', measure)
    onCleanup(() => {
      window.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('scroll', measure)
    })
  })
  createEffect(() => {
    root.style.setProperty('--visible-top', `${screen().visibleTop}px`)
    root.style.setProperty('--visible-height', `${screen().visibleHeight}px`)
    root.toggleAttribute('data-keyboard', screen().height - screen().visibleHeight > 120)
  })
  onCleanup(() => root.removeAttribute('data-keyboard'))
  return screen
}

function measureScreen() {
  const { innerWidth: width, innerHeight: height, visualViewport: visual } = window
  // Zoomed in with two fingers: that is not a keyboard.
  const zoomed = !visual || visual.scale > 1.01
  return {
    width,
    height,
    visibleTop: zoomed ? 0 : Math.round(visual.offsetTop),
    visibleHeight: zoomed ? height : Math.round(visual.height),
  }
}
