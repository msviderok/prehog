import { refKey } from './sites'
import type { BrowserState, BrowserTab, ClosedTab, HistoryEntry, PageRef } from './types'

export const MAX_TABS = 12
export const MAX_CLOSED_TABS = 10

function newTab(id: number, ref: PageRef): BrowserTab {
  return { id: `t${id}`, entries: [{ ref, scrollTop: 0 }], index: 0 }
}

function pinnedCount(tabs: BrowserTab[]): number {
  let count = 0
  for (const tab of tabs) {
    if (tab.pinned) count++
  }
  return count
}

function unpinnedTab(tab: BrowserTab): BrowserTab {
  return { id: tab.id, entries: tab.entries, index: tab.index }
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

export function togglePinTab(state: BrowserState, id: string): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const target = state.tabs[index]!
  const oldPinnedCount = pinnedCount(state.tabs)
  const remaining = state.tabs.filter((tab) => tab.id !== id)
  if (target.pinned) {
    const insertAt = Math.max(0, oldPinnedCount - 1)
    const updated = unpinnedTab(target)
    const tabs = [...remaining.slice(0, insertAt), updated, ...remaining.slice(insertAt)]
    return { ...state, tabs }
  }
  const updated: BrowserTab = { ...target, pinned: true }
  const tabs = [...remaining.slice(0, oldPinnedCount), updated, ...remaining.slice(oldPinnedCount)]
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
  const active = state.tabs[index]
  const insertAt = active?.pinned ? pinnedCount(state.tabs) : index + 1
  const tabs = [...state.tabs.slice(0, insertAt), tab, ...state.tabs.slice(insertAt)]
  return {
    state: { ...state, tabs, activeId: foreground ? tab.id : state.activeId, nextId: state.nextId + 1 },
    opened: tab.id,
  }
}

export function closeTab(
  state: BrowserState,
  id: string,
  home: PageRef,
  options?: { force?: boolean },
): BrowserState {
  const index = state.tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return state
  const target = state.tabs[index]!
  if (target.pinned && !options?.force) return state
  const closedTabs = [{ tab: unpinnedTab(target), originalIndex: index }, ...state.closedTabs].slice(
    0,
    MAX_CLOSED_TABS,
  )
  const tabs = state.tabs.filter((tab) => tab.id !== id)
  if (tabs.length === 0) {
    const tab = newTab(state.nextId, home)
    return { tabs: [tab], activeId: tab.id, nextId: state.nextId + 1, closedTabs }
  }
  return {
    ...state,
    tabs,
    activeId: id === state.activeId ? (tabs[index] ?? tabs[index - 1]!).id : state.activeId,
    closedTabs,
  }
}

export function reopenClosedTab(state: BrowserState): { state: BrowserState; reopened: string | null } {
  if (state.closedTabs.length === 0 || state.tabs.length >= MAX_TABS) {
    return { state, reopened: null }
  }
  const [entry, ...restClosed] = state.closedTabs
  const idInUse = state.tabs.some((tab) => tab.id === entry!.tab.id)
  const id = idInUse ? `t${state.nextId}` : entry!.tab.id
  const nextId = idInUse ? state.nextId + 1 : state.nextId
  const restored: BrowserTab = { id, entries: entry!.tab.entries, index: entry!.tab.index }
  const minIndex = pinnedCount(state.tabs)
  const insertAt = Math.max(minIndex, Math.min(entry!.originalIndex, state.tabs.length))
  const tabs = [...state.tabs.slice(0, insertAt), restored, ...state.tabs.slice(insertAt)]
  return {
    state: { tabs, activeId: restored.id, nextId, closedTabs: restClosed },
    reopened: restored.id,
  }
}

