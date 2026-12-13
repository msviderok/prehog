import { createSignal } from 'solid-js'
import { FLOOR } from './walkthroughState'

export const defaults = {
  markerStyle: 'pip' as 'pip' | 'classic',
  showColliders: false,
  showPoints: false,
  top: FLOOR.top,
  bottom: FLOOR.bottom,
  scaleTop: FLOOR.depthScale.top,
  scaleBottom: FLOOR.depthScale.bottom,
  speed: 1,
}
const key = 'prehog:debug-scene'
function load() {
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<typeof defaults>
      return { ...defaults, ...saved }
    } catch {
      return defaults
    }
  }
  return defaults
}
const [settings, setSettings] = createSignal(load())
export const sceneSettings = settings
export function updateSceneSettings(change: Partial<typeof defaults>) {
  const next = { ...settings(), ...change }
  if (next.top >= next.bottom) {
    if (change.top !== undefined) next.bottom = next.top + 0.5
    else next.top = next.bottom - 0.5
  }
  setSettings(next)
  try {
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // Settings remain available in memory when storage is disabled.
  }
}

let previous: typeof defaults | undefined
let floor = FLOOR
export function currentFloor() {
  const next = settings()
  if (previous !== next) {
    previous = next
    const { top, bottom, scaleTop, scaleBottom } = next
    floor = {
      ...FLOOR,
      top,
      bottom,
      depthScale: { top: scaleTop, bottom: scaleBottom },
      colliders: FLOOR.colliders
        .filter(({ rect }) => rect.y2 >= top && rect.y2 <= bottom)
        .map((item) => (item.id === 'hog_donotcross' ? { ...item, rect: { ...item.rect, y1: top } } : item)),
    }
  }
  return floor
}
