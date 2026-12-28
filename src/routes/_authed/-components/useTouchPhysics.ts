import { api } from '@/convex/api'
import { filmGrain } from '@/routes/_authed/main/-tour/filmGrain'
import { useMutation, useQuery } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import {
  applyShadowCssVars,
  sanitizeWorldSettings,
  type ShadowSettings,
  type TouchPhysics,
  type WorldSettings,
} from '../../../../engine-bridge/world-settings'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function mergeWorld(base: WorldSettings, patch: Partial<WorldSettings>): WorldSettings {
  return sanitizeWorldSettings({
    filmGrain: patch.filmGrain ?? base.filmGrain,
    shadow: patch.shadow ? { ...base.shadow, ...patch.shadow } : base.shadow,
    touch: patch.touch ? { ...base.touch, ...patch.touch } : base.touch,
  })
}

export function createTouchPhysics() {
  const { data } = useQuery(api.worldSettings.get, {})
  const saveMutation = useMutation(api.worldSettings.save)
  const resetMutation = useMutation(api.worldSettings.reset)
  const [draft, setDraft] = createSignal<{
    filmGrain?: number
    shadow?: Partial<ShadowSettings>
    touch?: Partial<TouchPhysics>
  }>({})
  const [saveState, setSaveState] = createSignal<SaveState>('idle')
  const [awaitingEcho, setAwaitingEcho] = createSignal(false)
  const serverSettings = createMemo(() => sanitizeWorldSettings(data()?.settings))
  const world = createMemo(() => {
    const base = serverSettings()
    const d = draft()
    return sanitizeWorldSettings({
      filmGrain: d.filmGrain ?? base.filmGrain,
      shadow: d.shadow ? { ...base.shadow, ...d.shadow } : base.shadow,
      touch: d.touch ? { ...base.touch, ...d.touch } : base.touch,
    })
  })
  const settings = createMemo(() => world().touch)
  const canEdit = () => data()?.canEdit ?? false
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let statusTimer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  let pendingWrite = Promise.resolve()

  createEffect(() => {
    applyShadowCssVars(world().shadow)
    filmGrain.sync(world().filmGrain)
  })

  createEffect(() => {
    if (!awaitingEcho()) return
    const s = serverSettings()
    const w = world()
    if (JSON.stringify(s) === JSON.stringify(w)) {
      setAwaitingEcho(false)
      setDraft({})
    }
  })

  function beginWrite() {
    clearTimeout(saveTimer)
    clearTimeout(statusTimer)
    setAwaitingEcho(false)
    setSaveState('saving')
    return ++revision
  }

  function enqueueWrite(token: number, write: () => Promise<unknown>, isReset = false) {
    pendingWrite = pendingWrite.then(async () => {
      if (!isReset && revision !== token) return
      try {
        await write()
        if (revision !== token) return
        setAwaitingEcho(!isReset)
        setSaveState('saved')
        statusTimer = setTimeout(() => setSaveState('idle'), 1500)
      } catch {
        if (revision === token) setSaveState('error')
      }
    })
  }

  function updateWorld(patch: { filmGrain?: number; shadow?: Partial<ShadowSettings>; touch?: Partial<TouchPhysics> }) {
    setDraft((current) => ({
      filmGrain: patch.filmGrain ?? current.filmGrain,
      shadow: patch.shadow ? { ...current.shadow, ...patch.shadow } : current.shadow,
      touch: patch.touch ? { ...current.touch, ...patch.touch } : current.touch,
    }))
    const token = beginWrite()
    saveTimer = setTimeout(() => {
      const next = mergeWorld(world(), {})
      enqueueWrite(token, () => saveMutation.mutate({ settings: next }))
    }, 400)
  }

  function update(patch: Partial<TouchPhysics>) {
    updateWorld({ touch: patch })
  }

  function reset() {
    const token = beginWrite()
    setDraft({})
    enqueueWrite(token, () => resetMutation.mutate({}), true)
  }

  onCleanup(() => {
    revision++
    clearTimeout(saveTimer)
    clearTimeout(statusTimer)
  })

  return { settings, world, canEdit, update, updateWorld, reset, saveState }
}
