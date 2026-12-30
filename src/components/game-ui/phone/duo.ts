import type { FramingLayout } from '@/routes/_authed/-components/framing/framing'
import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { createSignal } from 'solid-js'
import { phone } from './phone'

/** 84.1 x 117.8 mm closed and 164.6 x 117.8 mm open, on 660 px. `duo.css` has the same measures. */
export const DUO = { height: 660, closed: 471, open: 922 }
const MARGIN = { x: 40, y: 52 }
/** Below this a big screen would be too small to read. Then no phone gets one. */
const LEAST = { width: 640, height: 481 }

/** How large something is drawn, as a share of its full size. 0 where there is no room for a big screen. */
export function fitIn(width: number, height: number, full: { width: number; height: number }) {
  if (width < LEAST.width || height < LEAST.height || height > width) return 0
  return Math.min(1, (height - MARGIN.y) / full.height, (width - MARGIN.x) / full.width)
}
export const duoFit = (width: number, height: number) => fitIn(width, height, { width: DUO.open, height: DUO.height })

/** What there is around the phone. The bars of the walk are above and below the street, not around it. */
export const roomOf = (layout: FramingLayout | undefined) =>
  layout && layout.frame !== 'deck'
    ? { width: layout.stage.width, height: layout.stage.height + layout.stage.y * 2 }
    : { width: 0, height: 0 }

const [fit, setFit] = createSignal(0)

/** The phone that opens like a book. */
export const duo = {
  fit,
  /** Whether the phone in the hand is one, and has room to open. */
  on: () => fit() > 0,
  measure(layout: FramingLayout | undefined, isDuo: boolean) {
    const { width, height } = roomOf(layout)
    setFit(isDuo ? duoFit(width, height) : 0)
  },
  /** The site on the big screen. It is only open for one of those. */
  site(): ExperienceStageId | undefined {
    const route = phone.route()
    return fit() > 0 && phone.isOpen() && route.app === 'browser' ? route.stage : undefined
  },
}
