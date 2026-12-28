import { Howler } from 'howler'

interface WhooshOptions {
  /** Duration in seconds */
  duration: number
  /** Starting bandpass frequency (Hz) */
  startFreq: number
  /** Ending bandpass frequency (Hz) */
  endFreq: number
  /** Peak gain (0..1) — keep very low for subtle air whooshes */
  peakGain: number
  /** Filter resonance Q */
  q?: number
}

let cachedNoiseBuffer: AudioBuffer | null = null

let aloud = false
/** What starts in `run` is heard while the game is muted. */
export function playAloud(run: () => void) {
  aloud = true
  try {
    run()
  } finally {
    aloud = false
  }
}
/** Muting closes Howler's gain. */
const output = (ctx: AudioContext) => (aloud ? ctx.destination : (Howler.masterGain ?? ctx.destination))

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer
  }

  // 1 second of soft pink-tinted noise (warmer & less harsh than raw white noise)
  const length = ctx.sampleRate
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)

  let b0 = 0
  let b1 = 0
  let b2 = 0
  let maxAbs = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    const sample = b0 + b1 + b2 + white * 0.1848
    data[i] = sample
    const abs = Math.abs(sample)
    if (abs > maxAbs) maxAbs = abs
  }
  if (maxAbs > 0) {
    const scale = 0.9 / maxAbs
    for (let i = 0; i < length; i++) {
      data[i] = (data[i] ?? 0) * scale
    }
  }

  cachedNoiseBuffer = buffer
  return buffer
}

export function createWhooshSound(opts: WhooshOptions) {
  const attack = 0.35
  const envelopeFloor = 0.0001 / Math.max(0.0001, opts.peakGain)
  let currentVolume = opts.peakGain
  let currentRate = 1
  const voices = new Set<{
    source: AudioBufferSourceNode
    volume: AudioParam
    schedule: (rate: number) => void
  }>()

  return {
    volume(val?: number): number {
      if (typeof val === 'number') {
        currentVolume = Math.max(0, Math.min(1, val))
        for (const { source, volume } of voices) {
          volume.setTargetAtTime(currentVolume, source.context.currentTime, 0.005)
        }
      }
      return currentVolume
    },
    rate(val?: number): number {
      if (typeof val === 'number') {
        const rate = Math.max(0.1, Math.min(4, val))
        if (rate !== currentRate) {
          currentRate = rate
          for (const voice of voices) voice.schedule(rate)
        }
      }
      return currentRate
    },
    playing() {
      return voices.size > 0
    },
    stop() {
      for (const { source } of voices) source.stop()
      voices.clear()
    },
    play() {
      if (typeof window === 'undefined') return
      const ctx = Howler.ctx
      if (!ctx) return
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }

      const now = ctx.currentTime
      const source = ctx.createBufferSource()
      source.buffer = getNoiseBuffer(ctx)
      source.loop = true

      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.setValueAtTime(opts.q ?? 0.9, now)

      const envelope = ctx.createGain()
      const volume = ctx.createGain()
      volume.gain.setValueAtTime(currentVolume, now)

      source.connect(filter)
      filter.connect(envelope)
      envelope.connect(volume)
      volume.connect(output(ctx))

      // Preserve the sweep's position when the remaining playback time changes.
      let scheduledAt = now
      let scheduledRate = currentRate
      let progress = 0
      const voice = {
        source,
        volume: volume.gain,
        schedule(rate: number) {
          const time = ctx.currentTime
          progress += ((time - scheduledAt) * scheduledRate) / opts.duration
          if (progress >= 1) return
          scheduledAt = time
          scheduledRate = rate

          const endTime = time + ((1 - progress) * opts.duration) / rate
          const startFreq = Math.min(18000, opts.startFreq * rate)
          const endFreq = Math.min(18000, opts.endFreq * rate)
          filter.frequency.cancelScheduledValues(time)
          filter.frequency.setValueAtTime(startFreq * (endFreq / startFreq) ** progress, time)
          filter.frequency.exponentialRampToValueAtTime(endFreq, endTime)

          envelope.gain.cancelScheduledValues(time)
          if (progress < attack) {
            envelope.gain.setValueAtTime(envelopeFloor + (1 - envelopeFloor) * (progress / attack), time)
            envelope.gain.linearRampToValueAtTime(1, time + ((attack - progress) * opts.duration) / rate)
          } else {
            envelope.gain.setValueAtTime(envelopeFloor ** ((progress - attack) / (1 - attack)), time)
          }
          envelope.gain.exponentialRampToValueAtTime(envelopeFloor, endTime)
          source.stop(endTime + 0.02)
        },
      }
      source.onended = () => {
        voices.delete(voice)
        source.disconnect()
        filter.disconnect()
        envelope.disconnect()
        volume.disconnect()
      }
      source.start(now, Math.random() * 0.5)
      voices.add(voice)
      voice.schedule(currentRate)
    },
  }
}

