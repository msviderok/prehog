import { Button } from '@/components/ui/button'
import { BoxIcon } from 'lucide-solid'
import { createSignal, onCleanup, onMount, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { editorURL, gameURL } from '../../../engine-bridge/url'
import {
  clampDockWidth, defaultDockWidth, maxDockWidth, releaseDockWidth, rememberedDockWidth,
} from '../../../engine-bridge/dock'
import { attachSidebar } from '../../../engine-bridge/session'
import './engine-frame.css'

const widthProperty = '--engine-desktop-panel'
const widthStorage = 'prehog.engine.width'

function readDockWidth() {
  try {
    const width = Number(localStorage.getItem(widthStorage))
    if (Number.isFinite(width) && width > 0) return width
  } catch {}
  return defaultDockWidth
}

export function EngineToggle() {
  if (typeof window === 'undefined' || window.parent !== window) return null
  const mode = new URL(location.href).searchParams.get('engine')
  const [open, setOpen] = createSignal(mode !== null && ['', 'true', '1', 'components'].includes(mode))
  const [mounted, setMounted] = createSignal(open())
  const root = document.documentElement
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const bottomDock = matchMedia('(max-width: 720px)')
  const [desktop, setDesktop] = createSignal(!bottomDock.matches)
  let remembered = readDockWidth()
  let dockWidth = clampDockWidth(remembered, root.clientWidth)
  let dockMotion: Animation | undefined
  let grip: HTMLDivElement | undefined
  let openButton: HTMLButtonElement | undefined
  let drag: { pointer: number; start: number; offset: number } | undefined
  const fullInsets = ['0px', '0px', '0px', '0px']
  let pointerOpen = false
  let components = mode === 'components'
  let sidebar: HTMLIFrameElement | undefined
  let ready = false
  let viewport: HTMLElement | null
  let frameMotion: Animation | undefined
  let revision = 0
  const syncURL = () => {
    const url = open() ? editorURL(location.href, components) : gameURL(location.href)
    // This is editor state only. Avoid a router navigation and its route loaders.
    if (url.href !== location.href) History.prototype.replaceState.call(history, history.state, '', url)
  }
  function detach() {
    revision++
    stopDrag()
    dockMotion?.cancel()
    frameMotion?.cancel()
    frameMotion = undefined
    attachSidebar(undefined)
    sidebar = undefined
    ready = false
    viewport?.style.removeProperty('--engine-width')
    root.removeAttribute('data-engine')
  }
  function frameInsets() {
    if (!viewport || !root.hasAttribute('data-engine')) return fullInsets
    const { top, right, bottom, left } = viewport.getBoundingClientRect()
    return [top, root.clientWidth - right, root.clientHeight - bottom, left].map(value => `${value}px`)
  }
  function frameTransition(entering: boolean, motion: boolean) {
    const from = motion ? frameInsets() : fullInsets
    frameMotion?.cancel()
    frameMotion = undefined
    if (entering) root.setAttribute('data-engine', '')
    if (!viewport || !motion) return

    // The docked rect already includes the width preset and centered margins.
    // Let the animated insets determine width until the dock styles take over.
    const to = entering ? frameInsets() : fullInsets
    const keyframe = ([top, right, bottom, left]: string[]) => ({
      top, right, bottom, left, maxWidth: 'none',
    })
    frameMotion = viewport.animate([keyframe(from), keyframe(to)], {
      duration: entering ? 160 : 130,
      easing: getComputedStyle(viewport).getPropertyValue('--ease-out').trim(),
      fill: entering ? 'none' : 'forwards',
    })
    return frameMotion
  }
  function toggle(enabled: boolean, pointer: boolean) {
    if (enabled === open()) return
    const current = ++revision
    setOpen(enabled)
    syncURL()
    if (enabled) {
      syncDockSize()
      pointerOpen = pointer
      setMounted(true)
      if (ready) reveal()
      return
    }
    stopDrag()
    if (!sidebar || !ready || !pointer || reducedMotion.matches) return finishClose()
    sidebar.inert = true
    sidebar.dataset.motion = 'true'
    sidebar.removeAttribute('data-visible')
    const exit = frameTransition(false, true)
    void Promise.allSettled([exit?.finished, ...sidebar.getAnimations().map(animation => animation.finished)]).then(() => {
      if (revision === current) finishClose()
    })
  }
  function finishClose() {
    detach()
    components = false
    setMounted(false)
  }
  function reveal() {
    if (!sidebar) return
    const motion = pointerOpen && !reducedMotion.matches
    frameTransition(true, motion)
    sidebar.inert = false
    sidebar.dataset.motion = String(motion)
    sidebar.setAttribute('data-visible', '')
  }
  function loaded() {
    if (!sidebar || !open()) return
    ready = true
    reveal()
    attachSidebar(sidebar.contentWindow ?? undefined)
    sendScene()
  }
  function motionPreferenceChanged() {
    if (!reducedMotion.matches) return
    dockMotion?.cancel()
    if (!open() && mounted()) finishClose()
    else if (ready) reveal()
  }
  function writeDockWidth(width: number) {
    dockWidth = width
    root.style.setProperty(widthProperty, `${width}px`)
    grip?.setAttribute('aria-valuenow', String(width))
    grip?.setAttribute('aria-valuemax', String(maxDockWidth(root.clientWidth)))
  }
  function syncDockSize() {
    if (bottomDock.matches) stopDrag()
    setDesktop(!bottomDock.matches)
    dockMotion?.cancel()
    if (!drag) writeDockWidth(clampDockWidth(remembered, root.clientWidth))
    else writeDockWidth(clampDockWidth(dockWidth, root.clientWidth))
  }
  function resizeDock(width: number, animate: boolean) {
    const from = dockWidth
    dockMotion?.cancel()
    writeDockWidth(width)
    if (animate && from !== width && !reducedMotion.matches) {
      dockMotion = root.animate([{ [widthProperty]: `${from}px` }, { [widthProperty]: `${width}px` }], {
        duration: 160,
        easing: getComputedStyle(root).getPropertyValue('--ease-out').trim(),
      })
    }
  }
  function settleDockWidth(width: number, animate: boolean) {
    resizeDock(width, animate)
    remembered = rememberedDockWidth(remembered, width)
    try {
      localStorage.setItem(widthStorage, String(remembered))
    } catch {}
  }
  function stopDrag() {
    if (!drag) return
    const { pointer } = drag
    drag = undefined
    if (grip?.hasPointerCapture(pointer)) grip.releasePointerCapture(pointer)
  }
  function closeFromGrip(pointer: boolean) {
    toggle(false, pointer)
    queueMicrotask(() => openButton?.focus())
  }
  function startDrag(event: PointerEvent) {
    if (event.button !== 0 || drag || !grip) return
    const width = parseFloat(getComputedStyle(root).getPropertyValue(widthProperty))
    dockMotion?.cancel()
    writeDockWidth(width)
    drag = { pointer: event.pointerId, start: event.clientX, offset: root.clientWidth - event.clientX - width }
    grip.setPointerCapture(event.pointerId)
  }
  function moveDrag(event: PointerEvent) {
    if (drag?.pointer !== event.pointerId) return
    writeDockWidth(clampDockWidth(root.clientWidth - event.clientX - drag.offset, root.clientWidth))
  }
  function releaseDrag(event: PointerEvent) {
    if (drag?.pointer !== event.pointerId) return
    const width = releaseDockWidth(root.clientWidth - event.clientX - drag.offset, root.clientWidth)
    const moved = event.clientX !== drag.start
    stopDrag()
    if (!moved) {
      writeDockWidth(clampDockWidth(remembered, root.clientWidth))
      return
    }
    if (width) settleDockWidth(width, true)
    else closeFromGrip(true)
  }
  function cancelDrag(event: PointerEvent) {
    if (drag?.pointer !== event.pointerId) return
    stopDrag()
    resizeDock(clampDockWidth(remembered, root.clientWidth), true)
  }
  function resizeKey(event: KeyboardEvent) {
    const widths: Record<string, number> = {
      ArrowLeft: dockWidth + 10,
      ArrowRight: dockWidth - 10,
      End: maxDockWidth(root.clientWidth),
      Enter: defaultDockWidth,
    }
    const width = widths[event.key]
    if (width === undefined && event.key !== 'Home') return
    event.preventDefault()
    event.stopPropagation()
    stopDrag()
    if (width === undefined) closeFromGrip(false)
    else settleDockWidth(clampDockWidth(width, root.clientWidth), false)
  }
  function sendScene() {
    if (!sidebar?.contentWindow || !viewport) return
    sidebar.contentWindow.postMessage({
      type: 'engine.scene', path: location.pathname, components,
      width: viewport.clientWidth, height: viewport.clientHeight,
      bottomDock: bottomDock.matches,
    }, location.origin)
  }
  function navigation() {
    syncURL()
    sendScene()
  }
  function message(event: MessageEvent) {
    if (!sidebar?.contentWindow || event.source !== sidebar.contentWindow || event.origin !== location.origin) return
    const data = event.data
    if (data?.type === 'engine.exit') toggle(false, data.pointer === true)
    if (data?.type === 'engine.components' && typeof data.open === 'boolean') {
      components = data.open
      syncURL()
    }
    if (data?.type === 'engine.width' && ['100%', '390px', '768px'].includes(data.width)) {
      viewport?.style.setProperty('--engine-width', data.width)
    }
  }
  onMount(() => {
    viewport = document.querySelector<HTMLElement>('[data-game-frame]')
    syncDockSize()
    if (open() && !pointerOpen) root.setAttribute('data-engine', '')
    const observer = new ResizeObserver(sendScene)
    if (viewport) observer.observe(viewport)
    window.addEventListener('message', message)
    window.addEventListener('prehog:navigation', navigation)
    window.addEventListener('resize', syncDockSize)
    bottomDock.addEventListener('change', sendScene)
    bottomDock.addEventListener('change', syncDockSize)
    reducedMotion.addEventListener('change', motionPreferenceChanged)
    onCleanup(() => {
      observer.disconnect()
      window.removeEventListener('message', message)
      window.removeEventListener('prehog:navigation', navigation)
      window.removeEventListener('resize', syncDockSize)
      bottomDock.removeEventListener('change', sendScene)
      bottomDock.removeEventListener('change', syncDockSize)
      reducedMotion.removeEventListener('change', motionPreferenceChanged)
      detach()
      root.style.removeProperty(widthProperty)
    })
  })
  return (
    <Portal>
      <Show when={mounted()}>
        <iframe ref={sidebar} class="engine-sidebar" title="Prehog Engine" src="/engine/sidebar.html"
          inert onLoad={loaded} />
      </Show>
      <Show when={open() && desktop()}>
        <div ref={grip} class="engine-grip" role="separator" tabIndex={0}
          aria-label="Resize library" aria-orientation="vertical" aria-valuemin={0}
          aria-valuemax={maxDockWidth(root.clientWidth)} aria-valuenow={dockWidth}
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={releaseDrag}
          onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}
          onKeyDown={resizeKey}
          onDblClick={() => settleDockWidth(clampDockWidth(defaultDockWidth, root.clientWidth), false)} />
      </Show>
      <Show when={!open()}>
        <div data-surface="hud" data-interactive="true" class="fixed right-4 bottom-4 z-(--z-tooltip)">
          <Button ref={openButton} variant="outline" size="sm" class="font-hud shadow-sm" title="Open engine mode"
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation() }}
            onClick={event => toggle(true, event.detail > 0)}>
            <BoxIcon aria-hidden="true" /> Engine
          </Button>
        </div>
      </Show>
    </Portal>
  )
}
