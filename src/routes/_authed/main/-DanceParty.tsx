import { SOUNDS } from '@/audio'
import { sound } from '@/audio/sound'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { Prose } from '@/components/Prose'
import { DialogClose, DialogTitle } from '@/components/ui/dialog'
import { cn } from 'cn'
import {
  ChevronDownIcon,
  CpuIcon,
  Disc3Icon,
  PauseIcon,
  PlayIcon,
  ShuffleIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-solid'
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  type Accessor,
  type JSX,
} from 'solid-js'
import { Portal } from 'solid-js/web'
import { useGlobalState } from '../-components/GlobalStateContext'

export type PartyVariant = 'disco' | 'rave'
type PaintEngineState = 'checking' | 'houdini' | 'canvas'

const WORKLET_URL = '/worklets/confetti-paint.js'
const BPM = 120
const SIXTEENTH_SECONDS = 60 / BPM / 4

const DISCO_PALETTE = ['#F5B700', '#E65C3B', '#5A8DEE', '#F29F8F', '#F8F2E4', '#86C96E']
const RAVE_PALETTE = ['#00E5FF', '#FFD13B', '#FF2E93', '#7CFF6B', '#FFFFFF', '#A855F7']

// Disco funky octave bassline (Hz) across 16 steps
const DISCO_BASS_NOTES = [110, 0, 110, 220, 0, 130.81, 146.83, 0, 164.81, 0, 164.81, 329.63, 146.83, 0, 130.81, 0]
// Arcade rave chiptune arpeggio (Hz) across 16 steps
const RAVE_ARP_NOTES = [
  261.63, 329.63, 392.0, 523.25, 293.66, 349.23, 440.0, 587.33, 246.94, 329.63, 392.0, 493.88, 220.0, 261.63, 329.63,
  440.0,
]

/* ============================================================================
 * Shared Party State (persists across Dialog open/close while on /main)
 * ============================================================================ */
const [partyActive, setPartyActive] = createSignal(false)
const [partyPaused, setPartyPaused] = createSignal(false)
const [keepInWorld, setKeepInWorld] = createSignal(true)
const [partyVariant, setPartyVariant] = createSignal<PartyVariant>('disco')
const [confettiDensity, setConfettiDensity] = createSignal(72)
const [confettiSeed, setConfettiSeed] = createSignal(42)
const [confettiTick, setConfettiTick] = createSignal(3.2)
const [musicEnabled, setMusicEnabled] = createSignal(true)
const [musicVolume, setMusicVolume] = createSignal(0.55)
const [beatEnergy, setBeatEnergy] = createSignal(0)
const [beatStep, setBeatStep] = createSignal(0)
const [paintEngine, setPaintEngine] = createSignal<PaintEngineState>('checking')
const [reducedMotion, setReducedMotion] = createSignal(false)

let workletRegistrationPromise: Promise<boolean> | null = null

function ensurePaintWorkletRegistered(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (typeof CSS === 'undefined' || !('paintWorklet' in CSS)) {
    setPaintEngine('canvas')
    return Promise.resolve(false)
  }

  if (!workletRegistrationPromise) {
    const paintWorklet = (CSS as typeof CSS & { paintWorklet: { addModule: (url: string) => Promise<void> } })
      .paintWorklet
    workletRegistrationPromise = paintWorklet
      .addModule(WORKLET_URL)
      .then(() => {
        setPaintEngine('houdini')
        return true
      })
      .catch(() => {
        setPaintEngine('canvas')
        return false
      })
  }

  return workletRegistrationPromise
}

/* ============================================================================
 * Deterministic Confetti Math (mirrors public/worklets/confetti-paint.js)
 * ============================================================================ */
