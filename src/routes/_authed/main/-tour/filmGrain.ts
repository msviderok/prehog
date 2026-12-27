import { createSignal } from 'solid-js'

const KEY = 'prehog:film-grain'
/** How strong the grain on the walk is, in percent. Everybody gets this one. */
const DEFAULT = 13
export const MOST_GRAIN = 60

const within = (value: number) => Math.max(0, Math.min(MOST_GRAIN, value))

/** What was tried out in the debug tools only counts in this browser, and only in development. */
function tried() {
  if (!import.meta.env.DEV || typeof window === 'undefined') return DEFAULT
  try {
    const saved = window.localStorage.getItem(KEY)
    return saved === null || !Number.isFinite(Number(saved)) ? DEFAULT : within(Number(saved))
  } catch {
    return DEFAULT
  }
}

const [amount, setAmount] = createSignal(tried())
/** The debug tools show it on the canvas of the engine, without a walk. */
const [previewing, setPreviewing] = createSignal(false)

export const filmGrain = {
  amount,
  set(value: number) {
    setAmount(within(value))
    try {
      window.localStorage.setItem(KEY, `${amount()}`)
    } catch {
      // It still works until the next reload.
    }
  },
  reset() {
    setAmount(DEFAULT)
    try {
      window.localStorage.removeItem(KEY)
    } catch {
      // Nothing was saved either.
    }
  },
  previewing,
  setPreviewing,
}
