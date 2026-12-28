import { freeze } from '@/lib/freeze'
import { withoutHeld } from '@/lib/held-keys'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { layoutBackend, layoutSurface } from '@/routes/_authed/-components/layoutEditor'
import { getHotkeyManager, getKeyStateTracker } from '@tanstack/solid-hotkeys'
import { useConvexClient } from 'convex-solidjs'
import { createEffect, createSignal, on, onCleanup, onMount } from 'solid-js'
import { editorURL, gameURL } from '../../../engine-bridge/url'

import { layout, type EngineHost, type SfxAsset } from '../../../engine/src/host'
import soundManifest from '@/audio/manifest.json'
import audioIndexSource from '@/audio/index.ts?raw'
import { fitFrame, readView } from '../../../engine/src/logic/frame'
import { engine as engineSwitch } from './engine'
import './engine-frame.css'
import { phone } from './phone/phone'

const onPhone = (event: Event) =>
  event.composedPath().some((node) => node instanceof Element && node.matches('.hog-phone'))

const isTyping = (event: Event) =>
  event
    .composedPath()
    .some(
      (node) =>
        node instanceof HTMLElement &&
        (node.isContentEditable || node.matches('input:not([type=checkbox], [type=range]), textarea, select')),
    )

/**
 * Mounts and unmounts the engine. Shift+Enter does both. It also opens from the phone, see `engine.ts`, or with
 * `?engine` in the address.
 */
const SFX_META: Record<string, { group: string; loop?: boolean }> = {
  'accept.m4a': { group: 'calls' },
  'accept.webm': { group: 'calls' },
  'call.m4a': { group: 'calls', loop: true },
  'call.webm': { group: 'calls', loop: true },
  'dial.m4a': { group: 'calls', loop: true },
  'dial.webm': { group: 'calls', loop: true },
  'end.m4a': { group: 'calls' },
  'end.webm': { group: 'calls' },
  'reject.m4a': { group: 'calls' },
  'reject.webm': { group: 'calls' },
  'dramatic_music.webm': { group: 'music' },
  'oblpiano.mp3': { group: 'music', loop: true },
  'oblpiano.webm': { group: 'music', loop: true },
  'prehog_loop_1.webm': { group: 'music', loop: true },
  'foley_footstep_carpet_sprite.webm': { group: 'footsteps', loop: true },
  'foley_footstep_concrete.webm': { group: 'footsteps', loop: true },
  'footsteps_floor.webm': { group: 'footsteps', loop: true },
  'footsteps_stone.webm': { group: 'footsteps', loop: true },
  'fire.webm': { group: 'effects', loop: true },
  'match_synth_1.webm': { group: 'effects' },
  'match_synth_2.webm': { group: 'effects' },
  'pop_1.webm': { group: 'effects' },
  'pop_2.webm': { group: 'unused' },
  'pop_3.webm': { group: 'effects' },
  'pop_4.webm': { group: 'unused' },
  'sci_fi_hover_high.webm': { group: 'effects' },
  'cancel.webm': { group: 'ui' },
  'toggle_off.webm': { group: 'unused' },
  'toggle_on.webm': { group: 'ui' },
}

function findAudioUsages(name: string): string[] {
  const refs: string[] = []
  const needle = `'${name}'`
  const lines = audioIndexSource.split('\n')
  lines.forEach((line, index) => {
    if (!line.trim().startsWith('//') && line.includes(needle)) {
      refs.push(`src/audio/index.ts:${index + 1}`)
    }
  })
  return refs
}

const SFX_ASSETS: SfxAsset[] = Object.entries(soundManifest).map(([name, entry]) => {
  const usedIn = findAudioUsages(name)
  return {
    name,
    url: entry.url,
    size: entry.size,
    format: entry.format,
    duration: entry.duration,
    sampleRate: entry.sampleRate,
    channels: entry.channels === 'mono' || entry.channels === 'stereo' ? entry.channels : undefined,
    group: usedIn.length === 0 ? 'unused' : (SFX_META[name]?.group ?? 'other'),
    loop: SFX_META[name]?.loop,
    usedIn,
  }
})