function hashUnit(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function drawConfettiFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tick: number,
  density: number,
  variant: PartyVariant,
  seed: number,
) {
  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const count = Math.max(12, Math.min(180, Math.round(density)))
  const seedBase = Math.floor(seed) * 997
  const palette = variant === 'rave' ? RAVE_PALETTE : DISCO_PALETTE
  const pad = 28

  for (let i = 0; i < count; i++) {
    const s = seedBase + i * 17
    const r0 = hashUnit(s + 1)
    const r1 = hashUnit(s + 2)
    const r2 = hashUnit(s + 3)
    const r3 = hashUnit(s + 4)
    const r4 = hashUnit(s + 5)
    const r5 = hashUnit(s + 6)

    const color = palette[Math.floor(r0 * palette.length) % palette.length] ?? '#F5B700'
    const speed = 34 + r1 * 56
    const swayAmp = variant === 'rave' ? 8 + r2 * 12 : 14 + r2 * 24
    const swayFreq = 0.7 + r3 * 1.4
    const startX = r4 * width
    const startY = r5 * (height + pad * 2) - pad

    const travel = (startY + tick * speed) % (height + pad * 2)
    const y = travel - pad
    const x =
      (((startX + Math.sin(tick * swayFreq + r0 * Math.PI * 2) * swayAmp) % (width + pad * 2)) + (width + pad * 2)) %
        (width + pad * 2) -
      pad

    const size = variant === 'rave' ? 5 + Math.floor(r2 * 4) * 2 : 6 + r2 * 8
    const spin = tick * (1.8 + r3 * 3.4) * (i % 2 === 0 ? 1 : -1) + r4 * Math.PI * 2
    const flutter = Math.cos(tick * (2.6 + r1 * 3.2) + r5 * 6.28)

    ctx.save()
    ctx.fillStyle = color

    if (variant === 'rave') {
      const px = Math.round(x / 2) * 2
      const py = Math.round(y / 2) * 2
      ctx.translate(px, py)
      const shape = i % 4
      if (shape === 0) {
        const sPx = Math.max(4, Math.round(size))
        ctx.fillRect(-sPx / 2, -sPx / 2, sPx, sPx)
        ctx.fillStyle = 'rgba(255,255,255,0.45)'
        ctx.fillRect(-sPx / 2, -sPx / 2, Math.max(2, sPx / 3), Math.max(2, sPx / 3))
      } else if (shape === 1) {
        const arm = Math.max(4, Math.round(size * 0.75))
        const thick = Math.max(2, Math.round(size * 0.28))
        ctx.fillRect(-arm / 2, -thick / 2, arm, thick)
        ctx.fillRect(-thick / 2, -arm / 2, thick, arm)
      } else if (shape === 2) {
        const tiltStep = Math.round((spin * 2) / Math.PI) * (Math.PI / 4)
        ctx.rotate(tiltStep)
        ctx.fillRect(-size * 0.7, -size * 0.25, size * 1.4, size * 0.5)
      } else {
        const sPx = Math.max(6, Math.round(size))
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.strokeRect(-sPx / 2, -sPx / 2, sPx, sPx)
      }
    } else {
      ctx.translate(x, y)
      ctx.rotate(spin)
      const shape = i % 3
      if (shape === 0) {
        ctx.scale(1, Math.max(0.22, Math.abs(flutter)))
        ctx.fillRect(-size * 0.75, -size * 0.32, size * 1.5, size * 0.64)
      } else if (shape === 1) {
        const radius = size * 0.42
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.fill()
      } else {
        const d = size * 0.62
        ctx.scale(Math.max(0.28, Math.abs(flutter)), 1)
        ctx.beginPath()
        ctx.moveTo(0, -d)
        ctx.lineTo(d * 0.65, 0)
        ctx.lineTo(0, d)
        ctx.lineTo(-d * 0.65, 0)
        ctx.closePath()
        ctx.fill()
      }
    }

    ctx.restore()
  }
}

/* ============================================================================
 * Web Audio API 120 BPM Party Synth Engine (zero external files, clean close)
 * ============================================================================ */
class PartySynthEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private stopListening: (() => void) | undefined
  private timerId: number | null = null
  private nextStepTime = 0
  private stepIndex = 0
  private variant: PartyVariant = 'disco'
  private volume = 0.55

  start(variant: PartyVariant, volume: number) {
    if (typeof window === 'undefined') return
    this.variant = variant
    this.volume = volume

    const AudioCtx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.setValueAtTime(this.volume * 0.35, this.ctx.currentTime)
      // The lights follow this clock, so it runs even when nothing may be heard.
      const { ctx, masterGain } = this
      if (sound.on()) masterGain.connect(ctx.destination)
      this.stopListening = sound.onChange((on) =>
        on ? masterGain.connect(ctx.destination) : masterGain.disconnect(),
      )
      this.noiseBuffer = this.createNoiseBuffer(this.ctx)
    } else if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }

    this.setVolume(volume)

    if (this.timerId === null) {
      this.stepIndex = 0
      this.nextStepTime = this.ctx.currentTime + 0.04
      this.timerId = window.setInterval(() => this.scheduler(), 25)
    }
  }

  setVariant(variant: PartyVariant) {
    this.variant = variant
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume))
    if (this.ctx && this.masterGain && this.ctx.state !== 'closed') {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.35, this.ctx.currentTime, 0.025)
    }
  }

  stop() {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId)
      this.timerId = null
    }
    this.stopListening?.()
    this.stopListening = undefined
    if (this.ctx && this.ctx.state !== 'closed') {
      const closing = this.ctx
      this.ctx = null
      this.masterGain = null
      this.noiseBuffer = null
      void closing.close().catch(() => {})
    }
    setBeatEnergy(0)
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.08)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    return buffer
  }

  private scheduler() {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return
    const lookahead = 0.12
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.stepIndex, this.nextStepTime)
      this.nextStepTime += SIXTEENTH_SECONDS
      this.stepIndex = (this.stepIndex + 1) % 16
    }
  }

  private scheduleStep(step: number, time: number) {
    if (!this.ctx || !this.masterGain) return

    // Four-on-the-floor kick
    if (step % 4 === 0) {
      this.triggerKick(time)
    }

    // Crisp off-beat hi-hat
    if (step % 4 === 2 || (this.variant === 'rave' && step % 2 === 1)) {
      this.triggerHat(time, step % 4 === 2 ? 0.24 : 0.11)
    }

    // Melodic bass / arcade arp
    if (this.variant === 'disco') {
      const freq = DISCO_BASS_NOTES[step] ?? 0
      if (freq > 0) this.triggerDiscoBass(time, freq)
    } else {
      const freq = RAVE_ARP_NOTES[step] ?? 0
      if (freq > 0) this.triggerRaveArp(time, freq)
    }

    // Sync UI beat indicator without drift
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000)
    window.setTimeout(() => {
      if (this.timerId === null) return
      setBeatStep(step)
      setBeatEnergy(step % 4 === 0 ? 1 : step % 4 === 2 ? 0.62 : 0.34)
    }, delayMs)
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.masterGain) return
    const osc = this.ctx.createOscillator()
    const gain = this.ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(148, time)
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11)

    gain.gain.setValueAtTime(0.85, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15)

    osc.connect(gain)
    gain.connect(this.masterGain)
    osc.start(time)
    osc.stop(time + 0.16)
  }

  private triggerHat(time: number, level: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return
    const source = this.ctx.createBufferSource()
    source.buffer = this.noiseBuffer

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.setValueAtTime(this.variant === 'rave' ? 7600 : 6200, time)

    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(level, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.048)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    source.start(time)
    source.stop(time + 0.055)
  }

  private triggerDiscoBass(time: number, freq: number) {
    if (!this.ctx || !this.masterGain) return
    const osc = this.ctx.createOscillator()
    const filter = this.ctx.createBiquadFilter()
    const gain = this.ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, time)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(920, time)
    filter.frequency.exponentialRampToValueAtTime(340, time + 0.14)

    gain.gain.setValueAtTime(0.42, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    osc.start(time)
    osc.stop(time + 0.17)
  }

  private triggerRaveArp(time: number, freq: number) {
    if (!this.ctx || !this.masterGain) return
    const osc = this.ctx.createOscillator()
    const filter = this.ctx.createBiquadFilter()
    const gain = this.ctx.createGain()

    osc.type = 'square'
    osc.frequency.setValueAtTime(freq, time)

    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2200, time)

    gain.gain.setValueAtTime(0.16, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11)

    osc.connect(filter)
    filter.connect(gain)
    gain.connect(this.masterGain)
    osc.start(time)
    osc.stop(time + 0.12)
  }
}

