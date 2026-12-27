import { describe, expect, it } from 'vitest'
import { clampLatencyMs, computeVisualBeatDelayMs, MAX_AUDIO_LATENCY_MS, readReportedLatencyMs } from './latency'

describe('clampLatencyMs', () => {
  it('rounds and clamps values to [0, 500]', () => {
    expect(clampLatencyMs(142.6)).toBe(143)
    expect(clampLatencyMs(-25)).toBe(0)
    expect(clampLatencyMs(999)).toBe(MAX_AUDIO_LATENCY_MS)
    expect(clampLatencyMs(Number.NaN)).toBe(0)
  })
})

describe('computeVisualBeatDelayMs', () => {
  it('adds the Bluetooth offset to the scheduled Web Audio lead time', () => {
    expect(computeVisualBeatDelayMs(10.05, 10.0, 0)).toBeCloseTo(50)
    expect(computeVisualBeatDelayMs(10.05, 10.0, 180)).toBeCloseTo(230)
    expect(computeVisualBeatDelayMs(9.9, 10.0, 180)).toBeCloseTo(80)
    expect(computeVisualBeatDelayMs(9.5, 10.0, 100)).toBe(0)
  })
})

describe('readReportedLatencyMs', () => {
  it('sums outputLatency and baseLatency when available', () => {
    expect(readReportedLatencyMs({ outputLatency: 0.14, baseLatency: 0.01 })).toBe(150)
    expect(readReportedLatencyMs({ outputLatency: 0, baseLatency: 0 })).toBeNull()
    expect(readReportedLatencyMs(null)).toBeNull()
  })
})
