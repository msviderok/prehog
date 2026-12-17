import { refKey } from './sites'
import type { BrowserState, BrowserTab, ClosedTab, HistoryEntry, PageRef } from './types'

export const MAX_TABS = 12
export const MAX_CLOSED_TABS = 10

function newTab(id: number, ref: PageRef): BrowserTab {
  return { id: `t${id}`, entries: [{ ref, scrollTop: 0 }], index: 0 }
}

export function createInitialState(home: PageRef): BrowserState {
  const tab = newTab(1, home)
  return { tabs: [tab], activeId: tab.id, nextId: 2, closedTabs: [] }
}

export function activeTab(state: BrowserState): BrowserTab {
  return state.tabs.find((tab) => tab.id === state.activeId)!
}

export function currentEntry(state: BrowserState) {
  const tab = activeTab(state)
  return tab.entries[tab.index]!
}

function replaceTab(state: BrowserState, tab: BrowserTab): BrowserState {
  return {
    ...state,
    tabs: state.tabs.map((previous) => (previous.id === tab.id ? tab : previous)),
  }
}

export function navigate(state: BrowserState, ref: PageRef): BrowserState {
  if (refKey(currentEntry(state).ref) === refKey(ref)) return state
  const tab = activeTab(state)
  const entries = [...tab.entries.slice(0, tab.index + 1), { ref, scrollTop: 0 }]
  return replaceTab(state, { ...tab, entries, index: tab.index + 1 })
}

function pinnedCount(tabs: BrowserTab[]): number {
  const firstUnpinned = tabs.findIndex((tab) => !tab.pinned)
  return firstUnpinned === -1 ? tabs.length : firstUnpinned
}

function withoutPin({ pinned: _pinned, ...tab }: BrowserTab): BrowserTab {
  return tab
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  const tab = state.tabs[index]
  if (!tab) return state
  const boundary = pinnedCount(state.tabs)
  const tabs = state.tabs.slice()
  tabs.splice(index, 1)
  tabs.splice(tab.pinned ? boundary - 1 : boundary, 0, tab.pinned ? withoutPin(tab) : { ...tab, pinned: true })
  return { ...state, tabs }
}

export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  const tab = state.tabs[index]
  if (!tab || Number.isNaN(toIndex)) return state
  const boundary = pinnedCount(state.tabs)
  const target = tab.pinned
    ? clamp(Math.trunc(toIndex), 0, boundary - 1)
    : clamp(Math.trunc(toIndex), boundary, state.tabs.length - 1)
  if (target === index) return state
  const tabs = state.tabs.slice()
  tabs.splice(index, 1)
  tabs.splice(target, 0, tab)
  return { ...state, tabs }
}

export function openTab(
  state: BrowserState,
  ref: PageRef,
  { foreground }: { foreground: boolean },
): {
  state: BrowserState
  opened: string | null
} {
  if (state.tabs.length >= MAX_TABS) return { state, opened: null }
  const tab = newTab(state.nextId, ref)
  const index = state.tabs.findIndex((candidate) => candidate.id === state.activeId)
  const insertionIndex = Math.max(index + 1, pinnedCount(state.tabs))
  const tabs = state.tabs.slice()
  tabs.splice(insertionIndex, 0, tab)
  return {
    state: {
      ...state,
      tabs,
      activeId: foreground ? tab.id : state.activeId,
      nextId: state.nextId + 1,
    },
    opened: tab.id,
  }
}

export function closeTab(state: BrowserState, id: string, home: PageRef, options?: { force?: boolean }): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  const closed = state.tabs[index]
  if (!closed || (closed.pinned && !options?.force)) return state
  const tabs = state.tabs.slice()
  tabs.splice(index, 1)
  const closedTabs = [{ tab: withoutPin(closed), originalIndex: index }, ...state.closedTabs].slice(0, MAX_CLOSED_TABS)
  if (tabs.length === 0) {
    const tab = newTab(state.nextId, home)
    return { tabs: [tab], activeId: tab.id, nextId: state.nextId + 1, closedTabs }
  }
  return {
    ...state,
    tabs,
    closedTabs,
    activeId: id === state.activeId ? (tabs[index] ?? tabs[index - 1]!).id : state.activeId,
  }
}

