import { DEBUG_SOUND_ENTRIES, setSoundRate, setSoundVolume } from '@/audio'
import { audition } from '@/audio/audition'
import { useAudioManager } from '@/audio/context'
import { DEFAULT_FOOTSTEP_SETTINGS } from '@/audio/footsteps'
import { audioLatency, MAX_AUDIO_LATENCY_MS, MIN_AUDIO_LATENCY_MS } from '@/audio/latency'
import audioIndexSource from '@/audio/index.ts?raw'
import soundManifest from '@/audio/manifest.json'
import { sound } from '@/audio/sound'
import { api } from '@/convex/api'
import { SKIN_INDEX } from '@/lib/constants'
import { freeze } from '@/lib/freeze'
import { withoutHeld } from '@/lib/held-keys'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { encounterPrefs } from '@/routes/_authed/-components/encounter-ui/encounterPrefs'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { layoutBackend, layoutSurface } from '@/routes/_authed/-components/layoutEditor'
import { filmGrain } from '@/routes/_authed/main/-tour/filmGrain'
import { getHotkeyManager, getKeyStateTracker } from '@tanstack/solid-hotkeys'
import { useLocation, useNavigate } from '@tanstack/solid-router'
import { useConvexClient } from 'convex-solidjs'
import { createEffect, createRoot, createSignal, on, onCleanup, onMount } from 'solid-js'
import { editorURL, gameURL } from '../../../engine-bridge/url'
import {
  layout,
  type EngineAudioApi,
  type EngineHost,
  type EnginePlayerApi,
  type EngineWorldApi,
  type SfxAsset,
} from '../../../engine/src/host'
import { fitFrame, readView } from '../../../engine/src/logic/frame'
import { createAudioSyncCalibration } from './createAudioSyncCalibration'
import { engine as engineSwitch } from './engine'
import './engine-frame.css'
import { LOOKS } from './phone/looks'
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

const ROUTES = [
  { label: 'Main', scene: 'main', to: '/main' },
  { label: 'Experience', scene: 'experience', to: '/experience' },
  { label: 'App', scene: 'application', to: '/application' },
  { label: 'Pet', scene: 'pet', to: '/pet' },
  { label: 'Personal', scene: 'personal', to: '/personal' },
] as const

