import { createSignal } from 'solid-js'

const KEY = 'prehog:audio-latency-ms'

export const MIN_AUDIO_LATENCY_MS = 0
export const MAX_AUDIO_LATENCY_MS = 500

export function clampLatencyMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0
  return Math.max(MIN_AUDIO_LATENCY_MS, Math.min(MAX_AUDIO_LATENCY_MS, Math.round(ms)))
}

export function computeVisualBeatDelayMs(
  audioTimeSec: number,
  ctxCurrentTimeSec: number,
  latencyOffsetMs: number,
): number {
  if (!Number.isFinite(audioTimeSec) || !Number.isFinite(ctxCurrentTimeSec)) return 0
  return Math.max(0, (audioTimeSec - ctxCurrentTimeSec) * 1000 + clampLatencyMs(latencyOffsetMs))
}

export function readReportedLatencyMs(ctx?: { outputLatency?: number; baseLatency?: number } | null): number | null {
  if (!ctx) return null
  const output = typeof ctx.outputLatency === 'number' && Number.isFinite(ctx.outputLatency) ? ctx.outputLatency : 0
  const base = typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency) ? ctx.baseLatency : 0
  const totalMs = (output + base) * 1000
  if (!Number.isFinite(totalMs) || totalMs <= 0) return null
  return Math.round(totalMs)
}

function saved(): number {
  try {
    if (typeof window === 'undefined') return 0
    const raw = window.localStorage.getItem(KEY)
    if (raw === null) return 0
    return clampLatencyMs(Number(raw))
  } catch {
    return 0
  }
}

const [offsetMs, setOffsetMs] = createSignal(saved())

/**
 * Saved Bluetooth / output audio latency offset in milliseconds.
 * Scheduled visuals (like the DanceParty beat pulse and the A/V sync test)
 * wait by this amount so audio and visuals land together.
 */
export const audioLatency = {
  /** Reactive offset in ms (`0`–`500`). */
  offsetMs,
  set(ms: number) {
    const next = clampLatencyMs(ms)
    if (next === offsetMs()) return
    setOffsetMs(next)
    try {
      window.localStorage.setItem(KEY, String(next))
    } catch {
      // It still works for this visit.
    }
  },
  reset() {
    audioLatency.set(0)
  },
}
