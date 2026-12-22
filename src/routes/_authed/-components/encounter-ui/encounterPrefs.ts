import { createSignal } from 'solid-js'

const PREFIX = 'prehog:encounter:'
const HIDDEN_TIPS_KEY = 'prehog:hidden-tips'
/** An older version hid every tip at once with this one. Those visitors get their tips back. */
const LEGACY_TIPS_KEY = PREFIX + 'tipsOff'

/** `storage` lasts for the tab, `lasting` remembers the tips somebody asked not to see again. */
export function createEncounterPrefs(storage = () => window.sessionStorage, lasting = () => window.localStorage) {
  const fallback = new Map<string, boolean>()
  function read(key: string) {
    if (fallback.has(key)) return fallback.get(key) === true
    try {
      return storage().getItem(PREFIX + key) === '1'
    } catch {
      return false
    }
  }

  function write(key: string, value: boolean) {
    fallback.set(key, value)
    try {
      storage().setItem(PREFIX + key, value ? '1' : '0')
    } catch {
      // The current page can still use the session preferences.
    }
  }

  function readHiddenTips(): ReadonlySet<string> {
    try {
      storage().removeItem(LEGACY_TIPS_KEY)
    } catch {}
    try {
      const ids: unknown = JSON.parse(lasting().getItem(HIDDEN_TIPS_KEY) ?? '[]')
      if (Array.isArray(ids)) return new Set(ids.filter((id): id is string => typeof id === 'string'))
    } catch {}
    return new Set()
  }

  // Read on first use: there is no storage on the server.
  const [hiddenTips, setHiddenTips] = createSignal<ReadonlySet<string>>()
  let savedTips: ReadonlySet<string> | undefined
  const tips = () => hiddenTips() ?? (savedTips ??= readHiddenTips())
  function saveTips(next: ReadonlySet<string>) {
    setHiddenTips(next)
    try {
      if (next.size) lasting().setItem(HIDDEN_TIPS_KEY, JSON.stringify([...next]))
      else lasting().removeItem(HIDDEN_TIPS_KEY)
    } catch {
      // The tip still stays away until the page reloads.
    }
  }

  const [closet, setCloset] = createSignal<boolean>()
  const prefs = {
    /** Whether the visitor asked not to see this encounter's tip again. */
    tipHidden: (nodeId: string) => tips().has(nodeId),
    hideTip: (nodeId: string) => saveTips(new Set([...tips(), nodeId])),
    showAllTips: () => saveTips(new Set()),
    closet: () => closet() ?? read('closet'),
    toggleCloset() {
      const next = !prefs.closet()
      write('closet', next)
      setCloset(next)
    },
    seen: (nodeId: string) => read('seen:' + nodeId),
    markSeen: (nodeId: string) => write('seen:' + nodeId, true),
  }
  return prefs
}

export const encounterPrefs = createEncounterPrefs()
