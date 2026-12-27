import { engine } from '@/components/game-ui/engine'
import { phone } from '@/components/game-ui/phone/phone'
import { SCENE } from '@/lib/constants'
import { createRAFLoop } from '@/lib/createRAFLoop'
import { createContext, createEffect, createSignal, on, onCleanup, untrack, useContext } from 'solid-js'
import type { Hotkey } from '@tanstack/solid-hotkeys'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { introGuide, metBefore, ROOMS, stepAfter, type TourStop, type TourTrack } from '../../-components/introGuide'
import type { Layout } from '../../-components/scene-geometry'
import { LAST_STOP, PASSING, SHOPS, WAITING } from './shops'

const { width: W } = SCENE.main
/** Hawg's picture is called `experience`, for historical reasons. */
const HAWG = 'experience'
const HAWG_WIDTH = 281
/** How far ahead of the player he wants to be, in scene px. He lags a little behind that himself. */
const LEAD = { walk: 560, run: 820 }
/** Close enough to be talked to. */
const NEAR = 760
/** This far behind them it counts as walked past. */
const PAST = 330

type Answer = 'quick' | 'full' | 'on' | 'roam'
export type Option = { key: Hotkey; label: string; run: () => void }
export type Line = {
  text: string
  options?: readonly Option[]
  asks?: boolean
  /** Idle waiting quip: clears the moment the player moves again. */
  waiting?: boolean
  /** The place it is about, in scene px. Once they are well past it, it is old news. */
  about?: number
}

export type Guide = ReturnType<typeof createGuide>
export const GuideContext = createContext<Guide>()
export function useGuide() {
  const guide = useContext(GuideContext)
  if (!guide) throw new Error('Hawg is missing.')
  return guide
}

const reading = (text: string) => 1600 + text.length * 52

