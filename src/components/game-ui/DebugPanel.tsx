import {
  DEBUG_SOUND_ENTRIES,
  isSoundsMuted,
  setSoundRate,
  setSoundsMuted,
  setSoundVolume,
  subscribeSoundsMuted,
  type DebugSoundEntry,
} from '@/audio'
import { api } from '@/convex/api'
import {
  PLAYER_JUMP_END_DRAMATIC_ANIMATION_MS,
  PLAYER_JUMP_START_ANIMATION_MS,
  PLAYER_MARKER_FALL_ANIMATION_MS,
  PLAYER_MARKER_VOID_CLOSE_MS,
  SCENE,
  SKIN_INDEX,
} from '@/lib/constants'
import { TOUCH_PHYSICS_FIELDS } from '@/lib/touch-physics'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import {
  currentFloor,
  sceneSettings,
  updateSceneSettings,
} from '@/routes/_authed/application/-walkthrough/scene-settings'
import { STOP_POS } from '@/routes/_authed/application/-walkthrough/walkthroughState'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useLocation, useNavigate } from '@tanstack/solid-router'
import { cn } from 'cn'
import {
  BugIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  GripHorizontalIcon,
  PlayIcon,
  RotateCcwIcon,
  SquareIcon,
  UnlockIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from 'lucide-solid'
import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { Portal } from 'solid-js/web'
import { Button } from '../ui/button'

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
  restBrightness: 0.2,
  restOpacity: 0.88,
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
const STORAGE_POS_KEY = 'prehog:debug-panel-pos'
const ROUTES = [
  { label: 'Main', scene: 'main', to: '/main' },
  { label: 'Tour', scene: 'tour', to: '/tour' },
  { label: 'App', scene: 'application', to: '/application' },
  { label: 'Pet', scene: 'pet', to: '/pet' },
  { label: 'Personal', scene: 'personal', to: '/personal' },
] as const
const SKIN_ENTRIES = Object.entries(SKIN_INDEX) as Array<[keyof typeof SKIN_INDEX, number]>

function loadSavedPos(): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 16 }
  try {
    const raw = window.localStorage.getItem(STORAGE_POS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number }
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          x: Math.max(8, Math.min(window.innerWidth - 320, parsed.x)),
          y: Math.max(8, Math.min(window.innerHeight - 64, parsed.y)),
        }
      }
    }
  } catch {
    // ignore invalid storage
  }
  return { x: Math.max(16, window.innerWidth - 336), y: 16 }
}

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

