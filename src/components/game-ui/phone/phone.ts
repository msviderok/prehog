import type { Id } from '@/convex/dataModel'
import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { batch, createSignal } from 'solid-js'

export type PhoneRoute =
  | { app: 'home' | 'chats' | 'call' | 'ping' | 'account' | 'map' | 'audio-sync' }
  | { app: 'chat'; chatId: Id<'chats'> }
  | { app: 'scan'; stage: ExperienceStageId }
  | { app: 'browser'; stage?: ExperienceStageId }
/** Where a call is shown. `classic` is a window on the street, `full` takes the whole screen. */
export type CallPlace = 'phone' | 'classic' | 'full'
/** What a screen looked like when it was left. */
type Kept = { focus?: string; scroll?: number }

const HOME: PhoneRoute = { app: 'home' }
const CALL: PhoneRoute = { app: 'call' }
const DEEPEST = 12

export const routeKey = (route: PhoneRoute) => Object.values(route).join('/')

/** The phone in the hedgehog's pocket: whether it is out, and what is on it. */
export function createPhone() {
  const [isOpen, setOpen] = createSignal(false)
  const [blocked, setBlocked] = createSignal(true)
  const [stack, setStack] = createSignal<readonly PhoneRoute[]>([HOME])
  const [onCall, setOnCall] = createSignal(false)
  const [callPlace, setCallPlace] = createSignal<CallPlace>('phone')
  const kept = new Map<string, Kept>()
  let screenBack: (() => boolean) | undefined
  let keysFrom = 0

  const route = () => stack().at(-1)!
  const without = (...apps: PhoneRoute['app'][]) => {
    const rest = stack().filter(({ app }) => !apps.includes(app))
    return rest.length ? rest : [HOME]
  }

  const phone = {
    isOpen,
    route,
    /** How many screens deep. 1 is the home screen. */
    depth: () => stack().length,
    /** Something else needs the whole screen, or the hedgehog. Puts the phone away too. */
    block(value: boolean) {
      setBlocked(value)
      if (value) phone.close()
    },
    available: () => !blocked(),

    /** Takes it out where it was left, on the call if there is one, or on `next`. `fresh` forgets how they got there. */
    open(next?: PhoneRoute, { fresh = false } = {}) {
      if (blocked()) return false
      const rest = without('scan')
      batch(() => {
        if (next?.app === 'call' || (!next && onCall() && callPlace() === 'phone')) {
          setStack([...without('scan', 'call'), CALL])
        } else if (!next || (!fresh && routeKey(next) === routeKey(rest.at(-1)!))) setStack(rest)
        else setStack(next.app === 'home' ? [HOME] : [HOME, next])
        setOpen(true)
      })
      return true
    },
    close: () => void setOpen(false),
    toggle: () => (isOpen() ? phone.close() : void phone.open()),

    go(next: PhoneRoute, { replace = false } = {}) {
      if (routeKey(next) === routeKey(route())) return
      if (next.app === 'home') return void setStack([HOME])
      const below = replace ? stack().slice(0, -1) : stack()
      const deeper = [...(below.length ? below : [HOME]), next]
      setStack(deeper.length > DEEPEST ? [HOME, ...deeper.slice(1 - DEEPEST)] : deeper)
    },
    /** One screen back. The screen itself is asked first. On the home screen it puts the phone away. */
    back() {
      if (screenBack?.()) return
      if (stack().length > 1) setStack((all) => all.slice(0, -1))
      else phone.close()
    },
    home() {
      if (route().app === 'home') phone.close()
      else setStack([HOME])
    },
    /** `ask` returns `true` when the screen on top went back by itself. Returns how to stop asking. */
    onBack(ask: () => boolean) {
      screenBack = ask
      return () => {
        if (screenBack === ask) screenBack = undefined
      }
    },
    /** Takes an app out of the way back, e.g. a call that is over. */
    drop: (app: PhoneRoute['app']) => {
      if (stack().some((each) => each.app === app)) setStack(without(app))
    },
    /** What to go back to on this screen. Plain values, nothing listens to them. */
    kept(of: PhoneRoute): Kept {
      const key = routeKey(of)
      const known = kept.get(key) ?? {}
      kept.set(key, known)
      return known
    },

    onCall,
    callPlace,
    setCallPlace,
    /** A call started or ended. Every call starts on the phone. */
    setOnCall(value: boolean) {
      if (value === onCall()) return
      batch(() => {
        setOnCall(value)
        setCallPlace('phone')
        // The next one starts on its main button, not where this one ended.
        kept.delete(routeKey(CALL))
        if (!value) phone.drop('call')
      })
    },
    /** For a moment nothing on the phone can be pressed with the keyboard. */
    waitKeys: (ms: number) => void (keysFrom = performance.now() + ms),
    keysWait: () => performance.now() < keysFrom,
    /** The keyboard belongs to the phone, or to the call on the whole screen, and not to the hedgehog. */
    hasKeys: () => isOpen() || (onCall() && callPlace() === 'full'),
  }
  return phone
}

export const phone = createPhone()
