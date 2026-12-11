import { api } from '@/convex/api'
import { sanitizeTouchPhysics, type TouchPhysics } from '@/lib/touch-physics'
import { useMutation, useQuery } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function createTouchPhysics() {
  const { data } = useQuery(api.touchPhysics.get, {})
  const saveMutation = useMutation(api.touchPhysics.save)
  const resetMutation = useMutation(api.touchPhysics.reset)
  const [draft, setDraft] = createSignal<Partial<TouchPhysics>>({})
  const [saveState, setSaveState] = createSignal<SaveState>('idle')
  const [awaitingEcho, setAwaitingEcho] = createSignal(false)
  const serverSettings = createMemo(() => sanitizeTouchPhysics(data()?.settings))
  const settings = createMemo(() => sanitizeTouchPhysics({ ...serverSettings(), ...draft() }))
  const canEdit = () => data()?.canEdit ?? false
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let statusTimer: ReturnType<typeof setTimeout> | undefined
  let revision = 0
  let pendingWrite = Promise.resolve()

  createEffect(() => {
    const keys = Object.keys(draft()) as (keyof TouchPhysics)[]
    if (awaitingEcho() && keys.every((key) => serverSettings()[key] === settings()[key])) {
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

  function update(patch: Partial<TouchPhysics>) {
    setDraft((current) => ({ ...current, ...patch }))
    const token = beginWrite()
    saveTimer = setTimeout(() => enqueueWrite(token, () => saveMutation.mutate({ settings: settings() })), 400)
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

  return { settings, canEdit, update, reset, saveState }
}