const partySynth = new PartySynthEngine()

function stopPartyCompletely() {
  setPartyActive(false)
  setPartyPaused(false)
  partySynth.stop()
}

/* ============================================================================
 * Confetti Surface (Houdini CSS Paint API with seamless <canvas> fallback)
 * ============================================================================ */
function ConfettiLayer(props: {
  tick: Accessor<number>
  density: Accessor<number>
  variant: Accessor<PartyVariant>
  seed: Accessor<number>
  class?: string
}) {
  let canvasRef: HTMLCanvasElement | undefined
  const [canvasSize, setCanvasSize] = createSignal({ width: 0, height: 0 })

  const houdiniStyle = createMemo<JSX.CSSProperties>(() => ({
    '--confetti-tick': String(props.tick().toFixed(3)),
    '--confetti-density': String(props.density()),
    '--confetti-variant': props.variant(),
    '--confetti-seed': String(props.seed()),
    'background-image': 'paint(prehog-confetti)',
    'background-repeat': 'no-repeat',
    'background-size': '100% 100%',
  }))

  createEffect(() => {
    if (paintEngine() !== 'canvas' || !canvasRef || typeof ResizeObserver === 'undefined') return
    const el = canvasRef
    const syncSize = () => {
      const rect = el.getBoundingClientRect()
      setCanvasSize({ width: Math.round(rect.width), height: Math.round(rect.height) })
    }
    syncSize()
    const observer = new ResizeObserver(syncSize)
    observer.observe(el)
    onCleanup(() => observer.disconnect())
  })

  createEffect(() => {
    if (paintEngine() !== 'canvas' || !canvasRef) return
    const tick = props.tick()
    const density = props.density()
    const variant = props.variant()
    const seed = props.seed()
    // Subscribe to container resizes so paused / reduced-motion frames stay crisp
    canvasSize()

    const rect = canvasRef.getBoundingClientRect()
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1
    const targetW = Math.max(1, Math.round(rect.width * dpr))
    const targetH = Math.max(1, Math.round(rect.height * dpr))

    if (canvasRef.width !== targetW || canvasRef.height !== targetH) {
      canvasRef.width = targetW
      canvasRef.height = targetH
    }

    const ctx = canvasRef.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.scale(dpr, dpr)
    drawConfettiFallback(ctx, rect.width, rect.height, tick, density, variant, seed)
    ctx.restore()
  })

  return (
    <Show
      when={paintEngine() === 'houdini'}
      fallback={<canvas ref={canvasRef} aria-hidden="true" class={cn('pointer-events-none block size-full', props.class)} />}
    >
      <div aria-hidden="true" class={cn('pointer-events-none size-full', props.class)} style={houdiniStyle()} />
    </Show>
  )
}

/* ============================================================================
 * Spotlight / Stage Atmosphere Layer (Disco Floor vs Pixel Arcade Rave)
 * ============================================================================ */
