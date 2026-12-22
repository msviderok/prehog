import { createSignal } from 'solid-js'
import { createStore } from 'solid-js/store'

export type Size = { width: number; height: number }
export type Box = Coords & Size

/** Windows keep this far away from the edges of the screen. Same as `.open-windows` in `windows.css`. */
const EDGE = 12
const GAP = 20
const STEP = 32
/** How big a new window is going to be. The real size is measured once it is there. */
const NEW_WINDOW = { chat: { width: 360, height: 480 }, call: { width: 400, height: 404 } }

/** The closest place to `spot` where the whole window is on the screen. The top left corner wins if it is too big. */
export function clampToScreen(spot: Coords, size: Size, screen: Size): Coords {
  return {
    x: Math.max(EDGE, Math.min(spot.x, screen.width - size.width - EDGE)),
    y: Math.max(EDGE, Math.min(spot.y, screen.height - size.height - EDGE)),
  }
}

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * Where a new window goes: the middle of the screen, or else next to another window, or else on top of them but
 * a step to the side. It stays clear of `list`, the panel it was picked from, as long as there is room.
 */
export function freeSpot(size: Size, windows: Box[], screen: Size, list?: Box): Coords {
  const place = (x: number, y: number) => clampToScreen({ x: Math.round(x), y: Math.round(y) }, size, screen)
  const middle = place((screen.width - size.width) / 2, (screen.height - size.height) / 2)
  const spots = [
    middle,
    ...windows.flatMap((other) => [
      place(other.x + other.width + GAP, other.y),
      place(other.x - size.width - GAP, other.y),
    ]),
  ]
  const free = (taken: Box[]) => spots.find((spot) => !taken.some((other) => overlaps({ ...spot, ...size }, other)))
  const step = STEP * windows.length
  return (list && free([...windows, list])) ?? free(windows) ?? place(middle.x + step, middle.y + step)
}

const boxOf = (element: Element): Box => {
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x, y, width, height }
}

/** `freeSpot` for what is on the screen right now. */
export function newWindowSpot(kind: keyof typeof NEW_WINDOW): Coords {
  const list = document.querySelector('.chrome-panel:popover-open')
  return freeSpot(
    NEW_WINDOW[kind],
    // A window without a place yet is hidden.
    [...document.querySelectorAll<HTMLElement>('.open-window')]
      .filter((element) => element.style.visibility !== 'hidden')
      .map(boxOf),
    { width: innerWidth, height: innerHeight },
    list ? boxOf(list) : undefined,
  )
}

/** Which window: the id of a chat, or the one call there can be. */
export type WindowKey = string
export const CALL: WindowKey = 'call'

/** Back to front. Every browser tab has its own order, the server only knows the places. */
const [stack, setStack] = createSignal<readonly WindowKey[]>([])
/**
 * Screens that are taller than wide have no windows, only sheets. A chat starts in the bottom half, below the street,
 * and can take the whole screen. A call starts on the whole screen and can shrink to a strip below the street.
 */
const [chatFull, setChatFull] = createSignal(false)
const [callFull, setCallFull] = createSignal(true)
/** Where windows were just dropped, until the server knows it too. */
const [dropped, setDropped] = createStore<Record<string, Coords | undefined>>({})

export const openWindows = {
  layer: (key: WindowKey) => stack().indexOf(key),
  isFront: (key: WindowKey) => stack().at(-1) === key,
  /** The chat that is shown when there is only room for one. */
  frontChat: () => stack().filter((key) => key !== CALL).at(-1),
  hasCall: () => stack().includes(CALL),
  raise(key: WindowKey) {
    if (stack().at(-1) !== key) setStack((keys) => [...keys.filter((other) => other !== key), key])
  },
  /** Brings it to the front, and a call back to its full size. */
  show(key: WindowKey) {
    openWindows.raise(key)
    if (key === CALL) setCallFull(true)
  },
  remove(key: WindowKey) {
    setStack((keys) => keys.filter((other) => other !== key))
    if (key === CALL) setCallFull(true)
    else if (!openWindows.frontChat()) setChatFull(false)
  },
  isFull: (key: WindowKey) => (key === CALL ? callFull() : chatFull()),
  toggleFull(key: WindowKey) {
    if (key === CALL) setCallFull((is) => !is)
    else setChatFull((is) => !is)
  },
  dropped: (positionId: string) => dropped[positionId],
  drop: (positionId: string, spot: Coords | undefined) => setDropped(positionId, spot),
}
