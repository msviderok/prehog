import { createContext, createEffect, createSignal, on, onCleanup, useContext } from 'solid-js'
import { SCENE } from '@/lib/constants'
import type { Hotkey } from '@tanstack/solid-hotkeys'
import { getCameraOffset } from '../../-components/GameState'
import { useGlobalState } from '../../-components/GlobalStateContext'
import type { AssetElement, Layout } from '../../-components/scene-geometry'
import { shifted, type Shift } from './shifted'
import { createStory, type Way } from './story'

export type Spot =
  | 'gate'
  | 'dig'
  | 'truck'
  | 'office'
  | 'pile'
  | 'sign'
  | 'plot'
  | 'spot'
  | 'crane'
  | 'meeting'
  | 'tower'
/** `null` says the first line again. A promise is a scene: nobody talks until it is over. */
type Next = Line | null | undefined | void | Promise<unknown>
export type Choice = { key: Hotkey; label: string; run: () => Next }
export type Line = {
  /** A title instead of a name, for things and for the player. */
  head?: string
  text: string
  proof?: string
  choices?: Choice[]
  onReady?: () => void
}
export type Act = 'magnify' | 'cheer' | 'wave'
type Pose = { up?: number; z?: number }

const { width: W, height: H } = SCENE.application
const ACT_MS: Record<Act, number> = { magnify: 2600, cheer: 1300, wave: 2200 }
const EASE = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

export type Site = ReturnType<typeof createSite>
export const SiteContext = createContext<Site>()
export function useSite() {
  const site = useContext(SiteContext)
  if (!site) throw new Error('The construction site is missing.')
  return site
}

