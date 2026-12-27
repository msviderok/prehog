import { phoneCover, type FramingLayout } from '@/routes/_authed/-components/framing/framing'
import type { TourStageId } from '@/routes/_authed/tour/-tourStages'
import { createSignal } from 'solid-js'
import { phone } from './phone'

/** 84.1 x 117.8 mm closed and 164.6 x 117.8 mm open, on 660 px. `duo.css` has the same measures. */
export const DUO = { height: 660, closed: 471, open: 922 }
const MARGIN = { x: 40, y: 52 }
/** Below this it would be too small to read. Then it is a phone like the others, and never opens. */
const LEAST = { width: 640, height: 481 }

/** How large it is drawn, as a share of its full size. 0 where it has no room to open. */
export function duoFit(width: number, height: number) {
  if (width < LEAST.width || height < LEAST.height || height > width) return 0
  return Math.min(1, (height - MARGIN.y) / DUO.height, (width - MARGIN.x) / DUO.open)
}

const [fit, setFit] = createSignal(0)

/** The phone that opens like a book. */
export const duo = {
  fit,
  /** Whether the phone in the hand is one, and has room to open. */
  on: () => fit() > 0,
  measure: (layout: FramingLayout | undefined, isDuo: boolean) =>
    // The bars of the walk are above and below the street, not around the phone.
    void setFit(
      isDuo && layout && layout.frame !== 'deck'
        ? duoFit(layout.stage.width, layout.stage.height + layout.stage.y * 2)
        : 0,
    ),
  /** The site on the big screen. It is only open for one of those. */
  site(): TourStageId | undefined {
    const route = phone.route()
    return fit() > 0 && phone.isOpen() && route.app === 'browser' ? route.stage : undefined
  },
}

/** What the phone in the hand covers of the street from the right, see `phoneCover`. */
export function coverOf(width: number, height: number) {
  if (!duo.on()) return phoneCover(width, height)
  return Math.min(width * 0.75, (duo.site() ? DUO.open : DUO.closed) * duo.fit() + 56)
}