/** Hawg, who walks down the street with you. The layout says where he lives, this says where he is. */
export function createGuide() {
  const { gameState, player, interaction, popover, touchPhysics } = useGlobalState()
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const [line, setLine] = createSignal<Line>()
  const [walked, setWalked] = createSignal(0)
  /** While he is out, nobody bumps into him at home. */
  const [away, setAway] = createSignal(false)

  /* ---------- places, in scene px ---------- */
  const me = () => (player.x * W) / 100
  const home = () => {
    const he = gameState
      .renderedLayout()
      ?.layout.snapshot.elements.find((one) => one.kind === 'asset' && (one.behaviour ?? one.id) === HAWG)
    return he?.kind === 'asset' ? (he.x * W) / 100 + (HAWG_WIDTH * he.scale) / 2 : 990
  }
  const hawg = () => home() + untrack(walked)
  const marker = (stop: TourStop | 'wardrobe2') => {
    const point = gameState.encounters('main').find(({ encounter }) => encounter === stop)
    return point && (point.x * W) / 100
  }
  /** Somebody else has the word, or the whole screen. */
  const busy = () => interaction.isActive() || player.isLocked() || phone.isOpen()
  /** The loading screen is still in front of the street. */
  const loading = () => document.getElementById('boot')?.hidden === false
  const visiting = () => {
    const id = popover.activeNodeId()
    const point = id ? gameState.encounters('main').find((one) => one.id === id) : undefined
    const node = id ? gameState.scene('main').nodes.get<'popover'>(id) : undefined
    return point && node?.collided() ? point.encounter : undefined
  }

  /* ---------- time: a promise from an old walk is never kept ---------- */
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const checks = new Set<() => void>()
  const later = (then: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      then()
    }, ms)
    timers.add(timer)
    return timer
  }
  const wait = (ms: number) => new Promise<void>((resolve) => later(resolve, ms))
  /** Asked again on every frame. */
  const until = (test: () => boolean) =>
    new Promise<void>((resolve) => {
      const check = () => {
        if (!test()) return
        checks.delete(check)
        resolve()
      }
      checks.add(check)
    })
  function forget() {
    timers.forEach(clearTimeout)
    timers.clear()
    checks.clear()
    goal = undefined
    door = undefined
    setLine(undefined)
    introGuide.setPhoneCue(false)
  }

  /* ---------- talking ---------- */
  let since = -Infinity
  /** Stays until he says something else, or for as long as it takes to read with `brief`. */
  function say(text: string, { brief = false, ...rest }: { brief?: boolean } & Omit<Line, 'text'> = {}) {
    const mine: Line = { text, ...rest }
    since = performance.now()
    setLine(mine)
    if (brief) later(() => line() === mine && setLine(undefined), reading(text))
  }
  /** Nobody can read a new line every second. */
  const talking = () => performance.now() - since < 1900

  /* ---------- walking ---------- */
  let goal: { x: number; follow: boolean } | undefined
  let speed = 0
  let steps = 0
  let hops = 0
  let body: HTMLElement | undefined
  const hop = () => void (hops = calm.matches ? 0 : 1)
  const arrived = () => !goal || Math.abs(goal.x - hawg()) < 8

  function walk(dt: number) {
    const x = hawg()
    const { basePxPerSec } = touchPhysics.settings()
    // As fast as the player, whatever that is today, and a bit more to stay in front.
    const pace = player.isWalking() ? player.__gameloop.speed * basePxPerSec : 0
    let want = goal?.x ?? x
    if (goal?.follow && goal.x > x) {
      const ahead = me() + (player.isRunning() ? LEAD.run : LEAD.walk)
      want = Math.max(x, Math.min(goal.x, ahead))
    }
    const behind = goal?.follow ? Math.max(0, me() - x) : 0
    const most = Math.min(Math.max(basePxPerSec * 1.15, pace * 1.3) + behind * 2, Math.max(basePxPerSec, pace) * 2)
    const left = want - x
    const target = Math.sign(left) * Math.min(most, Math.abs(left) * 7)
    speed += (target - speed) * Math.min(1, dt * 10)
    if (Math.abs(left) < 2 && Math.abs(speed) < 30) speed = 0
    if (speed) {
      const step = speed * dt
      setWalked(walked() + (Math.abs(step) > Math.abs(left) ? left : step))
    }
    pose(x, dt)
  }
  /** He has one picture, so he waddles like a puppet. */
  function pose(x: number, dt: number) {
    body = body?.isConnected
      ? body
      : (document.querySelector<HTMLElement>(`[data-scene-elements] > .asset[data-layout-id="${HAWG}"]`) ?? undefined)
    if (!body) return
    const fast = Math.abs(speed) / 1000
    const walking = fast > 0.06 && !calm.matches
    steps = walking ? steps + dt * (7 + 5 * Math.min(2, fast)) : 0
    hops = Math.max(0, hops - dt / 0.5)
    const lift = Math.abs(Math.sin(steps)) * 20 + Math.sin(Math.PI * hops) * 60
    body.style.setProperty('--dtx', `${Math.round(walked())}px`)
    body.style.setProperty('--dty', `${-lift.toFixed(1)}px`)
    body.style.setProperty('--rz', `${(Math.sin(steps) * 4.5).toFixed(2)}deg`)
    // In the picture he looks to the left. At home he always does.
    const right = away() && (walking ? speed > 0 : me() > x + 60)
    body.style.setProperty('--asset-flip-x', right ? '-1' : '1')
    introGuide.setHawgWalk(away() ? { dx: Math.round(walked()), flipX: right } : undefined)
  }

  /* ---------- light ---------- */
  function light(stop: TourStop | 'wardrobe2', instantly = false) {
    const at = marker(stop)
    if (at === undefined || introGuide.isLit(stop)) return
    const { x, width } = SHOPS[stop === 'wardrobe2' ? 'wardrobe' : stop].light
    const pool = { x: at + x, width }
    if (instantly || calm.matches) return introGuide.setPool(stop, { ...pool, light: 1 })
    const start = performance.now()
    void until(() => {
      const t = Math.min(1, (performance.now() - start) / 800)
      introGuide.setPool(stop, { ...pool, light: 1 - (1 - t) ** 3 })
      return t === 1
    })
  }

  /* ---------- the walk ---------- */
  function goHome() {
    goal = { x: home(), follow: false }
    void until(arrived).then(() => {
      goal = undefined
      speed = 0
      setWalked(0)
      setAway(false)
      pose(home(), 0)
      cameHome = performance.now()
      introGuide.clearPools()
    })
  }
  function letGo() {
    forget()
    say('No hard feelings. You know where I live.', { brief: true })
    later(goHome, 1500)
  }
  // The way out is on the sign, see `TourSign.tsx`.
  createEffect(
    on(introGuide.active, (walking, before) => {
      if (before && !walking && introGuide.saved()?.tourStatus === 'paused') letGo()
    }),
  )

  /** The door they were told about, until they go in or walk on. */
  let door: { at: number; bye: string } | undefined
  /** To the next stop, never far ahead of the player. */
  async function lead(x: number, track: TourTrack, stop?: TourStop) {
    goal = { x, follow: true }
    const shop = stop && marker(stop)
    const said = new Set<TourStop>()
    let standing = performance.now()
    let waited = 0
    await until(() => {
      // Whoever outruns him still gets their light.
      if (stop && shop !== undefined && me() > shop - 500) light(stop)
      if (door && me() > door.at + PAST) {
        if (!talking()) say(door.bye, { brief: true })
        door = undefined
      }
      for (const [other, text] of Object.entries(PASSING[track] ?? {}) as [TourStop, string][]) {
        const at = marker(other)
        if (said.has(other) || at === undefined || hawg() < at || talking()) continue
        said.add(other)
        if (hawg() < at + 500) say(text, { brief: true })
      }
      const now = performance.now()
      const near = Math.abs(me() - hawg()) < NEAR * 1.4
      if (speed || player.isWalking() || busy() || visiting() || !near) {
        standing = now
        if (line()?.waiting && (speed || player.isWalking())) setLine(undefined)
      } else if (now - standing > 7000) {
        standing = now
        const text = WAITING[waited++ % WAITING.length]!
        say(text, { waiting: true })
        const mine = line()
        later(() => line() === mine && setLine(undefined), reading(text) + 3000)
      }
      return arrived()
    })
  }
  async function introduce(stop: TourStop) {
    const { line: text, bye } = SHOPS[stop]
    const at = marker(stop) ?? hawg()
    const past = () => me() > at + PAST
    /** They come up to him and don't slow down. Then he doesn't stand there to finish a sentence. */
    const passing = () => player.isWalking() && me() > hawg() - (player.isRunning() ? 700 : 200)
    await until(() => Math.abs(me() - hawg()) < NEAR || past())
    light(stop)
    hop()
    // The doors are what this walk is for, so he interrupts himself for them.
    if (!ROOMS[stop]) await until(() => !talking() || passing() || past())
    if (past() || (!ROOMS[stop] && talking())) return
    say(text, { about: at })
    if (bye) door = { at, bye }
    const start = performance.now()
    await until(() => {
      if (past()) return true
      // Whoever is trying something on, or reading, isn't rushed.
      if (!player.isWalking() && (busy() || visiting())) return false
      const time = performance.now() - start
      return passing() ? time > 150 : !ROOMS[stop] && time > reading(text)
    })
    const mine = line()
    later(() => line() === mine && setLine(undefined), Math.max(0, reading(text) - (performance.now() - start)))
  }
  async function showPhone(track: TourTrack) {
    const last = marker('application')
    if (track === 'quick' && last !== undefined) await lead(last + LAST_STOP, track)
    const x = hawg()
    await until(() => !busy() && (Math.abs(me() - x) < NEAR || me() > x))
    introGuide.setPhoneCue(true)
    say('Last one. That buzzing is your pocket. Go on, take it out.')
    await until(() => phone.isOpen())
    introGuide.setPhoneCue(false)
    say('Map, chats, calls. And a button that pings a real person.')
    await until(() => !phone.isOpen())
  }
  async function walkFrom(back: boolean) {
    const { tourTrack: track } = introGuide.saved()!
    const step = () => introGuide.saved()!.tourStep
    const met = metBefore(track, step())
    setAway(true)
    met.forEach((stop) => light(stop, true))
    const last = met.at(-1)
    if (last) {
      // He waited where they left him. After a reload that can be anywhere.
      const spot = (marker(last) ?? me()) + SHOPS[last].hawg
      setWalked((Math.abs(spot - me()) < 1200 ? spot : Math.min(me() + 330, W - 400)) - home())
      say(back ? 'Well? Don’t tell me here. Walk and tell me.' : 'There you are. Where were we?', { brief: true })
      await wait(700)
    }
    for (let stop = step(); stop !== 'phone' && stop !== 'done'; stop = step()) {
      const at = marker(stop)
      if (at !== undefined) {
        await lead(at + SHOPS[stop].hawg, track, stop)
        await introduce(stop)
      }
      introGuide.save({ tourStep: stepAfter(track, stop) })
    }
    if (step() === 'phone') await showPhone(track)
    introGuide.save({ tourStatus: 'completed', tourStep: 'done' })
    hop()
    say(
      track === 'quick'
        ? 'And that’s the short one. The DJ is that way, if you find another minute.'
        : 'That’s everybody! Now they all know you, so be nice.',
      { brief: true },
    )
    await wait(4200)
    goHome()
  }

  /* ---------- the question ---------- */
  /** They came up to him. Stepping away again ends it, like with everybody else. */
  let cameUp = false
  let cameHome = -Infinity
  function ask() {
    if (introGuide.asking() || introGuide.active() || away()) return
    const { introSeen, tourStatus } = introGuide.saved()!
    const paused = tourStatus === 'paused'
    forget()
    cameUp = visiting() === 'intro'
    introGuide.setAsking(true)
    hop()
    const option = (key: Hotkey, label: string, pick: Answer): Option => ({ key, label, run: () => answer(pick) })
    since = performance.now()
    setLine({
      asks: true,
      text: paused
        ? 'Changed your mind? I kept your place.'
        : introSeen
          ? 'You again! Same street, I’m afraid. How long have you got?'
          : 'You’re new! I’m Hawg. I know everybody on this street. How long have you got?',
      options: [
        paused ? option('1', 'Carry on', 'on') : option('1', 'Two minutes', 'quick'),
        option('2', paused ? 'Start over, all of it' : 'All the time in the world', 'full'),
        option('Escape', 'I’ll look around', 'roam'),
      ],
    })
  }
  function answer(pick: Answer) {
    forget()
    introGuide.clearPools()
    introGuide.save(
      pick === 'roam'
        ? { introSeen: true }
        : pick === 'on'
          ? { tourStatus: 'active' }
          : { introSeen: true, tourStatus: 'active', tourTrack: pick, tourStep: 'experience' },
    )
    introGuide.setAsking(false)
    if (pick === 'roam') {
      hop()
      return say('Good choice. It’s one street, you can’t get lost.', { brief: true })
    }
    if (pick !== 'on')
      say(
        pick === 'quick'
          ? 'Two doors, one phone. I’ve turned the rest down for you. Keep up!'
          : 'Ooh, the scenic route. Come on, I’ll introduce you.',
        { brief: true },
      )
    void walkFrom(false)
  }

  /* ---------- he notices things ---------- */
  const noticed = new Set<string>()
  let before = me()
  function notice() {
    const x = me()
    const left = x < before
    before = x
    // Whoever walks on has answered.
    if (introGuide.asking()) {
      const here = visiting() === 'intro'
      cameUp ||= here
      if (x > hawg() + 260 || (cameUp && !here)) {
        introGuide.save({ introSeen: true })
        introGuide.setAsking(false)
        setLine(undefined)
      }
      return
    }
    if (!introGuide.active()) return
    if (line()?.waiting && (player.isWalking() || speed)) setLine(undefined)
    const about = line()?.about
    if (about !== undefined && x > about + 600) setLine(undefined)
    if (!goal?.follow || busy() || visiting()) return
    const once = (what: string, text: string) => {
      if (noticed.has(what) || line()) return
      noticed.add(what)
      say(text, { brief: true })
    }
    if (player.isJumping() && !noticed.has('hop')) {
      noticed.add('hop')
      hop()
      if (!line()) say('Hup! Haven’t done that in years.', { brief: true })
    }
    if (player.isRunning() && speed) once('run', 'Oh, we’re running? We’re running.')
    if (left && hawg() - x > 900) once('back', 'Wrong way! Well, your way. I’ll be here.')
  }

  createRAFLoop(() => true, {
    autostart: true,
    fn: (_now, dt) => {
      if (gameState.currentScene() !== 'main' || engine.isEditing()) return
      if (introGuide.asking() || away()) notice()
      if (away() || hops) walk(Math.min(dt, 0.05))
      for (const check of [...checks]) check()
    },
  })
  // Any door they stand at gets its light, also the ones he had no plans for.
  createEffect(() => {
    const at = introGuide.active() ? visiting() : undefined
    if (at && (at === 'wardrobe2' || Object.hasOwn(SHOPS, at))) untrack(() => light(at as TourStop | 'wardrobe2'))
  })
  // On his marker he talks right away. Not when he comes home to somebody who is still standing there.
  createEffect(() => {
    if (visiting() !== 'intro' || !introGuide.saved() || engine.isEditing()) return
    untrack(() => performance.now() - cameHome > 1000 && !loading() && ask())
  })
  // Once it is known whether they have been here, and they are up on their feet.
  let begun = false
  createEffect(() => {
    if (begun || !introGuide.saved() || engine.isEditing()) return
    begun = true
    untrack(
      () =>
        void until(() => !busy() && !loading()).then(async () => {
          const back = introGuide.takeReturn()
          if (introGuide.active()) return walkFrom(back)
          if (introGuide.saved()!.introSeen) return
          await wait(600)
          ask()
        }),
    )
  })
  onCleanup(() => {
    forget()
    introGuide.setAsking(false)
    introGuide.setHawgWalk(undefined)
    introGuide.clearPools()
  })

  /** The layout without him, and without his marker, while he is out. */
  function arrange(layout: Layout): Layout {
    if (!away()) return layout
    return {
      ...layout,
      elements: layout.elements.flatMap((one): Layout['elements'] => {
        if (one.kind === 'encounter' && one.encounter === 'intro') return []
        if (one.kind !== 'asset' || (one.behaviour ?? one.id) !== HAWG) return [one]
        const { obstacle: _, ...rest } = one
        return [rest]
      }),
    }
  }

  return {
    arrange,
    line,
    walked,
    away,
    hawg: () => home() + walked(),
    ask,
    busy,
    visiting,
  }
}
