import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useDraggable } from '@dnd-kit/solid'
import { useMutation, useQuery } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, Match, on, onCleanup, Show, Switch, type JSX } from 'solid-js'
import { ChatPanel } from './ChatPanel'
import { FloatingContext } from './FloatingContext'
import { CALL, clampToScreen, newWindowSpot, openWindows, type Size } from './openWindows'
import { RtcPanel } from './rtc-panel/RtcPanel'
import './windows.css'

type Panel = PanelTypeChat | PanelTypeRTC

/** One open chat or call. A window that can be moved, or a sheet on a screen that is taller than wide. */
export function FloatingPanel(props: { id: Id<'floating_panels'>; screen: Size }) {
  const { data: panel } = useQuery(api.floatingPanels.findById, () => ({ id: props.id }))
  return <Show when={panel()}>{(p) => <OpenWindow panel={p()} screen={props.screen} />}</Show>
}

function OpenWindow(props: { panel: Panel; screen: Size }) {
  const deletePanel = useMutation(api.floatingPanels.remove)
  const { data: position } = useQuery(
    api.floatingPanels.position,
    () => ({ id: props.panel.positionId }),
    () => ({ keepPreviousData: true }),
  )
  const key = createMemo(() => (props.panel.type === 'chat' ? props.panel.chatId : CALL))
  const docked = createMemo(() => framing.layout()?.shape === 'narrow')
  const full = () => docked() && openWindows.isFull(key())
  // One chat at a time, and none under a call that takes the whole screen. A call is always on top.
  const behind = () =>
    docked() &&
    key() !== CALL &&
    (openWindows.frontChat() !== key() || (openWindows.hasCall() && openWindows.isFull(CALL)))
  let root!: HTMLDivElement
  const [size, setSize] = createSignal<Size>({ width: 0, height: 0 })

  const { ref, handleRef } = useDraggable({
    get id() {
      return props.panel.positionId
    },
    get disabled() {
      return docked()
    },
  })

  createEffect(
    on(key, (opened) => {
      openWindows.show(opened)
      onCleanup(() => openWindows.remove(opened))
    }),
  )

  // Whoever calls you doesn't know your screen, so an incoming call arrives without a place, at 0, 0.
  let assigned: Coords | undefined
  const style = createMemo<JSX.CSSProperties>(() => {
    const saved = openWindows.dropped(props.panel.positionId) ?? position()
    if (!saved) return { visibility: 'hidden' }
    const layer = { 'z-index': openWindows.layer(key()) + 1 }
    if (docked()) return layer
    const wanted = saved.x === 0 && saved.y === 0 ? (assigned ??= newWindowSpot('call')) : saved
    const { x, y } = clampToScreen(wanted, size(), props.screen)
    return { ...layer, transform: `translate(${x}px, ${y}px)` }
  })

  function measure(element: HTMLElement) {
    const observer = new ResizeObserver(() => setSize({ width: element.offsetWidth, height: element.offsetHeight }))
    observer.observe(element)
    onCleanup(() => observer.disconnect())
  }

  /** The sheet grows upwards out of the bottom half, and drops back into it. */
  function toggleFull() {
    const before = root.getBoundingClientRect().top
    openWindows.toggleFull(key())
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const up = before - root.getBoundingClientRect().top
    if (up > 0) {
      root.animate([{ transform: `translateY(${up}px)` }, { transform: 'none' }], {
        duration: 280,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
      })
    } else {
      root.animate([{ transform: 'translateY(-28px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], {
        duration: 180,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      })
    }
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
        docked,
        full,
        toggleFull,
        visible: () => !behind(),
        closePanel: () => void deletePanel.mutate({ floatingPanelId: props.panel._id }),
      }}
    >
      <div
        id={props.panel.positionId}
        ref={(element) => {
          root = element
          ref(element)
          measure(element)
        }}
        class="open-window"
        data-interactive="true"
        data-docked={docked() ? '' : undefined}
        data-size={docked() ? (full() ? 'full' : props.panel.type === 'rtc' ? 'pip' : 'split') : undefined}
        data-kind={props.panel.type}
        data-behind={behind() ? '' : undefined}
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
            <RtcPanel />
          </Match>
        </Switch>
      </div>
    </FloatingContext.Provider>
  )
}