export function EngineToggle() {
  if (typeof window === 'undefined' || window.parent !== window) return null
  const client = useConvexClient()
  const { gameState, scene, player, interaction, popover } = useGlobalState()
  const { isOpen: open, setOpen } = engineSwitch
  const desktop = matchMedia('(min-width:900px) and (min-height:600px), (hover: hover) and (pointer: fine)')
  const [enabled, setEnabled] = createSignal(desktop.matches)
  let dispose: (() => void) | undefined
  let unmountCurrent: (() => void) | undefined
  let activeEngine: EngineHost | undefined
  let activePlayground = false
  let reloadSeq = 0
  let releaseKeyboard: (() => void) | undefined
  let element: HTMLElement | undefined
  const url = (next: URL) => History.prototype.replaceState.call(history, history.state, '', next)
  function clearFrame() {
    const root = document.documentElement
    root.removeAttribute('data-engine')
    root.removeAttribute('data-engine-preview')
    for (const key of ['width', 'height', 'top', 'left', 'scale']) root.style.removeProperty('--engine-frame-' + key)
  }
  function applySavedPreview() {
    const saved = readView()
    if (saved === 'fit') {
      const hadFrame = document.documentElement.hasAttribute('data-engine')
      clearFrame()
      engineSwitch.setPreview(false)
      if (hadFrame) gameState.resizeFrame()
      return
    }
    layout({
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
      preview: fitFrame(saved, { width: innerWidth, height: innerHeight }),
    })
    engineSwitch.setPreview(true)
    gameState.resizeFrame()
  }
  function detach() {
    releaseKeyboard?.()
    releaseKeyboard = undefined
    dispose?.()
    dispose = undefined
    freeze.stop()
    engineSwitch.setTool(null)
    engineSwitch.setShown({ hitboxes: false, readouts: false })
    engineSwitch.setElement(undefined)
    engineSwitch.setPhoneOut(false)
    engineSwitch.setCamera(undefined)
    element?.remove()
    element = undefined
    setOpen(false)
    applySavedPreview()
  }
  function exit() {
    detach()
    url(gameURL(location.href))
  }

  /** The game and the engine share the keyboard. For every key that goes down, `mine` says if it is the game's. */
  function shareKeyboard(host: HTMLElement, mine: (event: KeyboardEvent) => boolean) {
    const listeners = new AbortController()
    const { signal } = listeners
    const tracker = getKeyStateTracker()
    const setHeldKeys = tracker.store.setState
    // The tracker remembers every key, and tells about all of them when any other goes down or up.
    const hidden = new Set<string>()
    let decided: { event: Event; mine: boolean } | undefined
    const isMine = (event: KeyboardEvent) => {
      if (decided?.event !== event) decided = { event, mine: mine(event) }
      return decided.mine
    }
    // The tracker listens on the window before anybody else, so it is asked here and not stopped on the way.
    tracker.store.setState = (update) => {
      const event = window.event
      if (event instanceof KeyboardEvent && event.type === 'keydown') {
        if (!isMine(event)) return void hidden.add(event.code)
        hidden.delete(event.code)
      }
      setHeldKeys((state) => withoutHeld(update(state), hidden))
    }
    window.addEventListener('keyup', (event) => hidden.delete(event.code), { capture: true, signal })
    window.addEventListener('blur', () => hidden.clear(), { signal })
    // Hotkeys listen on the document. They sit out the keys that are not theirs, also those from the engine's fields.
    let release: (() => void) | undefined
    const listen = () => {
      release?.()
      release = undefined
    }
    window.addEventListener(
      'keydown',
      (event) => {
        listen()
        if (isMine(event)) return
        release = getHotkeyManager().activateScope('engine', { exclusive: true })
        setTimeout(listen)
      },
      { capture: true, signal },
    )
    document.addEventListener(
      'keydown',
      (event) => {
        if (!event.composedPath().includes(host) && !onPhone(event) && !isMine(event)) event.stopPropagation()
      },
      { capture: true, signal },
    )
    host.addEventListener('keydown', (event) => !isMine(event) && event.stopPropagation(), { signal })
    return () => {
      listeners.abort()
      tracker.store.setState = setHeldKeys
      listen()
    }
  }

  /** `fromGame`: somebody is looking at the street, and the canvas starts with exactly that. */
  async function enter({ playground = false, fromGame = false } = {}) {
    if (!desktop.matches || element || !client) return
    const host = document.createElement('div')
    element = host
    host.className = 'engine-host'
    host.dataset.engineHost = ''
    document.body.append(host)
    engineSwitch.setElement(host)
    setOpen(true)
    url(editorURL(location.href, playground))
    let mine = (_event: KeyboardEvent) => true
    releaseKeyboard = shareKeyboard(host, (event) => onPhone(event) || mine(event))
    const surface = layoutSurface(gameState, player)
    const engine: EngineHost = {
      ...surface,
      backend: layoutBackend(client),
      sounds: () => SFX_ASSETS,
      layout(next) {
        layout(next)
        engineSwitch.setPreview(!!next.preview)
        gameState.resizeFrame()
      },
      view: () => (fromGame ? surface.host.frame() : null),
      camera: (at) => void engineSwitch.setCamera(at ?? undefined),
      asking: () => (interaction.isActive() ? 'dialog' : popover.isOpen() ? 'prompt' : null),
      jump: () => void player.jump(),
      freeze: (on) => (on ? freeze.start((target) => !!target && host.contains(target)) : freeze.stop()),
      keys: (next) => void (mine = next),
      tool: (part) => void engineSwitch.setTool(part),
      show: (what) => void engineSwitch.setShown(what),
      phone: engineSwitch.setPhoneOut,
      exit,
    }
    try {
      const path = '/engine/assets/editor.js'
      const { mount } = await import(/* @vite-ignore */ path)
      if (element === host) {
        activeEngine = engine
        activePlayground = playground
        unmountCurrent = mount(host, engine, { playground }) as () => void
        dispose = () => {
          unmountCurrent?.()
          unmountCurrent = undefined
          activeEngine = undefined
          queueMicrotask(() => {
            if (!element && scene.ref?.isConnected) scene.centerCameraAtPlayer(player, gameState.scene())
          })
        }
      }
    } catch (error) {
      detach()
      framing.coverTo(0, true)
      throw error
    }
  }
  function start() {
    // The street stays where it is while the phone goes away. The engine's camera takes over from there.
    const cover = framing.cover()
    phone.close()
    framing.coverTo(cover, true)
    void enter({ fromGame: true })
  }
  onMount(() => {
    const toggle = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.isComposing || !enabled() || isTyping(event)) return
      // Like the phone, it doesn't come out in the middle of a conversation.
      if (!open() && (player.isLocked() || interaction.isActive())) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.repeat) return
      if (open()) exit()
      else start()
    }
    window.addEventListener('keydown', toggle, { capture: true })
    onCleanup(() => window.removeEventListener('keydown', toggle, { capture: true }))
  })
  onMount(() => {
    const onResize = () => {
      if (!open() && !element) applySavedPreview()
    }
    const change = () => {
      setEnabled(desktop.matches)
      if (!desktop.matches) detach()
      else {
        const mode = new URL(location.href).searchParams.get('engine')
        if (mode !== null && ['', 'true', '1', 'components'].includes(mode))
          void enter({ playground: mode === 'components' })
        else onResize()
      }
    }
    change()
    window.addEventListener('resize', onResize)
    desktop.addEventListener('change', change)
    onCleanup(() => {
      window.removeEventListener('resize', onResize)
      desktop.removeEventListener('change', change)
      detach()
    })
  })
  if (import.meta.hot) {
    const onEngineUpdate = async (data?: { t?: number }) => {
      const host = element
      const current = activeEngine
      if (!host || !current) return
      const seq = ++reloadSeq
      try {
        const path = `/engine/assets/editor.js?t=${data?.t ?? Date.now()}`
        const { mount } = await import(/* @vite-ignore */ path)
        if (seq !== reloadSeq || element !== host || activeEngine !== current) return
        unmountCurrent?.()
        unmountCurrent = mount(host, current, { playground: activePlayground }) as () => void
      } catch (error) {
        console.error('[engine] Hot reload failed', error)
      }
    }
    import.meta.hot.on('engine:update', onEngineUpdate)
    onCleanup(() => import.meta.hot?.off('engine:update', onEngineUpdate))
  }
  // Going through a door changes the address. A reload should still open the engine.
  createEffect(on(gameState.currentScene, () => open() && url(editorURL(location.href)), { defer: true }))
  // The phone can also be put away on the phone itself, so the engine's button follows it.
  createEffect(
    on(phone.isOpen, (out) => element?.dispatchEvent(new CustomEvent('phone', { detail: out })), { defer: true }),
  )
  createEffect(() => engineSwitch.offer(enabled() && !open() ? start : undefined))
  onCleanup(() => engineSwitch.offer(undefined))
  return null
}
