import { refKey } from './sites'
import type { ClosedTab, HistoryEntry, BrowserState, BrowserTab, PageRef } from './types'

export const MAX_CLOSED_TABS = 10
export const MAX_TABS = 12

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
  const tabs = [...state.tabs]
  tabs.splice(tabs[index]?.pinned ? pinnedCount(state) : index + 1, 0, tab)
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
  const target = state.tabs[index]
  if (!target || (target.pinned && !options?.force)) return state
  const closedTabs = [{ tab: unpinned(target), originalIndex: index }, ...state.closedTabs].slice(0, MAX_CLOSED_TABS)
  const tabs = state.tabs.filter((tab) => tab.id !== id)
  if (tabs.length === 0) {
    const tab = newTab(state.nextId, home)
    return { closedTabs, tabs: [tab], activeId: tab.id, nextId: state.nextId + 1 }
  }
  return {
    ...state,
    tabs,
    closedTabs,
    activeId: id === state.activeId ? (tabs[index] ?? tabs[index - 1]!).id : state.activeId,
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

function pinnedCount(state: BrowserState) {
  return state.tabs.filter((tab) => tab.pinned).length
}
function unpinned({ id, entries, index }: BrowserTab): BrowserTab {
  return { id, entries, index }
}
function moveTab(state: BrowserState, from: number, to: number, tab: BrowserTab) {
  const tabs = [...state.tabs]
  tabs.splice(from, 1)
  tabs.splice(to, 0, tab)
  return { ...state, tabs }
}
export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const from = state.tabs.findIndex((tab) => tab.id === id)
  const tab = state.tabs[from]
  if (!tab) return state
  const boundary = pinnedCount(state)
  return tab.pinned
    ? moveTab(state, from, boundary - 1, unpinned(tab))
    : moveTab(state, from, boundary, { ...tab, pinned: true })
}
function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.trunc(value)))
}
export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const from = state.tabs.findIndex((tab) => tab.id === id)
  const tab = state.tabs[from]
  if (!tab || Number.isNaN(toIndex)) return state
  const boundary = pinnedCount(state)
  const to = tab.pinned ? clamp(toIndex, 0, boundary - 1) : clamp(toIndex, boundary, state.tabs.length - 1)
  return from === to ? state : moveTab(state, from, to, tab)
}
export function reopenClosedTab(state: BrowserState): {
  state: BrowserState
  reopened: string | null
} {
  const [entry, ...closedTabs] = state.closedTabs
  if (!entry || state.tabs.length >= MAX_TABS) return { state, reopened: null }
  const conflict = state.tabs.some((tab) => tab.id === entry.tab.id)
  const id = conflict ? `t${state.nextId}` : entry.tab.id
  const tabs = [...state.tabs]
  tabs.splice(clamp(entry.originalIndex, pinnedCount(state), tabs.length), 0, {
    ...unpinned(entry.tab),
    id,
  })
  return {
    state: { tabs, closedTabs, activeId: id, nextId: conflict ? state.nextId + 1 : state.nextId },
    reopened: id,
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function numeric(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}
function sanitizeTab(raw: unknown): BrowserTab | null {
  if (!record(raw) || typeof raw.id !== 'string' || !Array.isArray(raw.entries) || !raw.entries.length) return null
  const entries: HistoryEntry[] = []
  for (const entry of raw.entries) {
    if (!record(entry) || !record(entry.ref) || typeof entry.ref.kind !== 'string') return null
    entries.push({ ref: entry.ref as PageRef, scrollTop: numeric(entry.scrollTop) })
  }
  const tab: BrowserTab = {
    id: raw.id,
    entries,
    index: clamp(numeric(raw.index), 0, entries.length - 1),
  }
  return raw.pinned === true ? { ...tab, pinned: true } : tab
}
export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  if (!record(raw) || !Array.isArray(raw.tabs)) return createInitialState(home)
  const ids = new Set<string>()
  const pinned: BrowserTab[] = []
  const regular: BrowserTab[] = []
  for (const item of raw.tabs) {
    const tab = sanitizeTab(item)
    if (!tab || ids.has(tab.id)) continue
    ids.add(tab.id)
    if (tab.pinned) pinned.push(tab)
    else regular.push(tab)
  }
  const tabs = [...pinned, ...regular]
  if (!tabs.length) return createInitialState(home)
  const closedTabs: ClosedTab[] = []
  if (Array.isArray(raw.closedTabs)) {
    for (const item of raw.closedTabs) {
      if (!record(item) || typeof item.originalIndex !== 'number' || !Number.isInteger(item.originalIndex)) continue
      const tab = sanitizeTab(item.tab)
      if (!tab) continue
      closedTabs.push({ tab: unpinned(tab), originalIndex: item.originalIndex })
      if (closedTabs.length === MAX_CLOSED_TABS) break
    }
  }
  const activeId = typeof raw.activeId === 'string' && ids.has(raw.activeId) ? raw.activeId : tabs[0]!.id
  let nextId = Math.max(tabs.length + 1, Number.isSafeInteger(raw.nextId) ? numeric(raw.nextId) : 0)
  for (const { id } of [...tabs, ...closedTabs.map((entry) => entry.tab)]) {
    const number = Number(/^t(\d+)$/.exec(id)?.[1])
    if (Number.isSafeInteger(number)) nextId = Math.max(nextId, number + 1)
  }
  return { tabs, closedTabs, activeId, nextId }
}
