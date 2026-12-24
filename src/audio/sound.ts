import { createSignal } from 'solid-js'

const KEY = 'prehog:sound'

function saved() {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

const [on, setOn] = createSignal(saved())
const listeners = new Set<(on: boolean) => void>()

/**
 * The sound switch on the phone. Off until somebody wants it. Covers every sound of the game: effects, music,
 * ringtones, the dance party and tour videos, but not the voices in a call. Everything still "plays" while it is off,
 * it just can't be heard.
 */
export const sound = {
  /** Reactive. */
  on,
  set(value: boolean) {
    if (value === on()) return
    setOn(value)
    try {
      window.localStorage.setItem(KEY, value ? 'on' : 'off')
    } catch {
      // It still works for this visit.
    }
    for (const listener of listeners) listener(value)
  },
  /** For what is not a component. Returns how to stop listening. */
  onChange(listener: (on: boolean) => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}
