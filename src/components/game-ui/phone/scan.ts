import { SOUNDS } from '@/audio'
import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { batch, createSignal } from 'solid-js'
import { phone } from './phone'
import { scanned } from './scanned'

/** A code on a sign: what the camera sees, and where it leads. */
export interface Code {
  stage: ExperienceStageId
  years: string[]
  domain: string
}

/** First the camera looks for the code, then it has it. */
export const LOOK_MS = 400
export const FOUND_MS = 400

const [code, setCode] = createSignal<Code>()
const [found, setFound] = createSignal(false)
const [near, setNear] = createSignal<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined

/** Everything about a scan ends with the camera, so putting the phone away in any way is enough to stop one. */
const looking = () => phone.isOpen() && phone.route().app === 'scan'

export const scan = {
  /** The code in front of the camera, for as long as the camera is on. */
  code: () => (looking() ? code() : undefined),
  found: () => looking() && found(),
  busy: looking,
  /** Opens the site of the sign the hedgehog stands at, if there is one. */
  near,
  /** Returns how to walk away from it. */
  standAt(start: () => void) {
    setNear(() => start)
    return () => void setNear((now) => (now === start ? undefined : now))
  },

  /** Scans a code and opens its site. One that it has read before opens at once. */
  start(next: Code) {
    if (looking() || !phone.available()) return
    clearTimeout(timer)
    // Back goes to the street from here, wherever they were on the phone before.
    if (scanned.has(next.stage)) return void phone.open({ app: 'browser', stage: next.stage }, { fresh: true })
    batch(() => {
      setFound(false)
      setCode(next)
      phone.open({ app: 'scan', stage: next.stage })
    })
    timer = setTimeout(() => {
      if (!looking()) return
      setFound(true)
      SOUNDS.effects.scanLock.play()
      timer = setTimeout(() => {
        if (!looking()) return
        scanned.add(next.stage)
        phone.go({ app: 'browser', stage: next.stage }, { replace: true })
      }, FOUND_MS)
    }, LOOK_MS)
  },
}