function StageAtmosphere(props: {
  variant: Accessor<PartyVariant>
  active: Accessor<boolean>
  paused: Accessor<boolean>
  reduced: Accessor<boolean>
  energy: Accessor<number>
  tick: Accessor<number>
  subtle?: boolean
}) {
  const isAnimating = createMemo(() => props.active() && !props.paused() && !props.reduced())

  const leftBeamTransform = createMemo(() => {
    if (!isAnimating()) return 'rotate(-16deg)'
    const angle = -18 + Math.sin(props.tick() * 0.9) * 14
    return `rotate(${angle.toFixed(2)}deg)`
  })

  const rightBeamTransform = createMemo(() => {
    if (!isAnimating()) return 'rotate(16deg)'
    const angle = 18 + Math.cos(props.tick() * 0.85) * 14
    return `rotate(${angle.toFixed(2)}deg)`
  })

  const raveGlowOpacity = createMemo(() => {
    const base = props.subtle ? 0.16 : 0.34
    if (!isAnimating()) return base
    // Gentle 2 Hz beat pulse — stays well below WCAG 2.3.1 flash threshold
    return base + props.energy() * (props.subtle ? 0.08 : 0.16)
  })

  return (
    <Show
      when={props.variant() === 'disco'}
      fallback={
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200 ease-out"
          style={{ opacity: props.active() ? 1 : 0.45 }}
        >
          {/* Pixel Arcade Rave: cyan & magenta corner washes + subtle scanline grid */}
          <div
            class="absolute inset-0 transition-opacity duration-150 ease-out"
            style={{
              opacity: raveGlowOpacity(),
              background:
                'radial-gradient(circle at 18% 12%, rgba(0, 229, 255, 0.48), transparent 46%), radial-gradient(circle at 84% 16%, rgba(255, 46, 147, 0.46), transparent 48%), radial-gradient(circle at 50% 92%, rgba(255, 209, 59, 0.32), transparent 52%)',
            }}
          />
          <Show when={!props.subtle}>
            <div
              class="absolute inset-0 opacity-20"
              style={{
                'background-image':
                  'linear-gradient(to right, rgba(0, 229, 255, 0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 46, 147, 0.14) 1px, transparent 1px)',
                'background-size': '16px 16px',
              }}
            />
          </Show>
        </div>
      }
    >
      {/* Retro Disco Floor: warm golden/coral/cornflower sweeping spotlights */}
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-200 ease-out"
        style={{ opacity: props.active() ? (props.subtle ? 0.55 : 0.92) : 0.4 }}
      >
        <div
          class="absolute -top-12 left-[12%] h-[145%] w-[46%] origin-top will-change-transform"
          style={{
            transform: leftBeamTransform(),
            background:
              'conic-gradient(from 160deg at 50% 0%, transparent 0deg, rgba(245, 183, 0, 0.34) 16deg, rgba(230, 92, 59, 0.22) 32deg, transparent 48deg)',
          }}
        />
        <div
          class="absolute -top-12 right-[12%] h-[145%] w-[46%] origin-top will-change-transform"
          style={{
            transform: rightBeamTransform(),
            background:
              'conic-gradient(from 156deg at 50% 0%, transparent 0deg, rgba(90, 141, 238, 0.32) 18deg, rgba(242, 159, 143, 0.24) 34deg, transparent 50deg)',
          }}
        />
        <Show when={!props.subtle}>
          <div
            class="absolute inset-x-0 bottom-0 h-1/3"
            style={{
              background:
                'radial-gradient(ellipse at 50% 100%, rgba(245, 183, 0, 0.28), rgba(230, 92, 59, 0.12) 48%, transparent 76%)',
            }}
          />
        </Show>
      </div>
    </Show>
  )
}

/* ============================================================================
 * Accessible Native Range Slider (Modern Web Guidance)
 * ============================================================================ */
function DeckSlider(props: {
  id: string
  label: string
  value: Accessor<number>
  min: number
  max: number
  step: number
  valueText: string
  displayValue: string
  onInput: (value: number) => void
  accentClass?: string
}) {
  const pct = createMemo(() => {
    const span = props.max - props.min
    if (span <= 0) return 0
    return Math.round(((props.value() - props.min) / span) * 100)
  })

  return (
    <div class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-2">
        <label for={props.id} class="font-display text-xs font-extrabold text-foreground">
          {props.label}
        </label>
        <span class="font-mono text-[11px] font-bold text-muted-foreground tabular-nums">{props.displayValue}</span>
      </div>
      <div class="relative flex h-7 items-center">
        <input
          id={props.id}
          type="range"
          min={props.min}
          max={props.max}
          step={props.step}
          value={props.value()}
          aria-valuetext={props.valueText}
          onInput={(e) => props.onInput(Number(e.currentTarget.value))}
          class={cn(
            'h-2.5 w-full cursor-pointer appearance-none rounded-full border-2 border-ph-pure-black bg-ph-light-beige focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring',
            '[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ph-pure-black [&::-webkit-slider-thumb]:bg-ph-mustard-yellow [&::-webkit-slider-thumb]:shadow-2xs [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-150 [&::-webkit-slider-thumb]:ease-out [&::-webkit-slider-thumb]:active:scale-95',
            '[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-ph-pure-black [&::-moz-range-thumb]:bg-ph-mustard-yellow [&::-moz-range-thumb]:shadow-2xs',
            props.accentClass,
          )}
          style={{
            background: `linear-gradient(to right, var(--ph-mustard-yellow) ${pct()}%, var(--ph-light-beige) ${pct()}%)`,
          }}
        />
      </div>
    </div>
  )
}

/* ============================================================================
 * Dance Party DJ Deck Dialog Content
 * ============================================================================ */
