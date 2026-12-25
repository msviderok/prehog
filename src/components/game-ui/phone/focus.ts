/** Moving around the phone with WASD and the arrows, the way a remote control does. */
export type Way = 'up' | 'down' | 'left' | 'right'
export type Box = { left: number; right: number; top: number; bottom: number }

export const WAYS: Record<string, Way | undefined> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
}

/** Boxes may overlap this much and still count as being on that side. */
const SLACK = 4

/** The nearest box in that direction. What lies in the same row or column comes first. */
export function nextIn(way: Way, from: Box, boxes: Box[]) {
  const across = way === 'left' || way === 'right'
  let best: number | undefined
  let least = Infinity
  for (const [index, box] of boxes.entries()) {
    const gap = {
      up: from.top - box.bottom,
      down: box.top - from.bottom,
      left: from.left - box.right,
      right: box.left - from.right,
    }[way]
    if (gap < -SLACK) continue
    const lined = across
      ? box.top < from.bottom && box.bottom > from.top
      : box.left < from.right && box.right > from.left
    const off = across
      ? Math.abs(from.top + from.bottom - box.top - box.bottom) / 2
      : Math.abs(from.left + from.right - box.left - box.right) / 2
    const cost = lined ? gap + off / 1000 : 10_000 + gap + off * 2.5
    if (cost < least) [best, least] = [index, cost]
  }
  return best
}

const CONTROLS = 'button:not(:disabled), a[href], textarea, input, [tabindex="0"]'
/** What scrolls on a screen. There is one of these at a time. */
const SCROLLER = '[data-scroller]:not([inert] *)'
/** Read first, opened second: these scroll before the focus jumps to what is inside. */
const READER = '.messages, [data-scroller="page"]'
const STEP = 130

export const controls = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (el) => el.tabIndex >= 0 && !el.closest('[inert]') && el.checkVisibility({ visibilityProperty: true }),
  )

export function aim(target: HTMLElement) {
  target.focus({ preventScroll: true })
  if (!target.matches(READER)) target.scrollIntoView({ block: 'nearest' })
}

/** Puts the focus on a `data-key`, or else on the first control that is not one of the phone's own keys. */
export function focusOn(root: HTMLElement, key?: string) {
  const wanted = key ? controls(root).find((el) => el.dataset.key === key) : undefined
  const target = wanted ?? controls(root).find((el) => !el.closest('.chin, .strip, .return')) ?? controls(root).at(0)
  if (target) aim(target)
  return wanted !== undefined
}

export function move(root: HTMLElement, way: Way) {
  const from = document.activeElement
  if (!(from instanceof HTMLElement) || !root.contains(from)) return void focusOn(root)
  const scroller = root.querySelector<HTMLElement>(SCROLLER)
  const step = way === 'up' ? -1 : 1
  const upright = way === 'up' || way === 'down'
  const inside = !!scroller?.contains(from)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const scroll = () => scroller?.scrollBy({ top: step * STEP, behavior: calm ? 'auto' : 'smooth' })
  const room =
    !!scroller &&
    (step < 0 ? scroller.scrollTop > 1 : scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 2)

  const others = controls(root).filter((el) => el !== from && !el.contains(from))
  const index = nextIn(
    way,
    from.getBoundingClientRect(),
    others.map((el) => el.getBoundingClientRect()),
  )
  const next = index === undefined ? undefined : others[index]

  if (upright && inside && scroller) {
    const view = scroller.getBoundingClientRect()
    if (from === scroller) {
      // A page is read first: it scrolls until something to open comes into view.
      const seen =
        step > 0 &&
        controls(scroller).find((el) => {
          const { top } = el.getBoundingClientRect()
          return el !== scroller && top > view.top + 40 && top < view.bottom - 40
        })
      if (seen) return aim(seen)
      if (room) return void scroll()
    } else if (next && scroller.contains(next)) {
      const { top, bottom } = next.getBoundingClientRect()
      return top > view.bottom + 90 || bottom < view.top - 90 ? void scroll() : aim(next)
    } else if (room && scroller.matches(READER)) {
      if (step < 0) scroller.focus({ preventScroll: true })
      return void scroll()
    }
  }
  if (next) aim(next)
  else if (upright && inside && room) scroll()
}

/** Tab goes around on the phone and doesn't leave it. */
export function trapTab(root: HTMLElement, event: KeyboardEvent) {
  const all = controls(root)
  const active = document.activeElement
  const edge = event.shiftKey ? all[0] : all.at(-1)
  if (active !== edge && root.contains(active)) return
  event.preventDefault()
  ;(event.shiftKey ? all.at(-1) : all[0])?.focus()
}