export function DebugPanel() {
  const { gameState, player, scene, popover, dialog, interaction, animations } = useGlobalState()
  const navigate = useNavigate()
  const location = useLocation()
  const setScene = useSingleFlightMutation(api.gameState.setScene)
  const updateVisuals = useSingleFlightMutation(api.gameState.updateVisuals)

  const [open, setOpen] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const [tab, setTab] = createSignal<'touch' | 'float' | 'scene' | 'void' | 'audio'>(
    import.meta.env.DEV ? 'void' : 'touch',
  )
  const [audioGroup, setAudioGroup] = createSignal<'All' | DebugSoundEntry['group']>('Effects')
  const [soundsMuted, setSoundsMutedState] = createSignal(isSoundsMuted())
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

  function resetAllSounds() {
    for (const entry of DEBUG_SOUND_ENTRIES) {
      resetSound(entry)
    }
  }

  function toggleSoundsMuted(next = !soundsMuted()) {
    setSoundsMuted(next)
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
        entry.sound.play(entry.sprite)
        setPlayingLoops((prev) => ({ ...prev, [entry.id]: true }))
      }
    } else {
      entry.sound.stop()
      entry.sound.play(entry.sprite)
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
    const payload = Object.keys(changed).length > 0 ? changed : state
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
  const [pos, setPos] = createSignal(loadSavedPos())
  const [dragging, setDragging] = createSignal(false)
  const [config, setConfig] = createSignal<FloatShadowConfig>({ ...DEFAULT_CONFIG })
  const [forceFloatAll, setForceFloatAll] = createSignal(false)
  const [showHitboxes, setShowHitboxes] = createSignal(false)
  const [copied, setCopied] = createSignal(false)
  const [teleporting, setTeleporting] = createSignal(false)
  const [saveState, setSaveState] = createSignal<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [telemetry, setTelemetry] = createSignal({ x: 0, tx: 0, scale: '1' })

  async function teleportToScene(newScene: (typeof ROUTES)[number]['scene']) {
    if (teleporting()) return
    setTeleporting(true)
    try {
      if (interaction.isActive()) interaction.finish()
      const targetX = SCENE[newScene].playerInitialX
      gameState.initiateSceneChange(newScene)
      await setScene.mutate({ scene: newScene, x: targetX })
      await navigate({ to: `/${newScene}` })
      gameState.update(newScene)
    } finally {
      gameState.sceneChangeSettled()
      setTeleporting(false)
    }
  }

  let panelRef: HTMLDivElement | undefined
  let dragStart = { pointerX: 0, pointerY: 0, startX: 0, startY: 0 }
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
    if (showHitboxes()) document.documentElement.setAttribute('data-debug-hitboxes', 'true')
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

    const unsubMute = subscribeSoundsMuted(setSoundsMutedState)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)

    const timer = window.setInterval(() => {
      if (!open() || collapsed() || tab() !== 'scene') return
      const scaleVal = getComputedStyle(document.documentElement).getPropertyValue('--scale').trim() || '1'
      setTelemetry({
        x: Math.round(player.__gameloop.tx * 100) / 100,
        tx: Math.round(scene.tx),
        scale: Number(scaleVal).toFixed(2),
      })
    }, 150)

    onCleanup(() => {
      unsubMute()
      window.removeEventListener('keydown', onKeyDown)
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

  const handlePointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null
    if (target?.closest('button')) return
    e.preventDefault()
    const handle = e.currentTarget as HTMLElement
    handle.setPointerCapture(e.pointerId)
    setDragging(true)
    const current = pos()
    dragStart = { pointerX: e.clientX, pointerY: e.clientY, startX: current.x, startY: current.y }
  }

  const handlePointerMove = (e: PointerEvent) => {
    if (!dragging()) return
    const width = panelRef?.offsetWidth ?? 310
    const height = panelRef?.offsetHeight ?? 48
    const nextX = Math.max(
      8,
      Math.min(window.innerWidth - width - 8, dragStart.startX + (e.clientX - dragStart.pointerX)),
    )
    const nextY = Math.max(
      8,
      Math.min(window.innerHeight - height - 8, dragStart.startY + (e.clientY - dragStart.pointerY)),
    )
    setPos({ x: nextX, y: nextY })
  }

  const handlePointerUp = (e: PointerEvent) => {
    if (!dragging()) return
    setDragging(false)
    try {
      const handle = e.currentTarget as HTMLElement
      handle.releasePointerCapture(e.pointerId)
    } catch {
      // ignore if not captured
    }
    try {
      window.localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(pos()))
    } catch {
      // ignore storage failure
    }
  }

  return (
    <Portal>
      <Show when={open()}>
        <div
          ref={panelRef}
          data-surface="hud"
          data-interactive="true"
          style={{ transform: `translate3d(${pos().x}px, ${pos().y}px, 0)` }}
          class={cn(
            'fixed top-0 left-0 z-(--z-tooltip) flex w-78 flex-col overflow-hidden rounded-base border border-border bg-card/95 font-hud text-xs text-card-foreground shadow-lg backdrop-blur-sm select-none',
            dragging() && 'ring-2 ring-ring',
          )}
          onKeyDown={(e) => {
            if ((e.target as HTMLElement | null)?.tagName === 'INPUT') e.stopPropagation()
          }}
        >
          {/* Draggable header */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            class={cn(
              'flex items-center justify-between gap-2 border-b border-border bg-background/70 px-2.5 py-2',
              dragging() ? 'cursor-grabbing' : 'cursor-grab',
            )}
          >
            <div class="flex items-center gap-1.5">
              <GripHorizontalIcon class="size-3.5 text-muted-foreground" />
              <BugIcon class="size-3.5 text-accent" />
              <span class="font-mono text-xs font-semibold tracking-tight text-foreground">Prehog Debug</span>
              <Show when={saveState() !== 'idle'}>
                <span
                  class={cn(
                    'rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-medium',
                    saveState() === 'saving' && 'bg-muted text-muted-foreground',
                    saveState() === 'saved' && 'bg-ph-soft-green/20 text-ph-soft-green',
                    saveState() === 'error' && 'bg-destructive/20 text-destructive',
                  )}
                >
                  {saveState() === 'saving' ? 'saving…' : saveState() === 'saved' ? 'saved' : 'save failed'}
                </span>
              </Show>
            </div>

            <div class="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={soundsMuted() ? 'Unmute all sounds' : 'Mute all sounds'}
                aria-pressed={soundsMuted()}
                title={soundsMuted() ? 'Unmute all sounds' : 'Mute all sounds'}
                class={cn(soundsMuted() && 'text-destructive hover:text-destructive')}
                onClick={() => toggleSoundsMuted()}
              >
                <Show when={soundsMuted()} fallback={<Volume2Icon />}>
                  <VolumeXIcon />
                </Show>
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={collapsed() ? 'Expand debug panel' : 'Collapse debug panel'}
                onClick={() => setCollapsed((v) => !v)}
              >
                <Show when={collapsed()} fallback={<ChevronUpIcon />}>
                  <ChevronDownIcon />
                </Show>
              </Button>
              <Button variant="ghost" size="icon-xs" aria-label="Hide debug panel" onClick={() => setOpen(false)}>
                <XIcon />
              </Button>
            </div>
          </div>

          <Show when={!collapsed()}>
            {/* Tabs */}
            <Show when={import.meta.env.DEV}>
              <div class="grid grid-cols-5 border-b border-border bg-background/40 p-1">
                <For
                  each={
                    [
                      ['touch', 'Touch'],
                      ['void', 'Void'],
                      ['float', 'Float'],
                      ['scene', 'Scene'],
                      ['audio', 'Audio'],
                    ] as const
                  }
                >
                  {([id, label]) => (
                    <button
                      type="button"
                      onClick={() => setTab(id)}
                      class={cn(
                        'cursor-pointer rounded-sm px-2 py-1 text-xs font-medium transition-colors',
                        tab() === id
                          ? 'bg-card text-foreground shadow-2xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {label}
                    </button>
                  )}
                </For>
              </div>
            </Show>

            <div class="flex max-h-[70dvh] flex-col gap-3 overflow-y-auto p-3">
              <Show when={tab() === 'touch'}>
                <DebugTouchTab />
              </Show>
              <Show when={tab() === 'void'}>
                <div class="flex items-center gap-1.5">
                  <Button variant="default" size="xs" class="flex-1" onClick={() => void playVoidPreview(false)}>
                    Play Normal
                  </Button>
                  <Button variant="outline" size="xs" class="flex-1" onClick={() => void playVoidPreview(true)}>
                    Play Drama
                  </Button>
                  <Button
                    variant="destructive"
                    size="xs"
                    disabled={!voidPlaying() && voidPhaseHold() === 'off'}
                    onClick={() => {
                      setVoidPhaseHold('off')
                      animations.cancelEnterMarker()
                      setVoidPlaying(false)
                    }}
                  >
                    Stop
                  </Button>
                </div>

                <div class="flex flex-col gap-1.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Hold Phase</span>
                  <div class="grid grid-cols-4 gap-1">
                    <For each={['off', 'jump', 'fall', 'close'] as const}>
                      {(phase) => (
                        <Button
                          variant={voidPhaseHold() === phase ? 'default' : 'outline'}
                          size="xs"
                          onClick={() => setVoidPhaseHold(phase)}
                        >
                          {phase}
                        </Button>
                      )}
                    </For>
                  </div>
                </div>

                <div class="flex flex-col gap-2 border-t border-border/70 pt-2">
                  <DebugSlider
                    label="Speed"
                    value={voidConfig().speed}
                    min={0.1}
                    max={1}
                    step={0.05}
                    unit="x"
                    onInput={(v) => updateVoid('speed', v)}
                  />
                  <DebugSlider
                    label="Jump ms"
                    value={voidConfig().jumpMs}
                    min={150}
                    max={1500}
                    step={10}
                    unit="ms"
                    onInput={(v) => updateVoid('jumpMs', v)}
                  />
                  <DebugSlider
                    label="Fall ms"
                    value={voidConfig().fallMs}
                    min={150}
                    max={2000}
                    step={10}
                    unit="ms"
                    onInput={(v) => updateVoid('fallMs', v)}
                  />
                  <DebugSlider
                    label="Close ms"
                    value={voidConfig().closeMs}
                    min={100}
                    max={1200}
                    step={10}
                    unit="ms"
                    onInput={(v) => updateVoid('closeMs', v)}
                  />
                  <DebugSlider
                    label="Drama ms"
                    value={voidConfig().dramaticMs}
                    min={1000}
                    max={15000}
                    step={250}
                    unit="ms"
                    onInput={(v) => updateVoid('dramaticMs', v)}
                  />
                  <DebugSlider
                    label="Void scale"
                    value={voidConfig().voidScale}
                    min={0.5}
                    max={3}
                    step={0.05}
                    unit="x"
                    onInput={(v) => updateVoid('voidScale', v)}
                  />
                  <DebugSlider
                    label="Void delay"
                    value={voidConfig().voidDelay}
                    min={0}
                    max={1}
                    step={0.05}
                    onInput={(v) => updateVoid('voidDelay', v)}
                  />
                  <DebugSlider
                    label="Jump height"
                    value={voidConfig().jumpHeight}
                    min={20}
                    max={220}
                    step={5}
                    unit="px"
                    onInput={(v) => updateVoid('jumpHeight', v)}
                  />
                  <DebugSlider
                    label="Fall depth"
                    value={voidConfig().fallDepth}
                    min={30}
                    max={160}
                    step={5}
                    unit="cqw"
                    onInput={(v) => updateVoid('fallDepth', v)}
                  />
                </div>

                <div class="flex items-center gap-1.5 border-t border-border/70 pt-2">
                  <Button variant="outline" size="xs" class="flex-1" onClick={() => void copyVoidConfig()}>
                    <Show when={voidCopied()} fallback={<CopyIcon />}>
                      <CheckIcon />
                    </Show>
                    {voidCopied() ? 'Copied' : 'Copy JSON'}
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => {
                      setVoidPhaseHold('off')
                      setVoidConfig({ ...DEFAULT_VOID_CONFIG })
                    }}
                  >
                    <RotateCcwIcon />
                    Reset
                  </Button>
                </div>
              </Show>

              <Show when={tab() === 'float'}>
                {/* Preview toggle */}
                <label class="flex cursor-pointer items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-2.5 py-1.5">
                  <span class="text-xs font-medium text-foreground">Force float all statues</span>
                  <input
                    type="checkbox"
                    checked={forceFloatAll()}
                    onChange={(e) => setForceFloatAll(e.currentTarget.checked)}
                    class="size-3.5 accent-accent"
                  />
                </label>

                {/* Hog float sliders */}
                <div class="flex flex-col gap-2">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Hog Float</span>
                  <DebugSlider
                    label="Lift"
                    value={config().lift}
                    min={-40}
                    max={0}
                    step={1}
                    unit="px"
                    onInput={(v) => updateField('lift', v)}
                  />
                  <DebugSlider
                    label="Bounce"
                    value={config().amp}
                    min={-40}
                    max={0}
                    step={1}
                    unit="px"
                    onInput={(v) => updateField('amp', v)}
                  />
                  <DebugSlider
                    label="Duration"
                    value={config().duration}
                    min={0.6}
                    max={5}
                    step={0.1}
                    unit="s"
                    onInput={(v) => updateField('duration', v)}
                  />
                </div>

                {/* Shadow sliders */}
                <div class="flex flex-col gap-2 border-t border-border/70 pt-2.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Shadow · Resting</span>
                  <DebugSlider
                    label="Brightness"
                    value={config().restBrightness}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('restBrightness', v)}
                  />
                  <DebugSlider
                    label="Opacity"
                    value={config().restOpacity}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('restOpacity', v)}
                  />
                </div>

                <div class="flex flex-col gap-2 border-t border-border/70 pt-2.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Shadow · Low Float</span>
                  <DebugSlider
                    label="Brightness"
                    value={config().lowBrightness}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('lowBrightness', v)}
                  />
                  <DebugSlider
                    label="Opacity"
                    value={config().lowOpacity}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('lowOpacity', v)}
                  />
                  <DebugSlider
                    label="Scale"
                    value={config().lowScale}
                    min={0.5}
                    max={1.2}
                    step={0.02}
                    onInput={(v) => updateField('lowScale', v)}
                  />
                </div>

                <div class="flex flex-col gap-2 border-t border-border/70 pt-2.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Shadow · Peak Float</span>
                  <DebugSlider
                    label="Brightness"
                    value={config().peakBrightness}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('peakBrightness', v)}
                  />
                  <DebugSlider
                    label="Opacity"
                    value={config().peakOpacity}
                    min={0}
                    max={1}
                    step={0.02}
                    onInput={(v) => updateField('peakOpacity', v)}
                  />
                  <DebugSlider
                    label="Blur"
                    value={config().peakBlur}
                    min={0}
                    max={10}
                    step={0.5}
                    unit="px"
                    onInput={(v) => updateField('peakBlur', v)}
                  />
                  <DebugSlider
                    label="Scale"
                    value={config().peakScale}
                    min={0.4}
                    max={1.1}
                    step={0.02}
                    onInput={(v) => updateField('peakScale', v)}
                  />
                </div>

                {/* Actions */}
                <div class="flex items-center gap-2 border-t border-border/70 pt-2.5">
                  <Button variant="outline" size="xs" class="flex-1" onClick={copyCss}>
                    <Show when={copied()} fallback={<CopyIcon />}>
                      <CheckIcon class="text-ph-soft-green" />
                    </Show>
                    {copied() ? 'Copied CSS' : 'Copy CSS'}
                  </Button>
                  <Button variant="ghost" size="xs" onClick={resetConfig}>
                    <RotateCcwIcon />
                    Reset
                  </Button>
                </div>
              </Show>

              <Show when={tab() === 'scene'}>
                {import.meta.env.DEV && location().pathname.startsWith('/application') && <SceneControls />}
                {/* Telemetry */}
                <div class="grid grid-cols-2 gap-1.5 rounded-sm border border-border bg-background/50 p-2 font-mono text-[11px] tabular-nums">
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

                {/* Room teleport */}
                <div class="flex flex-col gap-1.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Teleport Room</span>
                  <div class="grid grid-cols-5 gap-1">
                    <For each={ROUTES}>
                      {(route) => (
                        <Button
                          variant={location().pathname.startsWith(route.to) ? 'default' : 'outline'}
                          size="xs"
                          disabled={teleporting()}
                          onClick={() => void teleportToScene(route.scene)}
                        >
                          {route.label}
                        </Button>
                      )}
                    </For>
                  </div>
                </div>

                {/* Skin switcher */}
                <div class="flex flex-col gap-1.5">
                  <span class="font-mono text-[11px] font-semibold text-muted-foreground">Player Skin</span>
                  <div class="grid grid-cols-2 gap-1">
                    <For each={SKIN_ENTRIES}>
                      {([skinName, skinIdx]) => (
                        <Button
                          variant={player.skin() === skinIdx ? 'default' : 'outline'}
                          size="xs"
                          onClick={() => {
                            player.setSkin(skinIdx)
                            void updateVisuals.mutate({ skin: skinIdx, hat: player.hat() ?? 0 })
                          }}
                        >
                          {skinName}
                        </Button>
                      )}
                    </For>
                  </div>
                </div>

                {/* Debug toggles & actions */}
                <div class="flex flex-col gap-2 border-t border-border/70 pt-2.5">
                  <label class="flex cursor-pointer items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-2.5 py-1.5">
                    <span class="text-xs font-medium text-foreground">Show hitboxes</span>
                    <input
                      type="checkbox"
                      checked={showHitboxes()}
                      onChange={(e) => setShowHitboxes(e.currentTarget.checked)}
                      class="size-3.5 accent-accent"
                    />
                  </label>

                  <div class="flex items-center gap-1.5">
                    <Button variant="outline" size="xs" class="flex-1" onClick={() => player.setLocked(false)}>
                      <UnlockIcon />
                      Unlock player
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      class="flex-1"
                      disabled={!interaction.isActive()}
                      onClick={() => interaction.finish()}
                    >
                      Close dialog
                    </Button>
                  </div>
                </div>
              </Show>

              <Show when={tab() === 'audio'}>
                <label
                  class={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-sm border px-2.5 py-1.5 transition-colors',
                    soundsMuted() ? 'border-destructive/60 bg-destructive/10' : 'border-border bg-background/50',
                  )}
                >
                  <span class="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Show when={soundsMuted()} fallback={<Volume2Icon class="size-3.5 text-muted-foreground" />}>
                      <VolumeXIcon class="size-3.5 text-destructive" />
                    </Show>
                    Mute all sounds
                  </span>
                  <input
                    type="checkbox"
                    checked={soundsMuted()}
                    onChange={(e) => toggleSoundsMuted(e.currentTarget.checked)}
                    class="size-3.5 accent-accent"
                  />
                </label>

                <div class="flex items-center gap-1.5">
                  <Button variant="outline" size="xs" class="flex-1" onClick={copyAudioJson}>
                    <Show when={audioCopied()} fallback={<CopyIcon />}>
                      <CheckIcon />
                    </Show>
                    {audioCopied() ? 'Copied' : 'Copy JSON'}
                  </Button>
                  <Button variant="outline" size="xs" onClick={stopAllSounds} title="Stop all playing sounds">
                    <SquareIcon class="size-3" />
                    Stop
                  </Button>
                  <Button variant="outline" size="xs" onClick={resetAllSounds} title="Reset all sounds to defaults">
                    <RotateCcwIcon class="size-3" />
                  </Button>
                </div>

                {/* Group filter */}
                <div class="flex flex-wrap gap-1">
                  <For each={['All', 'Effects', 'UI', 'Footsteps', 'Music', 'Calls'] as const}>
                    {(grp) => (
                      <button
                        type="button"
                        onClick={() => setAudioGroup(grp)}
                        class={cn(
                          'cursor-pointer rounded-sm border px-2 py-0.5 font-mono text-[10px] transition-colors',
                          audioGroup() === grp
                            ? 'border-accent bg-accent/15 font-semibold text-foreground'
                            : 'border-border bg-background/40 text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {grp}
                      </button>
                    )}
                  </For>
                </div>

                {/* Sound sliders */}
                <div class="flex flex-col gap-2">
                  <For
                    each={DEBUG_SOUND_ENTRIES.filter((entry) => audioGroup() === 'All' || entry.group === audioGroup())}
                  >
                    {(entry) => {
                      const val = () =>
                        audioState()[entry.id] ?? {
                          volume: entry.defaultVolume,
                          rate: entry.defaultRate,
                        }
                      const isDirty = () =>
                        Math.abs(val().volume - entry.defaultVolume) > 0.005 ||
                        Math.abs(val().rate - entry.defaultRate) > 0.005
                      const isLoopPlaying = () => Boolean(entry.isLoop && playingLoops()[entry.id])

                      return (
                        <div
                          class={cn(
                            'flex flex-col gap-1.5 rounded-sm border bg-background/50 p-2',
                            isDirty() ? 'border-accent/60' : 'border-border',
                          )}
                        >
                          <div class="flex items-center justify-between gap-1.5">
                            <div class="flex min-w-0 items-center gap-1.5">
                              <span class="truncate font-mono text-[11px] font-semibold text-foreground">
                                {entry.label}
                              </span>
                              <Show when={audioGroup() === 'All'}>
                                <span class="rounded bg-muted px-1 py-0.5 font-mono text-[9px] text-muted-foreground">
                                  {entry.group}
                                </span>
                              </Show>
                            </div>
                            <div class="flex items-center gap-1">
                              <Show when={isDirty()}>
                                <Button
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Reset ${entry.label}`}
                                  onClick={() => resetSound(entry)}
                                >
                                  <RotateCcwIcon class="size-3" />
                                </Button>
                              </Show>
                              <Button
                                variant={isLoopPlaying() ? 'default' : 'outline'}
                                size="icon-xs"
                                aria-label={isLoopPlaying() ? `Stop ${entry.label}` : `Play ${entry.label}`}
                                onClick={() => togglePlaySound(entry)}
                              >
                                <Show when={isLoopPlaying()} fallback={<PlayIcon class="size-3" />}>
                                  <SquareIcon class="size-3" />
                                </Show>
                              </Button>
                            </div>
                          </div>

                          <DebugSlider
                            label="Volume"
                            value={val().volume}
                            min={0}
                            max={1}
                            step={0.01}
                            onInput={(v) => updateSound(entry, { volume: v })}
                          />
                          <DebugSlider
                            label="Rate"
                            value={val().rate}
                            min={0.2}
                            max={4}
                            step={0.05}
                            unit="x"
                            onInput={(r) => updateSound(entry, { rate: r })}
                          />
                        </div>
                      )
                    }}
                  </For>
                </div>
              </Show>
            </div>
          </Show>
        </div>
      </Show>
    </Portal>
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
  const [readout, setReadout] = createSignal('')
  const [copied, setCopied] = createSignal(false)
  let copyTimer: ReturnType<typeof setTimeout> | undefined

  onMount(() => {
    let frame: number
    function updateReadout() {
      const { source, hop } = player.touchReadout()
      const direction = player.direction()
      const facing = player.facingDirection() === 'left' ? '←' : '→'
      const speed = player.__gameloop.speed.toFixed(2)
      const motion = player.isRunning() ? '  RUN (isRunning=true)' : player.isWalking() ? '  walk' : ''
      const air = hop
        ? `${hop.phase} ${Math.round(hop.elapsed)}ms lift ${Math.round(hop.lift)}px · locked ${hop.speed.toFixed(2)}×`
        : 'grounded'
      setReadout(
        `src    ${source}\ndir    ${direction < 0 ? '←' : direction > 0 ? '→' : '·'}   facing ${facing}\nspeed  ${speed}×${motion}\nair    ${air}`,
      )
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
      <div class="flex flex-col gap-1.5">
        <span class="font-mono text-[11px] font-semibold text-muted-foreground">Touch UI</span>
        <div class="grid grid-cols-3 gap-1">
          <For each={['auto', 'on', 'off'] as const}>
            {(mode) => (
              <Button
                size="xs"
                variant={touchPhysics.settings().touchUi === mode ? 'default' : 'outline'}
                onClick={() => touchPhysics.update({ touchUi: mode })}
              >
                {mode}
              </Button>
            )}
          </For>
        </div>
      </div>
      <div class="rounded-sm border border-border bg-background/50 px-2 py-1.5 font-mono text-[11px] leading-relaxed whitespace-pre">
        {readout()}
      </div>
      <For each={TOUCH_GROUPS}>
        {(group) => (
          <div class="flex flex-col gap-2 border-t border-border/70 pt-2">
            <span class="font-mono text-[11px] font-semibold text-muted-foreground">{group}</span>
            <For each={TOUCH_PHYSICS_FIELDS.filter((field) => field.group === group)}>
              {(field) => (
                <DebugSlider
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
                  <label class="flex cursor-pointer items-center justify-between gap-2 rounded-sm border border-border bg-background/50 px-2.5 py-1.5">
                    <span class="text-xs font-medium text-foreground">{label}</span>
                    <input
                      type="checkbox"
                      checked={touchPhysics.settings()[key]}
                      onChange={(event) => touchPhysics.update({ [key]: event.currentTarget.checked })}
                      class="size-3.5 accent-accent"
                    />
                  </label>
                )}
              </For>
            </Show>
          </div>
        )}
      </For>
      <div class="grid grid-cols-2 gap-1">
        <Button size="xs" variant="outline" onClick={() => void copyConfig()}>
          <Show when={copied()} fallback={<CopyIcon />}>
            <CheckIcon />
          </Show>
          Copy config
        </Button>
        <Button size="xs" variant="outline" onClick={touchPhysics.reset}>
          <RotateCcwIcon />
          Reset to defaults
        </Button>
      </div>
      <div class="text-[11px] text-muted-foreground">{TOUCH_SAVE_COPY[touchPhysics.saveState()]}</div>
    </>
  )
}

function SceneControls() {
  const sliders = [
    ['top', 'Floor top', 30, 90, 0.5],
    ['bottom', 'Floor bottom', 50, 100, 0.5],
    ['speed', 'Speed ×', 0.5, 2, 0.05],
    ['scaleTop', 'Depth scale top', 0.6, 1, 0.01],
    ['scaleBottom', 'Depth scale bottom', 0.8, 1.2, 0.01],
  ] as const
  const [copied, setCopied] = createSignal(false)
  async function copyScene() {
    const floor = currentFloor()
    const { markerStyle, speed } = sceneSettings()
    const json = { floor, stopPos: STOP_POS, colliders: floor.colliders, markerStyle, speed }
    await navigator.clipboard.writeText(JSON.stringify(json, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div class="flex flex-col gap-2">
      <div class="grid grid-cols-3 items-center gap-1 text-[11px]">
        Marker style
        <For each={['pip', 'classic'] as const}>
          {(markerStyle) => (
            <Button
              size="xs"
              variant={sceneSettings().markerStyle === markerStyle ? 'default' : 'outline'}
              aria-pressed={sceneSettings().markerStyle === markerStyle}
              onClick={() => updateSceneSettings({ markerStyle })}
            >
              {markerStyle}
            </Button>
          )}
        </For>
      </div>
      <For
        each={
          [
            ['showColliders', 'Show colliders'],
            ['showPoints', 'Show marker hitboxes'],
          ] as const
        }
      >
        {([key, label]) => (
          <label class="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={sceneSettings()[key]}
              onChange={(e) => updateSceneSettings({ [key]: e.currentTarget.checked })}
            />
            {label}
          </label>
        )}
      </For>
      <For each={sliders}>
        {([key, label, min, max, step]) => (
          <DebugSlider
            label={label}
            value={sceneSettings()[key]}
            min={min}
            max={max}
            step={step}
            onInput={(value) => updateSceneSettings({ [key]: value })}
          />
        )}
      </For>
      <Button variant="outline" size="xs" onClick={() => void copyScene()}>
        {copied() ? <CheckIcon /> : <CopyIcon />}Copy scene JSON
      </Button>
    </div>
  )
}

function DebugSlider(props: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onInput: (value: number) => void
}) {
  return (
    <label class="grid grid-cols-[76px_1fr_44px] items-center gap-2">
      <span class="truncate text-[11px] text-muted-foreground">{props.label}</span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        onInput={(e) => props.onInput(Number(e.currentTarget.value))}
        class="h-1.5 w-full cursor-pointer accent-accent"
      />
      <span class="text-right font-mono text-[11px] text-foreground tabular-nums">
        {props.value}
        {props.unit ?? ''}
      </span>
    </label>
  )
}