/** What the crew says and does. The layout says where everybody stands; this only moves them for a while. */
export function createSite() {
  const global = useGlobalState()
  const { gameState, player, scene: view, interaction } = global
  const cache = () => gameState.scene('application')
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const reduced = () => calm.matches

  const [busy, setBusy] = createSignal(false)
  const [lines, setLines] = createSignal<Partial<Record<Spot, Line>>>({})
  const [moved, setMoved] = createSignal<Record<string, Shift>>({})
  const [hidden, setHidden] = createSignal<ReadonlySet<string>>(new Set())
  const [extra, setExtra] = createSignal<readonly AssetElement[]>([])
  const [storeys, setStoreys] = createSignal(3)
  const [loaded, setLoaded] = createSignal(true)
  const [words, setWords] = createSignal<readonly string[]>(['THIS WAY'])
  const [carried, setCarried] = createSignal<string>()
  const tags = new Map<string, string>()
  const bodies = new Map<string, HTMLElement>()
  /** Pieces that fall from the sky as soon as they are there. */
  const falling = new Map<string, { height: number; delay: number }>()
  const heard = new Set<string>()
  const hat = player.hat() ?? 0

  /* ---------- time ---------- */
  let run = 0
  let timers = new Set<ReturnType<typeof setTimeout>>()
  let frames = new Set<number>()
  const later = (then: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      then()
    }, ms)
    timers.add(timer)
    return timer
  }
  /** Dies with the story it belongs to: after a restart nobody goes on. */
  const wait = (ms: number) => new Promise<void>((resolve) => later(resolve, reduced() ? Math.min(ms, 120) : ms))
  const everyFrame = (step: (now: number, dt: number) => boolean) => {
    let last = performance.now()
    let id = 0
    const tick = (now: number) => {
      frames.delete(id)
      const dt = Math.min(50, now - last)
      last = now
      if (step(now, dt)) frames.add((id = requestAnimationFrame(tick)))
    }
    frames.add((id = requestAnimationFrame(tick)))
  }
  /** `step` gets 0 to 1. */
  const glide = (ms: number, step: (t: number) => void, ease = EASE) =>
    new Promise<void>((resolve) => {
      const start = performance.now()
      everyFrame((now) => {
        const t = reduced() ? 1 : Math.max(0, Math.min(1, (now - start) / ms))
        step(ease(t))
        if (t < 1) return true
        resolve()
        return false
      })
    })

  /* ---------- the player ---------- */
  const me = () => ({ x: (player.x * W) / 100, y: (player.y * H) / 100 })
  function put(x: number, y: number, { up = 0, z }: Pose = {}) {
    player.updatePosition((x * 100) / W, cache(), (y * 100) / H)
    player.ref?.style.setProperty('--hop-lift', `${up}px`)
    if (z !== undefined) player.renderedSlotRef()?.style.setProperty('--depth-z', `${z}px`)
  }
  function face(direction: -1 | 1) {
    player.setDirection(direction)
    player.setDirection(0)
  }
  let acting: ReturnType<typeof setTimeout> | undefined
  function stopActing() {
    clearTimeout(acting)
    if (player.ref) delete player.ref.dataset.siteAct
  }
  function act(action: Act) {
    stopActing()
    if (reduced() || !player.ref) return
    // Restarts it when they do the same thing twice.
    void player.ref.offsetWidth
    player.ref.dataset.siteAct = action
    acting = later(stopActing, ACT_MS[action])
  }
  createEffect(() => player.isWalking() && stopActing())

  /* ---------- the camera ---------- */
  let pan: { from: number; to?: number; start: number; ms: number } | undefined
  let cameraX = 0
  const limit = (x: number) => {
    const { s50WU, cameraEndTravelAtX } = cache().scaled
    const half = (s50WU * W) / 100
    return Math.max(0, Math.min(x - half, ((cameraEndTravelAtX - s50WU) * W) / 100))
  }
  const home = () => (getCameraOffset(player, cache()) * W) / 100
  function film(now: number) {
    if (!pan) cameraX = home()
    else {
      const t = Math.max(0, Math.min(1, (now - pan.start) / pan.ms))
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
      const to = pan.to === undefined ? home() : limit(pan.to)
      cameraX = pan.from + (to - pan.from) * eased
      if (t === 1 && pan.to === undefined) pan = undefined
    }
    if (view.ref) view.ref.style.transform = `translate3d(${-Math.round(cameraX)}px, 0px, 0px)`
  }
  /** Looks at something else for a while. Without `x` it goes back to the player. */
  function look(x?: number, ms = 700) {
    pan = { from: cameraX, to: x, start: performance.now(), ms: reduced() ? 1 : ms }
  }
  let filming = false
  function startFilming() {
    if (filming) return
    filming = true
    cameraX = home()
    everyFrame((now) => {
      film(now)
      return filming
    })
  }
  function stopFilming() {
    filming = false
    pan = undefined
    if (view.ref) view.ref.style.transform = `translate3d(${-Math.round(home())}px, 0px, 0px)`
  }

  /* ---------- who it is about ---------- */
  const nodeId = (spot: Spot) => gameState.encounters('application').find(({ encounter }) => encounter === spot)?.id
  const node = (spot: Spot) => {
    const id = nodeId(spot)
    return id === undefined ? undefined : cache().nodes.get<'popover'>(id)
  }
  const encounterNodes = () => [...cache().nodes.byType('popover').values()]
  /** While nobody can walk, the story says where the light is. The first one talks. */
  function focus(...spots: Spot[]) {
    const wanted = spots.map(node).filter((one) => one !== undefined)
    // The one who talks comes last, because the last one to light up gets the word.
    for (const one of [...wanted].reverse()) one.setCollided(true)
    for (const one of encounterNodes()) if (!wanted.includes(one)) one.setCollided(false)
    const id = nodeId(spots[0]!)
    if (id) global.popover.setActiveNode(id)
  }
  const nobody = () => encounterNodes().forEach((one) => one.setCollided(false))

  /** Set while the player can't walk away, e.g. on the tower: the same words come back after a dialog. */
  let forced: { spot: Spot; line: Line } | undefined
  const say = (spot: Spot, line: Line) => setLines((all) => ({ ...all, [spot]: line }))
  const open = (spot: Spot) => {
    const line = forced?.spot === spot ? forced.line : story.root(spot)
    if (line) say(spot, line)
  }
  function hold(spot: Spot, line: Line, ...lit: Spot[]) {
    forced = { spot, line }
    say(spot, line)
    startFilming()
    player.setLocked(true)
    setBusy(false)
    focus(spot, ...lit)
  }
  function choose(spot: Spot, choice: Choice) {
    if (busy() || interaction.isActive()) return
    const next = choice.run()
    if (next instanceof Promise || busy() || forced || interaction.isActive()) return
    const line = next ?? story.root(spot)
    if (line) say(spot, line)
  }
  /** Nobody can walk or talk while this goes on. */
  async function scene(play: () => Promise<void>, { stay = false } = {}) {
    const mine = run
    forced = undefined
    setBusy(true)
    player.setLocked(true)
    startFilming()
    nobody()
    await play()
    if (mine !== run || stay) return
    release()
  }
  function release() {
    forced = undefined
    stopFilming()
    player.ref?.style.removeProperty('--hop-lift')
    setBusy(false)
    // The game loop finds out again who they are standing at.
    player.setLocked(false)
    player.setAction('idle')
  }
  /** The whole application, as it always was. */
  function paper(spot: Spot) {
    const id = nodeId(spot)
    if (!id) return
    const still = forced
    if (!still) return interaction.start({ type: 'marker-enter', nodeId: id, isDrama: false })
    interaction.start({
      type: 'dialog',
      nodeId: id,
      onStart: () => {},
      onFinish: () => queueMicrotask(() => forced === still && player.setLocked(true)),
    })
  }

  /* ---------- the pieces ---------- */
  const element = (id: string) => gameState.renderedLayout()?.layout.snapshot.elements.find((one) => one.id === id)
  const shift = (id: string, by: Shift) => setMoved((all) => ({ ...all, [id]: by }))
  const hide = (...ids: string[]) => setHidden((all) => new Set([...all, ...ids]))
  const show = (...ids: string[]) => setHidden((all) => new Set([...all].filter((id) => !ids.includes(id))))
  function hop(id: string, height = 34, delay = 0) {
    if (reduced()) return
    bodies.get(id)?.animate(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: 'scale(1.05, 0.93)', offset: 0.18, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        {
          transform: `translateY(${-height}px) scale(0.98, 1.03)`,
          offset: 0.52,
          easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)',
        },
        { transform: 'scale(1.05, 0.93)', offset: 0.84, easing: 'ease-out' },
        { transform: 'none' },
      ],
      { duration: 520, delay },
    )
  }
  function fall(target: Element | null | undefined, height = 800, delay = 0) {
    if (reduced()) return
    target?.animate(
      [
        { transform: `translateY(${-height}px)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: 'none', offset: 0.5, easing: 'ease-out' },
        { transform: 'translateY(-26px)', offset: 0.68, easing: 'ease-in' },
        { transform: 'none', offset: 0.84, easing: 'ease-out' },
        { transform: 'translateY(-6px)', offset: 0.92, easing: 'ease-in' },
        { transform: 'none' },
      ],
      { duration: 760, delay, fill: 'backwards' },
    )
  }
  function shake(ms = 260, size = 7) {
    if (reduced()) return
    const count = Math.round(ms / 45)
    const steps = Array.from({ length: count }, (_, i) => ({
      transform: `translate(${(i % 2 ? 1 : -1) * size * (1 - i / count / 1.3)}px, ${(i % 3) - 1}px)`,
    }))
    view.elementsContainerRef?.animate([...steps, { transform: 'none' }], { duration: ms })
  }
  let serial = 0
  /** Something the story puts on the site. It is gone when the story starts over. */
  function add(
    piece: AssetElement,
    { height = 700, delay = 0, tag }: { height?: number; delay?: number; tag?: string } = {},
  ) {
    const id = `${piece.id}-${++serial}`
    falling.set(id, { height, delay })
    if (tag) tags.set(id, tag)
    setExtra((all) => [...all, { ...piece, id }])
    return id
  }
  const take = (id: string) => setExtra((all) => all.filter((one) => one.id !== id))
  function register(id: string, body: HTMLElement) {
    bodies.set(id, body)
    const drop = falling.get(id)
    falling.delete(id)
    if (drop) fall(body, drop.height, drop.delay)
    onCleanup(() => bodies.get(id) === body && bodies.delete(id))
  }

  /** The layout as the story has it right now. */
  function arrange(layout: Layout): Layout {
    const shifts = moved()
    const gone = hidden()
    const more = extra()
    if (!gone.size && !more.length && !Object.keys(shifts).length) return layout
    const elements = layout.elements.flatMap((one) =>
      gone.has(one.id) ? [] : [shifts[one.id] ? shifted(one, shifts[one.id]!) : one],
    )
    return { ...layout, elements: [...elements, ...more] }
  }

  /* ---------- things to walk into ---------- */
  const down = new Set<string>()
  const wheel = { v: 0, dx: 0, turn: 0 }
  function kick(id: string) {
    const body = bodies.get(id)
    if (!body || down.has(id)) return
    down.add(id)
    const way = player.facingDirection() === 'left' ? -1 : 1
    const far = way * ((player.isRunning() ? 210 : 120) + 16)
    const flight = body.animate(
      [
        { transform: 'none', easing: 'ease-out' },
        { transform: `translate(${far * 0.55}px, -70px) rotate(${way * 200}deg)`, offset: 0.45, easing: 'ease-in' },
        { transform: `translate(${far * 0.9}px, 6px) rotate(${way * 450}deg)`, offset: 0.85, easing: 'ease-out' },
        { transform: `translate(${far}px, 8px) rotate(${way * 450}deg)` },
      ],
      { duration: reduced() ? 1 : 620, fill: 'forwards' },
    )
    // Somebody always puts them back up.
    later(() => {
      const old = moved()[id]?.dx ?? 0
      const base = middle(id) - old
      shift(id, { dx: Math.max(60, Math.min(base + old + far, W - 60)) - base })
      flight.cancel()
      hop(id, 26)
      down.delete(id)
    }, 3200)
  }
  function rollWheel(way: -1 | 1, fast: boolean) {
    const still = !wheel.v
    wheel.v = way * (fast ? 1.7 : 1.05)
    if (!still) return
    const start = middle('wheel') - (moved().wheel?.dx ?? 0)
    everyFrame((_, dt) => {
      wheel.dx += wheel.v * dt
      wheel.turn += ((wheel.v * dt) / 51) * 57.3
      const x = start + wheel.dx
      if (x < 51 || x > W - 51) {
        wheel.v *= -0.7
        wheel.dx = Math.max(51, Math.min(x, W - 51)) - start
      }
      wheel.v *= 0.985 ** (dt / 16)
      const body = bodies.get('wheel')
      if (!body) return false
      const on = Math.abs(wheel.v) >= 0.02 && !reduced()
      if (!on) wheel.v = 0
      // One change of the layout at the end, not one for every frame.
      const from = moved().wheel?.dx ?? 0
      if (!on) shift('wheel', { dx: wheel.dx })
      body.style.transform = `translateX(${on ? wheel.dx - from : 0}px) rotate(${wheel.turn}deg)`
      return on
    })
  }
  /** The middle of a standing cone or the wheel, in scene px. */
  function middle(id: string) {
    const one = element(id)
    if (one?.kind !== 'asset') return 0
    const width = id === 'wheel' ? 196 : 132
    return (one.x * W) / 100 + (width * one.scale) / 2
  }
  createEffect(
    on(player.floorPosition, () => {
      if (busy() || forced || !player.isWalking()) return
      const { x, y } = me()
      for (const id of ['kick-1', 'kick-2', 'kick-3', 'wheel']) {
        const one = element(id)
        if (one?.kind !== 'asset' || down.has(id)) continue
        const rolling = id === 'wheel' && wheel.v ? wheel.dx - (moved().wheel?.dx ?? 0) : 0
        const foot = ((one.depthY ?? 0) * H) / 100
        if (Math.abs(x - middle(id) - rolling) > 66 || Math.abs(y - foot) > 30) continue
        if (id === 'wheel') rollWheel(player.facingDirection() === 'left' ? -1 : 1, player.isRunning())
        else kick(id)
      }
    }),
  )

  /* ---------- starting over ---------- */
  function forget() {
    run++
    timers.forEach(clearTimeout)
    frames.forEach(cancelAnimationFrame)
    timers = new Set()
    frames = new Set()
    stopActing()
    filming = false
    pan = undefined
    for (const faded of document.querySelectorAll<HTMLElement>('[data-site-gone]')) delete faded.dataset.siteGone
  }
  const [way, setWay] = createSignal<Way>('build')
  function restart(next: Way) {
    const stuck = busy() || !!forced
    forget()
    down.clear()
    Object.assign(wheel, { v: 0, dx: 0, turn: 0 })
    for (const body of bodies.values()) {
      body.getAnimations().forEach((animation) => animation.cancel())
      body.style.transform = ''
    }
    setMoved({})
    setHidden(new Set<string>())
    setExtra([])
    setStoreys(3)
    setLoaded(true)
    setWords(['THIS WAY'])
    setCarried(undefined)
    player.setHat(hat)
    setWay(next)
    story.start(next)
    if (stuck) release()
  }
  onCleanup(() => {
    const stuck = busy() || !!forced
    forget()
    player.ref?.style.removeProperty('--hop-lift')
    player.setHat(hat)
    if (stuck) player.setLocked(false)
  })

  const site = {
    // For the scenery
    arrange,
    way,
    busy,
    lines,
    open,
    choose,
    heard,
    reduced,
    storeys,
    loaded,
    words,
    carried,
    tags,
    register,
    // For the story
    me,
    put,
    face,
    act,
    look,
    wait,
    later,
    glide,
    scene,
    release,
    hold,
    nobody,
    paper,
    bodies,
    element,
    shift,
    hide,
    show,
    hop,
    fall,
    shake,
    add,
    take,
    setStoreys,
    setLoaded,
    setWords,
    setCarried,
    setHat: player.setHat,
    setAction: player.setAction,
    elements: () => view.elementsContainerRef,
    restart,
  }
  const story = createStory(site)
  story.start('build')
  return site
}
