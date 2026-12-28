export type TouchUiMode = 'auto' | 'on' | 'off'

export interface TouchPhysics {
  basePxPerSec: number // scene px/s at 1×
  mobileMod: number // all movement × on touch-first devices
  shiftRunMod: number // keyboard Shift speed
  ringPx: number // stick ring diameter, px
  knobPx: number // knob diameter, px
  deadZone: number // fraction of ring radius
  minSpeed: number // speed × just outside the dead zone
  maxSpeed: number // speed × at the ring edge
  curve: number // exponent of the speed curve
  runAnimAt: number // speed × at/above which isRunning = true
  flickJumpAt: number // upward knob offset / radius that triggers a jump
  flickRearmAt: number // offset below which the flick re-arms
  jumpCrouchMs: number
  jumpAirMs: number
  jumpLandMs: number
  jumpHeightPx: number // apex lift in scene px (1080-tall scene)
  airMomentum: boolean // keep take-off speed while airborne
  airSteer: boolean // input direction can flip airborne direction
  hapticMs: number // navigator.vibrate on flick-jump; 0 = off
  touchUi: TouchUiMode
}

export interface ShadowSettings {
  restOpacity: number
  restBrightness: number
  peakOpacity: number
  peakBlur: number
  lowScale: number
  peakScale: number
}

export interface WorldSettings {
  filmGrain: number
  shadow: ShadowSettings
  touch: TouchPhysics
}

export const FILM_GRAIN_DEFAULT = 13
export const FILM_GRAIN_MAX = 60

export const SHADOW_DEFAULTS: ShadowSettings = {
  restOpacity: 0.235,
  restBrightness: 0,
  peakOpacity: 0.3,
  peakBlur: 3,
  lowScale: 0.94,
  peakScale: 0.8,
}

export const TOUCH_PHYSICS_DEFAULTS: TouchPhysics = {
  basePxPerSec: 1000,
  mobileMod: 0.65,
  shiftRunMod: 2,
  ringPx: 120,
  knobPx: 52,
  deadZone: 0.15,
  minSpeed: 0.35,
  maxSpeed: 2,
  curve: 1.24,
  runAnimAt: 1.3,
  flickJumpAt: 0.4,
  flickRearmAt: 0.2,
  jumpCrouchMs: 175,
  jumpAirMs: 420,
  jumpLandMs: 175,
  jumpHeightPx: 140,
  airMomentum: true,
  airSteer: true,
  hapticMs: 12,
  touchUi: 'auto',
}

export const WORLD_SETTINGS_DEFAULTS: WorldSettings = {
  filmGrain: FILM_GRAIN_DEFAULT,
  shadow: SHADOW_DEFAULTS,
  touch: TOUCH_PHYSICS_DEFAULTS,
}

export const SHADOW_FIELDS = [
  { key: 'restOpacity', label: 'Rest opacity', min: 0, max: 1, step: 0.02, unit: '' },
  { key: 'restBrightness', label: 'Rest bright', min: 0, max: 1, step: 0.02, unit: '' },
  { key: 'peakOpacity', label: 'Peak opacity', min: 0, max: 1, step: 0.02, unit: '' },
  { key: 'peakBlur', label: 'Peak blur', min: 0, max: 10, step: 0.5, unit: 'px' },
  { key: 'lowScale', label: 'Low scale', min: 0.5, max: 1.2, step: 0.02, unit: '' },
  { key: 'peakScale', label: 'Peak scale', min: 0.4, max: 1.1, step: 0.02, unit: '' },
] as const

