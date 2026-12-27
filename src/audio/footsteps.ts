/** Keep extreme left/right footsteps audible in the opposite ear instead of hard-panning to 100%. */
export const MAX_FOOTSTEP_PAN = 0.75

export interface FootstepSettings {
  minVolume: number
  maxVolume: number
  maxPan: number
}

export const DEFAULT_FOOTSTEP_SETTINGS: FootstepSettings = {
  minVolume: 0.15,
  maxVolume: 0.75,
  maxPan: MAX_FOOTSTEP_PAN,
}

function clampRange(min: number, val: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

/**
 * Normalize the player's horizontal position inside the visible camera window
 * to `[-1, 1]` (`-1` left edge, `0` center, `+1` right edge).
 */
export function footstepPanNormalized(playerX: number, cameraOffset: number, halfVisibleWidth: number): number {
  if (!Number.isFinite(playerX) || !Number.isFinite(cameraOffset) || !Number.isFinite(halfVisibleWidth)) return 0
  if (halfVisibleWidth <= 0) return 0
  return clampRange(-1, (playerX - cameraOffset) / halfVisibleWidth - 1, 1)
}

/**
 * Compute stereo pan (`-maxPan` left to `+maxPan` right) from the player's
 * horizontal position inside the visible camera window (all in world units).
 */
export function footstepPan(
  playerX: number,
  cameraOffset: number,
  halfVisibleWidth: number,
  maxPan = MAX_FOOTSTEP_PAN,
): number {
  const safeMax = Number.isFinite(maxPan) ? clampRange(0, maxPan, 1) : MAX_FOOTSTEP_PAN
  return footstepPanNormalized(playerX, cameraOffset, halfVisibleWidth) * safeMax
}

/**
 * Linearly map normalized sprite depth (`0` = far/top edge, `1` = near/bottom edge)
 * to `[minVolume, maxVolume]`.
 */
export function footstepVolumeForDepth(
  depthT: number,
  settings: Pick<FootstepSettings, 'minVolume' | 'maxVolume'>,
): number {
  const rawMin = Number.isFinite(settings.minVolume) ? clampRange(0, settings.minVolume, 1) : 0
  const rawMax = Number.isFinite(settings.maxVolume) ? clampRange(0, settings.maxVolume, 1) : 1
  const minVolume = Math.min(rawMin, rawMax)
  const maxVolume = Math.max(rawMin, rawMax)
  const t = Number.isFinite(depthT) ? clampRange(0, depthT, 1) : 1
  return minVolume + (maxVolume - minVolume) * t
}