export function reopenClosedTab(state: BrowserState): {
  state: BrowserState
  reopened: string | null
} {
  const [closed, ...closedTabs] = state.closedTabs
  if (!closed || state.tabs.length >= MAX_TABS) return { state, reopened: null }

  const tab = withoutPin(closed.tab)
  const collision = state.tabs.some((open) => open.id === tab.id)
  const id = collision ? `t${state.nextId}` : tab.id
  const index = clamp(closed.originalIndex, pinnedCount(state.tabs), state.tabs.length)
  const tabs = state.tabs.slice()
  tabs.splice(index, 0, { ...tab, id })
  return {
    state: { tabs, activeId: id, nextId: collision ? state.nextId + 1 : state.nextId, closedTabs },
    reopened: id,
  }
}

export function activateTab(state: BrowserState, id: string): BrowserState {
  if (id === state.activeId || !state.tabs.some((tab) => tab.id === id)) return state
  return { ...state, activeId: id }
}

export function goBack(state: BrowserState): BrowserState {
  const tab = activeTab(state)
  return tab.index === 0 ? state : replaceTab(state, { ...tab, index: tab.index - 1 })
}

export function goForward(state: BrowserState): BrowserState {
  const tab = activeTab(state)
  return tab.index === tab.entries.length - 1 ? state : replaceTab(state, { ...tab, index: tab.index + 1 })
}

export function saveScroll(state: BrowserState, scrollTop: number): BrowserState {
  const tab = activeTab(state)
  const entry = tab.entries[tab.index]!
  if (entry.scrollTop === scrollTop) return state
  const entries = tab.entries.map((item, index) => (index === tab.index ? { ...item, scrollTop } : item))
  return replaceTab(state, { ...tab, entries })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPageRef(value: unknown): value is PageRef {
  if (!isRecord(value)) return false
  switch (value.kind) {
    case 'new-tab':
      return true
    case 'home':
      return typeof value.siteId === 'string'
    case 'post':
      return typeof value.siteId === 'string' && typeof value.slug === 'string'
    case 'not-found':
      return typeof value.url === 'string'
    default:
      return false
  }
}

function sanitizeTab(raw: unknown): BrowserTab | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || !Array.isArray(raw.entries) || !raw.entries.length) return null

  const entries: HistoryEntry[] = []
  for (const entry of raw.entries) {
    if (!isRecord(entry) || !isPageRef(entry.ref)) return null
    entries.push({
      ref: entry.ref,
      scrollTop: typeof entry.scrollTop === 'number' && Number.isFinite(entry.scrollTop) ? entry.scrollTop : 0,
    })
  }
  const index = typeof raw.index === 'number' && !Number.isNaN(raw.index) ? Math.trunc(raw.index) : 0
  const tab = { id: raw.id, entries, index: clamp(index, 0, entries.length - 1) }
  return raw.pinned === true ? { ...tab, pinned: true } : tab
}

export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  if (!isRecord(raw) || !Array.isArray(raw.tabs)) return createInitialState(home)

  const pinned: BrowserTab[] = []
  const unpinned: BrowserTab[] = []
  const ids = new Set<string>()
  for (const item of raw.tabs) {
    const tab = sanitizeTab(item)
    if (!tab || ids.has(tab.id)) continue
    ids.add(tab.id)
    if (tab.pinned) pinned.push(tab)
    else unpinned.push(tab)
  }
  const tabs = [...pinned, ...unpinned]
  if (tabs.length === 0) return createInitialState(home)

  const closedTabs: ClosedTab[] = []
  if (Array.isArray(raw.closedTabs)) {
    for (const item of raw.closedTabs) {
      if (!isRecord(item) || typeof item.originalIndex !== 'number' || !Number.isInteger(item.originalIndex)) continue
      const tab = sanitizeTab(item.tab)
      if (!tab) continue
      closedTabs.push({ tab: withoutPin(tab), originalIndex: item.originalIndex })
      if (closedTabs.length === MAX_CLOSED_TABS) break
    }
  }

  let nextId = typeof raw.nextId === 'number' && Number.isSafeInteger(raw.nextId) ? raw.nextId : 0
  nextId = Math.max(nextId, tabs.length + 1)
  for (const id of [...ids, ...closedTabs.map(({ tab }) => tab.id)]) {
    if (/^t\d+$/.test(id)) {
      const suffix = Number(id.slice(1))
      if (Number.isSafeInteger(suffix)) nextId = Math.max(nextId, suffix + 1)
    }
  }
  const activeId = typeof raw.activeId === 'string' && ids.has(raw.activeId) ? raw.activeId : tabs[0]!.id
  return { tabs, activeId, nextId, closedTabs }
}
