import { DEBUG_SOUND_ENTRIES, setSoundRate, setSoundVolume, type DebugSoundEntry } from '@/audio'
import { audition } from '@/audio/audition'
import { useAudioManager } from '@/audio/context'
import { DEFAULT_FOOTSTEP_SETTINGS } from '@/audio/footsteps'
import { audioLatency, MAX_AUDIO_LATENCY_MS, MIN_AUDIO_LATENCY_MS } from '@/audio/latency'
import { createAudioSyncCalibration } from './createAudioSyncCalibration'
import { sound } from '@/audio/sound'
import { api } from '@/convex/api'
import {
  PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  PLAYER_JUMP_START_ANIMATION_MS,
  PLAYER_MARKER_FALL_ANIMATION_MS,
  PLAYER_MARKER_VOID_CLOSE_MS,
  SKIN_INDEX,
} from '@/lib/constants'
import { TOUCH_PHYSICS_FIELDS } from '@/lib/touch-physics'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { encounterPrefs } from '@/routes/_authed/-components/encounter-ui/encounterPrefs'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { filmGrain, MOST_GRAIN } from '@/routes/_authed/main/-tour/filmGrain'
import { useLocation, useNavigate } from '@tanstack/solid-router'
import { cn } from 'cn'
import { CheckIcon, CopyIcon, PlayIcon, RotateCcwIcon, SquareIcon, UnlockIcon } from 'lucide-solid'
import { createEffect, createSignal, For, Index, onCleanup, onMount, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { ToolButton, ToolCheck, ToolChoice, ToolSection, ToolSlider } from './EngineToolsUi'
import { engine } from './engine'
import { LookPicture, LOOKS } from './phone/looks'

interface FloatShadowConfig {
  lift: number
  amp: number
  duration: number
  restBrightness: number
  restOpacity: number
  lowBrightness: number
  lowOpacity: number
  lowScale: number
  peakBrightness: number
  peakOpacity: number
  peakBlur: number
  peakScale: number
}

const DEFAULT_CONFIG: FloatShadowConfig = {
  lift: -14,
  amp: -16,
  duration: 2.2,
  restBrightness: 0,
  restOpacity: 0.235,
  lowBrightness: 0.22,
  lowOpacity: 0.75,
  lowScale: 0.94,
  peakBrightness: 0.32,
  peakOpacity: 0.3,
  peakBlur: 3,
  peakScale: 0.8,
}

interface VoidTransitionConfig {
  speed: number
  jumpMs: number
  fallMs: number
  closeMs: number
  dramaticMs: number
  voidScale: number
  voidDelay: number
  jumpHeight: number
  fallDepth: number
}

const DEFAULT_VOID_CONFIG: VoidTransitionConfig = {
  speed: 1,
  jumpMs: Math.round(PLAYER_JUMP_START_ANIMATION_MS),
  fallMs: PLAYER_MARKER_FALL_ANIMATION_MS,
  closeMs: PLAYER_MARKER_VOID_CLOSE_MS,
  dramaticMs: PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  voidScale: 1.5,
  voidDelay: 0.2,
  jumpHeight: 75,
  fallDepth: 90,
}

function applyVoidCssVars(cfg: VoidTransitionConfig) {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  const mult = 1 / Math.max(0.05, cfg.speed)
  root.setProperty('--player-jump-start-animation-ms', `${Math.round(cfg.jumpMs * mult)}ms`)
  root.setProperty('--player-marker-fall-ms', `${Math.round(cfg.fallMs * mult)}ms`)
  root.setProperty('--player-marker-void-close-ms', `${Math.round(cfg.closeMs * mult)}ms`)
  root.setProperty('--player-marker-fall-dramatic-ms', `${Math.round(cfg.dramaticMs * mult)}ms`)
  root.setProperty('--marker-void-scale', `${cfg.voidScale}`)
  root.setProperty('--marker-void-open-delay', `${cfg.voidDelay}`)
  root.setProperty('--player-marker-jump-height', `${cfg.jumpHeight}px`)
  root.setProperty('--player-marker-fall-depth', `${cfg.fallDepth}cqw`)
}

const DEFAULTS_ENDPOINT = '/__dev/asset-float-defaults'
const ROUTES = [
  { label: 'Main', scene: 'main', to: '/main' },
  { label: 'Tour', scene: 'tour', to: '/tour' },
  { label: 'App', scene: 'application', to: '/application' },
  { label: 'Pet', scene: 'pet', to: '/pet' },
  { label: 'Personal', scene: 'personal', to: '/personal' },
] as const
const SKIN_ENTRIES = Object.entries(SKIN_INDEX) as Array<[keyof typeof SKIN_INDEX, number]>

function applyCssVars(cfg: FloatShadowConfig) {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  root.setProperty('--asset-float-lift', `${cfg.lift}px`)
  root.setProperty('--asset-float-amp', `${cfg.amp}px`)
  root.setProperty('--asset-float-duration', `${cfg.duration}s`)
  root.setProperty('--asset-shadow-rest-brightness', `${cfg.restBrightness}`)
  root.setProperty('--asset-shadow-rest-opacity', `${cfg.restOpacity}`)
  root.setProperty('--asset-shadow-low-brightness', `${cfg.lowBrightness}`)
  root.setProperty('--asset-shadow-low-opacity', `${cfg.lowOpacity}`)
  root.setProperty('--asset-shadow-low-scale', `${cfg.lowScale}`)
  root.setProperty('--asset-shadow-peak-brightness', `${cfg.peakBrightness}`)
  root.setProperty('--asset-shadow-peak-opacity', `${cfg.peakOpacity}`)
  root.setProperty('--asset-shadow-peak-blur', `${cfg.peakBlur}px`)
  root.setProperty('--asset-shadow-peak-scale', `${cfg.peakScale}`)
}

function clearCssVars() {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  for (const prop of [
    '--asset-float-lift',
    '--asset-float-amp',
    '--asset-float-duration',
    '--asset-shadow-rest-brightness',
    '--asset-shadow-rest-opacity',
    '--asset-shadow-low-brightness',
    '--asset-shadow-low-opacity',
    '--asset-shadow-low-scale',
    '--asset-shadow-peak-brightness',
    '--asset-shadow-peak-opacity',
    '--asset-shadow-peak-blur',
    '--asset-shadow-peak-scale',
  ]) {
    root.removeProperty(prop)
  }
}

/** The game's own tools. The engine says which one is open, and gives it a place in its panel. */
export function EngineTools() {
  const { gameState, player, scene, popover, dialog, interaction, animations } = useGlobalState()
  const navigate = useNavigate()
  const location = useLocation()
  const setScene = useSingleFlightMutation(api.gameState.setScene)
  const updateVisuals = useSingleFlightMutation(api.gameState.updateVisuals)
  const updatePhone = useSingleFlightMutation(api.gameState.updatePhone)

  const tab = engine.tool
  const [audioGroup, setAudioGroup] = createSignal<'All' | DebugSoundEntry['group']>('Effects')
  const soundsMuted = () => !sound.on()
  const [audioCopied, setAudioCopied] = createSignal(false)
  const [audioState, setAudioState] = createSignal<Record<string, { volume: number; rate: number }>>(
    Object.fromEntries(
      DEBUG_SOUND_ENTRIES.map((e) => [
        e.id,
        { volume: Number(e.defaultVolume.toFixed(2)), rate: Number(e.defaultRate.toFixed(2)) },
      ]),
    ),
  )
  const [playingLoops, setPlayingLoops] = createSignal<Record<string, boolean>>({})

  function updateSound(entry: DebugSoundEntry, patch: { volume?: number; rate?: number }) {
    if (patch.volume !== undefined) setSoundVolume(entry.sound, patch.volume)
    if (patch.rate !== undefined) setSoundRate(entry.sound, patch.rate)
    setAudioState((prev) => ({
      ...prev,
      [entry.id]: {
        volume: patch.volume ?? prev[entry.id]?.volume ?? entry.defaultVolume,
        rate: patch.rate ?? prev[entry.id]?.rate ?? entry.defaultRate,
      },
    }))
  }

  function resetSound(entry: DebugSoundEntry) {
    updateSound(entry, {
      volume: Number(entry.defaultVolume.toFixed(2)),
      rate: Number(entry.defaultRate.toFixed(2)),
    })
  }

  const { footstepSettings, updateFootstepSettings, resetFootstepSettings, getFootstepReadout } = useAudioManager()
  const [footstepReadout, setFootstepReadout] = createSignal(getFootstepReadout())
  createEffect(() => {
    if (tab() !== 'mix') return
    if (audioGroup() !== 'All' && audioGroup() !== 'Footsteps') return
    setFootstepReadout(getFootstepReadout())
    const id = window.setInterval(() => setFootstepReadout(getFootstepReadout()), 80)
    onCleanup(() => window.clearInterval(id))
  })
  const isFootstepSpatialDirty = () => {
    const s = footstepSettings()
    return (
      Math.abs(s.minVolume - DEFAULT_FOOTSTEP_SETTINGS.minVolume) > 0.005 ||
      Math.abs(s.maxVolume - DEFAULT_FOOTSTEP_SETTINGS.maxVolume) > 0.005 ||
      Math.abs(s.maxPan - DEFAULT_FOOTSTEP_SETTINGS.maxPan) > 0.005
    )
  }

  function resetAllSounds() {
    for (const entry of DEBUG_SOUND_ENTRIES) {
      resetSound(entry)
    }
    resetFootstepSettings()
  }

  function toggleSoundsMuted(next = !soundsMuted()) {
    sound.set(!next)
  }

  function stopAllSounds() {
    for (const entry of DEBUG_SOUND_ENTRIES) {
      entry.sound.stop()
    }
    setPlayingLoops({})
  }

  function togglePlaySound(entry: DebugSoundEntry) {
    const cur = audioState()[entry.id]
    if (cur) {
      setSoundVolume(entry.sound, cur.volume)
      setSoundRate(entry.sound, cur.rate)
    }
    if (entry.isLoop) {
      if (entry.sound.playing()) {
        entry.sound.stop()
        setPlayingLoops((prev) => ({ ...prev, [entry.id]: false }))
      } else {
        audition(entry.sound, entry.sprite)
        setPlayingLoops((prev) => ({ ...prev, [entry.id]: true }))
      }
    } else {
      entry.sound.stop()
      audition(entry.sound, entry.sprite)
    }
  }

  function copyAudioJson() {
    const state = audioState()
    const changed: Record<string, { volume: number; rate: number }> = {}
    for (const entry of DEBUG_SOUND_ENTRIES) {
      const cur = state[entry.id]
      if (!cur) continue
      if (Math.abs(cur.volume - entry.defaultVolume) > 0.005 || Math.abs(cur.rate - entry.defaultRate) > 0.005) {
        changed[entry.id] = cur
      }
    }
    const payload = {
      ...(Object.keys(changed).length > 0 ? changed : state),
      ...(isFootstepSpatialDirty() ? { footstepSpatial: footstepSettings() } : {}),
    }
    void navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    setAudioCopied(true)
    setTimeout(() => setAudioCopied(false), 1500)
  }
  const [voidConfig, setVoidConfig] = createSignal<VoidTransitionConfig>({
    ...DEFAULT_VOID_CONFIG,
  })
  const [voidPhaseHold, setVoidPhaseHold] = createSignal<'off' | 'jump' | 'fall' | 'close'>('off')
  const [voidCopied, setVoidCopied] = createSignal(false)
  const [voidPlaying, setVoidPlaying] = createSignal(false)

  createEffect(() => {
    if (import.meta.env.DEV) applyVoidCssVars(voidConfig())
  })

  createEffect(() => {
    if (!import.meta.env.DEV) return
    const phase = voidPhaseHold()
    const root = document.documentElement
    if (phase === 'off') {
      if (!voidPlaying()) {
        animations.cancelEnterMarker()
      }
      return
    }
    root.classList.add('marker-enter')
    root.dataset.markerEnterPhase = phase
    player.setAction(phase === 'jump' ? 'jump-start' : 'jump-midair')
    animations.syncVoidGeometry()
  })

  function updateVoid<K extends keyof VoidTransitionConfig>(key: K, value: VoidTransitionConfig[K]) {
    setVoidConfig((prev) => ({ ...prev, [key]: value }))
  }

  async function playVoidPreview(isDrama: boolean) {
    setVoidPhaseHold('off')
    animations.cancelEnterMarker()
    setVoidPlaying(true)
    try {
      await animations.enterMarker('debug', isDrama)
    } finally {
      setVoidPlaying(false)
    }
  }

  async function copyVoidConfig() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(voidConfig(), null, 2))
      setVoidCopied(true)
      setTimeout(() => setVoidCopied(false), 1500)
    } catch {
      // ignore clipboard errors
    }
  }
  const [config, setConfig] = createSignal<FloatShadowConfig>({ ...DEFAULT_CONFIG })
  const [forceFloatAll, setForceFloatAll] = createSignal(false)
  const [copied, setCopied] = createSignal(false)
  const [teleporting, setTeleporting] = createSignal(false)
  const [saveState, setSaveState] = createSignal<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [telemetry, setTelemetry] = createSignal({ x: 0, tx: 0, scale: '1' })

  async function teleportToScene(newScene: (typeof ROUTES)[number]['scene']) {
    if (teleporting()) return
    setTeleporting(true)
    try {
      if (interaction.isActive()) interaction.finish()
      const targetX = player.x
      gameState.initiateSceneChange(newScene)
      await setScene.mutate({ scene: newScene, x: targetX })
      await navigate({ to: `/${newScene}` })
      gameState.update(newScene)
    } finally {
      gameState.sceneChangeSettled()
      setTeleporting(false)
    }
  }

  let saveTimer: number | undefined
  let savedResetTimer: number | undefined
  let saveSeq = 0

  function schedulePersist(nextConfig: FloatShadowConfig) {
    if (typeof window === 'undefined') return
    if (saveTimer) window.clearTimeout(saveTimer)
    if (savedResetTimer) window.clearTimeout(savedResetTimer)
    setSaveState('saving')
    const seq = ++saveSeq
    saveTimer = window.setTimeout(async () => {
      try {
        const response = await fetch(DEFAULTS_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextConfig),
        })
        if (seq !== saveSeq) return
        if (!response.ok) {
          setSaveState('error')
          return
        }
        setSaveState('saved')
        savedResetTimer = window.setTimeout(() => {
          if (seq === saveSeq) setSaveState('idle')
        }, 1600)
      } catch {
        if (seq === saveSeq) setSaveState('error')
      }
    }, 250)
  }

  createEffect(() => {
    if (import.meta.env.DEV) applyCssVars(config())
  })

  createEffect(() => {
    if (!import.meta.env.DEV || typeof document === 'undefined') return
    if (forceFloatAll()) document.documentElement.setAttribute('data-debug-float-all', 'true')
    else document.documentElement.removeAttribute('data-debug-float-all')
  })

  createEffect(() => {
    if (!import.meta.env.DEV || typeof document === 'undefined') return
    if (engine.shown().hitboxes) document.documentElement.setAttribute('data-debug-hitboxes', 'true')
    else document.documentElement.removeAttribute('data-debug-hitboxes')
  })

  onMount(() => {
    if (import.meta.env.DEV)
      void fetch(DEFAULTS_ENDPOINT)
        .then((res) => (res.ok ? (res.json() as Promise<FloatShadowConfig>) : null))
        .then((loaded) => {
          if (loaded) setConfig(loaded)
        })
        .catch(() => {})

    const timer = window.setInterval(() => {
      if (!engine.shown().readouts) return
      const scaleVal = getComputedStyle(document.documentElement).getPropertyValue('--scale').trim() || '1'
      setTelemetry({
        x: Math.round(player.__gameloop.tx * 100) / 100,
        tx: Math.round(scene.tx),
        scale: Number(scaleVal).toFixed(2),
      })
    }, 150)

    onCleanup(() => {
      window.clearInterval(timer)
      if (saveTimer) window.clearTimeout(saveTimer)
      if (savedResetTimer) window.clearTimeout(savedResetTimer)
      if (import.meta.env.DEV) {
        document.documentElement.removeAttribute('data-debug-float-all')
        document.documentElement.removeAttribute('data-debug-hitboxes')
        clearCssVars()
      }
    })
  })

  function updateField<K extends keyof FloatShadowConfig>(key: K, value: FloatShadowConfig[K]) {
    const next = { ...config(), [key]: value }
    setConfig(next)
    schedulePersist(next)
  }

  const resetConfig = () => {
    const next = { ...DEFAULT_CONFIG }
    setConfig(next)
    setForceFloatAll(false)
    schedulePersist(next)
  }

  const copyCss = async () => {
    const c = config()
    const snippet = [
      '/* Float & Shadow Debug Values */',
      `--asset-float-lift: ${c.lift}px;`,
      `--asset-float-amp: ${c.amp}px;`,
      `--asset-float-duration: ${c.duration}s;`,
      `--asset-shadow-rest-brightness: ${c.restBrightness};`,
      `--asset-shadow-rest-opacity: ${c.restOpacity};`,
      `--asset-shadow-low-brightness: ${c.lowBrightness};`,
      `--asset-shadow-low-opacity: ${c.lowOpacity};`,
      `--asset-shadow-low-scale: ${c.lowScale};`,
      `--asset-shadow-peak-brightness: ${c.peakBrightness};`,
      `--asset-shadow-peak-opacity: ${c.peakOpacity};`,
      `--asset-shadow-peak-blur: ${c.peakBlur}px;`,
      `--asset-shadow-peak-scale: ${c.peakScale};`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(snippet)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <Show when={engine.element()} keyed>
      {(host) => (
        <>
          <Show when={engine.shown().readouts}>
            <Portal mount={host} ref={(node) => (node.slot = 'readouts')}>
              <div class="grid w-56 grid-cols-2 gap-x-1.5 border border-border bg-card p-2 font-mono text-[11px] text-card-foreground tabular-nums">
                <span class="text-muted-foreground">route</span>
                <span class="truncate text-right text-foreground">{location().pathname}</span>
                <span class="text-muted-foreground">player.x</span>
                <span class="text-right text-foreground">{telemetry().x}</span>
                <span class="text-muted-foreground">camera.tx</span>
                <span class="text-right text-foreground">{telemetry().tx}px</span>
                <span class="text-muted-foreground">--scale</span>
                <span class="text-right text-foreground">{telemetry().scale}</span>
                <span class="text-muted-foreground">popover</span>
                <span class="truncate text-right text-foreground">{popover.activeNodeId() ?? '—'}</span>
                <span class="text-muted-foreground">dialog</span>
                <span class="truncate text-right text-foreground">{dialog.activeNodeId() ?? '—'}</span>
                <span class="text-muted-foreground">action</span>
                <span class="text-right text-foreground">
                  {player.action()} {player.isLocked() ? '(locked)' : ''}
                </span>
              </div>
            </Portal>
          </Show>
          <Show when={tab()}>
            <Portal mount={host} ref={(node) => (node.slot = 'tool')}>
              {/* No surface of its own: the engine's colors and font come through the slot. */}
              <div class="tools">
                <Show when={tab() === 'touch'}>
                  <DebugTouchTab />
                </Show>
                <Show when={tab() === 'film'}>
                  <DebugFilmTab />
                </Show>
                <Show when={tab() === 'void'}>
                  <ToolSection>
                    <div class="tool-row">
                      <ToolButton variant="primary" onClick={() => void playVoidPreview(false)}>
                        Play normal
                      </ToolButton>
                      <ToolButton onClick={() => void playVoidPreview(true)}>Play drama</ToolButton>
                      <ToolButton
                        variant="warn"
                        disabled={!voidPlaying() && voidPhaseHold() === 'off'}
                        onClick={() => {
                          setVoidPhaseHold('off')
                          animations.cancelEnterMarker()
                          setVoidPlaying(false)
                        }}
                      >
                        Stop
                      </ToolButton>
                    </div>
                  </ToolSection>

                  <ToolSection title="Hold at">
                    <ToolChoice
                      label="Hold at"
                      value={voidPhaseHold()}
                      columns={4}
                      options={[
                        ['off', 'Off'],
                        ['jump', 'Jump'],
                        ['fall', 'Fall'],
                        ['close', 'Close'],
                      ]}
                      change={setVoidPhaseHold}
                    />
                  </ToolSection>

                  <ToolSection title="Timing">
                    <ToolSlider
                      label="Speed"
                      value={voidConfig().speed}
                      min={0.1}
                      max={1}
                      step={0.05}
                      unit="x"
                      onInput={(v) => updateVoid('speed', v)}
                    />
                    <ToolSlider
                      label="Jump ms"
                      value={voidConfig().jumpMs}
                      min={150}
                      max={1500}
                      step={10}
                      unit="ms"
                      onInput={(v) => updateVoid('jumpMs', v)}
                    />
                    <ToolSlider
                      label="Fall ms"
                      value={voidConfig().fallMs}
                      min={150}
                      max={2000}
                      step={10}
                      unit="ms"
                      onInput={(v) => updateVoid('fallMs', v)}
                    />
                    <ToolSlider
                      label="Close ms"
                      value={voidConfig().closeMs}
                      min={100}
                      max={1200}
                      step={10}
                      unit="ms"
                      onInput={(v) => updateVoid('closeMs', v)}
                    />
                    <ToolSlider
                      label="Drama ms"
                      value={voidConfig().dramaticMs}
                      min={1000}
                      max={15000}
                      step={250}
                      unit="ms"
                      onInput={(v) => updateVoid('dramaticMs', v)}
                    />
                    <ToolSlider
                      label="Void scale"
                      value={voidConfig().voidScale}
                      min={0.5}
                      max={3}
                      step={0.05}
                      unit="x"
                      onInput={(v) => updateVoid('voidScale', v)}
                    />
                    <ToolSlider
                      label="Void delay"
                      value={voidConfig().voidDelay}
                      min={0}
                      max={1}
                      step={0.05}
                      onInput={(v) => updateVoid('voidDelay', v)}
                    />
                    <ToolSlider
                      label="Jump height"
                      value={voidConfig().jumpHeight}
                      min={20}
                      max={220}
                      step={5}
                      unit="px"
                      onInput={(v) => updateVoid('jumpHeight', v)}
                    />
                    <ToolSlider
                      label="Fall depth"
                      value={voidConfig().fallDepth}
                      min={30}
                      max={160}
                      step={5}
                      unit="cqw"
                      onInput={(v) => updateVoid('fallDepth', v)}
                    />
                  </ToolSection>

                  <ToolSection>
                    <div class="tool-row">
                      <ToolButton onClick={() => void copyVoidConfig()}>
                        <Show when={voidCopied()} fallback={<CopyIcon />}>
                          <CheckIcon />
                        </Show>
                        {voidCopied() ? 'Copied' : 'Copy JSON'}
                      </ToolButton>
                      <ToolButton
                        onClick={() => {
                          setVoidPhaseHold('off')
                          setVoidConfig({ ...DEFAULT_VOID_CONFIG })
                        }}
                      >
                        <RotateCcwIcon />
                        Reset
                      </ToolButton>
                    </div>
                  </ToolSection>
                </Show>

                <Show when={tab() === 'float'}>
                  <ToolSection>
                    <ToolCheck label="Float all statues" checked={forceFloatAll()} change={setForceFloatAll} />
                    <Show when={saveState() !== 'idle'}>
                      <p role="status" class="tool-note" data-alert={saveState() === 'error' ? '' : undefined}>
                        {saveState() === 'saving' ? 'Saving…' : saveState() === 'saved' ? 'Saved' : 'Save failed'}
                      </p>
                    </Show>
                  </ToolSection>

                  {/* Hog float sliders */}
                  <ToolSection title="Hog">
                    <ToolSlider
                      label="Lift"
                      value={config().lift}
                      min={-40}
                      max={0}
                      step={1}
                      unit="px"
                      onInput={(v) => updateField('lift', v)}
                    />
                    <ToolSlider
                      label="Bounce"
                      value={config().amp}
                      min={-40}
                      max={0}
                      step={1}
                      unit="px"
                      onInput={(v) => updateField('amp', v)}
                    />
                    <ToolSlider
                      label="Duration"
                      value={config().duration}
                      min={0.6}
                      max={5}
                      step={0.1}
                      unit="s"
                      onInput={(v) => updateField('duration', v)}
                    />
                  </ToolSection>

                  {/* Shadow sliders */}
                  <ToolSection title="Shadow on the ground">
                    <ToolSlider
                      label="Brightness"
                      value={config().restBrightness}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('restBrightness', v)}
                    />
                    <ToolSlider
                      label="Opacity"
                      value={config().restOpacity}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('restOpacity', v)}
                    />
                  </ToolSection>

                  <ToolSection title="Shadow at the lowest">
                    <ToolSlider
                      label="Brightness"
                      value={config().lowBrightness}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('lowBrightness', v)}
                    />
                    <ToolSlider
                      label="Opacity"
                      value={config().lowOpacity}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('lowOpacity', v)}
                    />
                    <ToolSlider
                      label="Scale"
                      value={config().lowScale}
                      min={0.5}
                      max={1.2}
                      step={0.02}
                      onInput={(v) => updateField('lowScale', v)}
                    />
                  </ToolSection>

                  <ToolSection title="Shadow at the highest">
                    <ToolSlider
                      label="Brightness"
                      value={config().peakBrightness}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('peakBrightness', v)}
                    />
                    <ToolSlider
                      label="Opacity"
                      value={config().peakOpacity}
                      min={0}
                      max={1}
                      step={0.02}
                      onInput={(v) => updateField('peakOpacity', v)}
                    />
                    <ToolSlider
                      label="Blur"
                      value={config().peakBlur}
                      min={0}
                      max={10}
                      step={0.5}
                      unit="px"
                      onInput={(v) => updateField('peakBlur', v)}
                    />
                    <ToolSlider
                      label="Scale"
                      value={config().peakScale}
                      min={0.4}
                      max={1.1}
                      step={0.02}
                      onInput={(v) => updateField('peakScale', v)}
                    />
                  </ToolSection>

                  {/* Actions */}
                  <ToolSection>
                    <div class="tool-row">
                      <ToolButton onClick={copyCss}>
                        <Show when={copied()} fallback={<CopyIcon />}>
                          <CheckIcon />
                        </Show>
                        {copied() ? 'Copied' : 'Copy CSS'}
                      </ToolButton>
                      <ToolButton onClick={resetConfig}>
                        <RotateCcwIcon />
                        Reset
                      </ToolButton>
                    </div>
                  </ToolSection>
                </Show>

                <Show when={tab() === 'go'}>
                  <ToolSection>
                    <ToolChoice
                      label="Go to"
                      columns={3}
                      value={ROUTES.find((route) => location().pathname.startsWith(route.to))?.scene}
                      options={ROUTES.map((route) => [route.scene, route.label] as const)}
                      disabled={teleporting()}
                      change={(scene) => void teleportToScene(scene)}
                    />
                  </ToolSection>
                </Show>

                <Show when={tab() === 'outfit'}>
                  <ToolSection title="Skin">
                    <ToolChoice
                      label="Skin"
                      columns={3}
                      value={player.skin()}
                      options={SKIN_ENTRIES.map(
                        ([name, index]) => [index, name[0]!.toUpperCase() + name.slice(1)] as const,
                      )}
                      change={(skin) => {
                        player.setSkin(skin)
                        void updateVisuals.mutate({ skin, hat: player.hat() ?? 0 })
                      }}
                    />
                  </ToolSection>

                  <ToolSection title="Phone">
                    <ToolChoice
                      label="Phone"
                      columns={3}
                      value={player.phone()}
                      options={LOOKS.map((look, index) => [index, look.name] as const)}
                      picture={(index) => <LookPicture look={LOOKS[index]!} />}
                      change={(phone) => {
                        player.setPhone(phone)
                        engine.setPhoneOut(true)
                        void updatePhone.mutate({ phone })
                      }}
                    />
                  </ToolSection>
                </Show>

                <Show when={tab() === 'fixes'}>
                  <ToolSection>
                    <ToolButton onClick={() => player.setLocked(false)}>
                      <UnlockIcon />
                      Unlock player
                    </ToolButton>
                    <ToolButton disabled={!interaction.isActive()} onClick={() => interaction.finish()}>
                      Close dialog
                    </ToolButton>
                    <ToolButton onClick={encounterPrefs.showAllTips}>Show hidden tips again</ToolButton>
                  </ToolSection>
                </Show>

                <Show when={tab() === 'mix'}>
                  <ToolSection>
                    <ToolCheck label="Mute the game" checked={soundsMuted()} change={toggleSoundsMuted} />
                    <div class="tool-row">
                      <ToolButton onClick={copyAudioJson}>
                        <Show when={audioCopied()} fallback={<CopyIcon />}>
                          <CheckIcon />
                        </Show>
                        {audioCopied() ? 'Copied' : 'Copy JSON'}
                      </ToolButton>
                      <ToolButton onClick={stopAllSounds}>
                        <SquareIcon />
                        Stop all
                      </ToolButton>
                      <ToolButton onClick={resetAllSounds}>
                        <RotateCcwIcon />
                        Reset all
                      </ToolButton>
                    </div>
                  </ToolSection>

                  {/* Bluetooth / A/V sync calibration */}
                  <AudioLatencyCard />

                  <ToolSection title="Sounds">
                    <ToolChoice
                      label="Sounds"
                      value={audioGroup()}
                      options={(['All', 'Effects', 'UI', 'Footsteps', 'Music', 'Calls'] as const).map(
                        (group) => [group, group] as const,
                      )}
                      change={setAudioGroup}
                    />
                  </ToolSection>

                  <Show when={audioGroup() === 'All' || audioGroup() === 'Footsteps'}>
                    <ToolSection
                      title="Footsteps in the room"
                      changed={isFootstepSpatialDirty()}
                      actions={
                        <Show when={isFootstepSpatialDirty()}>
                          <ToolButton
                            variant="ghost"
                            icon
                            aria-label="Reset footsteps in the room"
                            onClick={resetFootstepSettings}
                          >
                            <RotateCcwIcon />
                          </ToolButton>
                        </Show>
                      }
                    >
                      <For
                        each={
                          [
                            ['Least volume', 'minVolume', 0.01],
                            ['Most volume', 'maxVolume', 0.01],
                            ['Most pan', 'maxPan', 0.05],
                          ] as const
                        }
                      >
                        {([label, key, step]) => (
                          <ToolSlider
                            label={label}
                            value={Number(footstepSettings()[key].toFixed(2))}
                            min={0}
                            max={1}
                            step={step}
                            onInput={(value) => updateFootstepSettings({ [key]: value })}
                          />
                        )}
                      </For>
                      <dl class="tool-pairs">
                        <dt>Volume</dt>
                        <dd>{footstepReadout().volume.toFixed(2)}</dd>
                        <dt>Pan</dt>
                        <dd>{footstepReadout().pan.toFixed(2)}</dd>
                        <dt>Depth</dt>
                        <dd>{Math.round(footstepReadout().depthT * 100)}%</dd>
                      </dl>
                    </ToolSection>
                  </Show>

                  <For
                    each={DEBUG_SOUND_ENTRIES.filter((entry) => audioGroup() === 'All' || entry.group === audioGroup())}
                  >
                    {(entry) => {
                      const val = () =>
                        audioState()[entry.id] ?? { volume: entry.defaultVolume, rate: entry.defaultRate }
                      const isDirty = () =>
                        Math.abs(val().volume - entry.defaultVolume) > 0.005 ||
                        Math.abs(val().rate - entry.defaultRate) > 0.005
                      const isLoopPlaying = () => Boolean(entry.isLoop && playingLoops()[entry.id])
                      return (
                        <ToolSection
                          title={audioGroup() === 'All' ? `${entry.label} · ${entry.group}` : entry.label}
                          changed={isDirty()}
                          actions={
                            <>
                              <Show when={isDirty()}>
                                <ToolButton
                                  variant="ghost"
                                  icon
                                  aria-label={`Reset ${entry.label}`}
                                  onClick={() => resetSound(entry)}
                                >
                                  <RotateCcwIcon />
                                </ToolButton>
                              </Show>
                              <ToolButton
                                variant={isLoopPlaying() ? 'primary' : 'ghost'}
                                icon
                                aria-label={isLoopPlaying() ? `Stop ${entry.label}` : `Play ${entry.label}`}
                                onClick={() => togglePlaySound(entry)}
                              >
                                <Show when={isLoopPlaying()} fallback={<PlayIcon />}>
                                  <SquareIcon />
                                </Show>
                              </ToolButton>
                            </>
                          }
                        >
                          <ToolSlider
                            label="Volume"
                            value={val().volume}
                            min={0}
                            max={1}
                            step={0.01}
                            onInput={(v) => updateSound(entry, { volume: v })}
                          />
                          <ToolSlider
                            label="Rate"
                            value={val().rate}
                            min={0.2}
                            max={4}
                            step={0.05}
                            unit="x"
                            onInput={(r) => updateSound(entry, { rate: r })}
                          />
                        </ToolSection>
                      )
                    }}
                  </For>
                </Show>
              </div>
            </Portal>
          </Show>
        </>
      )}
    </Show>
  )
}

