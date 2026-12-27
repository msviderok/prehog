import { describe, expect, it } from 'vitest'
import { footstepPan, footstepPanNormalized, footstepVolumeForDepth, MAX_FOOTSTEP_PAN } from './footsteps'

describe('footstepPan', () => {
  it('centers audio when the player is in the middle of the viewport', () => {
    expect(footstepPan(50, 25, 25)).toBe(0)
    expect(footstepPan(25, 0, 25)).toBe(0)
  })

  it('pans left near the start of the scene without cutting out the right ear', () => {
    expect(footstepPan(0, 0, 25)).toBe(-MAX_FOOTSTEP_PAN)
    expect(footstepPan(12.5, 0, 25)).toBeCloseTo(-MAX_FOOTSTEP_PAN / 2)
  })

  it('pans right near the end of the scene without cutting out the left ear', () => {
    expect(footstepPan(100, 50, 25)).toBe(MAX_FOOTSTEP_PAN)
    expect(footstepPan(87.5, 50, 25)).toBeCloseTo(MAX_FOOTSTEP_PAN / 2)
  })

  it('respects custom maxPan values and clamps out-of-range inputs', () => {
    expect(footstepPanNormalized(0, 0, 25)).toBe(-1)
    expect(footstepPan(0, 0, 25, 0.5)).toBe(-0.5)
    expect(footstepPan(100, 50, 25, 0)).toBe(0)
    expect(footstepPan(100, 50, 25, 1.5)).toBe(1)
    expect(footstepPan(-10, 0, 25)).toBe(-MAX_FOOTSTEP_PAN)
    expect(footstepPan(120, 50, 25)).toBe(MAX_FOOTSTEP_PAN)
    expect(footstepPan(50, 0, 0)).toBe(0)
    expect(footstepPan(Number.NaN, 0, 25)).toBe(0)
  })
})

describe('footstepVolumeForDepth', () => {
  it('interpolates linearly from minVolume (far) to maxVolume (near)', () => {
    expect(footstepVolumeForDepth(0, { minVolume: 0.15, maxVolume: 0.75 })).toBeCloseTo(0.15)
    expect(footstepVolumeForDepth(0.5, { minVolume: 0.15, maxVolume: 0.75 })).toBeCloseTo(0.45)
    expect(footstepVolumeForDepth(1, { minVolume: 0.15, maxVolume: 0.75 })).toBeCloseTo(0.75)
  })

  it('clamps depth and handles inverted or out-of-range bounds', () => {
    expect(footstepVolumeForDepth(-1, { minVolume: 0.2, maxVolume: 0.8 })).toBeCloseTo(0.2)
    expect(footstepVolumeForDepth(2, { minVolume: 0.2, maxVolume: 0.8 })).toBeCloseTo(0.8)
    expect(footstepVolumeForDepth(0, { minVolume: 0.8, maxVolume: 0.2 })).toBeCloseTo(0.2)
    expect(footstepVolumeForDepth(1, { minVolume: 0.8, maxVolume: 1.5 })).toBe(1)
    expect(footstepVolumeForDepth(Number.NaN, { minVolume: 0.2, maxVolume: 0.8 })).toBeCloseTo(0.8)
  })
})
