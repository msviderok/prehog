import { useAudioManager } from '@/audio/context'
import { api } from '@/convex/api'
import { guest } from '@/lib/guest'
import type { FunctionArgs, FunctionReturnType } from 'convex/server'
import { useMutation, useQuery } from 'convex-solidjs'
import { batch, createEffect, createSignal, on, onCleanup } from 'solid-js'
import { useGlobalState } from './GlobalStateContext'

type Saved = NonNullable<FunctionReturnType<typeof api.introGuide.get>>
export type TourTrack = Saved['tourTrack']
export type TourStep = Saved['tourStep']
/** The key of the encounter Hawg introduces there. */
export type TourStop = Exclude<TourStep, 'phone' | 'done'>
type Patch = Omit<FunctionArgs<typeof api.introGuide.save>, 'visitorId'>

export const PLANS: Record<TourTrack, readonly TourStop[]> = {
  quick: ['experience', 'application'],
  full: ['experience', 'wardrobe', 'pet', 'application', 'drawboard', 'personal', 'temp2'],
}
/** The shops with a room behind them, and which room that is. */
export const ROOMS: Partial<Record<TourStep, CurrentScene>> = { experience: 'experience', application: 'application' }

export function stepAfter(track: TourTrack, step: TourStep): TourStep {
  if (step === 'phone' || step === 'done') return 'done'
  return PLANS[track][PLANS[track].indexOf(step) + 1] ?? 'phone'
}
/** Everybody Hawg has introduced by now. */
export function metBefore(track: TourTrack, step: TourStep): readonly TourStop[] {
  const at = PLANS[track].findIndex((stop) => stop === step)
  return at < 0 ? PLANS[track] : PLANS[track].slice(0, at)
}

/** A hole in the darkness, in scene px. `light` goes from 0 to 1 while a shop comes on. */
export type Pool = { x: number; width: number; light: number }

const [saved, setSaved] = createSignal<Saved>()
const [asking, setAsking] = createSignal(false)
const [pools, setPools] = createSignal<Readonly<Record<string, Pool>>>({})
const [phoneCue, setPhoneCue] = createSignal(false)
const [visiting, setVisiting] = createSignal<CurrentScene>()
/** Live horizontal offset & facing of Hawg while he walks away from his home spot on `main`. */
const [hawgWalk, setHawgWalk] = createSignal<{ dx: number; flipX: boolean } | undefined>(undefined, {
  equals: (a, b) => a?.dx === b?.dx && a?.flipX === b?.flipX,
})
let persist: ((patch: Patch) => void) | undefined

const active = () => saved()?.tourStatus === 'active'

/** Hawg's walk down the street: how far it is, and what is lit. What he does about it is in `main/-tour`. */
export const introGuide = {
  /** Nothing before it is known whether they have been here. */
  saved,
  active,
  save(patch: Patch) {
    const now = saved()
    if (!now) return
    setSaved({ ...now, ...patch })
    persist?.(patch)
  },

  /** Out of the walk, from anywhere. Hawg keeps their place. */
  leave() {
    if (active()) introGuide.save({ tourStatus: 'paused' })
  },

  /** Hawg asked how long they have, and waits for an answer. */
  asking,
  setAsking,

  /** The street stays dark for as long as the walk takes. */
  night: () => asking() || active(),
  pools,
  setPool: (key: string, pool: Pool) => setPools((all) => ({ ...all, [key]: pool })),
  clearPools: () => setPools({}),
  isLit: (key: string | undefined) => !!key && (pools()[key]?.light ?? 0) > 0.4,

  phoneCue,
  setPhoneCue,
  hawgWalk,
  setHawgWalk,
  /** The room Hawg sent them into, until they are back on the street. */
  visiting,
  /** Were they in a room just now? Only true once. */
  takeReturn() {
    const back = !!visiting()
    setVisiting(undefined)
    return back
  },
}

/** Loads and saves the walk, and notices when somebody goes into the shop it is about. */
export function useIntroGuideSync() {
  const { gameState } = useGlobalState()
  const { setBgMusic } = useAudioManager()
  const visitor = () => (guest.playing() ? { visitorId: guest.visitorId() } : {})
  const query = useQuery(api.introGuide.get, visitor)
  const mutation = useMutation(api.introGuide.save)
  persist = (patch) =>
    void mutation
      .mutateAsync({ ...visitor(), ...patch })
      .catch((error: unknown) => console.warn('Could not save the walk with Hawg', error))

  // Only once. After that this page knows better: an answer that is on its way would take them a step back.
  createEffect(() => {
    const data = query.data()
    if (data && !saved()) setSaved(data)
  })
  createEffect(() => document.documentElement.toggleAttribute('data-hawg-calls', phoneCue()))
  createEffect(() => setBgMusic(active()))
  onCleanup(() => setBgMusic(false))

  createEffect(
    on(gameState.currentScene, (scene) => {
      const now = saved()
      if (scene === 'main' || !now || !active()) return
      batch(() => {
        setVisiting(scene)
        if (ROOMS[now.tourStep] === scene) introGuide.save({ tourStep: stepAfter(now.tourTrack, now.tourStep) })
      })
    }),
  )
}