const TOUCH_GROUPS = [...new Set(TOUCH_PHYSICS_FIELDS.map((field) => field.group))]
const TOUCH_SAVE_COPY = {
  idle: 'Saved globally for every player.',
  saving: 'Saving…',
  saved: 'Saved ✓',
  error: "Couldn't save. Only the admin can change these.",
}

function DebugTouchTab() {
  const { player, touchPhysics } = useGlobalState()
  const [readout, setReadout] = createSignal<readonly (readonly [string, string])[]>([])
  const [copied, setCopied] = createSignal(false)
  let copyTimer: ReturnType<typeof setTimeout> | undefined

  onMount(() => {
    let frame: number
    function updateReadout() {
      const { source, hop } = player.touchReadout()
      const direction = player.direction()
      const facing = player.facingDirection() === 'left' ? '←' : '→'
      const speed = player.__gameloop.speed.toFixed(2)
      const motion = player.isRunning() ? ' run' : player.isWalking() ? ' walk' : ''
      const air = hop
        ? `${hop.phase} ${Math.round(hop.elapsed)}ms lift ${Math.round(hop.lift)}px · locked ${hop.speed.toFixed(2)}×`
        : 'grounded'
      setReadout([
        ['Source', source],
        ['Direction', `${direction < 0 ? '←' : direction > 0 ? '→' : '·'} facing ${facing}`],
        ['Speed', `${speed}×${motion}`],
        ['Air', air],
      ])
      frame = requestAnimationFrame(updateReadout)
    }
    updateReadout()
    onCleanup(() => cancelAnimationFrame(frame))
  })

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(touchPhysics.settings(), null, 2))
      setCopied(true)
      clearTimeout(copyTimer)
      copyTimer = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access can be unavailable.
    }
  }
  onCleanup(() => clearTimeout(copyTimer))

  return (
    <>
      <ToolSection title="Touch controls">
        <ToolChoice
          label="Touch controls"
          columns={3}
          value={touchPhysics.settings().touchUi}
          options={[
            ['auto', 'Auto'],
            ['on', 'On'],
            ['off', 'Off'],
          ]}
          change={(touchUi) => touchPhysics.update({ touchUi })}
        />
        <dl class="tool-pairs">
          <Index each={readout()}>
            {(pair) => (
              <>
                <dt>{pair()[0]}</dt>
                <dd>{pair()[1]}</dd>
              </>
            )}
          </Index>
        </dl>
      </ToolSection>
      <For each={TOUCH_GROUPS}>
        {(group) => (
          <ToolSection title={group}>
            <For each={TOUCH_PHYSICS_FIELDS.filter((field) => field.group === group)}>
              {(field) => (
                <ToolSlider
                  label={field.label}
                  value={touchPhysics.settings()[field.key]}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  unit={field.unit}
                  onInput={(value) => touchPhysics.update({ [field.key]: value })}
                />
              )}
            </For>
            <Show when={group === 'Jump'}>
              <For
                each={
                  [
                    ['airMomentum', 'Keep speed in air'],
                    ['airSteer', 'Steer in air'],
                  ] as const
                }
              >
                {([key, label]) => (
                  <ToolCheck
                    label={label}
                    checked={touchPhysics.settings()[key]}
                    change={(checked) => touchPhysics.update({ [key]: checked })}
                  />
                )}
              </For>
            </Show>
          </ToolSection>
        )}
      </For>
      <ToolSection>
        <div class="tool-row">
          <ToolButton onClick={() => void copyConfig()}>
            <Show when={copied()} fallback={<CopyIcon />}>
              <CheckIcon />
            </Show>
            {copied() ? 'Copied' : 'Copy JSON'}
          </ToolButton>
          <ToolButton onClick={touchPhysics.reset}>
            <RotateCcwIcon />
            Reset
          </ToolButton>
        </div>
        <p class="tool-note">{TOUCH_SAVE_COPY[touchPhysics.saveState()]}</p>
      </ToolSection>
    </>
  )
}