interface HoverWhooshOptions {
  /** Cycle period in seconds (matches CSS --asset-float-duration, default 2.2s) */
  cycleSeconds?: number
  /** Center bandpass frequency (Hz) */
  baseFreq?: number
  /** LFO frequency sweep depth (+/- Hz) */
  freqDepth?: number
  /** Subtle average gain (0..1) */
  baseGain?: number
  /** LFO gain modulation (+/- gain) */
  gainDepth?: number
  /** Filter resonance Q */
  q?: number
}

export function createHoverWhooshLoop(opts: HoverWhooshOptions = {}) {
  const { cycleSeconds = 2.2, baseFreq = 420, freqDepth = 190, baseGain = 0.14, gainDepth = 0.06, q = 1.1 } = opts

  let currentVolume = baseGain
  let currentRate = 1

  let active: {
    ctx: AudioContext
    source: AudioBufferSourceNode
    filter: BiquadFilterNode
    breathGain: GainNode
    lfo: OscillatorNode
    lfoFreqGain: GainNode
    lfoAmpGain: GainNode
    masterGain: GainNode
    cleanup: () => void
  } | null = null

  const applyLiveParams = () => {
    if (!active) return
    const now = active.ctx.currentTime
    const gainRatio = baseGain > 0 ? currentVolume / baseGain : 0
    active.filter.frequency.setTargetAtTime(Math.min(18000, baseFreq * currentRate), now, 0.04)
    active.lfoFreqGain.gain.setTargetAtTime(freqDepth * currentRate, now, 0.04)
    active.lfo.frequency.setTargetAtTime((1 / cycleSeconds) * currentRate, now, 0.04)
    active.breathGain.gain.setTargetAtTime(currentVolume, now, 0.04)
    active.lfoAmpGain.gain.setTargetAtTime(gainDepth * gainRatio, now, 0.04)
  }

  const stop = (fadeOutSec = 0.22) => {
    if (!active) return
    const current = active
    active = null

    const now = current.ctx.currentTime
    current.masterGain.gain.cancelScheduledValues(now)
    current.masterGain.gain.setValueAtTime(Math.max(0.0001, current.masterGain.gain.value), now)
    current.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeOutSec)

    const stopAt = now + fadeOutSec + 0.03
    try {
      current.source.stop(stopAt)
      current.lfo.stop(stopAt)
    } catch {
      current.cleanup()
    }
    current.source.onended = current.cleanup
  }

  const start = (fadeInSec = 0.25) => {
    if (typeof window === 'undefined') return
    if (active) return

    const ctx = Howler.ctx
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const now = ctx.currentTime
    const gainRatio = baseGain > 0 ? currentVolume / baseGain : 0

    const source = ctx.createBufferSource()
    source.buffer = getNoiseBuffer(ctx)
    source.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.setValueAtTime(q, now)
    filter.frequency.setValueAtTime(Math.min(18000, baseFreq * currentRate), now)

    const breathGain = ctx.createGain()
    breathGain.gain.setValueAtTime(currentVolume, now)

    const masterGain = ctx.createGain()
    masterGain.gain.setValueAtTime(0.0001, now)
    masterGain.gain.linearRampToValueAtTime(1, now + fadeInSec)

    const lfo = ctx.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.setValueAtTime((1 / cycleSeconds) * currentRate, now)

    const lfoFreqGain = ctx.createGain()
    lfoFreqGain.gain.setValueAtTime(freqDepth * currentRate, now)

    const lfoAmpGain = ctx.createGain()
    lfoAmpGain.gain.setValueAtTime(gainDepth * gainRatio, now)

    lfo.connect(lfoFreqGain)
    lfoFreqGain.connect(filter.frequency)

    lfo.connect(lfoAmpGain)
    lfoAmpGain.connect(breathGain.gain)

    source.connect(filter)
    filter.connect(breathGain)
    breathGain.connect(masterGain)
    masterGain.connect(output(ctx))

    const cleanup = () => {
      source.disconnect()
      filter.disconnect()
      breathGain.disconnect()
      masterGain.disconnect()
      lfo.disconnect()
      lfoFreqGain.disconnect()
      lfoAmpGain.disconnect()
    }

    source.start(now, Math.random() * 0.5)
    lfo.start(now)

    active = { ctx, source, filter, breathGain, lfo, lfoFreqGain, lfoAmpGain, masterGain, cleanup }
  }

  return {
    start,
    play: () => start(),
    stop,
    playing: () => active !== null,
    volume(val?: number): number {
      if (typeof val === 'number') {
        currentVolume = Math.max(0, Math.min(1, val))
        applyLiveParams()
      }
      return currentVolume
    },
    rate(val?: number): number {
      if (typeof val === 'number') {
        currentRate = Math.max(0.1, Math.min(4, val))
        applyLiveParams()
      }
      return currentRate
    },
  }
}
