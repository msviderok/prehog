import { createSignal } from 'solid-js'

const PREFIX = 'prehog:encounter:'

export function createEncounterPrefs(storage = () => window.sessionStorage) {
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

  const [tipsOff, setTipsOff] = createSignal<boolean>()
  const [closet, setCloset] = createSignal<boolean>()
  const prefs = {
    tipsOff: () => tipsOff() ?? read('tipsOff'),
    closet: () => closet() ?? read('closet'),
    hideTips() {
      write('tipsOff', true)
      setTipsOff(true)
    },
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