export function DancePartyDialog() {
  const { interaction } = useGlobalState()
  const [techOpen, setTechOpen] = createSignal(false)

  onMount(() => {
    void ensurePaintWorkletRegistered()
  })

  const enginePillText = createMemo(() => {
    if (paintEngine() === 'houdini') return 'CSS Paint API (Houdini) Active'
    if (paintEngine() === 'canvas') return 'Canvas Fallback (Browser lacks PaintWorklet)'
    return 'Detecting PaintWorklet…'
  })

  const isRunning = createMemo(() => partyActive() && !partyPaused())

  const togglePlayPause = () => {
    SOUNDS.ui.keydown.play('default')
    if (!partyActive()) {
      setPartyActive(true)
      setPartyPaused(false)
    } else {
      setPartyPaused((prev) => !prev)
    }
  }

  const toggleMusic = () => {
    SOUNDS.ui.keydown.play('default')
    setMusicEnabled((prev) => !prev)
  }

  const reseedBurst = () => {
    SOUNDS.ui.carouselChangeSlideHorizontal.play()
    setConfettiSeed((s) => s + 1)
    if (reducedMotion()) {
      setConfettiTick((t) => t + 0.65)
    }
  }

  const closeDeck = () => {
    SOUNDS.ui.cancel.play()
    if (!keepInWorld()) {
      stopPartyCompletely()
    }
    interaction.finish('confirm')
  }

  // 10-band visualizer bars for Variant B (Pixel Arcade Rave)
  const raveBars = createMemo(() => {
    const step = beatStep()
    const energy = beatEnergy()
    const live = isRunning() && !reducedMotion()
    return Array.from({ length: 10 }, (_, idx) => {
      const wave = Math.abs(Math.sin((step + 1) * 0.72 + idx * 0.85))
      const heightPct = live ? Math.round(18 + wave * 42 + energy * 38) : 24 + ((idx * 17) % 32)
      return Math.min(96, heightPct)
    })
  })

  return (
    <div class="flex size-full min-h-0 flex-col gap-3.5 text-foreground select-none">
      {/* Header */}
      <header class="flex flex-wrap items-start justify-between gap-2.5 border-b-2 border-ph-pure-black/15 pb-3">
        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex flex-wrap items-center gap-2">
            <DialogTitle class="font-display text-xl leading-none font-black tracking-tight text-foreground sm:text-2xl">
              Dance Party Deck
            </DialogTitle>
            <span
              class={cn(
                'inline-flex items-center gap-1.5 rounded-base border-2 border-ph-pure-black px-2 py-0.5 font-display text-[11px] leading-tight font-extrabold shadow-2xs',
                paintEngine() === 'houdini'
                  ? 'bg-ph-soft-green text-ph-pure-black'
                  : 'bg-ph-light-beige text-ph-pure-black',
              )}
            >
              <CpuIcon class="size-3 shrink-0" />
              {enginePillText()}
            </span>
          </div>
          <p class="font-display text-xs text-muted-foreground">
            Hedgehog DJ booth powered by a live CSS Houdini paint worklet.
          </p>
        </div>

        {/* Dev-only Multi-Variant Switcher */}
        <Show when={import.meta.env.DEV}>
          <div
            role="group"
            aria-label="Party atmosphere variant"
            class="inline-flex items-center gap-1 rounded-base border-2 border-ph-pure-black bg-ph-light-beige p-0.5 shadow-2xs"
          >
            <button
              type="button"
              aria-pressed={partyVariant() === 'disco'}
              onClick={() => {
                SOUNDS.ui.keydown.play('default')
                setPartyVariant('disco')
              }}
              class={cn(
                'cursor-pointer rounded-sm px-2.5 py-1 font-display text-xs font-extrabold transition-[transform,background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]',
                partyVariant() === 'disco'
                  ? 'bg-ph-mustard-yellow text-ph-pure-black shadow-2xs'
                  : 'text-foreground/75 hover:bg-card/80 hover:text-foreground',
              )}
            >
              Retro Disco
            </button>
            <button
              type="button"
              aria-pressed={partyVariant() === 'rave'}
              onClick={() => {
                SOUNDS.ui.keydown.play('default')
                setPartyVariant('rave')
              }}
              class={cn(
                'cursor-pointer rounded-sm px-2.5 py-1 font-display text-xs font-extrabold transition-[transform,background-color,color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]',
                partyVariant() === 'rave'
                  ? 'bg-ph-very-dark-cornflower-blue text-[#00E5FF] shadow-2xs'
                  : 'text-foreground/75 hover:bg-card/80 hover:text-foreground',
              )}
            >
              Pixel Rave
            </button>
          </div>
        </Show>
      </header>

      {/* Live Houdini Stage Preview */}
      <section
        aria-label="Live party stage preview"
        class={cn(
          'relative flex min-h-44 flex-1 flex-col items-center justify-between overflow-hidden rounded-md border-2 border-ph-pure-black p-4 shadow-sm transition-colors duration-200 ease-out',
          partyVariant() === 'rave'
            ? 'bg-[#171A30] text-ph-pure-white'
            : 'bg-[#261F22] text-ph-pure-white',
        )}
      >
        <StageAtmosphere
          variant={partyVariant}
          active={partyActive}
          paused={partyPaused}
          reduced={reducedMotion}
          energy={beatEnergy}
          tick={confettiTick}
        />

        <div class="pointer-events-none absolute inset-0">
          <ConfettiLayer
            tick={confettiTick}
            density={confettiDensity}
            variant={partyVariant}
            seed={confettiSeed}
          />
        </div>

        {/* Stage Top Telemetry Row */}
        <div class="relative z-10 flex w-full items-center justify-between gap-2">
          <span
            class={cn(
              'inline-flex items-center gap-1.5 rounded-base border-2 border-ph-pure-black px-2.5 py-0.5 font-mono text-[11px] font-bold shadow-2xs transition-transform duration-150 ease-out',
              partyVariant() === 'rave'
                ? 'bg-[#FF2E93] text-ph-pure-white'
                : 'bg-ph-mustard-yellow text-ph-pure-black',
            )}
            style={{
              transform:
                isRunning() && !reducedMotion() && beatEnergy() > 0.7 ? 'scale(1.06)' : 'scale(1)',
            }}
          >
            <SparklesIcon class="size-3" />
            {BPM} BPM {partyVariant() === 'disco' ? 'Disco Floor' : 'Arcade Rave'}
          </span>

          <Show when={reducedMotion()}>
            <span class="rounded-base border border-white/30 bg-black/60 px-2 py-0.5 font-display text-[11px] font-bold text-white/90">
              Reduced motion: static confetti
            </span>
          </Show>
        </div>

        {/* Center Hero Visual: Variant A Spinning Vinyl vs Variant B Beat Visualizer */}
        <div class="relative z-10 my-2 flex flex-col items-center gap-3">
          <Show
            when={partyVariant() === 'disco'}
            fallback={
              /* Variant B: Reactive 10-band Pixel Arcade Beat Visualizer */
              <div
                aria-hidden="true"
                class="flex h-16 items-end gap-1.5 rounded-base border-2 border-[#00E5FF]/50 bg-black/55 px-3 py-2 shadow-xs"
              >
                <For each={raveBars()}>
                  {(barHeight, idx) => (
                    <div
                      class="w-2.5 rounded-[2px] transition-[height] duration-100 ease-out"
                      style={{
                        height: `${barHeight}%`,
                        background:
                          idx() % 3 === 0 ? '#00E5FF' : idx() % 3 === 1 ? '#FFD13B' : '#FF2E93',
                      }}
                    />
                  )}
                </For>
              </div>
            }
          >
            {/* Variant A: Spinning Vinyl Turntable + BPM Pulse */}
            <div class="relative flex items-center justify-center">
              <div
                class={cn(
                  'flex size-16 items-center justify-center rounded-full border-2 border-ph-pure-black bg-[#161518] shadow-sm',
                )}
                style={{
                  transform:
                    isRunning() && !reducedMotion()
                      ? `rotate(${((confettiTick() * 110) % 360).toFixed(1)}deg)`
                      : 'rotate(0deg)',
                }}
              >
                <div class="flex size-11 items-center justify-center rounded-full border border-white/15">
                  <div class="flex size-6 items-center justify-center rounded-full border-2 border-ph-pure-black bg-ph-warm-red">
                    <div class="size-1.5 rounded-full bg-ph-mustard-yellow" />
                  </div>
                </div>
              </div>
            </div>
          </Show>

          {/* Primary Play / Pause Action (WCAG 2.2.2: no aria-pressed when label toggles) */}
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              class={cn(
                'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-base border-2 border-ph-pure-black px-5 py-2 font-display text-sm font-black shadow-xs transition-[transform,background-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]',
                isRunning()
                  ? 'bg-ph-warm-red text-ph-pure-white hover:brightness-105'
                  : 'bg-ph-mustard-yellow text-ph-pure-black hover:brightness-105',
              )}
            >
              <Show when={isRunning()} fallback={<PlayIcon class="size-4 fill-current" />}>
                <PauseIcon class="size-4 fill-current" />
              </Show>
              {isRunning() ? 'Pause Party' : partyActive() ? 'Resume Party' : 'Start Party'}
            </button>

            <Show when={partyActive()}>
              <button
                type="button"
                onClick={() => {
                  SOUNDS.ui.cancel.play()
                  stopPartyCompletely()
                }}
                class="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-base border-2 border-ph-pure-black bg-notebook-bg px-3.5 py-2 font-display text-xs font-extrabold text-ph-pure-black shadow-xs transition-[transform,background-color] duration-150 ease-out hover:bg-ph-light-beige focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]"
              >
                <SquareIcon class="size-3.5 fill-current" />
                Stop
              </button>
            </Show>
          </div>
        </div>

        {/* Stage Bottom Caption */}
        <div class="relative z-10 flex w-full items-center justify-between text-[11px] text-white/80">
          <span class="font-mono">paint(prehog-confetti)</span>
          <span class="font-display font-bold">
            {confettiDensity()} pieces · seed #{confettiSeed()}
          </span>
        </div>
      </section>

      {/* Controls Grid */}
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Audio & Beat Card */}
        <div class="flex flex-col gap-2.5 rounded-base border-2 border-ph-pure-black bg-card p-3 shadow-2xs">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-xs font-extrabold text-foreground">Web Audio Synth Beat</span>
            <button
              type="button"
              onClick={toggleMusic}
              class={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-base border-2 border-ph-pure-black px-2.5 py-1 font-display text-xs font-extrabold shadow-2xs transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]',
                musicEnabled()
                  ? 'bg-ph-cornflower-blue text-ph-pure-white'
                  : 'bg-ph-light-beige text-foreground',
              )}
            >
              <Show when={musicEnabled()} fallback={<VolumeXIcon class="size-3.5" />}>
                <Volume2Icon class="size-3.5" />
              </Show>
              {musicEnabled() ? 'Mute Beat' : 'Unmute Beat'}
            </button>
          </div>

          <DeckSlider
            id="dance-party-volume"
            label="Beat volume"
            value={musicVolume}
            min={0}
            max={1}
            step={0.05}
            displayValue={`${Math.round(musicVolume() * 100)}%`}
            valueText={`${Math.round(musicVolume() * 100)} percent`}
            onInput={(val) => setMusicVolume(val)}
          />
        </div>

        {/* Confetti Density & World Persistence Card */}
        <div class="flex flex-col justify-between gap-2.5 rounded-base border-2 border-ph-pure-black bg-card p-3 shadow-2xs">
          <DeckSlider
            id="dance-party-density"
            label="Confetti density"
            value={confettiDensity}
            min={16}
            max={160}
            step={4}
            displayValue={`${confettiDensity()} pcs`}
            valueText={`${confettiDensity()} confetti pieces`}
            onInput={(val) => setConfettiDensity(val)}
          />

          <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              aria-pressed={keepInWorld()}
              onClick={() => {
                SOUNDS.ui.keydown.play('default')
                setKeepInWorld((v) => !v)
              }}
              class={cn(
                'inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-base border-2 border-ph-pure-black px-2.5 py-1.5 font-display text-xs font-extrabold shadow-2xs transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]',
                keepInWorld()
                  ? 'bg-ph-mustard-yellow text-ph-pure-black'
                  : 'bg-ph-light-beige text-foreground',
              )}
            >
              <Disc3Icon class="size-3.5" />
              {keepInWorld() ? 'Running in World: On' : 'Keep in World: Off'}
            </button>

            <button
              type="button"
              onClick={reseedBurst}
              class="inline-flex cursor-pointer items-center gap-1.5 rounded-base border-2 border-ph-pure-black bg-ph-light-beige px-2.5 py-1.5 font-display text-xs font-extrabold text-foreground shadow-2xs transition-[transform,background-color] duration-150 ease-out hover:bg-ph-beige/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
            >
              <ShuffleIcon class="size-3.5" />
              Re-seed
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Houdini Tech Receipt (Space Grotesk inside <Prose>) */}
      <div class="rounded-base border-2 border-ph-pure-black bg-ph-light-beige/65">
        <button
          type="button"
          aria-expanded={techOpen()}
          onClick={() => {
            SOUNDS.ui.keydown.play('default')
            setTechOpen((o) => !o)
          }}
          class="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left font-display text-xs font-extrabold text-foreground transition-colors duration-150 ease-out hover:bg-ph-light-beige focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <span>How it&apos;s built — CSS Houdini Paint API</span>
          <ChevronDownIcon
            class={cn(
              'size-4 shrink-0 transition-transform duration-200 ease-out',
              techOpen() && 'rotate-180',
            )}
          />
        </button>

        <Show when={techOpen()}>
          <div class="border-t-2 border-ph-pure-black/15 px-3 py-2.5">
            <Prose scrollable={false} class="text-[13.5px] leading-relaxed">
              <p>
                When supported, the stage registers <code>/worklets/confetti-paint.js</code> via{' '}
                <code>CSS.paintWorklet.addModule()</code> and paints directly onto a CSS background using{' '}
                <code>background-image: paint(prehog-confetti)</code>.
              </p>
              <p>
                Custom properties (<code>--confetti-tick</code>, <code>--confetti-density</code>,{' '}
                <code>--confetti-variant</code>, <code>--confetti-seed</code>) drive deterministic confetti physics
                inside the Paint Worklet thread. Browsers without <code>CSS.paintWorklet</code> (Safari and Firefox)
                seamlessly drop into a matching 2D <code>&lt;canvas&gt;</code> renderer using the exact same seeded math.
              </p>
            </Prose>
          </div>
        </Show>
      </div>

      {/* Footer */}
      <footer class="flex items-center justify-between gap-2 border-t-2 border-ph-pure-black/15 pt-2.5">
        <span class="font-display text-xs text-muted-foreground">
          {partyActive() && keepInWorld()
            ? 'Close to walk around while the party stays live.'
            : 'Start the party to light up the street.'}
        </span>
        <div class="flex items-center gap-2">
          <DialogClose
            render={(closeProps) => (
              <KeycapButton.Keycap size="sm" hotkey="Escape" onPress={closeDeck} {...closeProps} />
            )}
          />
          <button
            type="button"
            onClick={closeDeck}
            class="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-base border-2 border-ph-pure-black bg-ph-mustard-yellow px-4 py-1.5 font-display text-xs font-black text-ph-pure-black shadow-xs transition-[transform,background-color] duration-150 ease-out hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]"
          >
            Done
          </button>
        </div>
      </footer>
    </div>
  )
}

