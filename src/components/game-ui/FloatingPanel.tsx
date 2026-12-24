import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { useDraggable } from '@dnd-kit/solid'
import { useMutation, useQuery } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, Match, on, onCleanup, Show, Switch, type JSX } from 'solid-js'
import { ChatPanel } from './ChatPanel'
import { FloatingContext } from './FloatingContext'
import { CALL, clampToScreen, newWindowSpot, openWindows, type Size } from './openWindows'
import { phone } from './phone/phone'
import { RtcPanel } from './rtc-panel/RtcPanel'
import './windows.css'

type Panel = PanelTypeChat | PanelTypeRTC

/** One open chat or call, in a window that can be moved. Every call has a panel, but starts on the phone. */
export function FloatingPanel(props: { id: Id<'floating_panels'>; screen: Size }) {
  const { data: panel } = useQuery(api.floatingPanels.findById, () => ({ id: props.id }))
  const shown = () => {
    const each = panel()
    return each && (each.type === 'chat' || phone.callPlace() === 'classic') ? each : undefined
  }
  return <Show when={shown()}>{(p) => <OpenWindow panel={p()} screen={props.screen} />}</Show>
}

function OpenWindow(props: { panel: Panel; screen: Size }) {
  const deletePanel = useMutation(api.floatingPanels.remove)
  const { data: position } = useQuery(
    api.floatingPanels.position,
    () => ({ id: props.panel.positionId }),
    () => ({ keepPreviousData: true }),
  )
  const key = createMemo(() => (props.panel.type === 'chat' ? props.panel.chatId : CALL))
  const [size, setSize] = createSignal<Size>({ width: 0, height: 0 })

  const { ref, handleRef } = useDraggable({
    get id() {
      return props.panel.positionId
    },
  })

  createEffect(
    on(key, (opened) => {
      openWindows.raise(opened)
      onCleanup(() => openWindows.remove(opened))
    }),
  )

  // Calls start on the phone, so they arrive without a place, at 0, 0.
  let assigned: Coords | undefined
  const style = createMemo<JSX.CSSProperties>(() => {
    const saved = openWindows.dropped(props.panel.positionId) ?? position()
    if (!saved) return { visibility: 'hidden' }
    const wanted = saved.x === 0 && saved.y === 0 ? (assigned ??= newWindowSpot('call')) : saved
    const { x, y } = clampToScreen(wanted, size(), props.screen)
    return { 'z-index': openWindows.layer(key()) + 1, transform: `translate(${x}px, ${y}px)` }
  })

  function measure(element: HTMLElement) {
    const observer = new ResizeObserver(() => setSize({ width: element.offsetWidth, height: element.offsetHeight }))
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }

  /** Space is for jumping. It must not press the last button that was clicked as well. */
  function letGoOfButton(event: MouseEvent) {
    const button = event.target instanceof Element ? event.target.closest('button') : null
    if (event.detail > 0 && button && !button.hasAttribute('aria-haspopup')) button.blur()
  }

  return (
    <FloatingContext.Provider
      value={{
        handleRef,
        closePanel: () => void deletePanel.mutate({ floatingPanelId: props.panel._id }),
      }}
    >
      <div
        id={props.panel.positionId}
        ref={(element) => {
          ref(element)
          measure(element)
        }}
        class="open-window"
        data-interactive="true"
        data-kind={props.panel.type}
        style={style()}
        on:pointerdown={{ handleEvent: () => openWindows.raise(key()), capture: true }}
        on:focusin={() => openWindows.raise(key())}
        on:click={letGoOfButton}
      >
        <Switch>
          <Match when={props.panel.type === 'chat' && props.panel}>
            {(chat) => <ChatPanel chatId={(chat() as PanelTypeChat).chatId} />}
          </Match>
          <Match when={props.panel.type === 'rtc'}>
            <RtcPanel place="classic" />
          </Match>
        </Switch>
      </div>
    </FloatingContext.Provider>
  )
}
