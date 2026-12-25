import type { TourStageId } from '@/routes/_authed/tour/-tourStages'
import { createSignal } from 'solid-js'
import { phone } from './phone'
import { scanned } from './scanned'

/** A code on a sign: what the camera sees, and where it leads. */
export interface Code {
  stage: TourStageId
  years: string[]
  domain: string
}

/** First the camera looks for the code, then it has it. A code it has seen before is quicker. */
const LOOK = { first: 620, again: 180 }
const FOUND = { first: 620, again: 260 }

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

const [code, setCode] = createSignal<Code>()
const [found, setFound] = createSignal(false)
const [busy, setBusy] = createSignal(false)
const [near, setNear] = createSignal<() => void>()

const looking = () => phone.isOpen() && phone.route().app === 'scan'

export const scan = {
  /** The code in front of the camera, for as long as the camera is on. */
  code: () => (looking() ? code() : undefined),
  found: () => looking() && found(),
  /** From the first step towards the sign until the site is open. */
  busy,
  /** Starts to scan the code the hedgehog stands at, if there is one. */
  near,
  /** Returns how to walk away from it. */
  standAt(start: () => void) {
    setNear(() => start)
    return () => void setNear((now) => (now === start ? undefined : now))
  },

  /** `walk` brings the hedgehog next to the sign. It returns `false` when they went somewhere else instead. */
  async start(next: Code, walk: () => Promise<boolean>) {
    if (busy() || !phone.available()) return
    const pace = scanned.has(next.stage) ? 'again' : 'first'
    setBusy(true)
    try {
      // The phone takes the controls, so it stays in the pocket until the hedgehog has arrived.
      if (!(await walk())) return
      setFound(false)
      setCode(next)
      if (!phone.open({ app: 'scan', stage: next.stage })) return
      await wait(LOOK[pace])
      if (!looking()) return
      setFound(true)
      await wait(FOUND[pace])
      if (!looking()) return
      scanned.add(next.stage)
      phone.go({ app: 'browser', stage: next.stage }, { replace: true })
    } finally {
      setBusy(false)
    }
  },
}
