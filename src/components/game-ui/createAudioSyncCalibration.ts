import { audioLatency, computeVisualBeatDelayMs, readReportedLatencyMs } from '@/audio/latency'
import { createSignal, onCleanup } from 'solid-js'

export function createAudioSyncCalibration(options: { isMuted: () => boolean }) {
  const [running, setRunning] = createSignal(false)
  const [activeBeat, setActiveBeat] = createSignal(-1)
  const [reportedMs, setReportedMs] = createSignal<number | null>(null)
  let ctx: AudioContext | null = null
  let timerId: number | null = null
  let nextBeatTime = 0
  let beatIndex = 0
  const pendingTimers = new Set<number>()

  function stop() {
    if (timerId !== null) {
      window.clearInterval(timerId)
      timerId = null
    }
    for (const id of pendingTimers) window.clearTimeout(id)
    pendingTimers.clear()
    if (ctx) {
      void ctx.close()
      ctx = null
    }
    setRunning(false)
    setActiveBeat(-1)
  }

  function scheduleTick(time: number, index: number) {
    if (!ctx) return
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(index % 4 === 0 ? 880 : 660, time)
    gain.gain.setValueAtTime(options.isMuted() ? 0 : 0.25, time)
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.05)

    const delayMs = computeVisualBeatDelayMs(time, ctx.currentTime, audioLatency.offsetMs())
    const timeoutId = window.setTimeout(() => {
      pendingTimers.delete(timeoutId)
      if (!running()) return
      setActiveBeat(index % 4)
    }, delayMs)
    pendingTimers.add(timeoutId)
  }

  function start() {
    stop()
    const AudioCtx = window.AudioContext
    if (!AudioCtx) return
    ctx = new AudioCtx()
    if (ctx.state === 'suspended') void ctx.resume()
    setReportedMs(readReportedLatencyMs(ctx))
    beatIndex = 0
    nextBeatTime = ctx.currentTime + 0.08
    setRunning(true)

    const stepMs = 500 // 120 BPM
    const lookaheadSec = 0.12
    timerId = window.setInterval(() => {
      if (!ctx) return
      const detected = readReportedLatencyMs(ctx)
      if (detected !== null && detected !== reportedMs()) setReportedMs(detected)
      while (nextBeatTime < ctx.currentTime + lookaheadSec) {
        scheduleTick(nextBeatTime, beatIndex++)
        nextBeatTime += stepMs / 1000
      }
    }, 25)
  }

  function toggle() {
    if (running()) stop()
    else start()
  }

  onCleanup(stop)

  return {
    running,
    activeBeat,
    reportedMs,
    start,
    stop,
    toggle,
  }
}
