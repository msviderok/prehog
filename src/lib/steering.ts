/** Two things on the screen can steer: the floating stick and the cross on the deck. Whoever is held first does. */
export type Steerer = 'stick' | 'cross'
let holder: Steerer | undefined

export const steering = {
  /** `false` when the other one is already held. */
  take(who: Steerer) {
    if (holder && holder !== who) return false
    holder = who
    return true
  },
  drop(who: Steerer) {
    if (holder === who) holder = undefined
  },
}

export type Way = { x: -1 | 0 | 1; y: -1 | 0 | 1 }
export const NO_WAY: Way = { x: 0, y: 0 }
/** The middle of the cross, where no arm is pressed. */
const MIDDLE = 0.16
/** So far next to the cross a finger still counts, because fingers slide while they hold. */
const SLIP = 1.3
/** Between two arms both are pressed. Narrow, so that a thumb that is a bit off still walks straight. */
const BOTH = 0.62

/** Which arms of the cross are pressed. `x` and `y` go from -1 to 1 between its edges. */
export function crossWay(x: number, y: number): Way {
  const [wide, high] = [Math.abs(x), Math.abs(y)]
  const most = Math.max(wide, high)
  if (most < MIDDLE || most > SLIP) return NO_WAY
  return {
    x: wide / most > BOTH ? (x < 0 ? -1 : 1) : 0,
    y: high / most > BOTH ? (y < 0 ? -1 : 1) : 0,
  }
}
