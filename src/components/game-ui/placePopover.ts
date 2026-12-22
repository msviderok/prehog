import { clamp } from '@/lib/utils'

const EDGE = 12
const GAP = 14

/**
 * Puts a native popover above or below the button that opened it, and keeps it on the screen. Popovers live in the top
 * layer, so this works from inside the street too, however far away the camera is.
 */
export function placePopover(button: HTMLElement, popover: HTMLElement, side: 'above' | 'below') {
  const anchor = button.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = popover
  const center = anchor.left + anchor.width / 2
  const left = clamp(EDGE, center - width / 2, innerWidth - width - EDGE)
  const above = anchor.top - GAP - height
  const below = anchor.bottom + GAP
  const fitsBelow = below + height <= innerHeight - EDGE
  const onTop = side === 'above' ? above >= EDGE || !fitsBelow : !fitsBelow
  popover.style.left = `${left}px`
  popover.style.top = `${clamp(EDGE, onTop ? above : below, Math.max(EDGE, innerHeight - height - EDGE))}px`
  popover.style.setProperty('--tail', `${clamp(22, center - left, width - 22)}px`)
  popover.dataset.side = onTop ? 'top' : 'bottom'
}