/** The grain on Hawg's walk. It is on the canvas while this is open, so there is something to look at. */
function DebugFilmTab() {
  onMount(() => filmGrain.setPreviewing(true))
  onCleanup(() => filmGrain.setPreviewing(false))
  return (
    <ToolSection>
      <ToolSlider
        label="Tour grain"
        value={filmGrain.amount()}
        min={0}
        max={MOST_GRAIN}
        step={1}
        unit="%"
        onInput={filmGrain.set}
      />
      <ToolButton onClick={filmGrain.reset}>
        <RotateCcwIcon />
        Reset
      </ToolButton>
      <p class="tool-note">Kept in this browser only.</p>
    </ToolSection>
  )
}

function AudioLatencyCard() {
  const calibration = createAudioSyncCalibration({ isMuted: () => false })

  return (
    <ToolSection
      title="Bluetooth sync"
      changed={audioLatency.offsetMs() > 0}
      actions={
        <>
          <Show when={audioLatency.offsetMs() > 0}>
            <ToolButton variant="ghost" icon aria-label="Reset the latency" onClick={() => audioLatency.reset()}>
              <RotateCcwIcon />
            </ToolButton>
          </Show>
          <span class="tool-beats" aria-hidden="true">
            <For each={[0, 1, 2, 3]}>
              {(beat) => <i data-on={calibration.activeBeat() === beat ? '' : undefined} />}
            </For>
          </span>
          <ToolButton
            variant={calibration.running() ? 'primary' : 'ghost'}
            icon
            aria-label={calibration.running() ? 'Stop calibrating' : 'Calibrate'}
            title={calibration.running() ? 'Stop calibrating' : 'Calibrate'}
            onClick={() => calibration.toggle()}
          >
            <Show when={calibration.running()} fallback={<PlayIcon />}>
              <SquareIcon />
            </Show>
          </ToolButton>
        </>
      }
    >
      <ToolSlider
        label="Latency"
        value={audioLatency.offsetMs()}
        min={MIN_AUDIO_LATENCY_MS}
        max={MAX_AUDIO_LATENCY_MS}
        step={5}
        unit="ms"
        onInput={(v) => audioLatency.set(v)}
      />
      <Show when={calibration.reportedMs()}>
        {(ms) => <ToolButton onClick={() => audioLatency.set(ms())}>Use the browser's {ms()} ms</ToolButton>}
      </Show>
    </ToolSection>
  )
}
