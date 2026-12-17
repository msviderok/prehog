import { createSignal } from 'solid-js'
import { homeRef } from './sites'
import { createInitialState, sanitizeBrowserState } from './state'
import type { BrowserSite, BrowserState } from './types'

const sessions = new Map<string, BrowserState>()
const settingsKey = 'prehog:hog-browser:settings'

interface BrowserSettings {
  sidebar: boolean
  dark: boolean
}

function readSettings(): BrowserSettings {
  try {
    const settings: unknown = JSON.parse(localStorage.getItem(settingsKey) ?? '{}')
    const record = typeof settings === 'object' && settings !== null ? (settings as Record<string, unknown>) : {}
    return { sidebar: record.sidebar === true, dark: record.dark === true }
  } catch {
    return { sidebar: false, dark: false }
  }
}

function writeSettings(settings: BrowserSettings) {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings))
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}

export function useBrowserSession(stageId: string, sites: BrowserSite[]) {
  const home = homeRef(sites)
  const existing = sessions.get(stageId)
  const initialState = existing ? sanitizeBrowserState(existing, home) : createInitialState(home)
  if (existing) sessions.set(stageId, initialState)
  const [state, setState] = createSignal(initialState)
  const initial = readSettings()
  const [sidebar, setSidebar] = createSignal(initial.sidebar)
  const [dark, setDark] = createSignal(initial.dark)

  return {
    state,
    sidebar,
    dark,
    update(next: BrowserState) {
      if (next === state()) return
      const sanitized = sanitizeBrowserState(next, home)
      sessions.set(stageId, sanitized)
      setState(sanitized)
    },
    toggleSidebar() {
      const next = !sidebar()
      setSidebar(next)
      writeSettings({ sidebar: next, dark: dark() })
      return next
    },
    toggleDark() {
      const next = !dark()
      setDark(next)
      writeSettings({ sidebar: sidebar(), dark: next })
      return next
    },
  }
}
