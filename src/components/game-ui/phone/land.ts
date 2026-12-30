import { phoneCover, type FramingLayout } from '@/routes/_authed/-components/framing/framing'
import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { createSignal } from 'solid-js'
import { DUO, duo, fitIn, roomOf } from './duo'
import { phone } from './phone'

/** A phone on its side, in px of its full size. `land.css` has the same measures. */
export const LAND = { width: 920, height: 520 }

const [fit, setFit] = createSignal(0)
const [hosted, setHosted] = createSignal<ExperienceStageId>()
const [ready, setReady] = createSignal(false)

/** Every phone that doesn't open like a book lies down for a site. */
export const land = {
  fit,
  /** Whether the phone in the hand is one of those, and has room to turn. */
  on: () => fit() > 0,
  measure(layout: FramingLayout | undefined, isDuo: boolean) {
    const { width, height } = roomOf(layout)
    setFit(isDuo ? 0 : fitIn(width, height, LAND))
  },
  /** The site they want to see on its wide screen. */
  site(): ExperienceStageId | undefined {
    const route = phone.route()
    return fit() > 0 && phone.isOpen() && route.app === 'browser' ? route.stage : undefined
  },
  /**
   * The site that is in the page. It comes before the phone turns and stays until it has turned back. No other browser
   * may be there at the same time, because both write down where they are.
   */
  hosted,
  setHosted,
  /** Whether it can be looked at. */
  ready,
  setReady,
}

/** Whether there is a site on a big screen, on whatever phone. */
export const onBigScreen = () => (duo.site() ?? land.site()) !== undefined

/** What the phone in the hand covers of the street from the right, see `phoneCover`. */
export function coverOf(width: number, height: number) {
  const px = duo.on() ? (duo.site() ? DUO.open : DUO.closed) * duo.fit() : land.site() && LAND.width * land.fit()
  return px ? Math.min(width * 0.75, px + 56) : phoneCover(width, height)
}
