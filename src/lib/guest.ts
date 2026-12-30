import { HAT_INDEX, HATS_BY_INDEX, SKINS_BY_INDEX } from '@/lib/constants'
import { createSignal } from 'solid-js'

export type Look = { skin: number; hat: number }

const PASS_KEY = 'prehog:guest'
const LOOK_KEY = 'prehog:guest-look'
const VISITOR_KEY = 'prehog:visitor'
const GUEST_SCENES = new Set<CurrentScene>(['main', 'experience', 'application'])

const browserStorage = () => (typeof window === 'undefined' ? undefined : window.localStorage)

/**
 * Playing without an account. Only `main` is open, nothing is saved in Convex, and signing in
 * later turns the running game into a normal one (see `useGuestUpgrade`).
 */
export function createGuest(storage: () => Storage | undefined = browserStorage) {
  // Storage can be blocked. The visit still works then, it just isn't remembered.
  const fallback = new Map<string, string>()
  const [playing, setPlaying] = createSignal(false)
  let claiming: Promise<Look | undefined> | undefined

  function read(key: string) {
    try {
      return storage()?.getItem(key) ?? fallback.get(key) ?? null
    } catch {
      return fallback.get(key) ?? null
    }
  }
  function write(key: string, value: string | null) {
    if (value === null) fallback.delete(key)
    else fallback.set(key, value)
    try {
      if (value === null) storage()?.removeItem(key)
      else storage()?.setItem(key, value)
    } catch {}
  }

  const guest = {
    /** The game on screen runs without an account. Reactive. */
    playing,
    /** Scenes a guest can walk through without signing in. */
    canVisit: (scene: CurrentScene) => GUEST_SCENES.has(scene),
    /** They chose "Play as guest", now or on an earlier visit. */
    hasPass: () => read(PASS_KEY) === '1',
    takePass: () => write(PASS_KEY, '1'),
    start: () => void setPlaying(true),
    /** Signed in: from here on Convex knows everything about them. */
    end() {
      write(PASS_KEY, null)
      setPlaying(false)
    },
    look(): Look | undefined {
      try {
        const { skin, hat } = JSON.parse(read(LOOK_KEY) ?? '{}') as Partial<Look>
        if (skin === undefined || hat === undefined) return undefined
        if (skin in SKINS_BY_INDEX && hat in HATS_BY_INDEX && hat !== HAT_INDEX.admin) return { skin, hat }
      } catch {}
      return undefined
    },
    saveLook: (look: Look) => write(LOOK_KEY, JSON.stringify(look)),
    /** Hands the guest's outfit to their account, once. Returns it if there was one. */
    claimLook(save: (look: Look) => Promise<unknown>) {
      const look = guest.look()
      if (!look) return Promise.resolve(undefined)
      claiming ??= save(look)
        .then(() => {
          write(LOOK_KEY, null)
          return look
        })
        .finally(() => {
          claiming = undefined
        })
      return claiming
    },
    /** A random name for this browser, so signed-out pings can be told apart. */
    visitorId() {
      let id = read(VISITOR_KEY)
      if (!id) {
        id = crypto.randomUUID()
        write(VISITOR_KEY, id)
      }
      return id
    },
  }
  return guest
}

export const guest = createGuest()
