import { getHotkeyManager, getKeyStateTracker } from '@tanstack/solid-hotkeys'
import { useConvexClient } from 'convex-solidjs'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { layoutBackend, layoutSurface } from '@/routes/_authed/-components/layoutEditor'
import { Button } from '@/components/ui/button'
import { BoxIcon } from 'lucide-solid'
import { createSignal, onCleanup, onMount, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { editorURL, gameURL } from '../../../engine-bridge/url'

import { layout, type EngineHost } from '../../../engine/src/host'
import './engine-frame.css'
export function EngineToggle() {
  if (typeof window === 'undefined' || window.parent !== window) return null
  const client = useConvexClient()
  const { gameState, scene, player } = useGlobalState()
  const [open, setOpen] = createSignal(false)
  const desktop = matchMedia('(min-width:1280px) and (min-height:720px)')
  const [enabled, setEnabled] = createSignal(desktop.matches)
  let dispose: (() => void) | undefined
  let removeKeyboardGuard: (() => void) | undefined
  let element: HTMLElement | undefined
  const url = (next: URL) => History.prototype.replaceState.call(history, history.state, '', next)
  function detach() {
    const disposeFrame = document.documentElement.hasAttribute('data-engine')
    removeKeyboardGuard?.()
    removeKeyboardGuard = undefined
    dispose?.()
    dispose = undefined
    element?.remove()
    element = undefined
    const root = document.documentElement
    root.removeAttribute('data-engine')
    root.removeAttribute('data-engine-playing')
    for (const key of ['width', 'height', 'top', 'left', 'scale']) root.style.removeProperty('--engine-frame-' + key)
    if (disposeFrame) gameState.resizeFrame()
    setOpen(false)
  }
  function exit() {
    detach()
    url(gameURL(location.href))
  }
  async function enter(playground = false) {
    if (!desktop.matches || element || !client) return
    const host = document.createElement('div')
    element = host
    host.className = 'engine-host'
    host.dataset.engineHost = ''
    document.body.append(host)
    setOpen(true)
    url(editorURL(location.href, playground))
    const root = document.documentElement
    const tracker = getKeyStateTracker()
    const listeners = new AbortController()
    const { signal } = listeners
    let releaseScope: (() => void) | undefined
    const setHeldState = tracker.store.setState
    tracker.store.setState = (update) => {
      // The tracker runs first on window capture. Suppress its synchronous game updates in Edit.
      if (!releaseScope) setHeldState(update)
    }
    const releaseKey = (key: string, code?: string) => {
      // Target only the window tracker, without reaching document hotkeys.
      window.dispatchEvent(new KeyboardEvent('keyup', { key, code }))
    }
    const guard = (event: KeyboardEvent) => {
      if (releaseScope) event.stopPropagation()
    }
    const guardOutsideHost = (event: KeyboardEvent) => {
      if (!event.composedPath().includes(host)) guard(event)
    }
    for (const type of ['keydown', 'keyup'] as const) {
      document.addEventListener(type, guardOutsideHost, { capture: true, signal })
      host.addEventListener(type, guard, { signal })
    }
    window.addEventListener(
      'keydown',
      (event) => {
        if (releaseScope) releaseKey(event.key, event.code)
      },
      { capture: true, signal },
    )
    const syncKeyboardGuard = () => {
      const editing = root.hasAttribute('data-engine') && !root.hasAttribute('data-engine-playing')
      if (editing === !!releaseScope) return
      for (const key of tracker.getHeldKeys()) releaseKey(key)
      if (editing) {
        // Capture-phase game hotkeys see shadow-host events before the host does.
        releaseScope = getHotkeyManager().activateScope('engine-edit', { exclusive: true })
      } else {
        releaseScope?.()
        releaseScope = undefined
      }
    }
    removeKeyboardGuard = () => {
      listeners.abort()
      tracker.store.setState = setHeldState
      releaseScope?.()
    }
    const engine: EngineHost = {
      ...layoutSurface(gameState, scene, player),
      backend: layoutBackend(client),
      layout(next) {
        layout(next)
        syncKeyboardGuard()
        gameState.resizeFrame()
      },
      exit,
    }
    const position = { x: player.x, y: player.y, scene: gameState.currentScene() }
    try {
      const path = '/engine/assets/editor.js'
      const { mount } = await import(/* @vite-ignore */ path)
      if (element === host) {
        const unmount = mount(host, engine, { playground }) as () => void
        dispose = () => {
          unmount()
          queueMicrotask(() => {
            if (element || gameState.currentScene() !== position.scene || !scene.ref?.isConnected) return
            const cache = gameState.scene()
            const point = cache.static.geometry.move(position, { x: 0, y: 0 })
            player.updatePosition(point.x, cache, point.y)
            scene.centerCameraAtPlayer(player, cache)
          })
        }
      }
    } catch (error) {
      detach()
      throw error
    }
  }
  onMount(() => {
    const change = () => {
      setEnabled(desktop.matches)
      if (!desktop.matches) detach()
      else {
        const mode = new URL(location.href).searchParams.get('engine')
        if (mode !== null && ['', 'true', '1', 'components'].includes(mode)) void enter(mode === 'components')
      }
    }
    change()
    desktop.addEventListener('change', change)
    onCleanup(() => {
      desktop.removeEventListener('change', change)
      detach()
    })
  })
  return (
    <Portal>
      <Show when={enabled() && !open()}>
        <div data-surface="hud" data-interactive="true" class="fixed right-4 bottom-4 z-(--z-tooltip)">
          <Button
            variant="outline"
            size="sm"
            class="font-hud shadow-sm"
            title="Open engine mode"
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') event.stopPropagation()
            }}
            onClick={() => void enter()}
          >
            <BoxIcon aria-hidden="true" /> Engine
          </Button>
        </div>
      </Show>
    </Portal>
  )
}
