import { createSignal } from 'solid-js'
import { FILM_GRAIN_DEFAULT, FILM_GRAIN_MAX } from '../../../../../engine-bridge/world-settings'

export const MOST_GRAIN = FILM_GRAIN_MAX

const within = (value: number) => Math.max(0, Math.min(FILM_GRAIN_MAX, Math.round(value)))

const [amount, setAmount] = createSignal(FILM_GRAIN_DEFAULT)
/** Preview the grain on the canvas while editing in the engine, without a walk. */
const [previewing, setPreviewing] = createSignal(false)

export const filmGrain = {
  amount,
  sync(value: number) {
    setAmount(within(value))
  },
  previewing,
  setPreviewing,
}
