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
  const tab = activeTab(state)
  if (refKey(currentEntry(state).ref) === refKey(ref)) return state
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
  const insertionIndex = state.tabs[index]?.pinned ? countPinned(state.tabs) : index + 1
  const tabs = insertTab(state.tabs, tab, insertionIndex)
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
  const closedTabs = [{ tab: unpin(target), originalIndex: index }, ...state.closedTabs].slice(0, MAX_CLOSED_TABS)
  const tabs = state.tabs.filter((tab) => tab.id !== id)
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

function countPinned(tabs: BrowserTab[]) {
  return tabs.filter((tab) => tab.pinned).length
}

function insertTab(tabs: BrowserTab[], tab: BrowserTab, index: number) {
  return [...tabs.slice(0, index), tab, ...tabs.slice(index)]
}

function unpin(tab: BrowserTab): BrowserTab {
  const { id, entries, index } = tab
  return { id, entries, index }
}

function clamp(index: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.trunc(index)))
}

export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const tab = state.tabs.find((tab) => tab.id === id)
  if (!tab) return state
  const remaining = state.tabs.filter((tab) => tab.id !== id)
  const updated = tab.pinned ? unpin(tab) : { ...tab, pinned: true }
  return { ...state, tabs: insertTab(remaining, updated, countPinned(remaining)) }
}

export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const fromIndex = state.tabs.findIndex((tab) => tab.id === id)
  const tab = state.tabs[fromIndex]
  if (!tab || Number.isNaN(toIndex)) return state
  const pinnedCount = countPinned(state.tabs)
  const index = tab.pinned ? clamp(toIndex, 0, pinnedCount - 1) : clamp(toIndex, pinnedCount, state.tabs.length - 1)
  if (index === fromIndex) return state
  return {
    ...state,
    tabs: insertTab(
      state.tabs.filter((tab) => tab.id !== id),
      tab,
      index,
    ),
  }
}

export function reopenClosedTab(state: BrowserState): {
  state: BrowserState
  reopened: string | null
} {
  const [closed, ...closedTabs] = state.closedTabs
  if (!closed || state.tabs.length >= MAX_TABS) return { state, reopened: null }
  const collision = state.tabs.some((tab) => tab.id === closed.tab.id)
  const tab = unpin(closed.tab)
  const id = collision ? `t${state.nextId}` : tab.id
  const index = clamp(closed.originalIndex, countPinned(state.tabs), state.tabs.length)
  return {
    state: {
      tabs: insertTab(state.tabs, { ...tab, id }, index),
      closedTabs,
      activeId: id,
      nextId: state.nextId + Number(collision),
    },
    reopened: id,
  }
}

function asRecord(raw: unknown): Record<string, unknown> | undefined {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
}

function finiteNumber(raw: unknown) {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0
}

function sanitizeTab(raw: unknown): BrowserTab | undefined {
  const tab = asRecord(raw)
  if (!tab || typeof tab.id !== 'string' || !Array.isArray(tab.entries) || !tab.entries.length) return
  const entries: HistoryEntry[] = []
  for (const rawEntry of tab.entries) {
    const entry = asRecord(rawEntry)
    const ref = asRecord(entry?.ref)
    if (!ref || typeof ref.kind !== 'string') return
    entries.push({ ref: ref as PageRef, scrollTop: finiteNumber(entry?.scrollTop) })
  }
  return {
    id: tab.id,
    entries,
    index: clamp(finiteNumber(tab.index), 0, entries.length - 1),
    ...(tab.pinned === true ? { pinned: true } : {}),
  }
}

export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  const state = asRecord(raw)
  if (!state || !Array.isArray(state.tabs)) return createInitialState(home)

  const ids = new Set<string>()
  const pinned: BrowserTab[] = []
  const unpinned: BrowserTab[] = []
  for (const rawTab of state.tabs) {
    const tab = sanitizeTab(rawTab)
    if (!tab || ids.has(tab.id)) continue
    ids.add(tab.id)
    const partition = tab.pinned ? pinned : unpinned
    partition.push(tab)
  }
  const tabs = [...pinned, ...unpinned]
  const first = tabs[0]
  if (!first) return createInitialState(home)

  const closedTabs: ClosedTab[] = []
  if (Array.isArray(state.closedTabs)) {
    for (const rawClosed of state.closedTabs) {
      const closed = asRecord(rawClosed)
      const tab = sanitizeTab(closed?.tab)
      const originalIndex = closed?.originalIndex
      if (!tab || typeof originalIndex !== 'number' || !Number.isInteger(originalIndex) || originalIndex < 0) continue
      closedTabs.push({ tab: unpin(tab), originalIndex })
      ids.add(tab.id)
      if (closedTabs.length === MAX_CLOSED_TABS) break
    }
  }

  let nextId = Math.max(tabs.length + 1, Math.trunc(finiteNumber(state.nextId)))
  for (const id of ids) {
    if (/^t\d+$/.test(id)) nextId = Math.max(nextId, Number(id.slice(1)) + 1)
  }
  const activeId = tabs.find((tab) => tab.id === state.activeId)?.id ?? first.id
  return { tabs, activeId, nextId, closedTabs }
}