const SKIN_ENTRIES = Object.entries(SKIN_INDEX) as Array<[keyof typeof SKIN_INDEX, number]>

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
  const { gameState, scene, player, interaction, popover, dialog, touchPhysics } = useGlobalState()
  const { footstepSettings, updateFootstepSettings, resetFootstepSettings, getFootstepReadout } = useAudioManager()
  const navigate = useNavigate()
  const routeLocation = useLocation()
  const setScene = useSingleFlightMutation(api.gameState.setScene)
  const updateVisuals = useSingleFlightMutation(api.gameState.updateVisuals)
  const updatePhone = useSingleFlightMutation(api.gameState.updatePhone)
  const calibration = createAudioSyncCalibration({ isMuted: () => false })
  const { isOpen: open, setOpen } = engineSwitch
  const desktop = matchMedia('(min-width:900px) and (min-height:600px), (hover: hover) and (pointer: fine)')
  const [enabled, setEnabled] = createSignal(desktop.matches)
  const [audioState, setAudioState] = createSignal<Record<string, { volume: number; rate: number }>>(
    Object.fromEntries(
      DEBUG_SOUND_ENTRIES.map((e) => [
        e.id,
        { volume: Number(e.defaultVolume.toFixed(2)), rate: Number(e.defaultRate.toFixed(2)) },
      ]),
    ),
  )
  const [playingLoops, setPlayingLoops] = createSignal<Record<string, boolean>>({})
  let teleporting = false
  let dispose: (() => void) | undefined
  let unmountCurrent: (() => void) | undefined
  let activeEngine: EngineHost | undefined
  let activePlayground = false
  let reloadSeq = 0
  let releaseKeyboard: (() => void) | undefined
  let element: HTMLElement | undefined
  const url = (next: URL) => History.prototype.replaceState.call(history, history.state, '', next)

  const worldApi: EngineWorldApi = {
    settings: () => touchPhysics.world(),
    saveState: () => touchPhysics.saveState(),
    subscribe(cb) {
      let stop = () => {}
      let alive = true
      createRoot((dispose) => {
        stop = () => {
          alive = false
          dispose()
        }
        createEffect(() => {
          const next = { settings: touchPhysics.world(), saveState: touchPhysics.saveState() }
          queueMicrotask(() => alive && cb(next))
        })
      })
      return stop
    },
    update: (patch) => touchPhysics.updateWorld(patch),
    reset: () => touchPhysics.reset(),
    previewGrain: (on) => filmGrain.setPreviewing(on),
    readout: () => {
      const { source, hop } = player.touchReadout()
      const direction = player.direction()
      const facing = player.facingDirection() === 'left' ? '←' : '→'
      const speed = player.__gameloop.speed.toFixed(2)
      const motion = player.isRunning() ? ' run' : player.isWalking() ? ' walk' : ''
      const air = hop
        ? `${hop.phase} ${Math.round(hop.elapsed)}ms lift ${Math.round(hop.lift)}px · locked ${hop.speed.toFixed(2)}×`
        : 'grounded'
      return [
        ['Source', source],
        ['Direction', `${direction < 0 ? '←' : direction > 0 ? '→' : '·'} facing ${facing}`],
        ['Speed', `${speed}×${motion}`],
        ['Air', air],
      ]
    },
  }

  const playerToolsApi: EnginePlayerApi = {
    scenes: ROUTES.map((route) => ({ id: route.scene, label: route.label })),
    currentScene: () => ROUTES.find((route) => routeLocation().pathname.startsWith(route.to))?.scene,
    subscribe(cb) {
      let stop = () => {}
      let alive = true
      createRoot((dispose) => {
        stop = () => {
          alive = false
          dispose()
        }
        createEffect(() => {
          const next = {
            scene: ROUTES.find((route) => routeLocation().pathname.startsWith(route.to))?.scene,
            skin: player.skin(),
            phone: player.phone(),
            canCloseDialog: interaction.isActive(),
          }
          queueMicrotask(() => alive && cb(next))
        })
      })
      return stop
    },
    async teleport(newScene) {
      if (teleporting) return
      teleporting = true
      try {
        if (interaction.isActive()) interaction.finish()
        const targetX = player.x
        gameState.initiateSceneChange(newScene)
        await setScene.mutate({ scene: newScene, x: targetX })
        await navigate({ to: `/${newScene}` })
        gameState.update(newScene)
      } finally {
        gameState.sceneChangeSettled()
        teleporting = false
      }
    },
    skins: SKIN_ENTRIES.map(([name, id]) => ({ id, label: name[0]!.toUpperCase() + name.slice(1) })),
    skin: () => player.skin(),
    setSkin(skin) {
      player.setSkin(skin)
      void updateVisuals.mutate({ skin, hat: player.hat() ?? 0 })
    },
    phones: LOOKS.map((look, id) => ({ id, label: look.name })),
    phone: () => player.phone(),
    setPhone(next) {
      player.setPhone(next)
      engineSwitch.setPhoneOut(true)
      void updatePhone.mutate({ phone: next })
    },
    unlock: () => player.setLocked(false),
    canCloseDialog: () => interaction.isActive(),
    closeDialog: () => interaction.finish(),
    showHiddenTips: () => encounterPrefs.showAllTips(),
  }

  function updateEntry(id: string, patch: { volume?: number; rate?: number }) {
    const entry = DEBUG_SOUND_ENTRIES.find((item) => item.id === id)
    if (!entry) return
    if (patch.volume !== undefined) setSoundVolume(entry.sound, patch.volume)
    if (patch.rate !== undefined) setSoundRate(entry.sound, patch.rate)
    setAudioState((prev) => ({
      ...prev,
      [id]: {
        volume: patch.volume ?? prev[id]?.volume ?? entry.defaultVolume,
        rate: patch.rate ?? prev[id]?.rate ?? entry.defaultRate,
      },
    }))
  }

  function audioSnapshot() {
    const state = audioState()
    const loops = playingLoops()
    return {
      muted: !sound.on(),
      latencyMs: audioLatency.offsetMs(),
      calibration: {
        running: calibration.running(),
        activeBeat: calibration.activeBeat(),
        reportedMs: calibration.reportedMs(),
      },
      entries: DEBUG_SOUND_ENTRIES.map((entry) => {
        const cur = state[entry.id]
        return {
          id: entry.id,
          label: entry.label,
          group: entry.group,
          isLoop: Boolean(entry.isLoop),
          defaultVolume: Number(entry.defaultVolume.toFixed(2)),
          defaultRate: Number(entry.defaultRate.toFixed(2)),
          volume: cur?.volume ?? Number(entry.defaultVolume.toFixed(2)),
          rate: cur?.rate ?? Number(entry.defaultRate.toFixed(2)),
          playing: Boolean(entry.isLoop && loops[entry.id]),
        }
      }),
      footstep: footstepSettings(),
    }
  }

  const audioApi: EngineAudioApi = {
    latencyMinMs: MIN_AUDIO_LATENCY_MS,
    latencyMaxMs: MAX_AUDIO_LATENCY_MS,
    snapshot: audioSnapshot,
    subscribe(cb) {
      let stop = () => {}
      let alive = true
      createRoot((dispose) => {
        stop = () => {
          alive = false
          dispose()
        }
        createEffect(() => {
          const next = audioSnapshot()
          queueMicrotask(() => alive && cb(next))
        })
      })
      return stop
    },
    muted: () => !sound.on(),
    setMuted: (muted) => sound.set(!muted),
    latencyMs: () => audioLatency.offsetMs(),
    setLatencyMs: (ms) => audioLatency.set(ms),
    resetLatency: () => audioLatency.reset(),
    calibration: () => ({
      running: calibration.running(),
      activeBeat: calibration.activeBeat(),
      reportedMs: calibration.reportedMs(),
    }),
    toggleCalibration: () => calibration.toggle(),
    stopCalibration: () => calibration.stop(),
    entries: () => {
      const state = audioState()
      const loops = playingLoops()
      return DEBUG_SOUND_ENTRIES.map((entry) => {
        const cur = state[entry.id]
        return {
          id: entry.id,
          label: entry.label,
          group: entry.group,
          isLoop: Boolean(entry.isLoop),
          defaultVolume: Number(entry.defaultVolume.toFixed(2)),
          defaultRate: Number(entry.defaultRate.toFixed(2)),
          volume: cur?.volume ?? Number(entry.defaultVolume.toFixed(2)),
          rate: cur?.rate ?? Number(entry.defaultRate.toFixed(2)),
          playing: Boolean(entry.isLoop && loops[entry.id]),
        }
      })
    },
    updateEntry,
    resetEntry(id) {
      const entry = DEBUG_SOUND_ENTRIES.find((item) => item.id === id)
      if (!entry) return
      updateEntry(id, {
        volume: Number(entry.defaultVolume.toFixed(2)),
        rate: Number(entry.defaultRate.toFixed(2)),
      })
    },
    toggleEntry(id) {
      const entry = DEBUG_SOUND_ENTRIES.find((item) => item.id === id)
      if (!entry) return
      const cur = audioState()[id]
      if (cur) {
        setSoundVolume(entry.sound, cur.volume)
        setSoundRate(entry.sound, cur.rate)
      }
      if (entry.isLoop) {
        if (entry.sound.playing()) {
          entry.sound.stop()
          setPlayingLoops((prev) => ({ ...prev, [id]: false }))
        } else {
          audition(entry.sound, entry.sprite)
          setPlayingLoops((prev) => ({ ...prev, [id]: true }))
        }
      } else {
        entry.sound.stop()
        audition(entry.sound, entry.sprite)
      }
    },
    stopAll() {
      for (const entry of DEBUG_SOUND_ENTRIES) entry.sound.stop()
      setPlayingLoops({})
    },
    resetAll() {
      for (const entry of DEBUG_SOUND_ENTRIES) {
        updateEntry(entry.id, {
          volume: Number(entry.defaultVolume.toFixed(2)),
          rate: Number(entry.defaultRate.toFixed(2)),
        })
      }
      resetFootstepSettings()
    },
    footstep: () => footstepSettings(),
    footstepDefaults: () => DEFAULT_FOOTSTEP_SETTINGS,
    updateFootstep: (patch) => updateFootstepSettings(patch),
    resetFootstep: () => resetFootstepSettings(),
    footstepReadout: () => getFootstepReadout(),
  }

  function readouts(): readonly (readonly [string, string])[] {
    const scaleVal = getComputedStyle(document.documentElement).getPropertyValue('--scale').trim() || '1'
    return [
      ['route', routeLocation().pathname],
      ['player.x', String(Math.round(player.__gameloop.tx * 100) / 100)],
      ['camera.tx', `${Math.round(scene.tx)}px`],
      ['--scale', Number(scaleVal).toFixed(2)],
      ['popover', popover.activeNodeId() ?? '—'],
      ['dialog', dialog.activeNodeId() ?? '—'],
      ['action', `${player.action()}${player.isLocked() ? ' (locked)' : ''}`],
    ]
  }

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
    calibration.stop()
    filmGrain.setPreviewing(false)
    document.documentElement.removeAttribute('data-debug-hitboxes')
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
    setOpen(true)
    url(editorURL(location.href, playground))
    let mine = (_event: KeyboardEvent) => true
    releaseKeyboard = shareKeyboard(host, (event) => onPhone(event) || mine(event))
    const surface = layoutSurface(gameState, player)
    const engine: EngineHost = {
      ...surface,
      backend: layoutBackend(client),
      sounds: () => SFX_ASSETS,
      world: worldApi,
      playerTools: playerToolsApi,
      audio: audioApi,
      readouts,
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
      show: (what) => {
        if (import.meta.env.DEV && typeof document !== 'undefined') {
          if (what.hitboxes) document.documentElement.setAttribute('data-debug-hitboxes', 'true')
          else document.documentElement.removeAttribute('data-debug-hitboxes')
        }
      },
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