export function reorderTab(state: BrowserState, id: string, toIndex: number): BrowserState {
  const fromIndex = state.tabs.findIndex((tab) => tab.id === id)
  if (fromIndex < 0 || Number.isNaN(toIndex)) return state
  const target = state.tabs[fromIndex]!
  const pCount = pinnedCount(state.tabs)
  const min = target.pinned ? 0 : pCount
  const max = target.pinned ? pCount - 1 : state.tabs.length - 1
  const clamped = Math.max(min, Math.min(Math.trunc(toIndex), max))
  if (clamped === fromIndex) return state
  const remaining = state.tabs.filter((tab) => tab.id !== id)
  const tabs = [...remaining.slice(0, clamped), target, ...remaining.slice(clamped)]
  return { ...state, tabs }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function sanitizeEntry(rawEntry: unknown): HistoryEntry | null {
  if (!isRecord(rawEntry)) return null
  if (!isRecord(rawEntry.ref) || typeof rawEntry.ref.kind !== 'string') return null
  const scrollTop =
    typeof rawEntry.scrollTop === 'number' && Number.isFinite(rawEntry.scrollTop) ? rawEntry.scrollTop : 0
  return { ref: rawEntry.ref as PageRef, scrollTop }
}

function sanitizeTab(rawTab: unknown, stripPinned: boolean): BrowserTab | null {
  if (!isRecord(rawTab)) return null
  if (typeof rawTab.id !== 'string' || rawTab.id.length === 0) return null
  if (!Array.isArray(rawTab.entries) || rawTab.entries.length === 0) return null
  const entries: HistoryEntry[] = []
  for (const rawEntry of rawTab.entries) {
    const entry = sanitizeEntry(rawEntry)
    if (!entry) return null
    entries.push(entry)
  }
  const rawIndex = typeof rawTab.index === 'number' && Number.isFinite(rawTab.index) ? Math.trunc(rawTab.index) : 0
  const index = Math.max(0, Math.min(rawIndex, entries.length - 1))
  const tab: BrowserTab = { id: rawTab.id, entries, index }
  if (!stripPinned && rawTab.pinned === true) tab.pinned = true
  return tab
}

export function sanitizeBrowserState(raw: unknown, home: PageRef): BrowserState {
  if (!isRecord(raw) || !Array.isArray(raw.tabs)) return createInitialState(home)

  const pinned: BrowserTab[] = []
  const unpinned: BrowserTab[] = []
  for (const rawTab of raw.tabs) {
    const tab = sanitizeTab(rawTab, false)
    if (!tab) continue
    if (tab.pinned) pinned.push(tab)
    else unpinned.push(tab)
  }

  const tabs = [...pinned, ...unpinned]
  if (tabs.length === 0) return createInitialState(home)

  const activeId =
    typeof raw.activeId === 'string' && tabs.some((tab) => tab.id === raw.activeId) ? raw.activeId : tabs[0]!.id

  const closedTabs: ClosedTab[] = []
  if (Array.isArray(raw.closedTabs)) {
    for (const rawClosed of raw.closedTabs) {
      if (closedTabs.length >= MAX_CLOSED_TABS) break
      if (!isRecord(rawClosed)) continue
      const tab = sanitizeTab(rawClosed.tab, true)
      if (!tab) continue
      const originalIndex =
        typeof rawClosed.originalIndex === 'number' && Number.isFinite(rawClosed.originalIndex)
          ? Math.max(0, Math.trunc(rawClosed.originalIndex))
          : 0
      closedTabs.push({ tab, originalIndex })
    }
  }

  let maxIdNum = 0
  for (const tab of tabs) {
    const match = /^t(\d+)$/.exec(tab.id)
    if (match) maxIdNum = Math.max(maxIdNum, Number(match[1]))
  }
  for (const closed of closedTabs) {
    const match = /^t(\d+)$/.exec(closed.tab.id)
    if (match) maxIdNum = Math.max(maxIdNum, Number(match[1]))
  }
  const minNextId = Math.max(tabs.length + 1, maxIdNum + 1)
  const nextId =
    typeof raw.nextId === 'number' && Number.isInteger(raw.nextId) && raw.nextId >= minNextId ? raw.nextId : minNextId

  return { tabs, activeId, nextId, closedTabs }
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