/** Slider metadata and server-side clamp ranges. Order = render order. */
export const TOUCH_PHYSICS_FIELDS = [
  { group: 'Movement', key: 'basePxPerSec', label: 'Base px/s', min: 200, max: 2000, step: 10, unit: '' },
  { group: 'Movement', key: 'mobileMod', label: 'On phones', min: 0.3, max: 1, step: 0.05, unit: 'x' },
  { group: 'Movement', key: 'shiftRunMod', label: 'Shift run', min: 1, max: 4, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'ringPx', label: 'Ring px', min: 80, max: 200, step: 2, unit: '' },
  { group: 'Stick', key: 'knobPx', label: 'Knob px', min: 32, max: 80, step: 2, unit: '' },
  { group: 'Stick', key: 'deadZone', label: 'Dead zone', min: 0, max: 0.5, step: 0.01, unit: '' },
  { group: 'Stick', key: 'minSpeed', label: 'Min speed', min: 0.1, max: 1, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'maxSpeed', label: 'Max speed', min: 1, max: 4, step: 0.05, unit: 'x' },
  { group: 'Stick', key: 'curve', label: 'Curve', min: 0.5, max: 3, step: 0.01, unit: '' },
  { group: 'Stick', key: 'runAnimAt', label: 'Run anim ≥', min: 1, max: 3, step: 0.05, unit: 'x' },
  { group: 'Flick', key: 'flickJumpAt', label: 'Jump at', min: 0.2, max: 0.9, step: 0.01, unit: '' },
  { group: 'Flick', key: 'flickRearmAt', label: 'Re-arm <', min: 0, max: 0.5, step: 0.01, unit: '' },
  { group: 'Jump', key: 'jumpHeightPx', label: 'Height px', min: 0, max: 400, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpCrouchMs', label: 'Crouch ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Jump', key: 'jumpAirMs', label: 'Air ms', min: 150, max: 1500, step: 10, unit: '' },
  { group: 'Jump', key: 'jumpLandMs', label: 'Land ms', min: 0, max: 600, step: 5, unit: '' },
  { group: 'Haptics', key: 'hapticMs', label: 'Vibrate ms', min: 0, max: 50, step: 1, unit: '' },
] as const

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

function safeRead(obj: Record<string, unknown>, key: string): unknown {
  try {
    return obj[key]
  } catch {
    return undefined
  }
}

export function sanitizeShadowSettings(input: unknown): ShadowSettings {
  const settings = { ...SHADOW_DEFAULTS }
  if (typeof input !== 'object' || input === null) return settings
  const fields = input as Record<string, unknown>
  for (const { key, min, max } of SHADOW_FIELDS) {
    const value = safeRead(fields, key)
    if (typeof value === 'number' && Number.isFinite(value)) settings[key] = clamp(value, min, max)
  }
  return settings
}

export function sanitizeTouchPhysics(input: unknown): TouchPhysics {
  const settings = { ...TOUCH_PHYSICS_DEFAULTS }
  if (typeof input !== 'object' || input === null) return settings
  const fields = input as Record<string, unknown>
  for (const { key, min, max } of TOUCH_PHYSICS_FIELDS) {
    const value = safeRead(fields, key)
    if (typeof value === 'number' && Number.isFinite(value)) settings[key] = clamp(value, min, max)
  }
  for (const key of ['airMomentum', 'airSteer'] as const) {
    const value = safeRead(fields, key)
    if (typeof value === 'boolean') settings[key] = value
  }
  const mode = safeRead(fields, 'touchUi')
  if (mode === 'auto' || mode === 'on' || mode === 'off') settings.touchUi = mode
  return settings
}

export function sanitizeWorldSettings(input: unknown): WorldSettings {
  if (typeof input !== 'object' || input === null) {
    return {
      filmGrain: FILM_GRAIN_DEFAULT,
      shadow: { ...SHADOW_DEFAULTS },
      touch: { ...TOUCH_PHYSICS_DEFAULTS },
    }
  }
  const fields = input as Record<string, unknown>
  const rawGrain = safeRead(fields, 'filmGrain')
  const filmGrain =
    typeof rawGrain === 'number' && Number.isFinite(rawGrain)
      ? Math.round(clamp(rawGrain, 0, FILM_GRAIN_MAX))
      : FILM_GRAIN_DEFAULT
  return {
    filmGrain,
    shadow: sanitizeShadowSettings(safeRead(fields, 'shadow')),
    touch: sanitizeTouchPhysics(safeRead(fields, 'touch')),
  }
}

export function applyShadowCssVars(shadow: ShadowSettings) {
  if (typeof document === 'undefined') return
  const root = document.documentElement.style
  root.setProperty('--asset-shadow-rest-opacity', `${shadow.restOpacity}`)
  root.setProperty('--asset-shadow-rest-brightness', `${shadow.restBrightness}`)
  root.setProperty('--asset-shadow-peak-opacity', `${shadow.peakOpacity}`)
  root.setProperty('--asset-shadow-peak-blur', `${shadow.peakBlur}px`)
  root.setProperty('--asset-shadow-low-scale', `${shadow.lowScale}`)
  root.setProperty('--asset-shadow-peak-scale', `${shadow.peakScale}`)
}