/* ============================================================================
 * Persistent World Overlay + Compact Corner DJ Remote Pill
 * ============================================================================ */
export function DancePartyWorldOverlay(props: { hideRemote?: boolean } = {}) {
  const { dialog, interaction } = useGlobalState()

  onMount(() => {
    void ensurePaintWorkletRegistered()

    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMotionChange)

    onCleanup(() => {
      mq.removeEventListener('change', onMotionChange)
    })
  })

  // Animation loop: drives --confetti-tick when active, unpaused, and motion allowed
  createEffect(() => {
    if (typeof window === 'undefined') return
    const active = partyActive()
    const paused = partyPaused()
    const reduced = reducedMotion()

    if (!active || paused || reduced) return

    let rafId = 0
    let lastTime = performance.now()

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      setConfettiTick((t) => t + dt)
      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    onCleanup(() => {
      window.cancelAnimationFrame(rafId)
    })
  })

  // Web Audio synth lifecycle
  createEffect(() => {
    const shouldPlay = partyActive() && !partyPaused() && musicEnabled()
    const variant = partyVariant()
    const volume = musicVolume()

    if (shouldPlay) {
      partySynth.start(variant, volume)
      partySynth.setVariant(variant)
      partySynth.setVolume(volume)
    } else {
      partySynth.stop()
    }
  })

  // Clean up everything when leaving /main
  onCleanup(() => {
    stopPartyCompletely()
  })

  const showWorldStage = createMemo(() => partyActive() && keepInWorld())
  const showCornerPill = createMemo(
    () => !props.hideRemote && showWorldStage() && !interaction.isActive() && dialog.activeNodeId() !== 'temp2',
  )

  return (
    <Show when={showWorldStage()}>
      <Portal>
        {/* Full-viewport world confetti & spotlight overlay (below HUD z-40) */}
        <div
          aria-hidden="true"
          class="pointer-events-none fixed inset-0 z-[35] overflow-hidden"
        >
          <StageAtmosphere
            variant={partyVariant}
            active={partyActive}
            paused={partyPaused}
            reduced={reducedMotion}
            energy={beatEnergy}
            tick={confettiTick}
            subtle
          />
          <ConfettiLayer
            tick={confettiTick}
            density={confettiDensity}
            variant={partyVariant}
            seed={confettiSeed}
          />
        </div>

        {/* Compact floating corner DJ Remote pill while walking around /main */}
        <Show when={showCornerPill()}>
          <aside
            data-surface="scenery"
            aria-label="Dance party controls"
            class="fixed top-4 right-4 z-[45] flex flex-wrap items-center gap-1.5 rounded-base border-2 border-ph-pure-black bg-notebook-bg px-2.5 py-1.5 text-foreground shadow-sm"
          >
            <span class="inline-flex items-center gap-1.5 pr-1 font-display text-xs font-black text-ph-pure-black">
              <Disc3Icon
                class={cn(
                  'size-4 text-ph-warm-red',
                  !partyPaused() && !reducedMotion() && 'animate-spin',
                )}
                style={{ 'animation-duration': '2.4s' }}
              />
              {partyVariant() === 'disco' ? 'Disco' : 'Rave'}
            </span>

            <button
              type="button"
              onClick={() => {
                SOUNDS.ui.keydown.play('default')
                setPartyPaused((p) => !p)
              }}
              class="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-ph-pure-black bg-ph-light-beige px-2 py-1 font-display text-[11px] font-extrabold text-ph-pure-black transition-[transform,background-color] duration-150 ease-out hover:bg-ph-mustard-yellow focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
            >
              <Show when={partyPaused()} fallback={<PauseIcon class="size-3 fill-current" />}>
                <PlayIcon class="size-3 fill-current" />
              </Show>
              {partyPaused() ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              aria-label={musicEnabled() ? 'Mute party beat' : 'Unmute party beat'}
              onClick={() => {
                SOUNDS.ui.keydown.play('default')
                setMusicEnabled((m) => !m)
              }}
              class={cn(
                'inline-flex cursor-pointer items-center justify-center rounded-sm border-2 border-ph-pure-black p-1 text-ph-pure-black transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]',
                musicEnabled() ? 'bg-ph-cornflower-blue text-ph-pure-white' : 'bg-ph-light-beige',
              )}
            >
              <Show when={musicEnabled()} fallback={<VolumeXIcon class="size-3.5" />}>
                <Volume2Icon class="size-3.5" />
              </Show>
            </button>

            <Show when={import.meta.env.DEV}>
              <button
                type="button"
                onClick={() => {
                  SOUNDS.ui.keydown.play('default')
                  setPartyVariant((v) => (v === 'disco' ? 'rave' : 'disco'))
                }}
                class="cursor-pointer rounded-sm border-2 border-ph-pure-black bg-ph-very-dark-cornflower-blue px-2 py-1 font-display text-[11px] font-extrabold text-ph-mustard-yellow transition-transform duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
              >
                Switch: {partyVariant() === 'disco' ? 'Rave' : 'Disco'}
              </button>
            </Show>

            <button
              type="button"
              onClick={() => {
                if (interaction.isActive()) return
                SOUNDS.ui.keydown.play('default')
                interaction.start({ type: 'marker-enter', nodeId: 'temp2', isDrama: false })
              }}
              class="cursor-pointer rounded-sm border-2 border-ph-pure-black bg-ph-mustard-yellow px-2 py-1 font-display text-[11px] font-black text-ph-pure-black transition-[transform,filter] duration-150 ease-out hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
            >
              DJ Deck
            </button>

            <button
              type="button"
              onClick={() => {
                SOUNDS.ui.cancel.play()
                stopPartyCompletely()
              }}
              class="inline-flex cursor-pointer items-center gap-1 rounded-sm border-2 border-ph-pure-black bg-ph-warm-red px-2 py-1 font-display text-[11px] font-extrabold text-ph-pure-white transition-[transform,filter] duration-150 ease-out hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
            >
              <SquareIcon class="size-2.5 fill-current" />
              Stop
            </button>
          </aside>
        </Show>
      </Portal>
    </Show>
  )
}

export const isDancePartyActive = partyActive

export function toggleDanceParty() {
  if (partyActive()) {
    SOUNDS.ui.cancel.play()
    stopPartyCompletely()
  } else {
    SOUNDS.ui.keydown.play('default')
    setKeepInWorld(true)
    setPartyPaused(false)
    setPartyActive(true)
  }
}

/* ============================================================================
 * One-line Drop-in Controller for <InteractiveNode.Root id="temp2">
 * (Simple on/off toggle for now — settings dialog & corner remote hidden)
 * ============================================================================ */
export function DancePartyController() {
  return <DancePartyWorldOverlay hideRemote />
}
